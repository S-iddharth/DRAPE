import React, { useEffect, useState } from 'react';
import {
  FabricOverride,
  FitPreference,
  GarmentCategory,
  GarmentGuideField,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
} from '../types/fit';
import {
  convertCmToUnit,
  convertUnitToCm,
  formatMeasure,
  parseRawSizeChartTextLocally,
} from '../engine/fitPhysics';
import { MeasurementGuideDiagram } from './MeasurementGuideDiagram';
import {
  ClipboardPaste,
  Link2,
  Ruler,
  Upload,
  HelpCircle,
  AlertCircle,
  Check,
  Loader2,
} from 'lucide-react';

interface GarmentInputPanelProps {
  garment: GarmentSKU;
  garmentType: GarmentCategory;
  onChangeGarmentType: (type: GarmentCategory) => void;
  targetPreference: FitPreference;
  onChangeTargetPreference: (pref: FitPreference) => void;
  fabricOverride: FabricOverride;
  onChangeFabricOverride: (override: FabricOverride) => void;
  onUpdateSizeChart: (
    sizes: SizeSpec[],
    title?: string,
    selectedSize?: SizeLabel
  ) => void;
  onApplyPreset: (presetKey: 'oversized_tee' | 'slim_oxford') => void;
  unit: MeasurementUnit;
}

