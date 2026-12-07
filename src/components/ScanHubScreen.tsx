import React, { useEffect, useRef, useState } from 'react';
import {
  FabricOverride,
  FitMode,
  FitPreference,
  GarmentCategory,
  GarmentGuideField,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
  WomenFitStyle,
  WomenGarmentType,
} from '../types/fit';
import { SamplePresetKey } from '../data/catalog';
import {
  convertCmToUnit,
  convertUnitToCm,
  formatMeasure,
  parseRawSizeChartTextLocally,
} from '../engine/fitPhysics';
import {
  parseWomenRawSizeChartTextLocally,
  resolveWomenRowSpec,
} from '../utils/womenFitPhysics';
import { MeasurementGuideDiagram } from './MeasurementGuideDiagram';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  Plus,
  X,
} from 'lucide-react';

interface ScanHubScreenProps {
  fitMode: FitMode;
  garment: GarmentSKU;
  hasLoadedChart: boolean;
  garmentType: GarmentCategory;
  onChangeGarmentType: (type: GarmentCategory) => void;
  womenGarmentType: WomenGarmentType;
  onChangeWomenGarmentType: (type: WomenGarmentType) => void;
  targetPreference: FitPreference;
  onChangeTargetPreference: (pref: FitPreference) => void;
  womenFitStyle: WomenFitStyle;
  onChangeWomenFitStyle: (style: WomenFitStyle) => void;
  fabricOverride: FabricOverride;
  onChangeFabricOverride: (override: FabricOverride) => void;
  onLoadSizeChart: (
    sizes: SizeSpec[],
    title?: string,
    category?: GarmentCategory,
    intendedFit?: FitPreference,
    explicitSize?: SizeLabel,
    womenType?: WomenGarmentType,
    womenStyle?: WomenFitStyle
  ) => void;
  onApplySamplePreset: (presetKey: SamplePresetKey) => void;
  onClearChart: () => void;
  onGetMySize: () => void;
  unit: MeasurementUnit;
}

const FABRIC_LABELS: Record<FabricOverride, string> = {
  standard: 'Standard Cotton',
  stretchy: 'Stretchy Blend',
  linen: 'Pure Linen (-2.5cm Wash)',
};

const WOMEN_GARMENT_OPTIONS: { id: WomenGarmentType; label: string }[] = [
  { id: 'top', label: 'Top' },
  { id: 'straight_kurti', label: 'Straight Kurti' },
  { id: 'aline_kurti', label: 'A-Line Kurti' },
];

