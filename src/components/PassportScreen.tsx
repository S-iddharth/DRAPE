import React, { useMemo, useState } from 'react';
import {
  FitMode,
  FitPassport,
  FitPreference,
  GarmentCategory,
  GarmentGuideField,
  MeasurementUnit,
  TorsoBuild,
  WomenBodyProfile,
  WomenBodyProportion,
  WomenFitStyle,
  WomenGarmentType,
  WomenIndianSizeLabel,
} from '../types/fit';
import {
  calibrateBodyFromFavoriteGarment,
  convertCmToUnit,
  convertUnitToCm,
  deriveBodyMeasurementsFromTier1,
  formatMeasure,
} from '../engine/fitPhysics';
import {
  calibrateWomenBodyFromFavoriteGarment,
  deriveWomenBodyFromTier1,
  estimateWomenShoulderCm,
  WOMEN_INDIAN_SIZE_BASELINES,
  WOMEN_PROPORTION_MODIFIERS,
} from '../utils/womenFitPhysics';
import { MeasurementGuideDiagram } from './MeasurementGuideDiagram';
import { KurtiTunicIcon } from './KurtiTunicIcon';
import { BookOpen, HelpCircle } from 'lucide-react';

interface PassportScreenProps {
  fitMode: FitMode;
  onChangeFitMode: (mode: FitMode) => void;
  passport: FitPassport;
  isMensCalibrated: boolean;
  womenProfile: WomenBodyProfile;
  isWomensCalibrated: boolean;
  isReturningUser: boolean;
  unit: MeasurementUnit;
  onSaveAndStampPassport: (updated: FitPassport) => void;
  onSaveAndStampWomenPassport: (updated: WomenBodyProfile) => void;
}

const TORSO_BUILDS: { id: TorsoBuild; label: string; desc: string }[] = [
  { id: 'Lean', label: 'Lean', desc: 'Narrower frame' },
  { id: 'Athletic', label: 'Athletic', desc: 'V-taper chest' },
  { id: 'Broad', label: 'Broad', desc: 'Wider shoulder' },
  { id: 'Fuller', label: 'Fuller', desc: 'Relaxed waist' },
];

const WOMEN_INDIAN_SIZES: WomenIndianSizeLabel[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '3XL',
];

const WOMEN_PROPORTION_LIST: WomenBodyProportion[] = [
  'balanced',
  'pear',
  'busty',
  'straight',
];

