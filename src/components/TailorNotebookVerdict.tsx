import React, { useEffect, useState } from 'react';
import {
  FitMode,
  FitPassport,
  FitPreference,
  FitStatusTone,
  GarmentFitAnalysis,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeStatusTag,
  WomenBodyProfile,
  WomenFitStyle,
  WomenGarmentType,
} from '../types/fit';
import {
  computeDisplayDifference,
  computeDisplayReachFormula,
  convertCmToUnit,
  formatMeasure,
  formatUnitValue,
} from '../engine/fitPhysics';
import { generateStylistVerdictCopy } from '../engine/stylistCopy';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Scissors,
} from 'lucide-react';

interface TailorNotebookVerdictProps {
  fitMode: FitMode;
  passport: FitPassport;
  womenProfile: WomenBodyProfile;
  isCalibrated: boolean;
  garment: GarmentSKU;
  womenGarmentType: WomenGarmentType;
  targetPreference: FitPreference;
  onChangeTargetPreference: (pref: FitPreference) => void;
  womenFitStyle: WomenFitStyle;
  onChangeWomenFitStyle: (style: WomenFitStyle) => void;
  selectedSize: SizeLabel;
  onSelectSize: (size: SizeLabel) => void;
  analysis: GarmentFitAnalysis;
  unit: MeasurementUnit;
  onEditChart: () => void;
  onStartNewCheck: () => void;
  onRenameGarmentTitle: (newTitle: string) => void;
  onOpenPassportCalibration: () => void;
  onSeeIn2D: () => void;
}

const TONE_HEX: Record<FitStatusTone, string> = {
  ideal: '#166534',
  warning: '#B45309',
  critical: '#C84B31',
};

const TONE_BG_TINT: Record<FitStatusTone, string> = {
  ideal: '#ECFDF3',
  warning: '#FEF3C7',
  critical: '#FEF2F2',
};

const TONE_VERDICT_TEXT: Record<FitStatusTone, string> = {
  ideal: 'Ideal',
  warning: 'Borderline',
  critical: 'Off-Spec',
};

const STATUS_TAG_TONE: Record<SizeStatusTag, FitStatusTone> = {
  'Best Pick': 'ideal',
  'Alt Look': 'warning',
  Snug: 'warning',
  Loose: 'warning',
  'Too Tight': 'critical',
  'Too Small': 'critical',
  'Too Huge': 'critical',
};