export const ScanHubScreen: React.FC<ScanHubScreenProps> = ({
  fitMode,
  garment,
  hasLoadedChart,
  garmentType,
  onChangeGarmentType,
  womenGarmentType,
  onChangeWomenGarmentType,
  targetPreference,
  onChangeTargetPreference,
  womenFitStyle,
  onChangeWomenFitStyle,
  fabricOverride,
  onChangeFabricOverride,
  onLoadSizeChart,
  onApplySamplePreset,
  onClearChart,
  onGetMySize,
  unit,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [isParsingChart, setIsParsingChart] = useState<boolean>(false);
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Tiny utility links expansion state beneath '+'
  const [activeUtilityDrawer, setActiveUtilityDrawer] = useState<
    'none' | 'paste_text' | 'try_sample' | 'own_cloth'
  >('none');

  // Paste chart text state
  const [rawChartText, setRawChartText] = useState<string>('');

  // Own cloth check state
  const [ownSizeLabel, setOwnSizeLabel] = useState<SizeLabel>('M');
  const [ownChestMode, setOwnChestMode] = useState<'half' | 'full'>('half');
  const [ownFullChestCm, setOwnFullChestCm] = useState<number>(
    fitMode === 'womens' ? 98 : 116
  );
  const [ownFullWaistCm, setOwnFullWaistCm] = useState<number>(88);
  const [ownFullHipCm, setOwnFullHipCm] = useState<number>(106);
  const [ownShoulderCm, setOwnShoulderCm] = useState<number>(
    fitMode === 'womens' ? 39.0 : 53.5
  );
  const [ownLengthCm, setOwnLengthCm] = useState<number>(
    fitMode === 'womens' ? 110.0 : 73.0
  );
  const [ownSleeveCm, setOwnSleeveCm] = useState<number>(
    garmentType === 'shirt' ? 63.0 : 23.5
  );
  const [activeGuideField, setActiveGuideField] =
    useState<GarmentGuideField | null>('chest');

  // Post-load collapsed accordion drawers
  const [isEditSizesOpen, setIsEditSizesOpen] = useState<boolean>(false);
  const [isFabricOpen, setIsFabricOpen] = useState<boolean>(false);
  const [tableChestMode, setTableChestMode] = useState<'half' | 'full'>('full');
  const [isTurningPage, setIsTurningPage] = useState<boolean>(false);

  const handleTriggerGetMySize = () => {
    if (!hasLoadedChart || isTurningPage) return;
    setIsTurningPage(true);
    window.setTimeout(() => {
      onGetMySize();
    }, 180);
  };

  // Keep own-cloth default sleeve length realistic
  useEffect(() => {
    setOwnSleeveCm((prev) => {
      if (garmentType === 'shirt' && prev < 40) return 63.0;
      if (garmentType === 'tshirt' && prev > 40) return 23.5;
      return prev;
    });
  }, [garmentType]);

  // Global Ctrl+V / Cmd+V clipboard listener while on Scan Hub
  useEffect(() => {
    const handleWindowPaste = async (e: ClipboardEvent) => {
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

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  });

  const processImageFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setParseFeedback({
        type: 'error',
        message:
          'Screenshot exceeds 5MB limit. Please crop the size chart image or paste text directly.',
      });
      return;
    }

    setIsParsingChart(true);
    setParseFeedback({
      type: 'info',
      message: 'Reading size chart image with Gemini Vision...',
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
          garmentType: fitMode === 'womens' ? womenGarmentType : garmentType,
          fitMode,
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
            'Could not read image automatically. Try "Paste chart text" or "Try sample ▾" below.',
        });
        return;
      }

      onLoadSizeChart(
        data.sizes,
        data.garmentTitle || 'Screenshot Size Chart'
      );
      setParseFeedback(null);
      setActiveUtilityDrawer('none');
    } catch {
      setParseFeedback({
        type: 'error',
        message:
          'Screenshot extraction unavailable. Try "Paste chart text" or "Try sample ▾" below.',
      });
    } finally {
      setIsParsingChart(false);
    }
  };

  const handleExtractTextChart = async () => {
    if (!rawChartText.trim()) return;
    setIsParsingChart(true);
    setParseFeedback(null);

    const localParsed =
      fitMode === 'womens'
        ? parseWomenRawSizeChartTextLocally(rawChartText, womenGarmentType)
        : parseRawSizeChartTextLocally(rawChartText, garmentType);

    try {
      const response = await fetch('/api/extract-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'text',
          rawText: rawChartText,
          garmentType: fitMode === 'womens' ? womenGarmentType : garmentType,
          fitMode,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.sizes) && data.sizes.length > 0) {
          onLoadSizeChart(
            data.sizes,
            data.garmentTitle || 'Extracted Size Chart'
          );
          setActiveUtilityDrawer('none');
          setIsParsingChart(false);
          return;
        }
      }
    } catch {
      // Fall back to local deterministic parser
    }

    if (localParsed && localParsed.length > 0) {
      onLoadSizeChart(localParsed, 'Parsed Text Size Chart');
      setActiveUtilityDrawer('none');
    } else {
      setParseFeedback({
        type: 'error',
        message:
          fitMode === 'womens'
            ? 'Format each row like "M: 38 34 40 44" (Bust Waist Hip Length) or tap "Try sample ▾" below.'
            : 'Format each row like "M: 112 48 72 23" or tap "Try sample ▾" below.',
      });
    }
    setIsParsingChart(false);
  };

  const handleApplyOwnCloth = () => {
    const sizeOrder: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    const baseIdx = sizeOrder.indexOf(ownSizeLabel);

    if (fitMode === 'womens') {
      const graded: SizeSpec[] = sizeOrder.map((sz, idx) => {
        const step = idx - baseIdx;
        const b = Math.round((ownFullChestCm + step * 5) * 10) / 10;
        const w = Math.round((ownFullWaistCm + step * 5) * 10) / 10;
        const h = Math.round((ownFullHipCm + step * 5.5) * 10) / 10;
        return {
          size: sz,
          chest_cm: b,
          bust_cm: b,
          waist_cm: w,
          hip_cm: h,
          shoulder_cm: Math.round((ownShoulderCm + step * 1.4) * 10) / 10,
          length_cm: Math.round((ownLengthCm + step * 1.5) * 10) / 10,
          sleeve_cm: womenGarmentType === 'top' ? 19.5 : 44.0,
        };
      });
      const labelName =
        womenGarmentType === 'top'
          ? 'Top'
          : womenGarmentType === 'aline_kurti'
          ? 'A-Line Kurti'
          : 'Straight Kurti';
      onLoadSizeChart(
        graded,
        `My Own ${labelName} (${ownSizeLabel})`,
        womenGarmentType === 'top' ? 'tshirt' : 'shirt',
        targetPreference,
        ownSizeLabel,
        womenGarmentType,
        womenFitStyle
      );
      setActiveUtilityDrawer('none');
      return;
    }

    const graded: SizeSpec[] = sizeOrder.map((sz, idx) => {
      const step = idx - baseIdx;
      return {
        size: sz,
        chest_cm: Math.round((ownFullChestCm + step * 5) * 10) / 10,
        shoulder_cm: Math.round((ownShoulderCm + step * 1.8) * 10) / 10,
        length_cm: Math.round((ownLengthCm + step * 1.8) * 10) / 10,
        sleeve_cm: Math.round((ownSleeveCm + step * 1.0) * 10) / 10,
      };
    });
    onLoadSizeChart(
      graded,
      `My Own ${garmentType === 'shirt' ? 'Shirt' : 'T-Shirt'} (${ownSizeLabel})`,
      garmentType,
      targetPreference,
      ownSizeLabel
    );
    setActiveUtilityDrawer('none');
  };

  const handleCellEdit = (
    sizeIndex: number,
    field:
      | 'chest_cm'
      | 'bust_cm'
      | 'waist_cm'
      | 'hip_cm'
      | 'shoulder_cm'
      | 'length_cm'
      | 'sleeve_cm',
    rawDisplayVal: number
  ) => {
    const valCm = convertUnitToCm(rawDisplayVal, unit);
    const isCircumferenceField =
      field === 'chest_cm' ||
      field === 'bust_cm' ||
      field === 'waist_cm' ||
      field === 'hip_cm';
    const fullValCm =
      isCircumferenceField && tableChestMode === 'half' ? valCm * 2 : valCm;
    const rounded = Math.round(fullValCm * 10) / 10;

    const updatedSizes = garment.sizes.map((row, idx) => {
      if (idx !== sizeIndex) return row;
      if (field === 'chest_cm' || field === 'bust_cm') {
        return {
          ...row,
          chest_cm: rounded,
          bust_cm: rounded,
        };
      }
      return { ...row, [field]: rounded };
    });
    onLoadSizeChart(updatedSizes, garment.title);
  };

  const displayedOwnChest =
    ownChestMode === 'half'
      ? convertCmToUnit(ownFullChestCm / 2, unit)
      : convertCmToUnit(ownFullChestCm, unit);

  return (
    <div
      className="w-full max-w-md mx-auto px-4 pt-5 pb-24"
      data-testid="scan-hub-screen"
    >
      {/* Ultra-minimal Frame 2 Card Container */}
      <div
        className={`min-h-[540px] bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-3xl px-6 py-8 shadow-[5px_5px_0px_#141413] flex flex-col justify-between space-y-6 transition-transform ${
          isTurningPage ? 'animate-scan-page-turn' : ''
        }`}
      >
        {/* Top Subtle Hint */}
        <div className="text-center">
          <span className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#141413]/55">
            PRESS CTRL+V OR TAP TO UPLOAD
          </span>
        </div>

        {/* Center Double-Concentric Circular '+' Upload Button (matching Frame 2) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.type.startsWith('image/')) {
              processImageFile(file);
            }
          }}
          className="my-auto flex flex-col items-center justify-center text-center space-y-4"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload size chart image"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processImageFile(file);
            }}
          />

          {/* Double-concentric circle '+' button exactly like Frame 2 */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isParsingChart}
            aria-label="Add a Size Chart"
            data-testid="scan-add-chart-circle-btn"
            className={`group relative w-36 h-36 rounded-full border-[1.5px] border-[#141413] flex items-center justify-center transition-all cursor-pointer ${
              isDraggingOver
                ? 'bg-[#F5C542]/45 scale-105'
                : 'bg-[#FBF9F5] hover:bg-[#F5C542]/20'
            }`}
          >
            <div
              className={`w-24 h-24 rounded-full border-[1.5px] border-[#141413] flex items-center justify-center transition-transform group-hover:scale-105 ${
                hasLoadedChart ? 'bg-[#F5C542]/35' : 'bg-[#FBF9F5]'
              }`}
            >
              {isParsingChart ? (
                <Loader2 className="w-9 h-9 text-[#141413] animate-spin" />
              ) : (
                <Plus className="w-11 h-11 text-[#141413]" strokeWidth={1.8} />
              )}
            </div>
          </button>

          <div className="space-y-1.5">
            <h1 className="font-serif-editorial text-xl font-bold tracking-tight text-[#141413]">
              {isParsingChart ? 'Extracting...' : 'Add a Size Chart'}
            </h1>

            {/* Compact Values Extracted ✓ state (matching Frame 2) */}
            {hasLoadedChart && (
              <div className="inline-flex items-center justify-center gap-2 pt-1">
                <span
                  className="font-serif-editorial text-base font-bold text-[#141413] inline-flex items-center gap-1"
                  data-testid="values-extracted-confirmation"
                >
                  <span>Values Extracted</span>
                  <Check className="w-4 h-4 text-[#166534]" strokeWidth={2.8} />
                </span>
                <button
                  type="button"
                  onClick={onClearChart}
                  data-testid="clear-loaded-chart-chip"
                  className="px-2 py-0.5 rounded-full border border-[#141413]/50 bg-white text-[10px] font-mono-tabular font-bold text-[#141413]/75 hover:text-[#C84B31] hover:border-[#C84B31] inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                  <span>Clear</span>
                </button>
              </div>
            )}
          </div>

          {/* Centered Yellow Pill CTA: Get my Size (matching Frame 2) */}
          <div className="pt-1">
            <button
              type="button"
              disabled={!hasLoadedChart || isTurningPage}
              onClick={handleTriggerGetMySize}
              data-testid="get-my-size-cta"
              className="px-9 py-2.5 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] font-serif-editorial font-bold text-base tracking-tight shadow-[2.5px_2.5px_0px_#141413] enabled:hover:translate-y-[-1px] enabled:active:translate-y-[1px] disabled:opacity-35 disabled:shadow-none disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {isTurningPage ? 'Opening Report...' : 'Get my Size'}
            </button>
          </div>

          {/* Minimal Utility Links Tucked Cleanly Below */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#141413]/70">
            <button
              type="button"
              onClick={() =>
                setActiveUtilityDrawer((prev) =>
                  prev === 'paste_text' ? 'none' : 'paste_text'
                )
              }
              data-testid="util-link-paste-text"
              className={`underline underline-offset-4 hover:text-[#141413] cursor-pointer ${
                activeUtilityDrawer === 'paste_text'
                  ? 'font-bold text-[#C84B31]'
                  : ''
              }`}
            >
              Paste chart text
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setActiveUtilityDrawer((prev) =>
                  prev === 'try_sample' ? 'none' : 'try_sample'
                )
              }
              data-testid="util-link-try-sample"
              className={`underline underline-offset-4 hover:text-[#141413] cursor-pointer ${
                activeUtilityDrawer === 'try_sample'
                  ? 'font-bold text-[#C84B31]'
                  : ''
              }`}
            >
              Try sample ▾
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setActiveUtilityDrawer((prev) =>
                  prev === 'own_cloth' ? 'none' : 'own_cloth'
                )
              }
              data-testid="util-link-own-cloth"
              className={`underline underline-offset-4 hover:text-[#141413] cursor-pointer ${
                activeUtilityDrawer === 'own_cloth'
                  ? 'font-bold text-[#C84B31]'
                  : ''
              }`}
            >
              Check my own cloth
            </button>
          </div>
        </div>

        {/* Utility Link 1 Drawer: Paste chart text */}
        {activeUtilityDrawer === 'paste_text' && (
          <div
            className="bg-white border-[1.5px] border-[#141413] rounded-2xl p-3.5 space-y-2.5"
            data-testid="drawer-paste-chart-text"
          >
            <textarea
              rows={3}
              value={rawChartText}
              onChange={(e) => setRawChartText(e.target.value)}
              placeholder={
                fitMode === 'womens'
                  ? 'Paste kurti/top rows (e.g. S: 36 32 38 44 / M: 38 34 40 44)...'
                  : 'Paste size rows (e.g. S: 40 18 28 24 / M: 42 18.5 29 24.5)...'
              }
              aria-label="Paste size chart text"
              className="w-full border-[1.5px] border-[#141413] rounded-xl bg-[#FBF9F5] p-2.5 text-xs font-mono-tabular text-[#141413] placeholder:text-[#141413]/45 focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isParsingChart || !rawChartText.trim()}
                onClick={handleExtractTextChart}
                data-testid="extract-text-chart-btn"
                className="px-4 py-1.5 rounded-full bg-[#141413] text-[#FBF9F5] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Extract
              </button>
            </div>
          </div>
        )}

        {/* Utility Link 2 Drawer: Try sample ▾ (Mode-Specific Samples!) */}
        {activeUtilityDrawer === 'try_sample' && (
          <div
            className="bg-white border-[1.5px] border-[#141413] rounded-2xl p-3 space-y-2"
            data-testid="drawer-try-sample"
          >
            <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#141413]/70 font-bold">
              1-Tap Sample Size Charts (
              {fitMode === 'womens' ? "Women's" : "Men's / Unisex"})
            </span>

            {fitMode === 'womens' ? (
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplySamplePreset('straight_kurti');
                    setActiveUtilityDrawer('none');
                    setParseFeedback(null);
                  }}
                  data-testid="sample-btn-straight-kurti"
                  className="w-full py-2 px-3 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] hover:bg-[#F5C542] text-left flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-xs font-bold text-[#141413]">
                      Straight Cotton Kurti (Biba/W style)
                    </span>
                    <span className="block text-[10px] font-mono-tabular text-[#141413]/70">
                      Bust, Waist, Hip, Shoulder &amp; Length · XS–XXL
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#C84B31]">
                    Load →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onApplySamplePreset('everyday_top');
                    setActiveUtilityDrawer('none');
                    setParseFeedback(null);
                  }}
                  data-testid="sample-btn-everyday-top"
                  className="w-full py-2 px-3 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] hover:bg-[#F5C542] text-left flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-xs font-bold text-[#141413]">
                      Fitted Everyday Top
                    </span>
                    <span className="block text-[10px] font-mono-tabular text-[#141413]/70">
                      Tailored Bust &amp; Waist Block · XS–XL
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#C84B31]">
                    Load →
                  </span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplySamplePreset('oversized_tee');
                    setActiveUtilityDrawer('none');
                    setParseFeedback(null);
                  }}
                  data-testid="sample-btn-oversized-tee"
                  className="w-full py-2 px-3 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] hover:bg-[#F5C542] text-left flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-xs font-bold text-[#141413]">
                      Heavyweight Oversized Tee
                    </span>
                    <span className="block text-[10px] font-mono-tabular text-[#141413]/70">
                      Drop-Shoulder Boxy Block · XS–XXL
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#C84B31]">
                    Load →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onApplySamplePreset('slim_oxford');
                    setActiveUtilityDrawer('none');
                    setParseFeedback(null);
                  }}
                  data-testid="sample-btn-slim-oxford"
                  className="w-full py-2 px-3 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] hover:bg-[#F5C542] text-left flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-xs font-bold text-[#141413]">
                      Slim Oxford Shirt
                    </span>
                    <span className="block text-[10px] font-mono-tabular text-[#141413]/70">
                      Tailored Woven Collar &amp; Cuff · XS–XXL
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#C84B31]">
                    Load →
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Utility Link 3 Drawer: Check my own cloth */}
        {activeUtilityDrawer === 'own_cloth' && (
          <div
            className="bg-white border-[1.5px] border-[#141413] rounded-2xl p-3.5 space-y-3"
            data-testid="drawer-own-cloth"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#141413]">
                Measure 1 Garment to Check
              </span>
              <select
                aria-label="Tag size label"
                value={ownSizeLabel}
                onChange={(e) => setOwnSizeLabel(e.target.value as SizeLabel)}
                className="border-[1.5px] border-[#141413] rounded-lg bg-[#FBF9F5] px-2 py-1 text-xs font-mono-tabular font-bold"
              >
                {(['XS', 'S', 'M', 'L', 'XL', 'XXL'] as SizeLabel[]).map((s) => (
                  <option key={s} value={s}>
                    Tag: {s}
                  </option>
                ))}
              </select>
            </div>

            {fitMode === 'mens' && (
              <MeasurementGuideDiagram
                mode="garment"
                garmentType={garmentType}
                activeField={activeGuideField}
                compact
              />
            )}

            <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="scan-own-chest"
                  className="text-xs font-bold text-[#141413] inline-flex items-center gap-1"
                >
                  <span>
                    {fitMode === 'womens' ? 'Bust' : 'Chest'} ({unit})
                  </span>
                  <HelpCircle className="w-3 h-3 text-[#141413]/60" />
                </label>
                <div className="inline-flex border border-[#141413] rounded bg-white p-0.5 text-[10px] font-mono-tabular">
                  <button
                    type="button"
                    onClick={() => setOwnChestMode('half')}
                    className={`px-1.5 py-0.5 rounded-xs font-bold cursor-pointer ${
                      ownChestMode === 'half'
                        ? 'bg-[#141413] text-white'
                        : 'text-[#141413]/70'
                    }`}
                  >
                    Laid Flat
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnChestMode('full')}
                    className={`px-1.5 py-0.5 rounded-xs font-bold cursor-pointer ${
                      ownChestMode === 'full'
                        ? 'bg-[#141413] text-white'
                        : 'text-[#141413]/70'
                    }`}
                  >
                    Full Around
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <input
                  id="scan-own-chest"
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
                  }}
                  className="w-24 border-[1.5px] border-[#141413] rounded-lg bg-white px-2 py-1 text-xs font-mono-tabular font-bold"
                />
                <span className="text-[11px] font-mono-tabular font-semibold text-[#166534]">
                  = {formatMeasure(ownFullChestCm, unit)} full
                </span>
              </div>
            </div>

            {fitMode === 'womens' ? (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-waist"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Waist ({unit})
                  </label>
                  <input
                    id="scan-own-waist"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(
                      ownChestMode === 'half'
                        ? ownFullWaistCm / 2
                        : ownFullWaistCm,
                      unit
                    )}
                    onChange={(e) => {
                      const cm = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      setOwnFullWaistCm(
                        Math.round(
                          (ownChestMode === 'half' ? cm * 2 : cm) * 10
                        ) / 10
                      );
                    }}
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-hip"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Hip ({unit})
                  </label>
                  <input
                    id="scan-own-hip"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(
                      ownChestMode === 'half'
                        ? ownFullHipCm / 2
                        : ownFullHipCm,
                      unit
                    )}
                    onChange={(e) => {
                      const cm = convertUnitToCm(
                        Number(e.target.value) || 0,
                        unit
                      );
                      setOwnFullHipCm(
                        Math.round(
                          (ownChestMode === 'half' ? cm * 2 : cm) * 10
                        ) / 10
                      );
                    }}
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-w-length"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Length ({unit})
                  </label>
                  <input
                    id="scan-own-w-length"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownLengthCm, unit)}
                    onChange={(e) =>
                      setOwnLengthCm(
                        convertUnitToCm(Number(e.target.value) || 0, unit)
                      )
                    }
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-shoulder"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Shoulder ({unit})
                  </label>
                  <input
                    id="scan-own-shoulder"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownShoulderCm, unit)}
                    onFocus={() => setActiveGuideField('shoulder')}
                    onChange={(e) =>
                      setOwnShoulderCm(
                        convertUnitToCm(Number(e.target.value) || 0, unit)
                      )
                    }
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-length"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Length ({unit})
                  </label>
                  <input
                    id="scan-own-length"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownLengthCm, unit)}
                    onFocus={() => setActiveGuideField('length')}
                    onChange={(e) =>
                      setOwnLengthCm(
                        convertUnitToCm(Number(e.target.value) || 0, unit)
                      )
                    }
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
                <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                  <label
                    htmlFor="scan-own-sleeve"
                    className="block text-[10px] font-bold mb-1"
                  >
                    Sleeve ({unit})
                  </label>
                  <input
                    id="scan-own-sleeve"
                    type="number"
                    step="0.5"
                    value={convertCmToUnit(ownSleeveCm, unit)}
                    onFocus={() => setActiveGuideField('sleeve')}
                    onChange={(e) =>
                      setOwnSleeveCm(
                        convertUnitToCm(Number(e.target.value) || 0, unit)
                      )
                    }
                    className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleApplyOwnCloth}
              data-testid="apply-own-cloth-btn"
              className="w-full py-2 rounded-full bg-[#141413] text-[#FBF9F5] text-xs font-bold cursor-pointer"
            >
              Load My Garment Values ✓
            </button>
          </div>
        )}

        {parseFeedback && (
          <div
            className={`p-3 rounded-xl border-[1.5px] border-[#141413] text-xs flex items-center gap-2 ${
              parseFeedback.type === 'error'
                ? 'bg-[#FEF2F2] text-[#C84B31]'
                : 'bg-white text-[#141413]'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{parseFeedback.message}</span>
          </div>
        )}

        {/* ONCE A CHART IS EXTRACTED OR SAMPLE LOADED: Compact Progressive Disclosure */}
        {hasLoadedChart && (
          <div
            className="space-y-2.5 pt-3 border-t-[1.5px] border-[#141413]"
            data-testid="scan-extracted-controls"
          >
            {fitMode === 'womens' ? (
              /* WOMEN'S SELECTOR PILLS: [ Top | Straight Kurti | A-Line Kurti ] and [ Fitted | Regular | Relaxed ] */
              <div className="space-y-2">
                <div
                  className="grid grid-cols-3 p-0.5 bg-white border-[1.5px] border-[#141413] rounded-xl"
                  role="group"
                  aria-label="Women's Garment Type Selector"
                  data-testid="womens-garment-type-selector"
                >
                  {WOMEN_GARMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeWomenGarmentType(opt.id)}
                      data-testid={`womens-cut-${opt.id}`}
                      className={`py-1.5 px-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                        womenGarmentType === opt.id
                          ? 'bg-[#141413] text-[#FBF9F5]'
                          : 'text-[#141413] hover:bg-black/5'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div
                  className="grid grid-cols-3 p-0.5 bg-white border-[1.5px] border-[#141413] rounded-xl"
                  role="group"
                  aria-label="Women's Fit Style Selector"
                  data-testid="womens-fit-style-selector"
                >
                  {(['fitted', 'regular', 'relaxed'] as WomenFitStyle[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onChangeWomenFitStyle(st)}
                        data-testid={`womens-fit-style-${st}`}
                        className={`py-1.5 rounded-lg text-[11px] font-bold capitalize transition-all cursor-pointer ${
                          womenFitStyle === st
                            ? 'bg-[#141413] text-[#FBF9F5]'
                            : 'text-[#141413] hover:bg-black/5'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              /* MEN'S SELECTOR PILLS: [ T-Shirt | Shirt ] and [ Slim | Regular | Oversized ] */
              <div className="grid grid-cols-12 gap-2">
                <div
                  className="col-span-5 grid grid-cols-2 p-0.5 bg-white border-[1.5px] border-[#141413] rounded-xl"
                  role="group"
                  aria-label="Garment Type Selector"
                >
                  <button
                    type="button"
                    onClick={() => onChangeGarmentType('tshirt')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      garmentType === 'tshirt'
                        ? 'bg-[#141413] text-[#FBF9F5]'
                        : 'text-[#141413] hover:bg-black/5'
                    }`}
                  >
                    T-Shirt
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeGarmentType('shirt')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      garmentType === 'shirt'
                        ? 'bg-[#141413] text-[#FBF9F5]'
                        : 'text-[#141413] hover:bg-black/5'
                    }`}
                  >
                    Shirt
                  </button>
                </div>

                <div
                  className="col-span-7 grid grid-cols-3 p-0.5 bg-white border-[1.5px] border-[#141413] rounded-xl"
                  role="group"
                  aria-label="Fit Style Selector"
                >
                  {(['slim', 'regular', 'oversized'] as FitPreference[]).map(
                    (pref) => (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => onChangeTargetPreference(pref)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold capitalize transition-all cursor-pointer ${
                          targetPreference === pref
                            ? 'bg-[#141413] text-[#FBF9F5]'
                            : 'text-[#141413] hover:bg-black/5'
                        }`}
                      >
                        {pref}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Collapsed Accordion Links Underneath */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular font-semibold pt-0.5">
              <button
                type="button"
                onClick={() => setIsEditSizesOpen((prev) => !prev)}
                aria-expanded={isEditSizesOpen}
                data-testid="accordion-edit-sizes-btn"
                className="inline-flex items-center gap-1 text-[#141413]/75 hover:text-[#141413] underline underline-offset-4 cursor-pointer"
              >
                <span>
                  Edit extracted sizes ({garment.sizes.length} sizes)
                </span>
                {isEditSizesOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsFabricOpen((prev) => !prev)}
                aria-expanded={isFabricOpen}
                data-testid="accordion-fabric-btn"
                className="inline-flex items-center gap-1 text-[#141413]/75 hover:text-[#141413] underline underline-offset-4 cursor-pointer"
              >
                <span>Fabric: {FABRIC_LABELS[fabricOverride]}</span>
                {isFabricOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {isEditSizesOpen && (
              <div className="border-[1.5px] border-[#141413] rounded-xl bg-white p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-tabular uppercase text-[#141413]/70 font-bold">
                    Values in {unit.toUpperCase()}
                  </span>
                  <div className="inline-flex border border-[#141413] rounded bg-[#FBF9F5] p-0.5 text-[10px] font-mono-tabular">
                    <button
                      type="button"
                      onClick={() => setTableChestMode('half')}
                      className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                        tableChestMode === 'half'
                          ? 'bg-[#141413] text-white'
                          : 'text-[#141413]/70'
                      }`}
                    >
                      Laid Flat (Half)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTableChestMode('full')}
                      className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                        tableChestMode === 'full'
                          ? 'bg-[#141413] text-white'
                          : 'text-[#141413]/70'
                      }`}
                    >
                      Full Around
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  {fitMode === 'womens' ? (
                    <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                      <thead>
                        <tr className="border-b border-[#141413]/20 text-[10px] uppercase text-[#141413]/70">
                          <th className="py-1.5 px-1">Size</th>
                          <th className="py-1.5 px-1">
                            {tableChestMode === 'half' ? 'Half Bust' : 'Bust'}
                          </th>
                          <th className="py-1.5 px-1">
                            {tableChestMode === 'half' ? 'Half Waist' : 'Waist'}
                          </th>
                          <th className="py-1.5 px-1">
                            {tableChestMode === 'half' ? 'Half Hip' : 'Hip'}
                          </th>
                          <th className="py-1.5 px-1">Length</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#141413]/15">
                        {garment.sizes.map((row, idx) => {
                          const resolved = resolveWomenRowSpec(
                            row,
                            womenGarmentType
                          );
                          const div = tableChestMode === 'half' ? 2 : 1;
                          const bustVal = convertCmToUnit(
                            resolved.rawBustCm / div,
                            unit
                          );
                          const waistVal = convertCmToUnit(
                            resolved.rawWaistCm / div,
                            unit
                          );
                          const hipVal = convertCmToUnit(
                            resolved.rawHipCm / div,
                            unit
                          );
                          return (
                            <tr key={row.size}>
                              <td className="py-1 px-1 font-bold">
                                {row.size}
                              </td>
                              <td className="py-1 px-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} bust`}
                                  value={bustVal}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'bust_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-13 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} waist`}
                                  value={waistVal}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'waist_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-13 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} hip`}
                                  value={hipVal}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'hip_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-13 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} length`}
                                  value={convertCmToUnit(row.length_cm, unit)}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'length_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-13 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                      <thead>
                        <tr className="border-b border-[#141413]/20 text-[10px] uppercase text-[#141413]/70">
                          <th className="py-1.5 px-1.5">Size</th>
                          <th className="py-1.5 px-1.5">
                            {tableChestMode === 'half' ? 'Half Chest' : 'Chest'}
                          </th>
                          <th className="py-1.5 px-1.5">Shoulder</th>
                          <th className="py-1.5 px-1.5">Length</th>
                          <th className="py-1.5 px-1.5">Sleeve</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#141413]/15">
                        {garment.sizes.map((row, idx) => {
                          const chestVal =
                            tableChestMode === 'half'
                              ? convertCmToUnit(row.chest_cm / 2, unit)
                              : convertCmToUnit(row.chest_cm, unit);
                          return (
                            <tr key={row.size}>
                              <td className="py-1 px-1.5 font-bold">
                                {row.size}
                              </td>
                              <td className="py-1 px-1.5">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} chest`}
                                  value={chestVal}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'chest_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-14 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} shoulder`}
                                  value={convertCmToUnit(row.shoulder_cm, unit)}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'shoulder_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-14 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} length`}
                                  value={convertCmToUnit(row.length_cm, unit)}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'length_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-14 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <input
                                  type="number"
                                  step="0.5"
                                  aria-label={`${row.size} sleeve`}
                                  value={convertCmToUnit(row.sleeve_cm, unit)}
                                  onChange={(e) =>
                                    handleCellEdit(
                                      idx,
                                      'sleeve_cm',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-14 border border-[#141413]/50 rounded px-1 py-0.5 text-xs font-bold"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {isFabricOpen && (
              <div className="border-[1.5px] border-[#141413] rounded-xl bg-white p-2.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'standard', label: 'Cotton' },
                    { id: 'stretchy', label: 'Stretchy' },
                    { id: 'linen', label: 'Pure Linen' },
                  ] as { id: FabricOverride; label: string }[]
                ).map((fb) => (
                  <button
                    key={fb.id}
                    type="button"
                    onClick={() => onChangeFabricOverride(fb.id)}
                    className={`py-1.5 px-2 rounded-lg border-[1.5px] border-[#141413] text-xs font-bold transition-colors cursor-pointer ${
                      fabricOverride === fb.id
                        ? 'bg-[#F5C542] text-[#141413]'
                        : 'bg-[#FBF9F5] text-[#141413] hover:bg-black/5'
                    }`}
                  >
                    {fb.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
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