export const PassportScreen: React.FC<PassportScreenProps> = ({
  fitMode,
  onChangeFitMode,
  passport,
  isMensCalibrated,
  womenProfile,
  isWomensCalibrated,
  isReturningUser,
  unit,
  onSaveAndStampPassport,
  onSaveAndStampWomenPassport,
}) => {
  // Starts as a CLOSED physical passport booklet cover; clicking opens the internal biometric page
  const [isPassportOpen, setIsPassportOpen] = useState<boolean>(false);

  // ============================================================================
  // MEN'S FIT PASSPORT STATE (100% preserved)
  // ============================================================================
  const [activeTab, setActiveTab] = useState<'best_shirt' | 'quick'>(
    'best_shirt'
  );
  const [heightCm, setHeightCm] = useState<number>(passport.height_cm);
  const [weightKg, setWeightKg] = useState<number>(passport.weight_kg);
  const [torsoBuild, setTorsoBuild] = useState<TorsoBuild>(
    passport.torso_build
  );
  const [defaultPreference, setDefaultPreference] = useState<FitPreference>(
    passport.default_preference
  );

  // Men's Tab 1: 1 Best-Fit Shirt ★
  const [favGarmentType, setFavGarmentType] =
    useState<GarmentCategory>('tshirt');
  const [favFitStyle, setFavFitStyle] = useState<FitPreference>(
    passport.default_preference || 'oversized'
  );
  const [favChestMode, setFavChestMode] = useState<'half' | 'full'>('half');
  const [favFullChestCm, setFavFullChestCm] = useState<number>(116);
  const [favShoulderCm, setFavShoulderCm] = useState<number>(51);
  const [favLengthCm, setFavLengthCm] = useState<number>(73);
  const [activeGarmentField, setActiveGarmentField] =
    useState<GarmentGuideField | null>('chest');
  const [showSvgGuide, setShowSvgGuide] = useState<boolean>(false);

  const liveBioData = useMemo(() => {
    if (activeTab === 'best_shirt') {
      const calibrated = calibrateBodyFromFavoriteGarment(
        favFullChestCm,
        favShoulderCm,
        favLengthCm,
        favFitStyle,
        heightCm,
        favGarmentType
      );
      return {
        tier: 2 as const,
        accuracy_pct: 95,
        chest_cm: calibrated.chest_cm,
        shoulder_cm: calibrated.shoulder_cm,
        arm_length_cm: calibrated.arm_length_cm,
        torso_length_cm: calibrated.torso_length_cm,
        baselineText: favGarmentType === 'shirt' ? '1 Shirt ★' : '1 Tee ★',
      };
    } else {
      const derived = deriveBodyMeasurementsFromTier1(
        heightCm,
        weightKg,
        torsoBuild
      );
      return {
        tier: 1 as const,
        accuracy_pct: 85,
        chest_cm: derived.chest_cm,
        shoulder_cm: derived.shoulder_cm,
        arm_length_cm: derived.arm_length_cm,
        torso_length_cm: derived.torso_length_cm,
        baselineText: `${torsoBuild} Est.`,
      };
    }
  }, [
    activeTab,
    favFullChestCm,
    favShoulderCm,
    favLengthCm,
    favFitStyle,
    heightCm,
    favGarmentType,
    weightKg,
    torsoBuild,
  ]);

  const displayedFavChestVal =
    favChestMode === 'half'
      ? convertCmToUnit(favFullChestCm / 2, unit)
      : convertCmToUnit(favFullChestCm, unit);

  const handleFavChestChange = (rawVal: number) => {
    const inCm = convertUnitToCm(rawVal, unit);
    const fullCm = favChestMode === 'half' ? inCm * 2 : inCm;
    setFavFullChestCm(Math.round(fullCm * 10) / 10);
  };

  // ============================================================================
  // WOMEN'S FIT PASSPORT STATE
  // ============================================================================
  const [womenActiveTab, setWomenActiveTab] = useState<'tier2' | 'quick'>(
    'tier2'
  );
  const [womenTier2SubMode, setWomenTier2SubMode] = useState<
    'body_tape' | 'favorite_garment'
  >(womenProfile.tier2Method ?? 'body_tape');

  const [wHeightCm, setWHeightCm] = useState<number>(womenProfile.heightCm);
  const [wIndianSize, setWIndianSize] = useState<WomenIndianSizeLabel>(
    womenProfile.indianSizeLabel ?? 'M'
  );
  const [wProportion, setWProportion] = useState<WomenBodyProportion>(
    womenProfile.bodyProportion ?? 'balanced'
  );
  const [wDefaultFitStyle, setWDefaultFitStyle] = useState<WomenFitStyle>(
    womenProfile.defaultFitStyle ?? 'regular'
  );

  // Women's Tier 2 Sub-Mode A: Body Tape (Bust/Waist/Hip)
  const [wTapeBustCm, setWTapeBustCm] = useState<number>(womenProfile.bustCm);
  const [wTapeWaistCm, setWTapeWaistCm] = useState<number>(
    womenProfile.waistCm
  );
  const [wTapeHipCm, setWTapeHipCm] = useState<number>(womenProfile.hipCm);

  // Women's Tier 2 Sub-Mode B: Measure 1 Favorite Kurti/Top
  const [wFavGarmentType, setWFavGarmentType] =
    useState<WomenGarmentType>('straight_kurti');
  const [wFavFitStyle, setWFavFitStyle] = useState<WomenFitStyle>(
    womenProfile.defaultFitStyle ?? 'regular'
  );
  const [wFavMeasureMode, setWFavMeasureMode] = useState<'half' | 'full'>(
    'half'
  );
  const [wFavFullBustCm, setWFavFullBustCm] = useState<number>(99.0);
  const [wFavFullWaistCm, setWFavFullWaistCm] = useState<number>(89.0);
  const [wFavFullHipCm, setWFavFullHipCm] = useState<number>(106.5);

  const liveWomenBioData = useMemo(() => {
    if (womenActiveTab === 'tier2') {
      if (womenTier2SubMode === 'body_tape') {
        const shoulderCm = estimateWomenShoulderCm(wHeightCm, wTapeBustCm);
        return {
          tier: 'tier2' as const,
          bustCm: wTapeBustCm,
          waistCm: wTapeWaistCm,
          hipCm: wTapeHipCm,
          shoulderCm,
          calibratedFromLabel: 'Direct Body Tape',
        };
      } else {
        const calibrated = calibrateWomenBodyFromFavoriteGarment({
          garmentBustCm:
            wFavMeasureMode === 'half' ? wFavFullBustCm / 2 : wFavFullBustCm,
          garmentWaistCm:
            wFavMeasureMode === 'half' ? wFavFullWaistCm / 2 : wFavFullWaistCm,
          garmentHipCm:
            wFavMeasureMode === 'half' ? wFavFullHipCm / 2 : wFavFullHipCm,
          measureMode: wFavMeasureMode,
          howItFits: wFavFitStyle,
          garmentType: wFavGarmentType,
          heightCm: wHeightCm,
        });
        return {
          tier: 'tier2' as const,
          bustCm: calibrated.bustCm,
          waistCm: calibrated.waistCm,
          hipCm: calibrated.hipCm,
          shoulderCm: calibrated.shoulderCm,
          calibratedFromLabel:
            wFavGarmentType === 'top' ? 'Favorite Top' : 'Favorite Kurti',
        };
      }
    } else {
      const derived = deriveWomenBodyFromTier1(
        wHeightCm,
        wIndianSize,
        wProportion
      );
      return {
        tier: 'tier1' as const,
        bustCm: derived.bustCm,
        waistCm: derived.waistCm,
        hipCm: derived.hipCm,
        shoulderCm: derived.shoulderCm,
        calibratedFromLabel: `${WOMEN_INDIAN_SIZE_BASELINES[wIndianSize].label} · ${WOMEN_PROPORTION_MODIFIERS[wProportion].label}`,
      };
    }
  }, [
    womenActiveTab,
    womenTier2SubMode,
    wHeightCm,
    wTapeBustCm,
    wTapeWaistCm,
    wTapeHipCm,
    wFavMeasureMode,
    wFavFullBustCm,
    wFavFullWaistCm,
    wFavFullHipCm,
    wFavFitStyle,
    wFavGarmentType,
    wIndianSize,
    wProportion,
  ]);

  // ============================================================================
  // PHYSIOLOGICAL SANITY BOUNDS VALIDATION (Prevent Garbage Math)
  // - Height: 120–220 cm (47–87 in)
  // - Chest / Bust / Waist / Hip: 55–180 cm (22–71 in)
  // - Shoulder: 30–65 cm (12–26 in)
  // ============================================================================
  const passportValidationErrors = useMemo(() => {
    const errors: { field: string; message: string }[] = [];
    const circRangeLabel = unit === 'in' ? '22–71 in' : '55–180 cm';
    const shoulderRangeLabel = unit === 'in' ? '12–26 in' : '30–65 cm';
    const heightRangeLabel = '120–220 cm';

    const checkCircumference = (
      field: string,
      valCm: number,
      rawDisplayVal?: number
    ) => {
      const disp =
        rawDisplayVal !== undefined
          ? rawDisplayVal
          : convertCmToUnit(valCm, unit);
      const isOut =
        unit === 'in' ? disp < 22 || disp > 71 : valCm < 55 || valCm > 180;
      if (isOut) {
        errors.push({
          field,
          message: `${field}: Check units — ${disp} ${unit} is outside human range (${circRangeLabel})`,
        });
      }
    };

    const checkGarmentWidthOrCirc = (
      field: string,
      fullCm: number,
      mode: 'half' | 'full'
    ) => {
      const disp = convertCmToUnit(
        mode === 'half' ? fullCm / 2 : fullCm,
        unit
      );
      if (mode === 'full') {
        checkCircumference(field, fullCm, disp);
      } else {
        // In Laid Flat (Half) mode, valid half-width is 27.5–90 cm (11–35.5 in), corresponding to 55–180 cm full circumference
        const isOut =
          unit === 'in'
            ? disp < 11 || disp > 35.5
            : fullCm < 55 || fullCm > 180;
        if (isOut) {
          errors.push({
            field,
            message: `${field}: Check units — ${disp} ${unit} is outside human range (${circRangeLabel})`,
          });
        }
      }
    };

    const checkShoulder = (field: string, valCm: number) => {
      const disp = convertCmToUnit(valCm, unit);
      const isOut =
        unit === 'in' ? disp < 12 || disp > 26 : valCm < 30 || valCm > 65;
      if (isOut) {
        errors.push({
          field,
          message: `${field}: Check units — ${disp} ${unit} is outside human range (${shoulderRangeLabel})`,
        });
      }
    };

    const checkHeight = (field: string, hCm: number) => {
      if (hCm < 120 || hCm > 220) {
        errors.push({
          field,
          message: `${field}: Check units — ${hCm} cm is outside human range (${heightRangeLabel})`,
        });
      }
    };

    if (fitMode === 'womens') {
      checkHeight('Height', wHeightCm);
      if (womenActiveTab === 'tier2') {
        if (womenTier2SubMode === 'body_tape') {
          checkCircumference('Bust', wTapeBustCm);
          checkCircumference('Waist', wTapeWaistCm);
          checkCircumference('Hip', wTapeHipCm);
        } else {
          checkGarmentWidthOrCirc('Bust', wFavFullBustCm, wFavMeasureMode);
          checkGarmentWidthOrCirc('Waist', wFavFullWaistCm, wFavMeasureMode);
          checkGarmentWidthOrCirc('Hip', wFavFullHipCm, wFavMeasureMode);
        }
      }
    } else {
      checkHeight('Height', heightCm);
      if (activeTab === 'best_shirt') {
        checkGarmentWidthOrCirc('Chest', favFullChestCm, favChestMode);
        checkShoulder('Shoulder', favShoulderCm);
      }
    }

    return errors;
  }, [
    fitMode,
    unit,
    wHeightCm,
    womenActiveTab,
    womenTier2SubMode,
    wTapeBustCm,
    wTapeWaistCm,
    wTapeHipCm,
    wFavFullBustCm,
    wFavFullWaistCm,
    wFavFullHipCm,
    wFavMeasureMode,
    heightCm,
    activeTab,
    favFullChestCm,
    favChestMode,
    favShoulderCm,
  ]);

  const hasValidationErrors = passportValidationErrors.length > 0;

  const handleSave = () => {
    if (hasValidationErrors) {
      return;
    }

    if (fitMode === 'womens') {
      const nextFit =
        womenActiveTab === 'tier2' && womenTier2SubMode === 'favorite_garment'
          ? wFavFitStyle
          : wDefaultFitStyle;
      const updatedWomen: WomenBodyProfile = {
        heightCm: Math.min(220, Math.max(120, wHeightCm)),
        bustCm: Math.min(180, Math.max(55, liveWomenBioData.bustCm)),
        waistCm: Math.min(180, Math.max(55, liveWomenBioData.waistCm)),
        hipCm: Math.min(180, Math.max(55, liveWomenBioData.hipCm)),
        shoulderCm: Math.min(65, Math.max(30, liveWomenBioData.shoulderCm)),
        tier: liveWomenBioData.tier,
        indianSizeLabel: wIndianSize,
        bodyProportion: wProportion,
        defaultFitStyle: nextFit,
        tier2Method: womenTier2SubMode,
        calibratedFromLabel: liveWomenBioData.calibratedFromLabel,
        updatedAt: new Date().toISOString(),
      };
      onSaveAndStampWomenPassport(updatedWomen);
      return;
    }

    const nextPreference =
      activeTab === 'best_shirt' ? favFitStyle : defaultPreference;
    const updated: FitPassport = {
      ...passport,
      tier: liveBioData.tier,
      accuracy_pct: liveBioData.accuracy_pct,
      height_cm: Math.min(220, Math.max(120, heightCm)),
      weight_kg: weightKg,
      torso_build: torsoBuild,
      default_preference: nextPreference,
      chest_cm: Math.min(180, Math.max(55, liveBioData.chest_cm)),
      shoulder_cm: Math.min(65, Math.max(30, liveBioData.shoulder_cm)),
      arm_length_cm: Math.min(88, Math.max(40, liveBioData.arm_length_cm)),
      torso_length_cm: Math.min(92, Math.max(42, liveBioData.torso_length_cm)),
      calibrated_from_garment_label:
        activeTab === 'best_shirt'
          ? `Favorite ${favGarmentType === 'shirt' ? 'Shirt' : 'T-Shirt'}`
          : undefined,
      updated_at: new Date().toISOString(),
    };
    onSaveAndStampPassport(updated);
  };

  // Sync the passport corner stamp strictly with the saved calibration state
  // (SAMPLE / TIER 1 · ESTIMATED / TIER 2 · VERIFIED ✓) so it always matches the top header badge!
  const savedStampState = useMemo(() => {
    if (fitMode === 'womens') {
      if (!isWomensCalibrated || womenProfile.tier === 'sample') {
        return {
          label: 'SAMPLE',
          coverLabel: 'SAMPLE',
          className: 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]',
        };
      }
      if (womenProfile.tier === 'tier2') {
        return {
          label: 'TIER 2 · VERIFIED ✓',
          coverLabel: 'TIER 2 ✓',
          className: 'border-[#166534] bg-[#ECFDF3] text-[#166534]',
        };
      }
      return {
        label: 'TIER 1 · ESTIMATED',
        coverLabel: 'TIER 1',
        className: 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]',
      };
    }

    if (!isMensCalibrated) {
      return {
        label: 'SAMPLE',
        coverLabel: 'SAMPLE',
        className: 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]',
      };
    }
    if (passport.tier >= 2) {
      return {
        label: 'TIER 2 · VERIFIED ✓',
        coverLabel: 'TIER 2 ✓',
        className: 'border-[#166534] bg-[#ECFDF3] text-[#166534]',
      };
    }
    return {
      label: 'TIER 1 · ESTIMATED',
      coverLabel: 'TIER 1',
      className: 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]',
    };
  }, [
    fitMode,
    isWomensCalibrated,
    womenProfile.tier,
    isMensCalibrated,
    passport.tier,
  ]);

  // Dynamic Machine-Readable Zone (MRZ) lines at the bottom of the open passport page
  const mrzLine1 =
    fitMode === 'womens'
      ? `P<INDDRAPE<<WOMENS<FIT<ID<<${(womenActiveTab === 'tier2'
          ? 'VERIFIED'
          : 'ESTIMATE'
        ).padEnd(16, '<')}`
      : `P<INDDRAPE<<FIT<PASSPORT<<${(activeTab === 'best_shirt'
          ? 'VERIFIED'
          : 'ESTIMATE'
        ).padEnd(18, '<')}`;

  const mrzLine2 =
    fitMode === 'womens'
      ? `DRP2026W${liveWomenBioData.tier === 'tier2' ? '2' : '1'}<<HT${String(
          Math.round(wHeightCm)
        ).padStart(3, '0')}BS${String(
          Math.round(liveWomenBioData.bustCm)
        ).padStart(3, '0')}HP${String(
          Math.round(liveWomenBioData.hipCm)
        ).padStart(3, '0')}<<<<08`
      : `DRP2026IN${liveBioData.tier}<<HT${String(
          Math.round(heightCm)
        ).padStart(3, '0')}CH${String(
          Math.round(liveBioData.chest_cm)
        ).padStart(3, '0')}SH${String(
          Math.round(liveBioData.shoulder_cm)
        ).padStart(2, '0')}<<<<<<08`;

  const renderModeSwitchPill = (testIdPrefix: string) => (
    <div
      className="inline-flex items-center border-[1.5px] border-[#141413] rounded-full bg-white p-0.5 shrink-0"
      role="group"
      aria-label="Fit Mode Switch"
      data-testid={`${testIdPrefix}-fit-mode-switch`}
    >
      <button
        type="button"
        onClick={() => onChangeFitMode('mens')}
        data-testid={`${testIdPrefix}-mode-mens-btn`}
        className={`px-2.5 py-0.5 text-[10px] font-mono-tabular font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
          fitMode === 'mens'
            ? 'bg-[#141413] text-[#FBF9F5]'
            : 'text-[#141413]/70 hover:text-[#141413]'
        }`}
      >
        Men&apos;s
      </button>
      <button
        type="button"
        onClick={() => onChangeFitMode('womens')}
        data-testid={`${testIdPrefix}-mode-womens-btn`}
        className={`px-2.5 py-0.5 text-[10px] font-mono-tabular font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
          fitMode === 'womens'
            ? 'bg-[#141413] text-[#FBF9F5]'
            : 'text-[#141413]/70 hover:text-[#141413]'
        }`}
      >
        Women&apos;s
      </button>
    </div>
  );

  return (
    <div
      className="w-full max-w-md mx-auto px-4 pt-4 pb-24"
      data-testid="passport-screen"
    >
      {/* Frame 1 Card Wrapper */}
      <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-3xl shadow-[5px_5px_0px_#141413] overflow-hidden">
        {/* Top Bar with Full-Width Horizontal Ink Rule + Compact [ Men's | Women's ] Pill Switch */}
        <div className="px-4 sm:px-5 pt-3.5 pb-3 border-b-[1.5px] border-[#141413] flex flex-wrap items-center justify-between gap-2 bg-[#FBF9F5]">
          <h1 className="font-serif-editorial text-lg sm:text-xl font-bold tracking-tight text-[#141413]">
            {isReturningUser ? 'Your FIT Passport' : 'Set your FIT Passport'}
          </h1>

          <div className="flex items-center gap-1.5">
            {renderModeSwitchPill('passport-top')}

            {isPassportOpen && (
              <button
                type="button"
                onClick={() => setIsPassportOpen(false)}
                data-testid="passport-close-cover-btn"
                className="px-2 py-1 rounded-full border border-[#141413]/40 bg-white text-[10px] font-mono-tabular uppercase tracking-wider text-[#141413] font-bold hover:bg-[#F3EFE6] transition-colors cursor-pointer"
              >
                Cover
              </button>
            )}
          </div>
        </div>

        {/* STAGE A: CLOSED PHYSICAL PASSPORT FRONT COVER */}
        {!isPassportOpen ? (
          <div
            className="p-5 flex flex-col items-center space-y-5"
            data-testid="closed-passport-stage"
          >
            <p className="text-xs text-[#141413]/75 text-center max-w-xs leading-relaxed">
              Tap your personal tailor passport cover below to open your{' '}
              {fitMode === 'womens' ? "Women's (Bust/Waist/Hip)" : "Men's"}{' '}
              biometric page and calibrate your measurements.
            </p>

            {/* Closed Physical Passport Booklet with Stacked Paper Pages & Gold Foil Embossing */}
            <div className="relative w-full max-w-[300px] mx-auto">
              {/* Stacked cream paper page edges peeking out on the right & bottom */}
              <div
                className="absolute top-2 -right-2 bottom-1 w-4 rounded-r-2xl bg-[#F4EFE4] border-[1.5px] border-[#141413]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to right, #F4EFE4 0px, #F4EFE4 2px, #D8D0C0 2px, #D8D0C0 3px)',
                }}
                aria-hidden="true"
              />
              <div
                className="absolute -bottom-1.5 left-4 right-0 h-3 rounded-b-xl bg-[#EFE9DC] border-[1.5px] border-[#141413]"
                aria-hidden="true"
              />

              {/* Interactive Front Cover Button */}
              <button
                type="button"
                onClick={() => setIsPassportOpen(true)}
                data-testid="passport-front-cover-btn"
                aria-label="Open Fit Passport Booklet"
                className="group relative w-full min-h-[415px] rounded-l-lg rounded-r-2xl border-[2px] border-[#141413] text-[#F5C542] p-5 flex flex-col justify-between text-center shadow-[6px_6px_0px_#141413] hover:translate-y-[-2px] active:translate-y-[1px] transition-all cursor-pointer overflow-hidden"
                style={{
                  background:
                    'radial-gradient(circle at 55% 38%, #1E3654 0%, #132338 68%, #0E1A2B 100%)',
                }}
              >
                {/* Subtle leather grain + guilloché cover texture */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-20"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(245, 197, 66, 0.35) 1px, transparent 1px)',
                    backgroundSize: '12px 12px',
                  }}
                  aria-hidden="true"
                />

                {/* Book Spine Left Binding Crease & Shadow */}
                <div
                  className="absolute top-0 bottom-0 left-0 w-5 bg-black/25 border-r border-[#F5C542]/30 pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="absolute top-2 bottom-2 left-6 w-[1px] border-l border-dashed border-[#F5C542]/40 pointer-events-none"
                  aria-hidden="true"
                />

                {/* Gold-Foil Inner Stitched Frame */}
                <div className="relative z-10 ml-3 flex-1 border-[1.5px] border-[#F5C542]/65 rounded-xl px-4 py-5 flex flex-col items-center justify-between">
                  {/* Corner foil ornaments */}
                  <div className="w-full flex items-center justify-between text-[9px] font-mono-tabular tracking-[0.22em] text-[#F5C542]/80 uppercase">
                    <span>
                      {fitMode === 'womens' ? 'DRP-W-2026' : 'DRP-IN-2026'}
                    </span>
                    <span>{savedStampState.coverLabel}</span>
                  </div>

                  {/* Top Foil Header */}
                  <div className="space-y-1 pt-1">
                    <span className="block text-[9px] font-mono-tabular uppercase tracking-[0.28em] text-[#F5C542]/85 font-bold">
                      REPUBLIC OF DRAPE
                    </span>
                    <span className="block font-serif-editorial text-2xl sm:text-[26px] font-bold tracking-[0.12em] text-[#F5C542] drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]">
                      PASSPORT
                    </span>
                    <span className="block text-[9px] font-mono-tabular uppercase tracking-[0.18em] text-[#F5C542]/80">
                      {fitMode === 'womens'
                        ? "WOMEN'S TOPS & KURTIS FIT ID"
                        : 'PERSONAL GARMENT FIT & SILHOUETTE ID'}
                    </span>
                  </div>

                  {/* Center Embossed Gold-Foil Emblem Medallion (Kurti/Top in Women's mode, T-Shirt in Men's mode) */}
                  <div className="my-2 relative flex items-center justify-center">
                    <div className="w-36 h-36 rounded-full border-[1.5px] border-[#F5C542]/80 bg-[#0F1E30]/75 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                      <svg
                        viewBox="0 0 120 120"
                        className="w-32 h-32 text-[#F5C542]"
                        aria-hidden="true"
                        data-testid="passport-cover-emblem-svg"
                      >
                        {/* Outer Guilloché Compass Ring */}
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1"
                          strokeDasharray="3 2"
                          strokeOpacity="0.75"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="47"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.2"
                          strokeOpacity="0.85"
                        />
                        {/* Tailor ruler ticks at N / S / E / W */}
                        <line
                          x1="60"
                          y1="6"
                          x2="60"
                          y2="13"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <line
                          x1="60"
                          y1="107"
                          x2="60"
                          y2="114"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <line
                          x1="6"
                          y1="60"
                          x2="13"
                          y2="60"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <line
                          x1="107"
                          y1="60"
                          x2="114"
                          y2="60"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />

                        {fitMode === 'womens' ? (
                          /* Embossed Kurti / Tunic Line-Art Emblem on Navy Cover (exact 24x24 geometry) */
                          <svg
                            x="27"
                            y="27"
                            width="66"
                            height="66"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path
                              d="M9 3.5 L6.5 4.5 L3.5 9.5 L6 11 L7.5 8.5 L7.2 13 L6.5 20.5 L17.5 20.5 L16.8 13 L16.5 8.5 L18 11 L20.5 9.5 L17.5 4.5 L15 3.5"
                              fill="rgba(245, 197, 66, 0.16)"
                            />
                            <path d="M9 3.5 L12 6.5 L15 3.5" />
                            <path d="M12 6.5 L12 9.5" />
                            <path d="M6.8 16.5 L7.8 16.5" />
                            <path d="M16.2 16.5 L17.2 16.5" />
                            {/* Bust, Waist & Hip 3-zone dashed tailor measurement ticks */}
                            <line
                              x1="7.5"
                              y1="9.8"
                              x2="16.5"
                              y2="9.8"
                              strokeWidth="0.95"
                              strokeDasharray="1.4 1.1"
                              strokeOpacity="0.85"
                            />
                            <line
                              x1="7.3"
                              y1="13.0"
                              x2="16.7"
                              y2="13.0"
                              strokeWidth="0.95"
                              strokeDasharray="1.4 1.1"
                              strokeOpacity="0.85"
                            />
                            <line
                              x1="6.9"
                              y1="16.5"
                              x2="17.1"
                              y2="16.5"
                              strokeWidth="0.95"
                              strokeDasharray="1.4 1.1"
                              strokeOpacity="0.85"
                            />
                          </svg>
                        ) : (
                          /* Embossed T-Shirt Icon on Front Cover */
                          <g>
                            <path
                              d="M44 33 C50 40, 70 40, 76 33 L95 43 L87 61 L77 55 L77 90 L43 90 L43 55 L33 61 L25 43 Z"
                              fill="rgba(245, 197, 66, 0.16)"
                              stroke="currentColor"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M46 35 C52 43, 68 43, 74 35"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                            />
                            <line
                              x1="43"
                              y1="63"
                              x2="77"
                              y2="63"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeDasharray="3 2"
                            />
                            <line
                              x1="60"
                              y1="40"
                              x2="60"
                              y2="90"
                              stroke="currentColor"
                              strokeWidth="1.2"
                              strokeDasharray="2 2"
                              strokeOpacity="0.75"
                            />
                          </g>
                        )}
                      </svg>
                    </div>
                  </div>

                  {/* Bottom Biometric Chip Emblem + Open Prompt */}
                  <div className="space-y-2 w-full">
                    <div className="mx-auto w-10 h-6 rounded border-[1.5px] border-[#F5C542] bg-[#F5C542]/15 flex items-center justify-center">
                      <svg
                        className="w-6 h-4 text-[#F5C542]"
                        viewBox="0 0 24 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <circle cx="12" cy="8" r="3.2" />
                        <path d="M1 8h7M16 8h7" />
                      </svg>
                    </div>

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F5C542] text-[#141413] text-[11px] font-serif-editorial font-bold tracking-wide shadow-[2px_2px_0px_#000000]">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Tap to Open Passport →</span>
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Summary Strip Below Closed Cover */}
            <div className="w-full bg-white border-[1.5px] border-[#141413] rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="text-left">
                <span className="block text-[9px] font-mono-tabular uppercase tracking-wider text-[#141413]/65 font-bold">
                  CURRENT STAMPED PROFILE ({savedStampState.label})
                </span>
                {fitMode === 'womens' ? (
                  <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5">
                    {womenProfile.heightCm} cm · Bust{' '}
                    {formatMeasure(womenProfile.bustCm, unit)} · Waist{' '}
                    {formatMeasure(womenProfile.waistCm, unit)} · Hip{' '}
                    {formatMeasure(womenProfile.hipCm, unit)}
                  </span>
                ) : (
                  <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5">
                    {passport.height_cm} cm · Chest{' '}
                    {formatMeasure(passport.chest_cm, unit)} · Shoulder{' '}
                    {formatMeasure(passport.shoulder_cm, unit)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsPassportOpen(true)}
                data-testid="passport-open-cta-btn"
                className="px-3.5 py-1.5 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] text-xs font-bold shadow-[2px_2px_0px_#141413] shrink-0 cursor-pointer"
              >
                Open &amp; Edit
              </button>
            </div>
          </div>
        ) : (
          /* STAGE B: OPEN PHYSICAL BIOMETRIC PASSPORT INTERNAL PAGES */
          <div
            className="p-4 space-y-4 animate-tailor-page-open"
            data-testid="open-passport-stage"
          >
            {/* Open Physical Biometric Passport Booklet Wrapper */}
            <div
              className="relative rounded-2xl border-[2px] border-[#141413] overflow-hidden shadow-[4px_4px_0px_#141413]"
              style={{
                background:
                  'linear-gradient(135deg, #DDF0F4 0%, #F4EFE6 48%, #D7ECEF 100%)',
              }}
              data-testid="physical-passport-card"
            >
              {/* UPPER PAGE: Holographic Guilloché Rosette Medallion Watermark + Visas & Serial Number */}
              <div
                className="relative h-44 w-full overflow-hidden border-b-[2px] border-[#1E4E5F]/60"
                aria-hidden="true"
              >
                <svg
                  className="absolute inset-0 w-full h-full"
                  viewBox="0 0 380 176"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    <pattern
                      id="passport-fine-grid"
                      width="24"
                      height="12"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 0 6 Q 6 0, 12 6 T 24 6"
                        fill="none"
                        stroke="#0E7490"
                        strokeWidth="0.75"
                        strokeOpacity="0.48"
                      />
                      <path
                        d="M 0 6 Q 6 12, 12 6 T 24 6"
                        fill="none"
                        stroke="#C84B31"
                        strokeWidth="0.7"
                        strokeOpacity="0.42"
                      />
                    </pattern>
                    <radialGradient id="rosette-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#E11D48" stopOpacity="0.42" />
                      <stop offset="45%" stopColor="#D97706" stopOpacity="0.34" />
                      <stop offset="75%" stopColor="#0284C7" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#059669" stopOpacity="0.08" />
                    </radialGradient>
                  </defs>

                  <rect
                    width="100%"
                    height="100%"
                    fill="url(#passport-fine-grid)"
                  />

                  {/* Central High-Visibility Iridescent Guilloché Medallion Rosette */}
                  <g transform="translate(195, 76)">
                    <circle r="72" fill="url(#rosette-glow)" />
                    {[0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map(
                      (deg) => (
                        <g key={deg} transform={`rotate(${deg})`}>
                          <ellipse
                            cx="0"
                            cy="0"
                            rx="62"
                            ry="23"
                            fill="none"
                            stroke="#0284C7"
                            strokeWidth="1.15"
                            strokeOpacity="0.72"
                          />
                          <ellipse
                            cx="0"
                            cy="0"
                            rx="47"
                            ry="17"
                            fill="none"
                            stroke="#E11D48"
                            strokeWidth="1.15"
                            strokeOpacity="0.68"
                          />
                          <ellipse
                            cx="0"
                            cy="0"
                            rx="30"
                            ry="11.5"
                            fill="none"
                            stroke="#D97706"
                            strokeWidth="1.1"
                            strokeOpacity="0.75"
                          />
                        </g>
                      )
                    )}
                    <circle
                      r="64"
                      fill="none"
                      stroke="#0369A1"
                      strokeWidth="1.3"
                      strokeDasharray="3 2"
                      strokeOpacity="0.78"
                    />
                    <circle
                      r="49"
                      fill="none"
                      stroke="#BE123C"
                      strokeWidth="1.15"
                      strokeOpacity="0.68"
                    />
                    {fitMode === 'womens' ? (
                      <g
                        transform="translate(-18, -18) scale(1.5)"
                        stroke="#0F172A"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity="0.8"
                        fill="none"
                      >
                        <path
                          d="M9 3.5 L6.5 4.5 L3.5 9.5 L6 11 L7.5 8.5 L7.2 13 L6.5 20.5 L17.5 20.5 L16.8 13 L16.5 8.5 L18 11 L20.5 9.5 L17.5 4.5 L15 3.5"
                          fill="rgba(255,255,255,0.45)"
                        />
                        <path d="M9 3.5 L12 6.5 L15 3.5" />
                        <path d="M12 6.5 L12 9.5" />
                        <path d="M6.8 16.5 L7.8 16.5" />
                        <path d="M16.2 16.5 L17.2 16.5" />
                      </g>
                    ) : (
                      <path
                        d="M-8 -11 C-4 -7, 4 -7, 8 -11 L17 -6 L14 3 L9 0 L9 15 L-9 15 L-9 0 L-14 3 L-17 -6 Z"
                        fill="rgba(255,255,255,0.45)"
                        stroke="#0F172A"
                        strokeWidth="1.3"
                        strokeOpacity="0.75"
                      />
                    )}
                  </g>
                </svg>

                {/* Vertical Perforated Serial Number along Left Margin */}
                <div className="absolute top-0 bottom-9 left-2.5 flex items-center">
                  <span
                    className="font-mono-tabular text-[14px] font-bold tracking-[0.2em] text-[#1E293B]/80 select-none"
                    style={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                    }}
                  >
                    {fitMode === 'womens' ? 'DRP-W-2026' : 'DRP-IN-2026'}
                  </span>
                </div>

                {/* Official Circular Passport Visa Ink Stamp */}
                <div className="absolute top-2.5 left-9 pointer-events-none select-none -rotate-6">
                  <div className="px-2 py-0.5 rounded-full border-[1.5px] border-dashed border-[#C84B31]/80 bg-white/60 text-[8.5px] font-mono-tabular font-bold uppercase tracking-widest text-[#C84B31]">
                    DRAPE ATELIER · ISSUED 2026
                  </div>
                </div>

                {/* Crisp Corner Status Stamp (Strictly synced with saved calibration state) */}
                <div className="absolute top-2.5 right-3">
                  <div
                    data-testid="passport-corner-stamp"
                    className={`px-2.5 py-1 border-[1.5px] rounded-md font-mono-tabular text-[10px] font-bold uppercase tracking-wider -rotate-2 shadow-xs whitespace-nowrap ${savedStampState.className}`}
                  >
                    {savedStampState.label}
                  </div>
                </div>

                {/* Bottom Band of Biometric Watermark */}
                <div className="absolute bottom-0 left-0 right-0 bg-[#E6F3F6]/95 border-t-[1.5px] border-[#1E4E5F]/45 px-4 py-1.5 flex items-center justify-between">
                  <div className="leading-none">
                    <span className="block text-[7.5px] font-mono-tabular uppercase tracking-[0.24em] text-[#1E4E5F] font-bold">
                      INTERNATIONAL
                    </span>
                    <span className="block text-[15px] font-mono-tabular font-bold tracking-[0.15em] text-[#0F3644]">
                      PASSPORT
                    </span>
                  </div>

                  <div className="w-8 h-8 rounded-md border-[1.5px] border-[#0F3644] bg-[#C8E7EE] flex items-center justify-center shadow-2xs">
                    <svg
                      className="w-4 h-4 text-[#0F3644]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="4" />
                      <path d="M2 12h6M16 12h6" />
                    </svg>
                  </div>

                  <div className="leading-none text-right">
                    <span className="block text-[7.5px] font-mono-tabular uppercase tracking-[0.24em] text-[#1E4E5F] font-bold">
                      INTERNATIONAL
                    </span>
                    <span className="block text-[15px] font-mono-tabular font-bold tracking-[0.15em] text-[#0F3644]">
                      PASSPORT
                    </span>
                  </div>
                </div>
              </div>

              {/* CENTER BOOKLET SPINE FOLD CREASE */}
              <div
                className="h-2.5 w-full bg-gradient-to-b from-[#141413]/20 via-[#141413]/5 to-transparent border-b border-dashed border-[#141413]/40 flex items-center justify-between px-3"
                aria-hidden="true"
              >
                <span className="w-2 h-[1.5px] bg-[#C84B31]" />
                <span className="w-2 h-[1.5px] bg-[#C84B31]" />
              </div>

              {/* LOWER BIOMETRIC DATA PAGE */}
              <div
                className="p-3.5 space-y-3.5 relative"
                style={{
                  background:
                    'linear-gradient(180deg, #F6F3EB 0%, #EFECE2 100%)',
                }}
              >
                {/* Official Biometric Data Page Header Strip with [ Men's | Women's ] Switch */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E4E5F]/35 pb-2">
                  <span className="text-[9px] font-mono-tabular uppercase tracking-[0.14em] text-[#0F3644] font-bold">
                    PAGE 02 ·{' '}
                    {fitMode === 'womens'
                      ? "WOMEN'S 3-ZONE BIOMETRIC SHEET"
                      : 'BIOMETRIC FIT SPECIFICATION'}
                  </span>
                  {renderModeSwitchPill('passport-open')}
                </div>

                {/* ============================================================
                    WOMEN'S OPEN PASSPORT CONTENT
                   ============================================================ */}
                {fitMode === 'womens' ? (
                  <>
                    {/* Women's Biometric Summary Strip: 01/HEIGHT, 02/BUST, 03/WAIST, 04/HIP */}
                    <div
                      data-testid="passport-womens-biodata-grid"
                      className="grid grid-cols-[54px_1fr] gap-2 bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2 shadow-[2px_2px_0px_rgba(20,20,19,0.15)]"
                    >
                      <div className="rounded-lg border-[1.5px] border-[#1E4E5F] bg-[#E6F3F6] flex flex-col items-center justify-center p-1 text-[#0F3644]">
                        <KurtiTunicIcon className="w-8 h-8" strokeWidth={1.5} />
                        <span className="text-[7px] font-mono-tabular font-bold uppercase tracking-wider mt-0.5">
                          KURTI ID
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 items-center">
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            01/HEIGHT
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {wHeightCm} cm
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            02/BUST
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {formatMeasure(liveWomenBioData.bustCm, unit)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            03/WAIST
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {formatMeasure(liveWomenBioData.waistCm, unit)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            04/HIP
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#C84B31] mt-0.5 whitespace-nowrap">
                            {formatMeasure(liveWomenBioData.hipCm, unit)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Women's 2 Primary Tabs: Tab 1 (Default): Tape / Best-Fit Kurti ★ | Tab 2: Quick Setup (15s) */}
                    <div
                      className="grid grid-cols-2 gap-1.5 p-1 bg-[#E4DFD3] border-[1.5px] border-[#141413] rounded-xl"
                      role="tablist"
                      aria-label="Women's Fit Passport Calibration Mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={womenActiveTab === 'tier2'}
                        onClick={() => setWomenActiveTab('tier2')}
                        data-testid="womens-passport-tab-tier2"
                        className={`py-2 px-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                          womenActiveTab === 'tier2'
                            ? 'bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                            : 'text-[#141413]/75 hover:text-[#141413]'
                        }`}
                      >
                        Tape / Best-Fit Kurti ★
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={womenActiveTab === 'quick'}
                        onClick={() => setWomenActiveTab('quick')}
                        data-testid="womens-passport-tab-quick"
                        className={`py-2 px-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                          womenActiveTab === 'quick'
                            ? 'bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                            : 'text-[#141413]/75 hover:text-[#141413]'
                        }`}
                      >
                        Quick Setup (15s)
                      </button>
                    </div>

                    {/* WOMEN'S TAB 1: Tape / Best-Fit Kurti ★ */}
                    {womenActiveTab === 'tier2' && (
                      <div
                        className="space-y-3"
                        data-testid="womens-passport-tier2-panel"
                      >
                        {/* Compact Sub-Toggle between Body Tape (Bust/Waist/Hip) and Measure 1 Favorite Kurti/Top */}
                        <div
                          className="grid grid-cols-2 gap-1 p-0.5 bg-white border-[1.5px] border-[#141413] rounded-lg"
                          role="group"
                          aria-label="Tier 2 Measurement Method"
                        >
                          <button
                            type="button"
                            onClick={() => setWomenTier2SubMode('body_tape')}
                            data-testid="womens-submode-body-tape"
                            className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              womenTier2SubMode === 'body_tape'
                                ? 'bg-[#141413] text-[#FBF9F5]'
                                : 'text-[#141413]/75 hover:bg-[#F3EFE6]'
                            }`}
                          >
                            Body Tape (Bust/Waist/Hip)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWomenTier2SubMode('favorite_garment')
                            }
                            data-testid="womens-submode-fav-kurti"
                            className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              womenTier2SubMode === 'favorite_garment'
                                ? 'bg-[#141413] text-[#FBF9F5]'
                                : 'text-[#141413]/75 hover:bg-[#F3EFE6]'
                            }`}
                          >
                            Measure 1 Favorite Kurti/Top
                          </button>
                        </div>

                        {womenTier2SubMode === 'body_tape' ? (
                          <div
                            className="space-y-2.5"
                            data-testid="womens-body-tape-inputs"
                          >
                            <p className="text-xs text-[#141413]/80 font-medium">
                              Enter your full-around body tape measurements in{' '}
                              <strong>{unit.toUpperCase()}</strong>:
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                                <label
                                  htmlFor="womens-tape-bust"
                                  className="block text-[11px] font-bold text-[#141413] mb-1"
                                >
                                  1. Bust ({unit})
                                </label>
                                <input
                                  id="womens-tape-bust"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(wTapeBustCm, unit)}
                                  onChange={(e) =>
                                    setWTapeBustCm(
                                      convertUnitToCm(
                                        Number(e.target.value) || 0,
                                        unit
                                      )
                                    )
                                  }
                                  className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2.5 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                                <label
                                  htmlFor="womens-tape-waist"
                                  className="block text-[11px] font-bold text-[#141413] mb-1"
                                >
                                  2. Waist ({unit})
                                </label>
                                <input
                                  id="womens-tape-waist"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(wTapeWaistCm, unit)}
                                  onChange={(e) =>
                                    setWTapeWaistCm(
                                      convertUnitToCm(
                                        Number(e.target.value) || 0,
                                        unit
                                      )
                                    )
                                  }
                                  className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2.5 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                                <label
                                  htmlFor="womens-tape-hip"
                                  className="block text-[11px] font-bold text-[#141413] mb-1"
                                >
                                  3. Hip ({unit})
                                </label>
                                <input
                                  id="womens-tape-hip"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(wTapeHipCm, unit)}
                                  onChange={(e) =>
                                    setWTapeHipCm(
                                      convertUnitToCm(
                                        Number(e.target.value) || 0,
                                        unit
                                      )
                                    )
                                  }
                                  className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2.5 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                                <label
                                  htmlFor="womens-tape-height"
                                  className="block text-[11px] font-bold text-[#141413] mb-1"
                                >
                                  4. Height (cm)
                                </label>
                                <input
                                  id="womens-tape-height"
                                  type="number"
                                  min={120}
                                  max={220}
                                  value={wHeightCm}
                                  onChange={(e) =>
                                    setWHeightCm(Number(e.target.value) || 0)
                                  }
                                  className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2.5 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* Sub-Mode B: Measure 1 Favorite Kurti/Top */
                          <div
                            className="space-y-2.5"
                            data-testid="womens-fav-kurti-inputs"
                          >
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="block text-[9.5px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                                  GARMENT CUT
                                </span>
                                <div className="grid grid-cols-2 border-[1.5px] border-[#141413] rounded-lg bg-white overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setWFavGarmentType('straight_kurti')
                                    }
                                    className={`py-1.5 text-[11px] font-bold cursor-pointer ${
                                      wFavGarmentType !== 'top'
                                        ? 'bg-[#141413] text-[#FBF9F5]'
                                        : 'text-[#141413]'
                                    }`}
                                  >
                                    Kurti
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setWFavGarmentType('top')}
                                    className={`py-1.5 text-[11px] font-bold cursor-pointer ${
                                      wFavGarmentType === 'top'
                                        ? 'bg-[#141413] text-[#FBF9F5]'
                                        : 'text-[#141413]'
                                    }`}
                                  >
                                    Top
                                  </button>
                                </div>
                              </div>

                              <div>
                                <span className="block text-[9.5px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                                  HOW IT FITS YOU
                                </span>
                                <div className="grid grid-cols-3 border-[1.5px] border-[#141413] rounded-lg bg-white overflow-hidden">
                                  {(
                                    [
                                      'fitted',
                                      'regular',
                                      'relaxed',
                                    ] as WomenFitStyle[]
                                  ).map((st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={() => setWFavFitStyle(st)}
                                      className={`py-1.5 text-[10.5px] font-bold capitalize cursor-pointer ${
                                        wFavFitStyle === st
                                          ? 'bg-[#141413] text-[#FBF9F5]'
                                          : 'text-[#141413]'
                                      }`}
                                    >
                                      {st}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl px-2.5 py-1.5">
                              <span className="text-[11px] font-bold text-[#141413]">
                                Tape Method:
                              </span>
                              <div className="inline-flex border border-[#141413] rounded-md bg-white p-0.5 text-[10px] font-mono-tabular">
                                <button
                                  type="button"
                                  onClick={() => setWFavMeasureMode('half')}
                                  className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                                    wFavMeasureMode === 'half'
                                      ? 'bg-[#141413] text-white'
                                      : 'text-[#141413]/70'
                                  }`}
                                >
                                  Laid Flat (Half)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setWFavMeasureMode('full')}
                                  className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                                    wFavMeasureMode === 'full'
                                      ? 'bg-[#141413] text-white'
                                      : 'text-[#141413]/70'
                                  }`}
                                >
                                  Full Around
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5">
                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                                <label
                                  htmlFor="w-fav-bust"
                                  className="block text-[10px] font-bold text-[#141413] mb-1 truncate"
                                >
                                  Bust ({unit})
                                </label>
                                <input
                                  id="w-fav-bust"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(
                                    wFavMeasureMode === 'half'
                                      ? wFavFullBustCm / 2
                                      : wFavFullBustCm,
                                    unit
                                  )}
                                  onChange={(e) => {
                                    const cm = convertUnitToCm(
                                      Number(e.target.value) || 0,
                                      unit
                                    );
                                    setWFavFullBustCm(
                                      Math.round(
                                        (wFavMeasureMode === 'half'
                                          ? cm * 2
                                          : cm) * 10
                                      ) / 10
                                    );
                                  }}
                                  className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                                <label
                                  htmlFor="w-fav-waist"
                                  className="block text-[10px] font-bold text-[#141413] mb-1 truncate"
                                >
                                  Waist ({unit})
                                </label>
                                <input
                                  id="w-fav-waist"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(
                                    wFavMeasureMode === 'half'
                                      ? wFavFullWaistCm / 2
                                      : wFavFullWaistCm,
                                    unit
                                  )}
                                  onChange={(e) => {
                                    const cm = convertUnitToCm(
                                      Number(e.target.value) || 0,
                                      unit
                                    );
                                    setWFavFullWaistCm(
                                      Math.round(
                                        (wFavMeasureMode === 'half'
                                          ? cm * 2
                                          : cm) * 10
                                      ) / 10
                                    );
                                  }}
                                  className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                                <label
                                  htmlFor="w-fav-hip"
                                  className="block text-[10px] font-bold text-[#141413] mb-1 truncate"
                                >
                                  Hip ({unit})
                                </label>
                                <input
                                  id="w-fav-hip"
                                  type="number"
                                  step="0.5"
                                  value={convertCmToUnit(
                                    wFavMeasureMode === 'half'
                                      ? wFavFullHipCm / 2
                                      : wFavFullHipCm,
                                    unit
                                  )}
                                  onChange={(e) => {
                                    const cm = convertUnitToCm(
                                      Number(e.target.value) || 0,
                                      unit
                                    );
                                    setWFavFullHipCm(
                                      Math.round(
                                        (wFavMeasureMode === 'half'
                                          ? cm * 2
                                          : cm) * 10
                                      ) / 10
                                    );
                                  }}
                                  className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                                />
                              </div>

                              <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                                <label
                                  htmlFor="w-fav-height"
                                  className="block text-[10px] font-bold text-[#141413] mb-1 truncate"
                                >
                                  Height (cm)
                                </label>
                                <input
                                  id="w-fav-height"
                                  type="number"
                                  min={120}
                                  max={220}
                                  value={wHeightCm}
                                  onChange={(e) =>
                                    setWHeightCm(Number(e.target.value) || 0)
                                  }
                                  className="w-full border border-[#141413] rounded bg-white px-1.5 py-1 text-xs font-mono-tabular font-bold"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* WOMEN'S TAB 2: Quick Setup (15s) (Height, Usual Indian Size XS/34 – 3XL/46, Body Proportion) */}
                    {womenActiveTab === 'quick' && (
                      <div
                        className="space-y-3"
                        data-testid="womens-passport-tier1-panel"
                      >
                        {/* 1. Height Slider */}
                        <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="womens-quick-height"
                              className="text-[11px] font-mono-tabular uppercase font-bold text-[#141413]"
                            >
                              Height
                            </label>
                            <span className="text-xs font-mono-tabular font-bold text-[#C84B31]">
                              {wHeightCm} cm
                            </span>
                          </div>
                          <input
                            id="womens-quick-height"
                            type="range"
                            min={145}
                            max={185}
                            step={1}
                            value={wHeightCm}
                            onChange={(e) =>
                              setWHeightCm(Number(e.target.value))
                            }
                            className="w-full accent-[#141413] cursor-pointer"
                          />
                        </div>

                        {/* 2. Usual Indian Size (XS/34 – 3XL/46) */}
                        <div>
                          <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                            FIELD 05 · USUAL INDIAN KURTI / TOP SIZE
                          </span>
                          <div className="grid grid-cols-7 gap-1">
                            {WOMEN_INDIAN_SIZES.map((sz) => {
                              const meta = WOMEN_INDIAN_SIZE_BASELINES[sz];
                              const numTag =
                                meta.label.match(/\((\d+)\)/)?.[1] ?? '';
                              const active = wIndianSize === sz;
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => setWIndianSize(sz)}
                                  data-testid={`womens-indian-size-${sz}`}
                                  className={`py-1.5 px-1 rounded-xl border-[1.5px] border-[#141413] text-center transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#F5C542] text-[#141413] font-bold shadow-[1.5px_1.5px_0px_#141413]'
                                      : 'bg-white text-[#141413] hover:bg-[#F3EFE6]'
                                  }`}
                                >
                                  <span className="block text-[11px] font-bold leading-none">
                                    {sz}
                                  </span>
                                  <span className="block text-[9px] font-mono-tabular text-[#141413]/70 mt-0.5">
                                    ({numTag})
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Body Proportion (Balanced / Fuller Hip / Fuller Bust / Straight) */}
                        <div>
                          <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                            FIELD 06 · BODY PROPORTION
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {WOMEN_PROPORTION_LIST.map((propKey) => {
                              const mod = WOMEN_PROPORTION_MODIFIERS[propKey];
                              const active = wProportion === propKey;
                              return (
                                <button
                                  key={propKey}
                                  type="button"
                                  onClick={() => setWProportion(propKey)}
                                  data-testid={`womens-proportion-${propKey}`}
                                  className={`p-2 text-left rounded-xl border-[1.5px] border-[#141413] transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#F5C542] text-[#141413] shadow-[2px_2px_0px_#141413]'
                                      : 'bg-white text-[#141413] hover:bg-[#F3EFE6]'
                                  }`}
                                >
                                  <span className="block text-xs font-bold">
                                    {mod.label}
                                  </span>
                                  <span className="block text-[10px] text-[#141413]/70">
                                    {mod.desc}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 4. Preferred Fit Style */}
                        <div>
                          <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                            FIELD 07 · USUAL FIT PREFERENCE
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                'fitted',
                                'regular',
                                'relaxed',
                              ] as WomenFitStyle[]
                            ).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setWDefaultFitStyle(st)}
                                className={`py-1.5 px-2 rounded-xl border-[1.5px] border-[#141413] text-xs font-bold capitalize transition-all cursor-pointer ${
                                  wDefaultFitStyle === st
                                    ? 'bg-[#141413] text-[#FBF9F5]'
                                    : 'bg-white text-[#141413] hover:bg-[#F3EFE6]'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  /* ============================================================
                     MEN'S OPEN PASSPORT CONTENT (100% Intact)
                     ============================================================ */
                  <>
                    {/* Passport Identity & Bio-Data Summary Row */}
                    <div
                      data-testid="passport-biodata-grid"
                      className="grid grid-cols-[56px_1fr] gap-2 bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2 shadow-[2px_2px_0px_rgba(20,20,19,0.15)]"
                    >
                      <div className="rounded-lg border-[1.5px] border-[#1E4E5F] bg-[#E6F3F6] flex flex-col items-center justify-center p-1 text-[#0F3644]">
                        <svg
                          viewBox="0 0 48 48"
                          className="w-8 h-8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                        >
                          <path d="M16 8 C20 13, 28 13, 32 8 L43 14 L39 24 L33 20 L33 41 L15 41 L15 20 L9 24 L5 14 Z" />
                        </svg>
                        <span className="text-[7px] font-mono-tabular font-bold uppercase tracking-wider mt-0.5">
                          FIT ID
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 items-center">
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            01/HEIGHT
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {heightCm} cm
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            02/CHEST
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {formatMeasure(liveBioData.chest_cm, unit)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            03/SHLDR
                          </span>
                          <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5 whitespace-nowrap">
                            {formatMeasure(liveBioData.shoulder_cm, unit)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] font-mono-tabular uppercase tracking-wider text-[#1E4E5F] font-bold">
                            04/METHOD
                          </span>
                          <span className="block text-[11px] font-mono-tabular font-bold text-[#C84B31] mt-0.5 whitespace-nowrap">
                            {liveBioData.baselineText}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Two Clean Tabs Inside Men's Passport Data Page */}
                    <div
                      className="grid grid-cols-2 gap-1.5 p-1 bg-[#E4DFD3] border-[1.5px] border-[#141413] rounded-xl"
                      role="tablist"
                      aria-label="Fit Passport Calibration Mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'best_shirt'}
                        onClick={() => setActiveTab('best_shirt')}
                        data-testid="passport-tab-best-shirt"
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                          activeTab === 'best_shirt'
                            ? 'bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                            : 'text-[#141413]/75 hover:text-[#141413]'
                        }`}
                      >
                        1 Best-Fit Shirt ★
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'quick'}
                        onClick={() => setActiveTab('quick')}
                        data-testid="passport-tab-quick-setup"
                        className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                          activeTab === 'quick'
                            ? 'bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                            : 'text-[#141413]/75 hover:text-[#141413]'
                        }`}
                      >
                        Quick Setup (15s)
                      </button>
                    </div>

                    {/* MEN'S TAB 1: 1 Best-Fit Shirt ★ */}
                    {activeTab === 'best_shirt' && (
                      <div
                        className="space-y-3"
                        data-testid="passport-tier2-panel"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-[#141413]/85 font-medium leading-snug">
                            Measure 1 tee or shirt you love flat on a table.
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowSvgGuide((prev) => !prev)}
                            className="text-[11px] font-mono-tabular font-semibold text-[#C84B31] underline underline-offset-2 shrink-0 cursor-pointer"
                          >
                            {showSvgGuide
                              ? 'Hide Flat Guide ▴'
                              : 'Where to Measure ▾'}
                          </button>
                        </div>

                        {showSvgGuide && (
                          <MeasurementGuideDiagram
                            mode="garment"
                            garmentType={favGarmentType}
                            activeField={activeGarmentField}
                            compact
                          />
                        )}

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <span className="block text-[9.5px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                              FIELD 05 · GARMENT TYPE
                            </span>
                            <div className="grid grid-cols-2 border-[1.5px] border-[#141413] rounded-lg bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => setFavGarmentType('tshirt')}
                                className={`py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                                  favGarmentType === 'tshirt'
                                    ? 'bg-[#141413] text-[#FBF9F5]'
                                    : 'text-[#141413] hover:bg-[#F3EFE6]'
                                }`}
                              >
                                T-Shirt
                              </button>
                              <button
                                type="button"
                                onClick={() => setFavGarmentType('shirt')}
                                className={`py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                                  favGarmentType === 'shirt'
                                    ? 'bg-[#141413] text-[#FBF9F5]'
                                    : 'text-[#141413] hover:bg-[#F3EFE6]'
                                }`}
                              >
                                Shirt
                              </button>
                            </div>
                          </div>

                          <div>
                            <span className="block text-[9.5px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                              FIELD 06 · HOW IT FITS
                            </span>
                            <div className="grid grid-cols-3 border-[1.5px] border-[#141413] rounded-lg bg-white overflow-hidden">
                              {(
                                [
                                  'slim',
                                  'regular',
                                  'oversized',
                                ] as FitPreference[]
                              ).map((pref) => (
                                <button
                                  key={pref}
                                  type="button"
                                  onClick={() => setFavFitStyle(pref)}
                                  className={`py-1.5 text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                                    favFitStyle === pref
                                      ? 'bg-[#141413] text-[#FBF9F5]'
                                      : 'text-[#141413] hover:bg-[#F3EFE6]'
                                  }`}
                                >
                                  {pref}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div
                          onMouseEnter={() => setActiveGarmentField('chest')}
                          className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="passport-fav-chest"
                              className="text-xs font-bold text-[#141413] inline-flex items-center gap-1"
                            >
                              <span>1. Chest Width</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveGarmentField('chest');
                                  setShowSvgGuide(true);
                                }}
                                aria-label="Highlight chest measurement line"
                                className="text-[#141413]/60 hover:text-[#141413]"
                              >
                                <HelpCircle className="w-3.5 h-3.5" />
                              </button>
                            </label>

                            <div className="inline-flex border border-[#141413] rounded-md bg-white p-0.5 text-[10px] font-mono-tabular">
                              <button
                                type="button"
                                onClick={() => setFavChestMode('half')}
                                className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                                  favChestMode === 'half'
                                    ? 'bg-[#141413] text-white'
                                    : 'text-[#141413]/70'
                                }`}
                              >
                                Laid Flat (Half)
                              </button>
                              <button
                                type="button"
                                onClick={() => setFavChestMode('full')}
                                className={`px-2 py-0.5 rounded-xs font-bold cursor-pointer ${
                                  favChestMode === 'full'
                                    ? 'bg-[#141413] text-white'
                                    : 'text-[#141413]/70'
                                }`}
                              >
                                Full Around
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                id="passport-fav-chest"
                                type="number"
                                step="0.5"
                                value={displayedFavChestVal}
                                onFocus={() => setActiveGarmentField('chest')}
                                onChange={(e) =>
                                  handleFavChestChange(
                                    Number(e.target.value) || 0
                                  )
                                }
                                className="w-24 border-[1.5px] border-[#141413] rounded-lg bg-white px-2.5 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                              />
                              <span className="text-xs font-mono-tabular font-semibold text-[#141413]/75">
                                {unit}
                              </span>
                            </div>
                            <span className="text-xs font-mono-tabular font-semibold text-[#166534]">
                              = {formatMeasure(favFullChestCm, unit)} full chest
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div
                            onMouseEnter={() =>
                              setActiveGarmentField('shoulder')
                            }
                            className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2"
                          >
                            <label
                              htmlFor="passport-fav-shoulder"
                              className="block text-[11px] font-bold text-[#141413] mb-1 truncate"
                            >
                              2. Shoulder ({unit})
                            </label>
                            <input
                              id="passport-fav-shoulder"
                              type="number"
                              step="0.5"
                              value={convertCmToUnit(favShoulderCm, unit)}
                              onFocus={() => setActiveGarmentField('shoulder')}
                              onChange={(e) =>
                                setFavShoulderCm(
                                  convertUnitToCm(
                                    Number(e.target.value) || 0,
                                    unit
                                  )
                                )
                              }
                              className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                            />
                          </div>

                          <div
                            onMouseEnter={() => setActiveGarmentField('length')}
                            className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2"
                          >
                            <label
                              htmlFor="passport-fav-length"
                              className="block text-[11px] font-bold text-[#141413] mb-1 truncate"
                            >
                              3. Length ({unit})
                            </label>
                            <input
                              id="passport-fav-length"
                              type="number"
                              step="0.5"
                              value={convertCmToUnit(favLengthCm, unit)}
                              onFocus={() => setActiveGarmentField('length')}
                              onChange={(e) =>
                                setFavLengthCm(
                                  convertUnitToCm(
                                    Number(e.target.value) || 0,
                                    unit
                                  )
                                )
                              }
                              className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                            />
                          </div>

                          <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2">
                            <label
                              htmlFor="passport-tier2-height"
                              className="block text-[11px] font-bold text-[#141413] mb-1 truncate"
                            >
                              Height (cm)
                            </label>
                            <input
                              id="passport-tier2-height"
                              type="number"
                              min={120}
                              max={220}
                              value={heightCm}
                              onChange={(e) =>
                                setHeightCm(Number(e.target.value) || 0)
                              }
                              className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* MEN'S TAB 2: Quick Setup (15s) */}
                    {activeTab === 'quick' && (
                      <div
                        className="space-y-3"
                        data-testid="passport-tier1-panel"
                      >
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor="passport-quick-height"
                                className="text-[11px] font-mono-tabular uppercase font-bold text-[#141413]"
                              >
                                Height
                              </label>
                              <span className="text-xs font-mono-tabular font-bold text-[#C84B31]">
                                {heightCm} cm
                              </span>
                            </div>
                            <input
                              id="passport-quick-height"
                              type="range"
                              min={150}
                              max={205}
                              step={1}
                              value={heightCm}
                              onChange={(e) =>
                                setHeightCm(Number(e.target.value))
                              }
                              className="w-full accent-[#141413] cursor-pointer"
                            />
                          </div>

                          <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2.5">
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor="passport-quick-weight"
                                className="text-[11px] font-mono-tabular uppercase font-bold text-[#141413]"
                              >
                                Weight
                              </label>
                              <span className="text-xs font-mono-tabular font-bold text-[#C84B31]">
                                {weightKg} kg
                              </span>
                            </div>
                            <input
                              id="passport-quick-weight"
                              type="range"
                              min={45}
                              max={125}
                              step={1}
                              value={weightKg}
                              onChange={(e) =>
                                setWeightKg(Number(e.target.value))
                              }
                              className="w-full accent-[#141413] cursor-pointer"
                            />
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                            FIELD 05 · CHEST &amp; SHOULDER BUILD
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {TORSO_BUILDS.map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => setTorsoBuild(b.id)}
                                className={`p-2 text-left rounded-xl border-[1.5px] border-[#141413] transition-all cursor-pointer ${
                                  torsoBuild === b.id
                                    ? 'bg-[#F5C542] text-[#141413] shadow-[2px_2px_0px_#141413]'
                                    : 'bg-white text-[#141413] hover:bg-[#F3EFE6]'
                                }`}
                              >
                                <span className="block text-xs font-bold">
                                  {b.label}
                                </span>
                                <span className="block text-[10px] text-[#141413]/70">
                                  {b.desc}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] font-mono-tabular uppercase tracking-wider text-[#0F3644] font-bold mb-1">
                            FIELD 06 · USUAL FIT PREFERENCE
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                'slim',
                                'regular',
                                'oversized',
                              ] as FitPreference[]
                            ).map((pref) => (
                              <button
                                key={pref}
                                type="button"
                                onClick={() => setDefaultPreference(pref)}
                                className={`py-1.5 px-2 rounded-xl border-[1.5px] border-[#141413] text-xs font-bold capitalize transition-all cursor-pointer ${
                                  defaultPreference === pref
                                    ? 'bg-[#141413] text-[#FBF9F5]'
                                    : 'bg-white text-[#141413] hover:bg-[#F3EFE6]'
                                }`}
                              >
                                {pref}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Inline Physiological Bounds Warning Box (Tailor Red #C84B31) */}
                {hasValidationErrors && (
                  <div
                    role="alert"
                    data-testid="passport-validation-error"
                    className="rounded-xl border-[1.5px] border-[#C84B31] bg-[#FEF2F2] px-3 py-2 text-[#C84B31] space-y-1 shadow-[2px_2px_0px_#C84B31]"
                  >
                    {passportValidationErrors.map((err) => (
                      <p
                        key={err.field}
                        className="text-[11px] font-mono-tabular font-bold leading-snug"
                      >
                        {err.message}
                      </p>
                    ))}
                  </div>
                )}

                {/* Official Passport Machine-Readable Zone (MRZ) Strip at Bottom of Open Page */}
                <div
                  className="mt-2 pt-2 border-t-[1.5px] border-dashed border-[#1E4E5F]/40 bg-white/80 rounded-lg px-2.5 py-1.5 font-mono-tabular text-[9.5px] leading-tight tracking-[0.12em] text-[#1E293B] select-all overflow-hidden"
                  data-testid="passport-mrz-strip"
                >
                  <div className="truncate">{mrzLine1}</div>
                  <div className="truncate">{mrzLine2}</div>
                </div>
              </div>
            </div>

            {/* Yellow CTA: Save & Stamp Passport */}
            <button
              type="button"
              onClick={handleSave}
              disabled={hasValidationErrors}
              data-testid="save-stamp-passport-cta"
              className={`w-full py-3 px-6 rounded-full border-[1.5px] border-[#141413] font-serif-editorial font-bold text-sm tracking-wide transition-all ${
                hasValidationErrors
                  ? 'bg-[#E4DFD3] text-[#141413]/50 cursor-not-allowed opacity-75'
                  : 'bg-[#F5C542] text-[#141413] shadow-[3px_3px_0px_#141413] hover:translate-y-[-1px] active:translate-y-[1px] cursor-pointer'
              }`}
            >
              {hasValidationErrors
                ? 'Fix Out-of-Range Measurements to Save'
                : 'Save & Stamp Passport'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