export const TailorNotebookVerdict: React.FC<TailorNotebookVerdictProps> = ({
  fitMode,
  passport,
  womenProfile,
  isCalibrated,
  garment,
  womenGarmentType,
  targetPreference,
  onChangeTargetPreference,
  womenFitStyle,
  onChangeWomenFitStyle,
  selectedSize,
  onSelectSize,
  analysis,
  unit,
  onEditChart,
  onStartNewCheck,
  onRenameGarmentTitle,
  onOpenPassportCalibration,
  onSeeIn2D,
}) => {
  const [isMathExpanded, setIsMathExpanded] = useState<boolean>(false);
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [draftTitle, setDraftTitle] = useState<string>(garment.title);

  useEffect(() => {
    setDraftTitle(garment.title);
  }, [garment.title]);

  const commitTitleRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== garment.title) {
      onRenameGarmentTitle(trimmed);
    } else {
      setDraftTitle(garment.title);
    }
    setIsEditingTitle(false);
  };

  const activeVerdict =
    analysis.verdicts_by_size[selectedSize] ?? analysis.recommended_verdict;
  const isRecommendedSelected = selectedSize === analysis.recommended_size;

  const badgeTone = STATUS_TAG_TONE[activeVerdict.size_status_tag];
  const heroColor = TONE_HEX[badgeTone];
  const heroBgTint = TONE_BG_TINT[badgeTone];

  // Dynamic "Honest Stylist" Verdict Copy (Men's vs Women's)
  const mensCopy = generateStylistVerdictCopy(
    activeVerdict,
    analysis,
    garment.category
  );

  const heroActionHeading =
    fitMode === 'womens' && activeVerdict.women_hero_heading
      ? activeVerdict.women_hero_heading
      : mensCopy.heroActionHeading;

  const stylistNote =
    fitMode === 'womens' && activeVerdict.women_stylist_note
      ? activeVerdict.women_stylist_note
      : mensCopy.stylistNote;

  // Direct, rounding-drift-free display arithmetic for Inspect Exact Tailor Math
  const isEstProfile =
    fitMode === 'womens'
      ? !isCalibrated || womenProfile.tier !== 'tier2'
      : !isCalibrated || passport.tier === 1;
  const isLinen = garment.fabric_profile === 'linen-shrink';
  const userChestEffective =
    passport.chest_cm + (passport.return_offset_cm ?? 0);

  const chestMath = computeDisplayDifference(
    activeVerdict.effective_chest_cm,
    userChestEffective,
    unit
  );

  const shoulderMath = computeDisplayDifference(
    activeVerdict.spec.shoulder_cm,
    passport.shoulder_cm,
    unit
  );
  const shoulderPerSideDisplay =
    Math.round((shoulderMath.diffDisplay / 2) * 10) / 10;

  const reachFormula = computeDisplayReachFormula(
    activeVerdict.spec.shoulder_cm,
    activeVerdict.spec.sleeve_cm,
    unit
  );
  const bodyReachDisplay = convertCmToUnit(
    activeVerdict.user_target_reach_cm,
    unit
  );
  const reachDiffDisplay =
    Math.round((reachFormula.totalDisplay - bodyReachDisplay) * 10) / 10;

  const lengthMath = computeDisplayDifference(
    activeVerdict.effective_length_cm,
    activeVerdict.target_length_mid_est_cm,
    unit
  );
  const targetLenMinText = formatMeasure(
    activeVerdict.target_length_range_est_cm[0],
    unit,
    { includeUnit: false }
  );
  const targetLenMaxText = formatMeasure(
    activeVerdict.target_length_range_est_cm[1],
    unit
  );

  // Women's Exact Tailor Math display differences
  const wDetail = activeVerdict.women_detail;
  const wBustMath = wDetail
    ? computeDisplayDifference(wDetail.effectiveBustCm, womenProfile.bustCm, unit)
    : null;
  const wWaistMath = wDetail
    ? computeDisplayDifference(
        wDetail.effectiveWaistCm,
        womenProfile.waistCm,
        unit
      )
    : null;
  const wHipMath = wDetail
    ? computeDisplayDifference(wDetail.effectiveHipCm, womenProfile.hipCm, unit)
    : null;

  const womenCutLabel =
    womenGarmentType === 'straight_kurti'
      ? 'STRAIGHT KURTI'
      : womenGarmentType === 'aline_kurti'
      ? 'A-LINE KURTI'
      : 'TOP';

  return (
    <section
      aria-label="Tailor's Notebook Fit Verdict"
      className="relative bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-[24px] shadow-[4px_4px_0px_#141413] overflow-hidden flex flex-col animate-tailor-page-open"
      data-testid="tailor-notebook-verdict"
    >
      {/* Swinging Tailor Dossier Front Cover Leaf (Unfolds open from left binding spine on mount) */}
      <div
        className="absolute inset-0 z-30 pointer-events-none rounded-[24px] bg-[#EFE9DC] border-r-[2px] border-[#141413] flex flex-col items-center justify-center animate-tailor-cover-leaf"
        aria-hidden="true"
      >
        <div className="w-16 h-16 rounded-full border-[2px] border-[#C84B31] flex items-center justify-center -rotate-12">
          <span className="font-serif-editorial text-xl font-bold text-[#C84B31]">
            {selectedSize}
          </span>
        </div>
        <span className="mt-2 font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#141413]/70 font-bold">
          TAILOR DOSSIER · OPENING
        </span>
      </div>

      {/* Left Book-Spine Binding Shadow */}
      <div
        className="absolute top-0 bottom-0 left-0 w-2.5 bg-gradient-to-r from-[#141413]/14 to-transparent pointer-events-none z-20"
        aria-hidden="true"
      />
      {/* TOP BAR: ← Edit Chart | Editable Garment Title | + New */}
      <div className="px-3.5 py-2.5 bg-[#FBF9F5] border-b-[1.5px] border-[#141413] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onEditChart}
          data-testid="verdict-edit-chart-btn"
          className="px-2.5 py-1 rounded-full bg-white text-[#141413] border-[1.5px] border-[#141413] text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#F3EFE6] transition-colors shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" strokeWidth={2.3} />
          <span>Edit Chart</span>
        </button>

        {/* Inline Editable Garment Title */}
        <div className="min-w-0 flex-1 flex items-center justify-center">
          {isEditingTitle ? (
            <div className="flex items-center gap-1 w-full max-w-[220px]">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitleRename();
                  if (e.key === 'Escape') {
                    setDraftTitle(garment.title);
                    setIsEditingTitle(false);
                  }
                }}
                autoFocus
                aria-label="Garment title"
                data-testid="verdict-title-input"
                className="w-full px-2 py-0.5 text-xs font-serif-editorial font-bold text-[#141413] bg-white border-[1.5px] border-[#141413] rounded focus:outline-none text-center"
              />
              <button
                type="button"
                onClick={commitTitleRename}
                aria-label="Save garment title"
                className="p-1 rounded bg-[#F5C542] border border-[#141413] text-[#141413] shrink-0 cursor-pointer"
              >
                <Check className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditingTitle(true)}
              title="Click to rename garment"
              data-testid="verdict-editable-title-btn"
              className="group inline-flex items-center gap-1.5 max-w-full px-2 py-0.5 rounded hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-serif-editorial font-bold text-[#141413] truncate">
                {garment.title}
              </span>
              <Pencil className="w-3 h-3 text-[#6B665E] group-hover:text-[#141413] shrink-0" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onStartNewCheck}
          data-testid="verdict-new-check-btn"
          className="px-2.5 py-1 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] text-[11px] font-bold inline-flex items-center gap-1 shadow-[1.5px_1.5px_0px_#141413] hover:translate-y-[-0.5px] transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-3 h-3" strokeWidth={2.5} />
          <span>New</span>
        </button>
      </div>

      {/* NOTEBOOK RULED SHEET WITH CONTINUOUS VERTICAL RED MARGIN LINE (#C84B31) */}
      <div className="relative flex-1 bg-[#FBF9F5]">
        {/* Continuous vertical tailor red margin line running down the notebook */}
        <div
          className="absolute top-0 bottom-0 left-[54px] sm:left-[68px] w-[1.5px] bg-[#C84B31] pointer-events-none z-10"
          aria-hidden="true"
          data-testid="notebook-red-margin-line"
        />

        {/* SECTION 1: TOP NOTEBOOK HEADER ROW (Double-Circled Stamp in Left Margin + BUY SIZE in Right Column) */}
        <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[68px_1fr] border-b-[1.5px] border-[#141413]">
          {/* Left Margin Cell: Hand-Drawn Double-Circled Size Stamp (Frame 3) */}
          <div className="py-2.5 sm:py-3.5 flex items-center justify-center select-none">
            <div
              className="relative w-11 h-11 sm:w-13 sm:h-13 flex items-center justify-center"
              data-testid="notebook-margin-size-stamp"
            >
              <svg
                viewBox="0 0 60 60"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <circle
                  cx="30"
                  cy="30"
                  r="25"
                  fill="#FFFFFF"
                  stroke="#141413"
                  strokeWidth="1.6"
                />
                <circle
                  cx="30"
                  cy="30"
                  r="21.5"
                  fill="none"
                  stroke="#141413"
                  strokeWidth="1.1"
                />
                <text
                  x="30"
                  y="35"
                  textAnchor="middle"
                  transform="rotate(-22 30 30)"
                  fill="none"
                  stroke="#C84B31"
                  strokeWidth="1.35"
                  fontFamily="ui-serif, Georgia, serif"
                  fontWeight="700"
                  fontSize={selectedSize.length >= 3 ? '14' : '17'}
                  letterSpacing="0.5"
                >
                  {selectedSize}
                </text>
              </svg>
            </div>
          </div>

          {/* Right of Red Margin: Bold Hero Recommendation + Fit Status Badge */}
          <div className="pl-3 pr-3.5 py-2.5 sm:py-3.5 flex flex-col justify-center">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#6B665E] font-bold">
                TAILOR VERDICT ·{' '}
                {fitMode === 'womens'
                  ? womenCutLabel
                  : garment.category === 'shirt'
                  ? 'SHIRT'
                  : 'T-SHIRT'}
              </span>
              <span
                className="px-2 py-0.5 text-[9.5px] sm:text-[10px] font-mono-tabular uppercase tracking-widest font-bold border-[1.5px] rounded-full"
                style={{
                  color: heroColor,
                  borderColor: heroColor,
                  backgroundColor: heroBgTint,
                }}
                data-testid="hero-qualitative-tier-badge"
              >
                {activeVerdict.qualitative_tier_badge}
              </span>
            </div>

            <h2
              className="mt-0.5 text-2xl sm:text-3xl font-serif-editorial font-bold tracking-tight text-[#141413] leading-tight"
              data-testid="verdict-hero-heading"
            >
              {heroActionHeading}
            </h2>

            {analysis.bestSize === null ? (
              <p
                className="text-[11px] text-[#C84B31] font-semibold mt-1"
                data-testid="verdict-closest-fallback-banner"
              >
                Inspecting{' '}
                <button
                  type="button"
                  onClick={() => onSelectSize(analysis.recommended_size)}
                  className="font-bold underline underline-offset-2 cursor-pointer"
                >
                  Size {analysis.recommended_size}
                </button>{' '}
                —{' '}
                <span>
                  {analysis.recommended_verdict.closest_fallback_label ??
                    'Closest (Still Too Tight)'}
                </span>
              </p>
            ) : (
              !isRecommendedSelected && (
                <p className="text-[11px] text-[#6B665E] mt-1">
                  #1 pick for{' '}
                  <strong className="text-[#141413]">
                    {fitMode === 'womens' ? womenFitStyle : targetPreference}
                  </strong>
                  :{' '}
                  <button
                    type="button"
                    onClick={() => onSelectSize(analysis.recommended_size)}
                    className="font-bold text-[#166534] underline underline-offset-2 cursor-pointer"
                  >
                    Size {analysis.recommended_size} (Best Pick)
                  </button>
                </p>
              )
            )}
          </div>
        </div>

        {/* SECTION 2: TAPPABLE XS–XXL SIZE PILLS + FIT STYLE SWITCHER */}
        <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[68px_1fr] border-b-[1.5px] border-[#141413]/20">
          <div className="py-2.5 flex flex-col items-center justify-start pt-3 text-[9px] font-mono-tabular uppercase tracking-widest text-[#C84B31] font-bold select-none">
            <span>SIZE</span>
          </div>

          <div className="pl-3 pr-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#6B665E] font-bold">
                DESIRED DRAPE
              </span>
              {fitMode === 'womens' ? (
                <div
                  className="inline-flex rounded-full border-[1.5px] border-[#141413] bg-white p-0.5"
                  role="group"
                  aria-label="Women's Desired Fit Style"
                >
                  {(['fitted', 'regular', 'relaxed'] as WomenFitStyle[]).map(
                    (st) => {
                      const active = womenFitStyle === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onChangeWomenFitStyle(st)}
                          data-testid={`verdict-women-fit-${st}`}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F5C542] text-[#141413] border border-[#141413]'
                              : 'text-[#6B665E] hover:text-[#141413]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    }
                  )}
                </div>
              ) : (
                <div
                  className="inline-flex rounded-full border-[1.5px] border-[#141413] bg-white p-0.5"
                  role="group"
                  aria-label="Desired Fit Preference"
                >
                  {(['slim', 'regular', 'oversized'] as FitPreference[]).map(
                    (pref) => {
                      const active = targetPreference === pref;
                      return (
                        <button
                          key={pref}
                          type="button"
                          onClick={() => onChangeTargetPreference(pref)}
                          data-testid={`verdict-fit-pref-${pref}`}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F5C542] text-[#141413] border border-[#141413]'
                              : 'text-[#6B665E] hover:text-[#141413]'
                          }`}
                        >
                          {pref}
                        </button>
                      );
                    }
                  )}
                </div>
              )}
            </div>

            {/* Tappable XS–XXL Size Pills */}
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
              {garment.sizes.map((sz) => {
                const v = analysis.verdicts_by_size[sz.size];
                const isSelected = sz.size === selectedSize;
                const isBest =
                  analysis.bestSize !== null && sz.size === analysis.bestSize;
                const isClosestFallback =
                  analysis.bestSize === null &&
                  sz.size === analysis.recommended_size;
                const tagTone = STATUS_TAG_TONE[v.size_status_tag];
                const toneColor = TONE_HEX[tagTone];

                return (
                  <button
                    key={sz.size}
                    type="button"
                    onClick={() => onSelectSize(sz.size)}
                    aria-label={`Select Size ${sz.size}, ${v.size_status_tag}${
                      isClosestFallback && v.closest_fallback_label
                        ? ` (${v.closest_fallback_label})`
                        : ''
                    }`}
                    data-testid={`verdict-size-pill-${sz.size}`}
                    className={`py-1.5 px-0.5 rounded-xl border-[1.5px] text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#141413] bg-[#141413] text-white shadow-[2px_2px_0px_#C84B31]'
                        : isBest
                        ? 'border-[#166534] bg-[#ECFDF3] text-[#141413]'
                        : isClosestFallback
                        ? 'border-dashed border-[#C84B31] bg-[#FEF2F2] text-[#141413]'
                        : 'border-[#141413]/30 bg-white text-[#141413] hover:border-[#141413]'
                    }`}
                  >
                    <span className="block text-xs font-bold font-mono-tabular">
                      {sz.size}
                    </span>
                    <span
                      className="block text-[8px] sm:text-[9px] tracking-tighter mt-0.5 font-semibold leading-tight whitespace-nowrap"
                      style={{ color: isSelected ? '#F5C542' : toneColor }}
                    >
                      {v.size_status_tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION 3: CONCISE 2-SENTENCE STYLIST NOTE + SPLIT-SIZE ADVICE CALLOUT + QUIET TIER 2 CALIBRATION NUDGE */}
        <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[68px_1fr] border-b-[1.5px] border-[#141413]/20">
          <div className="py-2.5 flex flex-col items-center justify-start pt-3 text-[9px] font-mono-tabular uppercase tracking-widest text-[#C84B31] font-bold select-none">
            <span>NOTE</span>
          </div>

          <div className="pl-3 pr-3.5 py-2.5 space-y-2">
            <p
              className="text-xs sm:text-[13px] leading-snug sm:leading-relaxed text-[#141413] font-medium"
              data-testid="drape-stylist-note"
            >
              {stylistNote}
            </p>

            {/* Split-Size & Tailor Verdict Callout Box (Triggered in Women's mode when Bust size and Hip size disagree) */}
            {fitMode === 'womens' && analysis.splitSizeAdvice && (
              <div
                data-testid="split-size-advice-callout"
                className="p-2.5 rounded-xl border-[1.5px] border-[#141413] bg-[#FEF3C7] text-[#141413] space-y-1 shadow-[2px_2px_0px_#141413]"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider font-bold text-[#C84B31]">
                  <Scissors className="w-3.5 h-3.5 shrink-0" />
                  <span>SPLIT-FRAME TAILOR VERDICT</span>
                </div>
                <p className="text-[11.5px] leading-snug font-semibold text-[#141413]">
                  {analysis.splitSizeAdvice}
                </p>
              </div>
            )}

            {/* Quiet 1-line Tier 2 calibration nudge ONLY if on Sample or Tier 1 */}
            {isEstProfile && (
              <div
                className="text-[10.5px] text-[#6B665E] flex items-center justify-between gap-2 pt-1 border-t border-dashed border-[#141413]/20"
                data-testid="tier2-calibration-nudge"
              >
                <span>
                  Using estimated body dimensions. Want ±0.5 cm precision?
                </span>
                <button
                  type="button"
                  onClick={onOpenPassportCalibration}
                  className="font-bold text-[#C84B31] underline underline-offset-2 shrink-0 cursor-pointer"
                >
                  {fitMode === 'womens'
                    ? 'Calibrate Tape / Kurti →'
                    : 'Calibrate 1 Shirt →'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* SECTION 4: 3 HIGH-CONTRAST ANATOMICAL FIT METERS + EXPANDABLE EXACT TAILOR MATH */}
        <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[68px_1fr]">
          <div className="py-2.5 flex flex-col items-center justify-start pt-3 text-[9px] font-mono-tabular uppercase tracking-widest text-[#C84B31] font-bold select-none">
            <span>ZONES</span>
          </div>

          <div className="pl-3 pr-3.5 py-2.5 space-y-2.5">
            {/* 3 High-Contrast Anatomical Fit Meters */}
            <div className="space-y-2 bg-white border-[1.5px] border-[#141413] rounded-2xl p-2.5 sm:p-3">
              <div className="flex items-center justify-between text-[9px] font-mono-tabular uppercase tracking-widest text-[#6B665E] font-bold pb-1 border-b border-[#141413]/15">
                <span>
                  {fitMode === 'womens'
                    ? "Women's 3-Zone Fit Meters"
                    : 'Anatomical Fit Meters'}
                </span>
                <span>Tight · Ideal · Loose</span>
              </div>

              {activeVerdict.meters.map((meter) => {
                const dotColor = TONE_HEX[meter.tone];
                return (
                  <div key={meter.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-bold text-[#141413]">
                        {meter.title}
                      </span>
                      <span
                        className="text-[10.5px] sm:text-[11px] font-bold"
                        style={{ color: dotColor }}
                      >
                        {meter.short_human_label}
                      </span>
                    </div>

                    <div className="relative h-2 w-full bg-[#F3EFE6] border border-[#141413]/40 rounded-full">
                      <div
                        className="absolute top-0 bottom-0 left-[35%] right-[35%] bg-[#141413]/12"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border-[1.5px] border-[#141413] shadow-xs transition-all duration-150"
                        style={{
                          left: `${meter.position_pct}%`,
                          backgroundColor: dotColor,
                        }}
                      />
                    </div>

                    <div className="flex justify-between text-[8px] font-mono-tabular uppercase tracking-widest text-[#6B665E]">
                      <span>Tight / Short</span>
                      <span>
                        Ideal{' '}
                        {fitMode === 'womens'
                          ? womenFitStyle
                          : targetPreference}
                      </span>
                      <span>Loose / Long</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Expandable Inspect Exact Tailor Math ▾ */}
            <div>
              <button
                type="button"
                onClick={() => setIsMathExpanded((prev) => !prev)}
                aria-expanded={isMathExpanded}
                data-testid="toggle-exact-tailor-math-btn"
                className="w-full py-2 px-3 rounded-xl border-[1.5px] border-[#141413] bg-white hover:bg-[#F3EFE6] text-[11px] font-mono-tabular font-bold uppercase tracking-widest text-[#141413] flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Inspect Exact Tailor Math</span>
                {isMathExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#C84B31]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#C84B31]" />
                )}
              </button>

              {isMathExpanded && (
                <div
                  className="mt-2 border-[1.5px] border-[#141413] rounded-xl bg-white overflow-hidden"
                  data-testid="exact-tailor-math-drawer"
                >
                  {fitMode === 'womens' &&
                  wDetail &&
                  wBustMath &&
                  wWaistMath &&
                  wHipMath ? (
                    <>
                      <table className="w-full table-fixed text-left border-collapse text-[10px] sm:text-[11px]">
                        <thead>
                          <tr className="bg-[#F3EFE6] border-b border-[#141413]/25 text-[9px] uppercase tracking-wider text-[#6B665E]">
                            <th className="py-2 px-2 font-bold w-[22%]">
                              Zone
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[22%]">
                              Your Body
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[18%]">
                              Size {selectedSize}
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[18%]">
                              Ease
                            </th>
                            <th className="py-2 px-2 font-bold text-right w-[20%]">
                              Verdict
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#141413]/15 font-mono-tabular">
                          {/* Row 1: Bust */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413]">
                              Bust
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                Full around
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E]">
                              {wBustMath.bodyText}
                              {isEstProfile && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-[#141413]">
                              {wBustMath.garmentText}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413]">
                              {wBustMath.diffText}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold"
                              style={{ color: TONE_HEX[wDetail.bustTone] }}
                            >
                              {TONE_VERDICT_TEXT[wDetail.bustTone]}
                            </td>
                          </tr>

                          {/* Row 2: Waist */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413]">
                              Waist
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                Natural taper
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E]">
                              {wWaistMath.bodyText}
                              {isEstProfile && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-[#141413]">
                              {wWaistMath.garmentText}
                              {wDetail.waistEstimated && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413]">
                              {wWaistMath.diffText}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold"
                              style={{ color: TONE_HEX[wDetail.waistTone] }}
                            >
                              {TONE_VERDICT_TEXT[wDetail.waistTone]}
                            </td>
                          </tr>

                          {/* Row 3: Hip / Slit */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413]">
                              Hip / Slit
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                {wDetail.hipNonBlocking
                                  ? 'Flared / Free'
                                  : 'Side-slit zone'}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E]">
                              {wHipMath.bodyText}
                              {isEstProfile && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-[#141413]">
                              {wDetail.hipNonBlocking
                                ? 'Flared'
                                : wHipMath.garmentText}
                              {!wDetail.hipNonBlocking &&
                                wDetail.hipEstimated && (
                                  <span className="block text-[9px] font-sans text-[#C84B31]">
                                    (Est.)
                                  </span>
                                )}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413]">
                              {wDetail.hipNonBlocking
                                ? 'Non-blocking'
                                : wHipMath.diffText}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold"
                              style={{ color: TONE_HEX[wDetail.hipTone] }}
                            >
                              {wDetail.hipNonBlocking
                                ? 'Free Sweep'
                                : TONE_VERDICT_TEXT[wDetail.hipTone]}
                            </td>
                          </tr>

                          {/* Row 4: Length & Hem */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413]">
                              Length
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                Height ratio
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E]">
                              {womenProfile.heightCm} cm
                              <span className="block text-[9px] font-sans text-[#6B665E]">
                                frame
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#141413]">
                              {formatMeasure(wDetail.effectiveLengthCm, unit)}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413]">
                              {Math.round(wDetail.hemRatio * 100)}% ht
                            </td>
                            <td className="py-2 px-2 text-right font-sans font-bold text-[#166534]">
                              {wDetail.hemLanding}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="px-3 py-2 bg-[#F3EFE6] border-t border-[#141413]/20 text-[10px] text-[#6B665E] leading-relaxed">
                        <strong className="text-[#141413]">
                          Cut-Aware Rule:
                        </strong>{' '}
                        {womenGarmentType === 'straight_kurti'
                          ? 'Straight Kurtis enforce ease across Bust, Waist, and Hip/Slit opening so side slits never pull.'
                          : womenGarmentType === 'aline_kurti'
                          ? 'A-Line Kurtis fit by Bust & Shoulder while the flared skirt sweeps freely over hips.'
                          : 'Tops fit by Bust & Waist and evaluate hem landing against your height.'}
                      </div>
                    </>
                  ) : (
                    <>
                      <table className="w-full table-fixed text-left border-collapse text-[10px] sm:text-[11px]">
                        <thead>
                          <tr className="bg-[#F3EFE6] border-b border-[#141413]/25 text-[9px] uppercase tracking-wider text-[#6B665E]">
                            <th className="py-2 px-2 font-bold w-[22%]">
                              Zone
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[22%]">
                              Your Body
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[18%]">
                              Size {selectedSize}
                            </th>
                            <th className="py-2 px-1.5 font-bold w-[18%]">
                              Diff
                            </th>
                            <th className="py-2 px-2 font-bold text-right w-[20%]">
                              Verdict
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#141413]/15 font-mono-tabular">
                          {/* Row 1: Chest */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413] break-words">
                              Chest
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                {garment.category === 'shirt'
                                  ? 'Woven ease'
                                  : 'Knit ease'}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E] break-words">
                              {chestMath.bodyText}
                              {isEstProfile && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-[#141413] break-words">
                              {chestMath.garmentText}
                              {isLinen && (
                                <span className="block text-[9px] font-sans text-[#6B665E]">
                                  post-wash
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413] break-words">
                              {chestMath.diffText}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold break-words"
                              style={{
                                color:
                                  TONE_HEX[activeVerdict.callouts[0].tone],
                              }}
                            >
                              {
                                TONE_VERDICT_TEXT[
                                  activeVerdict.callouts[0].tone
                                ]
                              }
                            </td>
                          </tr>

                          {/* Row 2: Shoulder */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413] break-words">
                              Shoulder
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                Seam-to-seam
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E] break-words">
                              {shoulderMath.bodyText}
                              {isEstProfile && (
                                <span className="block text-[9px] font-sans text-[#C84B31]">
                                  (Est.)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-[#141413] break-words">
                              {shoulderMath.garmentText}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413] break-words">
                              {shoulderMath.diffText}
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                (
                                {formatUnitValue(
                                  shoulderPerSideDisplay,
                                  unit,
                                  {
                                    signed: true,
                                  }
                                )}
                                /side)
                              </span>
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold break-words"
                              style={{
                                color:
                                  TONE_HEX[activeVerdict.callouts[1].tone],
                              }}
                            >
                              {
                                TONE_VERDICT_TEXT[
                                  activeVerdict.callouts[1].tone
                                ]
                              }
                            </td>
                          </tr>

                          {/* Row 3: Sleeve Reach */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413] break-words">
                              Reach
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                {garment.category === 'shirt'
                                  ? 'CB to wrist'
                                  : 'CB to bicep'}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E] break-words">
                              {formatUnitValue(bodyReachDisplay, unit)}
                              <span className="block text-[9px] font-sans text-[#C84B31]">
                                (Est.)
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#141413] break-words">
                              {reachFormula.totalText}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413] break-words">
                              {formatUnitValue(reachDiffDisplay, unit, {
                                signed: true,
                              })}
                              {garment.category === 'tshirt' && (
                                <span className="block text-[9px] font-sans font-normal text-[#6B665E]">
                                  {Math.round(
                                    activeVerdict.upper_arm_coverage_ratio * 100
                                  )}
                                  % arm
                                </span>
                              )}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold break-words"
                              style={{
                                color:
                                  TONE_HEX[activeVerdict.callouts[2].tone],
                              }}
                            >
                              {
                                TONE_VERDICT_TEXT[
                                  activeVerdict.callouts[2].tone
                                ]
                              }
                            </td>
                          </tr>

                          {/* Row 4: Garment Length */}
                          <tr>
                            <td className="py-2 px-2 font-sans font-bold text-[#141413] break-words">
                              Length
                              <span className="block text-[9px] font-normal text-[#6B665E]">
                                HPS to hem
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#6B665E] break-words">
                              {lengthMath.bodyText}{' '}
                              <span className="font-sans text-[9px] text-[#C84B31]">
                                (Est.)
                              </span>
                              <span className="block text-[8px] font-sans text-[#6B665E]">
                                {targetLenMinText}–{targetLenMaxText}
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-[#141413] break-words">
                              {lengthMath.garmentText}
                              {isLinen && (
                                <span className="block text-[9px] font-sans text-[#6B665E]">
                                  post-wash
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 font-bold text-[#141413] break-words">
                              {lengthMath.diffText}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-sans font-bold break-words"
                              style={{
                                color:
                                  TONE_HEX[activeVerdict.callouts[3].tone],
                              }}
                            >
                              {activeVerdict.rendered_hem_landing}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div
                        className="px-3 py-2 bg-[#F3EFE6] border-t border-[#141413]/20 text-[10px] text-[#6B665E] leading-relaxed"
                        data-testid="tailor-math-reach-footnote"
                      >
                        <strong className="text-[#141413]">
                          Drop-Shoulder Reach:
                        </strong>{' '}
                        Half shoulder + sleeve (
                        <span className="font-mono-tabular font-bold text-[#141413]">
                          {reachFormula.halfShoulderText} +{' '}
                          {reachFormula.sleeveText} = {reachFormula.totalText}
                        </span>
                        ).
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE BOTTOM FOOTER (< 900px): Single Full-Width Yellow Pill CTA */}
      <div
        className="min-[900px]:hidden px-4 py-3.5 bg-[#FBF9F5] border-t-[1.5px] border-[#141413]"
        data-testid="mobile-verdict-blueprint-footer"
      >
        <button
          type="button"
          onClick={onSeeIn2D}
          data-testid="verdict-inspect-blueprint-btn"
          className="w-full py-2.5 px-4 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] font-serif-editorial font-bold text-sm shadow-[2px_2px_0px_#141413] active:translate-y-[1px] transition-all cursor-pointer text-center"
        >
          Inspect Blueprint (Front · Side · Back)
        </button>
      </div>
    </section>
  );
};
