import React, { useState } from 'react';
import {
  ClothDesignLook,
  FitPassport,
  FitPreference,
  FitStatusTone,
  GarmentFitAnalysis,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeStatusTag,
} from '../types/fit';
import {
  computeDisplayDifference,
  computeDisplayReachFormula,
  convertCmToUnit,
  formatMeasure,
  formatUnitValue,
} from '../engine/fitPhysics';
import { generateStylistVerdictCopy } from '../engine/stylistCopy';
import { DrapeBlueprint } from './DrapeBlueprint';
import { Drape3DViewer } from './Drape3DViewer';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FitVerdictPanelProps {
  passport: FitPassport;
  garment: GarmentSKU;
  targetPreference: FitPreference;
  selectedSize: SizeLabel;
  onSelectSize: (size: SizeLabel) => void;
  analysis: GarmentFitAnalysis;
  unit: MeasurementUnit;
  clothLook: ClothDesignLook;
  onChangeClothLook: (look: ClothDesignLook) => void;
}

const TONE_HEX: Record<FitStatusTone, string> = {
  ideal: '#166534',
  warning: '#B45309',
  critical: '#B91C1C',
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

export const FitVerdictPanel: React.FC<FitVerdictPanelProps> = ({
  passport,
  garment,
  targetPreference,
  selectedSize,
  onSelectSize,
  analysis,
  unit,
  clothLook,
  onChangeClothLook,
}) => {
  const [isMathExpanded, setIsMathExpanded] = useState<boolean>(false);

  const activeVerdict =
    analysis.verdicts_by_size[selectedSize] ?? analysis.recommended_verdict;
  const isRecommendedSelected = selectedSize === analysis.recommended_size;

  const badgeTone = STATUS_TAG_TONE[activeVerdict.size_status_tag];
  const heroColor = TONE_HEX[badgeTone];
  const heroBgTint = TONE_BG_TINT[badgeTone];

  // Dynamic "Honest Stylist" Verdict Copy
  const { heroActionHeading, stylistNote } = generateStylistVerdictCopy(
    activeVerdict,
    analysis,
    garment.category
  );

  // Direct, rounding-drift-free display arithmetic for Inspect Exact Tailor Math
  const isEstProfile = passport.tier === 1;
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

  return (
    <section
      aria-label="The 3-Second Fit Verdict"
      className="border border-[#E7E3DC] bg-white p-5 sm:p-6 space-y-6"
      data-testid="fit-verdict-panel"
    >
      {/* LAYER 1: ALWAYS VISIBLE 3-SECOND SCAN (ZERO UN-EVIDENCED % NUMBERS) */}

      {/* 1. Bold Hero Recommendation + Honest Stylist Note */}
      <div className="border-b border-[#E7E3DC] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold">
            3-SECOND FIT VERDICT · {garment.title.toUpperCase()}
          </span>
          <span
            className="px-2.5 py-0.5 text-[11px] font-mono-tabular uppercase tracking-widest font-bold border"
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

        <div className="mt-2.5">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
            {heroActionHeading}
          </h2>
        </div>

        {/* Crisp 2-3 Sentence DRAPE Stylist Note */}
        <p
          className="mt-2.5 text-xs sm:text-[13px] leading-relaxed text-[#141413] bg-[#FAF9F6] border-l-2 border-[#7C4D34] pl-3 py-1.5"
          data-testid="drape-stylist-note"
        >
          {stylistNote}
        </p>

        {!isRecommendedSelected && (
          <p className="text-xs text-[#6B665E] mt-2">
            Our #1 recommendation for a{' '}
            <strong className="text-[#141413]">{targetPreference}</strong> look
            is{' '}
            <button
              type="button"
              onClick={() => onSelectSize(analysis.recommended_size)}
              className="font-bold text-[#166534] underline underline-offset-4"
            >
              Size {analysis.recommended_size} (Best Pick)
            </button>
            .
          </p>
        )}
      </div>

      {/* 2. Size Switcher (XS S M L XL XXL) — Clean 1-2 Word Status Tags (Zero Fake Percentages) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold">
            Tap Any Size to Compare Fit Up or Down
          </span>
          <span className="text-[11px] font-mono-tabular text-[#166534] font-semibold">
            ★ Best Pick: Size {analysis.recommended_size}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {garment.sizes.map((sz) => {
            const v = analysis.verdicts_by_size[sz.size];
            const isSelected = sz.size === selectedSize;
            const isRec = sz.size === analysis.recommended_size;
            const tagTone = STATUS_TAG_TONE[v.size_status_tag];
            const toneColor = TONE_HEX[tagTone];

            return (
              <button
                key={sz.size}
                type="button"
                onClick={() => onSelectSize(sz.size)}
                aria-label={`Select Size ${sz.size}, ${v.size_status_tag}`}
                className={`py-2.5 px-1 border text-center transition-all ${
                  isSelected
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : isRec
                    ? 'border-[#166534] bg-[#ECFDF3] text-[#141413]'
                    : 'border-[#E7E3DC] bg-[#F3F0EA] text-[#141413] hover:border-[#6E4730]'
                }`}
              >
                <span className="block text-sm font-bold">{sz.size}</span>
                <span
                  className="block text-[10px] tracking-tight mt-0.5 font-semibold leading-tight"
                  style={{ color: isSelected ? '#FFFFFF' : toneColor }}
                >
                  {v.size_status_tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Three Clean Plain-English Fit Meters */}
      <div className="space-y-3 bg-[#F3F0EA] border border-[#E7E3DC] p-4">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-[#6B665E] font-semibold pb-1 border-b border-[#E7E3DC]">
          <span>Anatomical Fit Zones</span>
          <span>Tight · Ideal · Loose</span>
        </div>

        {activeVerdict.meters.map((meter) => {
          const dotColor = TONE_HEX[meter.tone];
          return (
            <div key={meter.id} className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#141413]">
                  {meter.title}
                </span>
                <span
                  className="text-xs font-semibold"
                  style={{ color: dotColor }}
                >
                  {meter.short_human_label}
                </span>
              </div>

              <div className="relative h-2 w-full bg-white border border-[#E7E3DC]">
                <div
                  className="absolute top-0 bottom-0 left-[35%] right-[35%] bg-[#E7E3DC]/80"
                  aria-hidden="true"
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs transition-all duration-150"
                  style={{
                    left: `${meter.position_pct}%`,
                    backgroundColor: dotColor,
                  }}
                />
              </div>

              <div className="flex justify-between text-[9px] uppercase tracking-widest text-[#6B665E]">
                <span>Tight / Short</span>
                <span>Ideal {targetPreference}</span>
                <span>Loose / Long</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. SIDE-BY-SIDE 3D FIT MODEL (60% WIDTH) + 2D SILHOUETTE BLUEPRINT (40% WIDTH) */}
      <div className="space-y-2.5" data-testid="side-by-side-drape-view">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold">
            Visual Drape Inspection · Synced 3D Fit Model &amp; 2D Blueprint
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {/* 3D Fit Model (60% width = 3 of 5 columns on desktop) */}
          <div className="md:col-span-3">
            <Drape3DViewer
              passport={passport}
              garment={garment}
              verdict={activeVerdict}
              recommendedSize={analysis.recommended_size}
              clothLook={clothLook}
              onChangeClothLook={onChangeClothLook}
            />
          </div>

          {/* 2D Silhouette Blueprint (40% width = 2 of 5 columns on desktop) */}
          <div className="md:col-span-2">
            <DrapeBlueprint
              passport={passport}
              garment={garment}
              verdict={activeVerdict}
              recommendedSize={analysis.recommended_size}
              unit={unit}
            />
          </div>
        </div>
      </div>

      {/* LAYER 2: COLLAPSED BY DEFAULT — EXPANDABLE DRAWER [ Inspect Exact Tailor Math ▾ ] */}
      <div className="border-t border-[#E7E3DC] pt-4">
        <button
          type="button"
          onClick={() => setIsMathExpanded((prev) => !prev)}
          aria-expanded={isMathExpanded}
          className={`w-full py-2.5 px-4 border text-xs uppercase tracking-widest flex items-center justify-between transition-colors ${
            isMathExpanded
              ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
              : 'bg-[#F3F0EA] border-[#E7E3DC] hover:border-[#6E4730] text-[#141413] font-bold'
          }`}
        >
          <span>Inspect Exact Tailor Math</span>
          {isMathExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#7C4D34]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#7C4D34]" />
          )}
        </button>

        {isMathExpanded && (
          <div
            className="mt-3 border border-[#E7E3DC] bg-white overflow-hidden"
            data-testid="exact-tailor-math-drawer"
          >
            {/* Responsive 5-Column Tailor Math Table with Zero Horizontal Clipping */}
            <table className="w-full table-fixed text-left border-collapse text-[11px] sm:text-xs">
              <thead>
                <tr className="bg-[#F3F0EA] border-b border-[#E7E3DC] text-[9px] sm:text-[10px] uppercase tracking-wider text-[#6B665E]">
                  <th className="py-2.5 px-2 sm:px-2.5 font-semibold w-[22%]">
                    Zone
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-2.5 font-semibold w-[22%]">
                    Your Body / Target
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-2.5 font-semibold w-[17%]">
                    Selected Size
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-2.5 font-semibold w-[19%]">
                    Difference
                  </th>
                  <th className="py-2.5 px-2 sm:px-2.5 font-semibold text-right w-[20%]">
                    Verdict
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3DC] font-mono-tabular">
                {/* Row 1: Chest (Garment - Body) */}
                <tr>
                  <td className="py-2.5 px-2 sm:px-2.5 font-sans font-bold text-[#141413] break-words">
                    Chest
                    <span className="block text-[10px] font-normal text-[#6B665E]">
                      {garment.category === 'shirt' ? 'Woven ease' : 'Knit ease'}
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#6B665E] break-words">
                    {chestMath.bodyText}
                    {isEstProfile && (
                      <span className="block text-[10px] font-sans text-[#7C4D34]">
                        (Est.)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#141413] break-words">
                    {chestMath.garmentText}
                    {isLinen && (
                      <span className="block text-[9px] font-sans text-[#6B665E]">
                        post-wash
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 font-semibold text-[#141413] break-words">
                    {chestMath.diffText}
                  </td>
                  <td
                    className="py-2.5 px-2 sm:px-2.5 text-right font-sans font-bold break-words"
                    style={{
                      color: TONE_HEX[activeVerdict.callouts[0].tone],
                    }}
                  >
                    {TONE_VERDICT_TEXT[activeVerdict.callouts[0].tone]}
                  </td>
                </tr>

                {/* Row 2: Shoulder (Garment - Body) */}
                <tr>
                  <td className="py-2.5 px-2 sm:px-2.5 font-sans font-bold text-[#141413] break-words">
                    Shoulder
                    <span className="block text-[10px] font-normal text-[#6B665E]">
                      Seam-to-seam
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#6B665E] break-words">
                    {shoulderMath.bodyText}
                    {isEstProfile && (
                      <span className="block text-[10px] font-sans text-[#7C4D34]">
                        (Est.)
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#141413] break-words">
                    {shoulderMath.garmentText}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 font-semibold text-[#141413] break-words">
                    {shoulderMath.diffText}
                    <span className="block text-[10px] font-normal text-[#6B665E]">
                      ({formatUnitValue(shoulderPerSideDisplay, unit, { signed: true })}/side)
                    </span>
                  </td>
                  <td
                    className="py-2.5 px-2 sm:px-2.5 text-right font-sans font-bold break-words"
                    style={{
                      color: TONE_HEX[activeVerdict.callouts[1].tone],
                    }}
                  >
                    {TONE_VERDICT_TEXT[activeVerdict.callouts[1].tone]}
                  </td>
                </tr>

                {/* Row 3: Effective Sleeve Reach (Garment - Body Est.) */}
                <tr>
                  <td className="py-2.5 px-2 sm:px-2.5 font-sans font-bold text-[#141413] break-words">
                    Sleeve Reach
                    <span className="block text-[10px] font-normal text-[#6B665E]">
                      {garment.category === 'shirt'
                        ? 'CB to wrist'
                        : 'CB to bicep'}
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#6B665E] break-words">
                    {formatUnitValue(bodyReachDisplay, unit)}
                    <span className="block text-[10px] font-sans text-[#7C4D34]">
                      (Est.)
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#141413] break-words">
                    {reachFormula.totalText}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 font-semibold text-[#141413] break-words">
                    {formatUnitValue(reachDiffDisplay, unit, { signed: true })}
                    {garment.category === 'tshirt' && (
                      <span className="block text-[9px] font-sans font-normal text-[#6B665E]">
                        {Math.round(activeVerdict.upper_arm_coverage_ratio * 100)}%
                        upper arm (Est.)
                      </span>
                    )}
                  </td>
                  <td
                    className="py-2.5 px-2 sm:px-2.5 text-right font-sans font-bold break-words"
                    style={{
                      color: TONE_HEX[activeVerdict.callouts[2].tone],
                    }}
                  >
                    {TONE_VERDICT_TEXT[activeVerdict.callouts[2].tone]}
                  </td>
                </tr>

                {/* Row 4: Garment Length (Height-Anchored Target Est.) */}
                <tr>
                  <td className="py-2.5 px-2 sm:px-2.5 font-sans font-bold text-[#141413] break-words">
                    Garment Length
                    <span className="block text-[10px] font-normal text-[#6B665E]">
                      HPS to hem
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#6B665E] break-words">
                    {lengthMath.bodyText}{' '}
                    <span className="font-sans text-[10px] text-[#7C4D34]">
                      (Est.)
                    </span>
                    <span className="block text-[9px] font-sans text-[#6B665E]">
                      Target {targetLenMinText}–{targetLenMaxText}
                    </span>
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 text-[#141413] break-words">
                    {lengthMath.garmentText}
                    {isLinen && (
                      <span className="block text-[9px] font-sans text-[#6B665E]">
                        post-wash
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-1.5 sm:px-2.5 font-semibold text-[#141413] break-words">
                    {lengthMath.diffText}
                  </td>
                  <td
                    className="py-2.5 px-2 sm:px-2.5 text-right font-sans font-bold break-words"
                    style={{
                      color: TONE_HEX[activeVerdict.callouts[3].tone],
                    }}
                  >
                    {activeVerdict.rendered_hem_landing}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Rounding-Drift-Free Drop-Shoulder Reach Formula Footnote */}
            <div
              className="px-3.5 py-2.5 bg-[#F3F0EA] border-t border-[#E7E3DC] text-[11px] text-[#6B665E] leading-relaxed"
              data-testid="tailor-math-reach-footnote"
            >
              <strong className="text-[#141413]">
                Drop-Shoulder Reach Formula:
              </strong>{' '}
              Center-back sleeve reach equals half shoulder width plus sleeve
              length (
              <span className="font-mono-tabular font-semibold text-[#141413]">
                {reachFormula.halfShoulderText} + {reachFormula.sleeveText} ={' '}
                {reachFormula.totalText}
              </span>
              ), compensating for dropped shoulder seams automatically.
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