export const GarmentInputPanel: React.FC<GarmentInputPanelProps> = ({
  garment,
  garmentType,
  onChangeGarmentType,
  targetPreference,
  onChangeTargetPreference,
  fabricOverride,
  onChangeFabricOverride,
  onUpdateSizeChart,
  onApplyPreset,
  unit,
}) => {
  const [activeTab, setActiveTab] = useState<'paste' | 'link' | 'own_cloth'>(
    'paste'
  );

  // Tab 1 state: Screenshot / Paste Text
  const [rawChartText, setRawChartText] = useState<string>('');
  const [tableChestMode, setTableChestMode] = useState<'half' | 'full'>('full');
  const [isParsingChart, setIsParsingChart] = useState<boolean>(false);
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Tab 2 state: Paste Product Link
  const [productUrl, setProductUrl] = useState<string>('');
  const [isFetchingUrl, setIsFetchingUrl] = useState<boolean>(false);
  const [urlBlockedNote, setUrlBlockedNote] = useState<string | null>(null);

  // Tab 3 state: Test Against My Own Cloth
  const [ownSizeLabel, setOwnSizeLabel] = useState<SizeLabel>('L');
  const [ownChestMode, setOwnChestMode] = useState<'half' | 'full'>('half');
  const [ownFullChestCm, setOwnFullChestCm] = useState<number>(116); // 58cm flat half * 2
  const [ownShoulderCm, setOwnShoulderCm] = useState<number>(53.5);
  const [ownLengthCm, setOwnLengthCm] = useState<number>(73.0);
  const [ownSleeveCm, setOwnSleeveCm] = useState<number>(
    garmentType === 'shirt' ? 63.0 : 23.5
  );
  const [activeGuideField, setActiveGuideField] =
    useState<GarmentGuideField | null>('chest');

  // Keep Tab 3 default sleeve length realistic when switching between T-Shirt and Shirt
  useEffect(() => {
    setOwnSleeveCm((prev) => {
      if (garmentType === 'shirt' && prev < 40) return 63.0;
      if (garmentType === 'tshirt' && prev > 40) return 23.5;
      return prev;
    });
  }, [garmentType]);

  // Tab 1: Handle Ctrl+V Image Paste on Size Chart Dropzone
  const handlePasteEvent = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          await processImageFile(file);
        }
        return;
      }
    }
  };

  const processImageFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setParseFeedback({
        type: 'error',
        message:
          'Screenshot exceeds 5MB limit. Please crop the size chart image or paste the text directly.',
      });
      return;
    }

    setIsParsingChart(true);
    setParseFeedback({
      type: 'info',
      message: 'Extracting size chart from screenshot with Gemini Flash...',
    });

    try {
      const base64Data = await fileToBase64(file);
      const response = await fetch('/api/extract-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'image',
          imageBase64: base64Data,
          mimeType: file.type || 'image/png',
          garmentType,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (
        !response.ok ||
        !Array.isArray(data.sizes) ||
        data.sizes.length === 0
      ) {
        setParseFeedback({
          type: 'error',
          message:
            data.error ||
            'Could not read screenshot automatically. You can paste raw text, use Test My Own Cloth, or edit the table numbers directly below.',
        });
        return;
      }

      onUpdateSizeChart(
        data.sizes,
        data.garmentTitle || 'Parsed Screenshot Chart'
      );
      setParseFeedback({
        type: 'success',
        message: `Extracted ${data.sizes.length} sizes from screenshot. Review or tweak any number below.`,
      });
    } catch {
      setParseFeedback({
        type: 'error',
        message:
          'Screenshot extraction unavailable. You can paste raw text, use Test My Own Cloth, or edit the table numbers directly below.',
      });
    } finally {
      setIsParsingChart(false);
    }
  };

  const handleExtractTextChart = async () => {
    if (!rawChartText.trim()) return;
    setIsParsingChart(true);
    setParseFeedback(null);

    // 1. Prepare local deterministic parser fallback for instant offline/no-key resilience
    const localParsed = parseRawSizeChartTextLocally(rawChartText, garmentType);

    try {
      const response = await fetch('/api/extract-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'text',
          rawText: rawChartText,
          garmentType,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.sizes) && data.sizes.length > 0) {
          onUpdateSizeChart(
            data.sizes,
            data.garmentTitle || 'Extracted Size Chart'
          );
          setParseFeedback({
            type: 'success',
            message: `Parsed ${data.sizes.length} sizes via Gemini Flash. Normalized to ${unit.toUpperCase()}.`,
          });
          setIsParsingChart(false);
          return;
        }
      }
    } catch {
      // Fall back to local deterministic parser below
    }

    if (localParsed && localParsed.length > 0) {
      onUpdateSizeChart(localParsed, 'Parsed Text Size Chart');
      setParseFeedback({
        type: 'success',
        message: `Parsed ${localParsed.length} sizes locally. Verify numbers in the editable table below.`,
      });
    } else {
      setParseFeedback({
        type: 'error',
        message:
          'Format each row like "M: 112 48 72 23", use Test My Own Cloth, or edit the size table directly below.',
      });
    }
    setIsParsingChart(false);
  };

  // Tab 1 Editable Table Cell Handler
  const handleCellEdit = (
    sizeIndex: number,
    field: 'chest_cm' | 'shoulder_cm' | 'length_cm' | 'sleeve_cm',
    rawDisplayVal: number
  ) => {
    const valCm = convertUnitToCm(rawDisplayVal, unit);
    const updatedSizes = garment.sizes.map((row, idx) => {
      if (idx !== sizeIndex) return row;
      if (field === 'chest_cm') {
        const fullChest = tableChestMode === 'half' ? valCm * 2 : valCm;
        return { ...row, chest_cm: Math.round(fullChest * 10) / 10 };
      }
      return { ...row, [field]: Math.round(valCm * 10) / 10 };
    });
    onUpdateSizeChart(updatedSizes);
  };

  // Tab 2: Handle Product URL Extraction
  const handleFetchProductUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productUrl.trim()) return;
    setIsFetchingUrl(true);
    setUrlBlockedNote(null);

    try {
      const response = await fetch('/api/extract-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'url',
          productUrl: productUrl.trim(),
          garmentType,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.blocked || !Array.isArray(data.sizes)) {
        setUrlBlockedNote(
          'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.'
        );
        return;
      }

      onUpdateSizeChart(data.sizes, data.garmentTitle || 'URL Imported Garment');
      setActiveTab('paste');
      setParseFeedback({
        type: 'success',
        message: `Imported size chart from product link (${data.sizes.length} sizes).`,
      });
    } catch {
      setUrlBlockedNote(
        'This store hides or blocks its size chart — take a screenshot and press Ctrl+V in Tab 1.'
      );
    } finally {
      setIsFetchingUrl(false);
    }
  };

  // Tab 3: Sync Own Cloth measurements immediately into the active verdict
  const applyOwnClothToVerdict = (
    nextSize: SizeLabel,
    nextFullChest: number,
    nextShoulder: number,
    nextLength: number,
    nextSleeve: number
  ) => {
    const sizeOrder: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    const baseIdx = sizeOrder.indexOf(nextSize);
    const graded: SizeSpec[] = sizeOrder.map((sz, idx) => {
      const step = idx - baseIdx;
      return {
        size: sz,
        chest_cm: Math.round((nextFullChest + step * 5) * 10) / 10,
        shoulder_cm: Math.round((nextShoulder + step * 1.8) * 10) / 10,
        length_cm: Math.round((nextLength + step * 1.8) * 10) / 10,
        sleeve_cm: Math.round((nextSleeve + step * 1.0) * 10) / 10,
      };
    });
    onUpdateSizeChart(
      graded,
      `My Own ${garmentType === 'shirt' ? 'Shirt' : 'T-Shirt'} (Size ${nextSize})`,
      nextSize
    );
  };

  const displayedOwnChest =
    ownChestMode === 'half'
      ? convertCmToUnit(ownFullChestCm / 2, unit)
      : convertCmToUnit(ownFullChestCm, unit);

  return (
    <section
      aria-label="Check Any T-Shirt or Shirt"
      className="border border-[#E7E3DC] bg-white p-5 sm:p-6 space-y-6"
    >
      {/* Section Header */}
      <div className="border-b border-[#E7E3DC] pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-[#7C4D34] font-semibold">
            STEP 1 · GARMENT &amp; TARGET LOOK
          </span>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#141413] mt-0.5">
            Check Any T-Shirt or Shirt
          </h1>
          <p className="text-xs text-[#6B665E] mt-1">
            Step 1: Drop a size chart screenshot from Myntra, Zara, or Snitch — or tap a sample below.
          </p>
        </div>

        {/* Two One-Click Sample Preset Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onApplyPreset('oversized_tee')}
            className="px-2.5 py-1 text-[11px] font-medium border border-[#E7E3DC] bg-[#F3F0EA] text-[#141413] hover:border-[#6E4730] transition-colors whitespace-nowrap shrink-0"
          >
            Try Sample: Heavyweight Oversized Tee
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('slim_oxford')}
            className="px-2.5 py-1 text-[11px] font-medium border border-[#E7E3DC] bg-[#F3F0EA] text-[#141413] hover:border-[#6E4730] transition-colors whitespace-nowrap shrink-0"
          >
            Try Sample: Slim Oxford Shirt
          </button>
        </div>
      </div>

      {/* 1. Garment Type Toggle & 2. Target Fit Style Toggle (Warm Stone #F0EBE3 + #6E4730 Active Border) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
        {/* Garment Type: [ T-SHIRT ] | [ SHIRT ] */}
        <div className="sm:col-span-5">
          <span className="block text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold mb-1.5">
            1. Garment Type
          </span>
          <div
            className="grid grid-cols-2 border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5"
            role="group"
            aria-label="Garment Type Toggle"
          >
            <button
              type="button"
              onClick={() => onChangeGarmentType('tshirt')}
              className={`py-2.5 text-xs uppercase tracking-widest border transition-colors whitespace-nowrap shrink-0 ${
                garmentType === 'tshirt'
                  ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                  : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
              }`}
            >
              T-SHIRT
            </button>
            <button
              type="button"
              onClick={() => onChangeGarmentType('shirt')}
              className={`py-2.5 text-xs uppercase tracking-widest border transition-colors whitespace-nowrap shrink-0 ${
                garmentType === 'shirt'
                  ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                  : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
              }`}
            >
              SHIRT
            </button>
          </div>
        </div>

        {/* Target Fit Style: [ SLIM ] | [ REGULAR ] | [ OVERSIZED ] */}
        <div className="sm:col-span-7">
          <span className="block text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold mb-1.5">
            2. Target Fit Style
          </span>
          <div
            className="grid grid-cols-3 border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5"
            role="group"
            aria-label="Target Fit Style Toggle"
          >
            {(['slim', 'regular', 'oversized'] as FitPreference[]).map(
              (pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => onChangeTargetPreference(pref)}
                  className={`py-2.5 text-xs uppercase tracking-widest border transition-colors whitespace-nowrap shrink-0 ${
                    targetPreference === pref
                      ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                      : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
                  }`}
                >
                  {pref}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Compact Optional Fabric Override (Standard | Stretchy Blend | Pure Linen) — Warm Stone Active Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold">
          Fabric Behavior (Optional):
        </span>
        <div
          className="inline-flex border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5"
          role="group"
          aria-label="Fabric behavior override"
        >
          {(
            [
              { id: 'standard', label: 'Standard Cotton' },
              { id: 'stretchy', label: 'Stretchy Blend' },
              { id: 'linen', label: 'Pure Linen (-2.5cm Wash)' },
            ] as { id: FabricOverride; label: string }[]
          ).map((fb) => (
            <button
              key={fb.id}
              type="button"
              onClick={() => onChangeFabricOverride(fb.id)}
              className={`px-2.5 py-1 text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
                fabricOverride === fb.id
                  ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                  : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
              }`}
            >
              {fb.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Three Clean Input Tabs for the Garment Size Chart */}
      <div className="space-y-4 pt-2 border-t border-[#E7E3DC]">
        <div className="grid grid-cols-3 border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('paste')}
            className={`py-2.5 px-2 text-xs flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'paste'
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Screenshot / Text</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`py-2.5 px-2 text-xs flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'link'
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Paste Product Link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('own_cloth');
              applyOwnClothToVerdict(
                ownSizeLabel,
                ownFullChestCm,
                ownShoulderCm,
                ownLengthCm,
                ownSleeveCm
              );
            }}
            className={`py-2.5 px-2 text-xs flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'own_cloth'
                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Test My Own Cloth</span>
          </button>
        </div>

        {/* TAB 1: SCREENSHOT / PASTE TEXT (DEFAULT) */}
        {activeTab === 'paste' && (
          <div onPaste={handlePasteEvent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* Screenshot Drop / Ctrl+V Zone */}
              <label className="sm:col-span-5 border border-dashed border-[#7C4D34] bg-[#F3F0EA] p-3.5 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-[#F0EBE3] transition-colors">
                <Upload className="w-4 h-4 text-[#7C4D34] mb-1.5" />
                <span className="text-xs font-bold text-[#141413]">
                  Press Ctrl+V or Upload Size Chart
                </span>
                <span className="text-[11px] text-[#6B665E] mt-0.5">
                  Any brand&apos;s size chart image (IN or CM)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) processImageFile(file);
                  }}
                />
              </label>

              {/* Raw Size Chart Text Box */}
              <div className="sm:col-span-7 flex flex-col justify-between gap-2">
                <textarea
                  rows={2}
                  value={rawChartText}
                  onChange={(e) => setRawChartText(e.target.value)}
                  placeholder="Or paste copied size chart text here (e.g. S: 40 18 28 24 / M: 42 18.5 29 24.5)..."
                  aria-label="Paste raw size chart text"
                  className="w-full border border-[#E7E3DC] bg-white p-2.5 text-xs font-mono-tabular text-[#141413] placeholder:text-[#6B665E] focus:outline-none focus:border-[#6E4730]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isParsingChart || !rawChartText.trim()}
                    onClick={handleExtractTextChart}
                    className="px-3.5 py-1.5 bg-[#141413] text-white text-[11px] font-semibold uppercase tracking-widest disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    {isParsingChart && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Extract Size Chart</span>
                  </button>
                </div>
              </div>
            </div>

            {parseFeedback && (
              <div
                className={`p-3 border text-xs flex items-center gap-2 ${
                  parseFeedback.type === 'success'
                    ? 'border-[#166534] bg-[#ECFDF3] text-[#166534]'
                    : parseFeedback.type === 'error'
                    ? 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]'
                    : 'border-[#E7E3DC] bg-[#F3F0EA] text-[#141413]'
                }`}
              >
                {parseFeedback.type === 'success' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{parseFeedback.message}</span>
              </div>
            )}

            {/* Compact Editable Size Table */}
            <div className="border border-[#E7E3DC]">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F3F0EA] border-b border-[#E7E3DC]">
                <span className="text-[11px] uppercase tracking-widest font-bold text-[#141413]">
                  Active Size Chart ({unit.toUpperCase()}) · Click Any Cell to Edit
                </span>

                <div className="inline-flex border border-[#E7E3DC] bg-white p-0.5 text-[10px] gap-0.5">
                  <button
                    type="button"
                    onClick={() => setTableChestMode('half')}
                    className={`px-2 py-0.5 border font-semibold ${
                      tableChestMode === 'half'
                        ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                        : 'border-transparent text-[#6B665E]'
                    }`}
                  >
                    Chest: Laid Flat (Half)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableChestMode('full')}
                    className={`px-2 py-0.5 border font-semibold ${
                      tableChestMode === 'full'
                        ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                        : 'border-transparent text-[#6B665E]'
                    }`}
                  >
                    Chest: Full Around
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E7E3DC] text-[10px] uppercase tracking-widest text-[#6B665E]">
                      <th className="py-2 px-3 font-semibold">Size</th>
                      <th className="py-2 px-3 font-semibold">
                        {tableChestMode === 'half'
                          ? 'Chest (Armpit-Armpit)'
                          : 'Chest (Full Around)'}
                      </th>
                      <th className="py-2 px-3 font-semibold">
                        Shoulder (Stitch-Stitch)
                      </th>
                      <th className="py-2 px-3 font-semibold">
                        Length (Collar-Bottom)
                      </th>
                      <th className="py-2 px-3 font-semibold">
                        Sleeve (Shoulder-Edge)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E3DC] font-mono-tabular">
                    {garment.sizes.map((row, idx) => {
                      const chestVal =
                        tableChestMode === 'half'
                          ? convertCmToUnit(row.chest_cm / 2, unit)
                          : convertCmToUnit(row.chest_cm, unit);
                      return (
                        <tr key={row.size} className="hover:bg-[#F3F0EA]/60">
                          <td className="py-1.5 px-3 font-bold text-[#141413]">
                            {row.size}
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              step="0.5"
                              aria-label={`${row.size} chest measurement`}
                              value={chestVal}
                              onChange={(e) =>
                                handleCellEdit(
                                  idx,
                                  'chest_cm',
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-16 border border-[#E7E3DC] bg-white px-1.5 py-0.5 text-xs font-mono-tabular font-semibold text-[#141413] focus:border-[#6E4730] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              step="0.5"
                              aria-label={`${row.size} shoulder measurement`}
                              value={convertCmToUnit(row.shoulder_cm, unit)}
                              onChange={(e) =>
                                handleCellEdit(
                                  idx,
                                  'shoulder_cm',
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-16 border border-[#E7E3DC] bg-white px-1.5 py-0.5 text-xs font-mono-tabular font-semibold text-[#141413] focus:border-[#6E4730] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              step="0.5"
                              aria-label={`${row.size} length measurement`}
                              value={convertCmToUnit(row.length_cm, unit)}
                              onChange={(e) =>
                                handleCellEdit(
                                  idx,
                                  'length_cm',
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-16 border border-[#E7E3DC] bg-white px-1.5 py-0.5 text-xs font-mono-tabular font-semibold text-[#141413] focus:border-[#6E4730] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              step="0.5"
                              aria-label={`${row.size} sleeve measurement`}
                              value={convertCmToUnit(row.sleeve_cm, unit)}
                              onChange={(e) =>
                                handleCellEdit(
                                  idx,
                                  'sleeve_cm',
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-16 border border-[#E7E3DC] bg-white px-1.5 py-0.5 text-xs font-mono-tabular font-semibold text-[#141413] focus:border-[#6E4730] focus:outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PASTE PRODUCT LINK */}
        {activeTab === 'link' && (
          <div className="space-y-4">
            <p className="text-xs text-[#6B665E] leading-relaxed">
              Paste a direct product page link from an online store. DRAPE uses
              Gemini URL Context to inspect open product pages for embedded size
              tables.
            </p>

            <form onSubmit={handleFetchProductUrl} className="flex gap-2">
              <input
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://store.example.com/products/oversized-heavy-tee"
                aria-label="Product page URL"
                className="flex-1 border border-[#E7E3DC] px-3.5 py-2.5 text-xs text-[#141413] placeholder:text-[#6B665E] focus:outline-none focus:border-[#6E4730]"
              />
              <button
                type="submit"
                disabled={isFetchingUrl || !productUrl.trim()}
                className="px-5 py-2.5 bg-[#141413] text-white text-xs font-semibold uppercase tracking-widest disabled:opacity-40 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {isFetchingUrl && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Read Size Chart</span>
              </button>
            </form>

            {urlBlockedNote && (
              <div className="border border-[#B45309] bg-[#FEF3C7] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#141413]">
                  {urlBlockedNote}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('paste')}
                  className="px-4 py-2 bg-[#141413] text-white text-[11px] font-semibold uppercase tracking-widest"
                >
                  Switch to Tab 1 (Screenshot / Ctrl+V) →
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TEST AGAINST MY OWN CLOTH + LIVE SVG MEASUREMENT GUIDE */}
        {activeTab === 'own_cloth' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Compact Mobile Guide Card Directly Above Active Field */}
            <div className="md:hidden">
              <MeasurementGuideDiagram
                mode="garment"
                garmentType={garmentType}
                activeField={activeGuideField}
                compact
              />
            </div>

            <div className="md:col-span-7 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#6B665E]">
                  Enter 1 garment you already own to test DRAPE&apos;s verdict:
                </span>
                <select
                  aria-label="Owned garment size label"
                  value={ownSizeLabel}
                  onChange={(e) => {
                    const nextSz = e.target.value as SizeLabel;
                    setOwnSizeLabel(nextSz);
                    applyOwnClothToVerdict(
                      nextSz,
                      ownFullChestCm,
                      ownShoulderCm,
                      ownLengthCm,
                      ownSleeveCm
                    );
                  }}
                  className="border border-[#E7E3DC] bg-white px-2.5 py-1 text-xs font-bold text-[#141413]"
                >
                  {(['XS', 'S', 'M', 'L', 'XL', 'XXL'] as SizeLabel[]).map(
                    (s) => (
                      <option key={s} value={s}>
                        Tag Size: {s}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* 1. Chest Width (Armpit to Armpit) + Laid Flat / Full Around toggle */}
              <div
                onMouseEnter={() => setActiveGuideField('chest')}
                className={`border p-3.5 transition-colors ${
                  activeGuideField === 'chest'
                    ? 'border-[#166534] bg-[#ECFDF3]/40'
                    : 'border-[#E7E3DC]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="own-chest-input"
                    className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5"
                  >
                    <span>Chest Width (Armpit to Armpit)</span>
                    <button
                      type="button"
                      onClick={() => setActiveGuideField('chest')}
                      aria-label="Preview Chest Width guide"
                      className="text-[#6B665E] hover:text-[#166534]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </label>

                  <div className="inline-flex border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 text-[10px] gap-0.5">
                    <button
                      type="button"
                      onClick={() => setOwnChestMode('half')}
                      className={`px-2 py-0.5 border font-semibold ${
                        ownChestMode === 'half'
                          ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                          : 'border-transparent text-[#6B665E]'
                      }`}
                    >
                      Laid Flat (Half)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOwnChestMode('full')}
                      className={`px-2 py-0.5 border font-semibold ${
                        ownChestMode === 'full'
                          ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                          : 'border-transparent text-[#6B665E]'
                      }`}
                    >
                      Full Around
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    id="own-chest-input"
                    type="number"
                    step="0.5"
                    value={displayedOwnChest}
                    onFocus={() => setActiveGuideField('chest')}
                    onChange={(e) => {
                      const inCm = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      const full =
                        Math.round(
                          (ownChestMode === 'half' ? inCm * 2 : inCm) * 10
                        ) / 10;
                      setOwnFullChestCm(full);
                      applyOwnClothToVerdict(
                        ownSizeLabel,
                        full,
                        ownShoulderCm,
                        ownLengthCm,
                        ownSleeveCm
                      );
                    }}
                    className="w-28 border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                  />
                  <span className="text-xs font-mono-tabular font-semibold text-[#166534]">
                    = {formatMeasure(ownFullChestCm, unit)} full chest
                  </span>
                </div>
              </div>

              {/* 2. Shoulder, 3. Length, 4. Sleeve */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  onMouseEnter={() => setActiveGuideField('shoulder')}
                  className={`border p-3 transition-colors ${
                    activeGuideField === 'shoulder'
                      ? 'border-[#166534] bg-[#ECFDF3]/40'
                      : 'border-[#E7E3DC]'
                  }`}
                >
                  <label
                    htmlFor="own-shoulder-input"
                    className="text-xs font-bold text-[#141413] inline-flex items-center gap-1 mb-1.5"
                  >
                    <span>Shoulder Width (Stitch to Stitch)</span>
                    <button
                      type="button"
                      onClick={() => setActiveGuideField('shoulder')}
                      aria-label="Preview Shoulder Width guide"
                      className="text-[#6B665E] hover:text-[#166534]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </label>
                  <input
                    id="own-shoulder-input"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownShoulderCm, unit)}
                    onFocus={() => setActiveGuideField('shoulder')}
                    onChange={(e) => {
                      const next = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      setOwnShoulderCm(next);
                      applyOwnClothToVerdict(
                        ownSizeLabel,
                        ownFullChestCm,
                        next,
                        ownLengthCm,
                        ownSleeveCm
                      );
                    }}
                    className="w-full border border-[#E7E3DC] bg-white px-2.5 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                  />
                </div>

                <div
                  onMouseEnter={() => setActiveGuideField('length')}
                  className={`border p-3 transition-colors ${
                    activeGuideField === 'length'
                      ? 'border-[#166534] bg-[#ECFDF3]/40'
                      : 'border-[#E7E3DC]'
                  }`}
                >
                  <label
                    htmlFor="own-length-input"
                    className="text-xs font-bold text-[#141413] inline-flex items-center gap-1 mb-1.5"
                  >
                    <span>Shirt Length (Collar to Bottom)</span>
                    <button
                      type="button"
                      onClick={() => setActiveGuideField('length')}
                      aria-label="Preview Shirt Length guide"
                      className="text-[#6B665E] hover:text-[#166534]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </label>
                  <input
                    id="own-length-input"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownLengthCm, unit)}
                    onFocus={() => setActiveGuideField('length')}
                    onChange={(e) => {
                      const next = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      setOwnLengthCm(next);
                      applyOwnClothToVerdict(
                        ownSizeLabel,
                        ownFullChestCm,
                        ownShoulderCm,
                        next,
                        ownSleeveCm
                      );
                    }}
                    className="w-full border border-[#E7E3DC] bg-white px-2.5 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                  />
                </div>

                <div
                  onMouseEnter={() => setActiveGuideField('sleeve')}
                  className={`border p-3 transition-colors ${
                    activeGuideField === 'sleeve'
                      ? 'border-[#166534] bg-[#ECFDF3]/40'
                      : 'border-[#E7E3DC]'
                  }`}
                >
                  <label
                    htmlFor="own-sleeve-input"
                    className="text-xs font-bold text-[#141413] inline-flex items-center gap-1 mb-1.5"
                  >
                    <span>Sleeve Length (Shoulder to Edge)</span>
                    <button
                      type="button"
                      onClick={() => setActiveGuideField('sleeve')}
                      aria-label="Preview Sleeve Length guide"
                      className="text-[#6B665E] hover:text-[#166534]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </label>
                  <input
                    id="own-sleeve-input"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownSleeveCm, unit)}
                    onFocus={() => setActiveGuideField('sleeve')}
                    onChange={(e) => {
                      const next = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      setOwnSleeveCm(next);
                      applyOwnClothToVerdict(
                        ownSizeLabel,
                        ownFullChestCm,
                        ownShoulderCm,
                        ownLengthCm,
                        next
                      );
                    }}
                    className="w-full border border-[#E7E3DC] bg-white px-2.5 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                  />
                </div>
              </div>
            </div>

            {/* Desktop Live Guide Card Cleanly Beside Inputs */}
            <div className="hidden md:block md:col-span-5">
              <MeasurementGuideDiagram
                mode="garment"
                garmentType={garmentType}
                activeField={activeGuideField}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
