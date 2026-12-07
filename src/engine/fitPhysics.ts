import {
  AnatomicalCallout,
  FabricOverride,
  FabricProfile,
  FitMeterReading,
  FitPassport,
  FitPreference,
  FitStatusTone,
  FitVerdict,
  GarmentCategory,
  GarmentFitAnalysis,
  GarmentSKU,
  HemLandingClass,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
  TorsoBuild,
} from '../types/fit';
import {
  classifySizeStatusTag,
  getDrapeVisualTag,
  getPhysicalTightChestThresholdCm,
  getQualitativeTierBadge,
} from './stylistCopy';

const CM_PER_INCH = 2.54;

/**
 * Maps compact UI fabric override ('standard' | 'stretchy' | 'linen') + category to internal FabricProfile.
 */
export function resolveFabricProfile(
  category: GarmentCategory,
  override: FabricOverride
): FabricProfile {
  if (override === 'stretchy') return 'slight-stretch';
  if (override === 'linen') return 'linen-shrink';
  return category === 'tshirt' ? 'heavy-cotton' : 'non-stretch';
}

export function convertCmToUnit(cm: number, unit: MeasurementUnit): number {
  const raw = unit === 'in' ? cm / CM_PER_INCH : cm;
  return Math.round(raw * 10) / 10;
}

export function convertUnitToCm(value: number, unit: MeasurementUnit): number {
  const raw = unit === 'in' ? value * CM_PER_INCH : value;
  return Math.round(raw * 10) / 10;
}

export function formatUnitValue(
  roundedVal: number,
  unit: MeasurementUnit,
  options?: { signed?: boolean; includeUnit?: boolean }
): string {
  const clean = Math.round(roundedVal * 10) / 10;
  const absFormatted = Math.abs(clean).toFixed(1).replace(/\.0$/, '');
  const sign =
    clean > 0
      ? options?.signed
        ? '+'
        : ''
      : clean < 0
      ? '-'
      : options?.signed
      ? '+'
      : '';
  const unitSuffix = options?.includeUnit === false ? '' : ` ${unit}`;
  return `${sign}${absFormatted}${unitSuffix}`;
}

export function formatMeasure(
  cm: number,
  unit: MeasurementUnit,
  options?: { signed?: boolean; includeUnit?: boolean }
): string {
  const converted = convertCmToUnit(cm, unit);
  return formatUnitValue(converted, unit, options);
}

/**
 * Computes direct subtraction (Garment - Body) from the rounded display values
 * in the active unit so that Displayed Garment - Displayed Body === Displayed Difference
 * with zero 0.1 rounding drift.
 */
export function computeDisplayDifference(
  garmentCm: number,
  bodyCm: number,
  unit: MeasurementUnit
): {
  bodyDisplay: number;
  garmentDisplay: number;
  diffDisplay: number;
  bodyText: string;
  garmentText: string;
  diffText: string;
} {
  const bodyDisplay = convertCmToUnit(bodyCm, unit);
  const garmentDisplay = convertCmToUnit(garmentCm, unit);
  const diffDisplay = Math.round((garmentDisplay - bodyDisplay) * 10) / 10;

  return {
    bodyDisplay,
    garmentDisplay,
    diffDisplay,
    bodyText: formatUnitValue(bodyDisplay, unit),
    garmentText: formatUnitValue(garmentDisplay, unit),
    diffText: formatUnitValue(diffDisplay, unit, { signed: true }),
  };
}

/**
 * Computes displayed formula addition (halfShoulder + sleeve = total) directly
 * from the rounded display values so displayed math never contradicts itself by 0.1.
 */
export function computeDisplayReachFormula(
  shoulderCm: number,
  sleeveCm: number,
  unit: MeasurementUnit
): {
  halfShoulderDisplay: number;
  sleeveDisplay: number;
  totalDisplay: number;
  halfShoulderText: string;
  sleeveText: string;
  totalText: string;
} {
  const halfShoulderDisplay = convertCmToUnit(shoulderCm / 2, unit);
  const sleeveDisplay = convertCmToUnit(sleeveCm, unit);
  const totalDisplay =
    Math.round((halfShoulderDisplay + sleeveDisplay) * 10) / 10;

  return {
    halfShoulderDisplay,
    sleeveDisplay,
    totalDisplay,
    halfShoulderText: formatUnitValue(halfShoulderDisplay, unit),
    sleeveText: formatUnitValue(sleeveDisplay, unit),
    totalText: formatUnitValue(totalDisplay, unit),
  };
}

/**
 * Tier 1 Anthropometric Estimator (Drillis & Contini proportions):
 * Derives anatomical body measurements (in cm) from height (cm), weight (kg), and torso build.
 * Default arm length estimate: 0.34 * height_cm.
 */
export function deriveBodyMeasurementsFromTier1(
  height_cm: number,
  weight_kg: number,
  torso_build: TorsoBuild
): {
  chest_cm: number;
  shoulder_cm: number;
  arm_length_cm: number;
  torso_length_cm: number;
} {
  const safeHeight = Math.min(220, Math.max(120, height_cm));
  const safeWeight = Math.min(165, Math.max(38, weight_kg));
  const bmi = safeWeight / Math.pow(safeHeight / 100, 2);

  const buildChestOffset: Record<TorsoBuild, number> = {
    Lean: -3.0,
    Athletic: 1.5,
    Broad: 4.0,
    Fuller: 5.5,
  };
  const buildShoulderOffset: Record<TorsoBuild, number> = {
    Lean: -1.4,
    Athletic: 1.4,
    Broad: 2.6,
    Fuller: 1.0,
  };

  const rawChest =
    56.5 +
    safeHeight * 0.11 +
    bmi * 0.95 +
    buildChestOffset[torso_build];

  const rawShoulder =
    21.8 +
    safeHeight * 0.105 +
    bmi * 0.18 +
    buildShoulderOffset[torso_build];

  // Drillis & Contini anthropometric arm length: 0.34 * height_cm
  const rawArmLength = safeHeight * 0.34;
  const rawTorsoLength =
    safeHeight * 0.365 + (torso_build === 'Fuller' ? 1.2 : 0);

  return {
    chest_cm: Math.round(rawChest * 10) / 10,
    shoulder_cm: Math.round(rawShoulder * 10) / 10,
    arm_length_cm: Math.round(rawArmLength * 10) / 10,
    torso_length_cm: Math.round(rawTorsoLength * 10) / 10,
  };
}

/**
 * Tier 2 Helper: Reverse-calibrates body dimensions from a user's favorite well-fitting garment flat-lay specs.
 * Subtracts the matching Knit (T-Shirt) vs. Woven (Shirt) pattern-cutting ease band so inferred body chest
 * stays accurate for both tees and shirts.
 */
export function calibrateBodyFromFavoriteGarment(
  garmentChestCm: number,
  garmentShoulderCm: number,
  garmentLengthCm: number,
  garmentFitType: FitPreference,
  currentHeightCm: number,
  garmentCategory: GarmentCategory = 'tshirt'
): {
  chest_cm: number;
  shoulder_cm: number;
  arm_length_cm: number;
  torso_length_cm: number;
} {
  // Knit (tshirt) ease bands: Slim [4..8] (mid 6), Regular [9..14] (mid 11.5), Oversized [15..24] (16)
  // Woven (shirt) ease bands: Slim [7..10] (mid 8.5), Regular [11..15] (mid 13), Oversized [16..24] (19)
  const knitEaseSubtractor: Record<FitPreference, number> = {
    slim: 6.0,
    regular: 11.5,
    oversized: 16.0,
  };
  const wovenEaseSubtractor: Record<FitPreference, number> = {
    slim: 8.5,
    regular: 13.0,
    oversized: 19.0,
  };

  const easeSubtractor =
    garmentCategory === 'shirt'
      ? wovenEaseSubtractor[garmentFitType]
      : knitEaseSubtractor[garmentFitType];

  const shoulderSubtractor: Record<FitPreference, number> = {
    slim: 0.4,
    regular: 1.4,
    oversized: 5.5,
  };
  const lengthSubtractor: Record<FitPreference, number> = {
    slim: 5.5,
    regular: 7.0,
    oversized: 10.5,
  };

  return {
    chest_cm:
      Math.round(
        Math.min(180, Math.max(55, garmentChestCm - easeSubtractor)) * 10
      ) / 10,
    shoulder_cm:
      Math.round(
        Math.min(
          65,
          Math.max(30, garmentShoulderCm - shoulderSubtractor[garmentFitType])
        ) * 10
      ) / 10,
    arm_length_cm: Math.round(currentHeightCm * 0.34 * 10) / 10,
    torso_length_cm:
      Math.round(
        Math.max(40, garmentLengthCm - lengthSubtractor[garmentFitType]) * 10
      ) / 10,
  };
}

/**
 * 1. Separate Knit (T-Shirt) vs. Woven (Shirt) Chest Ease Bands:
 * - tshirt (standard cotton knit): Slim +4 to +8 cm; Regular +9 to +14 cm; Oversized +15 to +24 cm.
 * - shirt (standard woven non-stretch): Slim +7 to +10 cm; Regular +11 to +15 cm; Oversized +16 to +24 cm.
 * - If Stretchy Blend ('slight-stretch'): shift woven ease targets down by 2.0 cm.
 */
export function getTargetChestEaseBand(
  preference: FitPreference,
  fabric: FabricProfile,
  category: GarmentCategory = 'tshirt'
): [number, number] {
  if (category === 'shirt') {
    const stretchShift = fabric === 'slight-stretch' ? -2.0 : 0;
    if (preference === 'slim') return [7 + stretchShift, 10 + stretchShift];
    if (preference === 'regular') return [11 + stretchShift, 15 + stretchShift];
    return [16 + stretchShift, 24 + stretchShift];
  }

  // tshirt (knit)
  if (preference === 'slim') return [4, 8];
  if (preference === 'regular') return [9, 14];
  return [15, 24];
}

/**
 * 2. Shoulder Drop Band Per Side = (garmentShoulder - userShoulder) / 2:
 * - Slim: -0.5 to +1.0 cm/side
 * - Regular: 0 to +1.8 cm/side
 * - Oversized: +2.5 to +5.5 cm/side (+1.0 to +2.2 in/side)
 */
export function getTargetShoulderDropPerSideBand(
  preference: FitPreference
): [number, number] {
  if (preference === 'slim') return [-0.5, 1.0];
  if (preference === 'regular') return [0.0, 1.8];
  return [2.5, 5.5];
}

export function getTargetShoulderDeltaBand(
  preference: FitPreference
): [number, number] {
  const [minSide, maxSide] = getTargetShoulderDropPerSideBand(preference);
  return [minSide * 2, maxSide * 2];
}

/**
 * 4. Height-Anchored Garment Length (HPS to Hem % of Height):
 * lengthRatio = effectiveGarmentLength / heightCm
 * - < 0.365: Cropped / Above Belt
 * - 0.365-0.385: Clean Belt-Line
 * - 0.385-0.415: Standard Mid-Fly (Ideal Slim & Regular)
 * - 0.415-0.440: Extended Low-Hip (Ideal Oversized)
 * - > 0.440: Long / Tunic Length
 */
export function classifyHeightAnchoredLength(
  effectiveGarmentLengthCm: number,
  heightCm: number
): HemLandingClass {
  const safeHeight = heightCm >= 120 ? heightCm : heightCm / 0.365;
  const lengthRatio = effectiveGarmentLengthCm / safeHeight;

  if (lengthRatio < 0.365) {
    return 'Cropped / Above Belt';
  }
  if (lengthRatio < 0.385) {
    return 'Clean Belt-Line';
  }
  if (lengthRatio <= 0.415) {
    return 'Standard Mid-Fly';
  }
  if (lengthRatio <= 0.44) {
    return 'Extended Low-Hip';
  }
  return 'Long / Tunic Length';
}

export function classifyTorsoHemLanding(
  effectiveGarmentLengthCm: number,
  heightOrTorsoCm: number
): HemLandingClass {
  return classifyHeightAnchoredLength(effectiveGarmentLengthCm, heightOrTorsoCm);
}

/**
 * Helper to map a value relative to an ideal [min, max] window onto a 0..100 visual meter
 * where 50 is dead-center Ideal, < 33 is Tight/Short, and > 67 is Loose/Long.
 */
function computeMeterPosition(
  val: number,
  idealMin: number,
  idealMax: number,
  spanPad: number
): number {
  const mid = (idealMin + idealMax) / 2;
  const halfBand = Math.max(0.5, (idealMax - idealMin) / 2);
  if (val >= idealMin && val <= idealMax) {
    const ratio = (val - mid) / halfBand;
    return Math.round(50 + ratio * 14);
  }
  if (val < idealMin) {
    const deficitRatio = Math.min(1, (idealMin - val) / spanPad);
    return Math.round(Math.max(6, 36 - deficitRatio * 30));
  }
  const excessRatio = Math.min(1, (val - idealMax) / spanPad);
  return Math.round(Math.min(94, 64 + excessRatio * 30));
}

/**
 * Evaluates a single size specification against a user's FitPassport and chosen FitPreference.
 */
export function evaluateSizeFit(
  spec: SizeSpec,
  passport: FitPassport,
  targetPreference: FitPreference,
  garment: Pick<
    GarmentSKU,
    'category' | 'sleeve_style' | 'fabric_profile' | 'gsm'
  >,
  unit: MeasurementUnit = 'cm'
): FitVerdict {
  const returnOffset = passport.return_offset_cm ?? 0;
  const userChest = passport.chest_cm + returnOffset;
  const userShoulder = passport.shoulder_cm;
  const userHeight = Math.max(145, passport.height_cm);
  // Default anthropometric arm length estimate: 0.34 * heightCm (or direct tape in Tier 2)
  const userArm =
    passport.tier === 2 && passport.arm_length_cm > 0
      ? passport.arm_length_cm
      : Math.round(userHeight * 0.34 * 10) / 10;

  // 1. Chest Ease Physics (with Pure Linen -2.5cm wash shrinkage & Knit vs. Woven bands)
  const chestShrinkage = garment.fabric_profile === 'linen-shrink' ? -2.5 : 0;
  const effectiveChestCm =
    Math.round((spec.chest_cm + chestShrinkage) * 10) / 10;
  const rawChestEase = Math.round((spec.chest_cm - userChest) * 10) / 10;
  const effectiveChestEase =
    Math.round((effectiveChestCm - userChest) * 10) / 10;

  const targetEaseRange = getTargetChestEaseBand(
    targetPreference,
    garment.fabric_profile,
    garment.category
  );
  const [easeMin, easeMax] = targetEaseRange;

  const physicalTightLimit = getPhysicalTightChestThresholdCm(
    garment.category,
    garment.fabric_profile
  );

  let chestScore = 100;
  let chestTone: FitStatusTone = 'ideal';

  if (effectiveChestEase <= physicalTightLimit) {
    chestScore = Math.max(
      5,
      35 - (physicalTightLimit - effectiveChestEase) * 12
    );
    chestTone = 'critical';
  } else if (effectiveChestEase >= easeMin && effectiveChestEase <= easeMax) {
    const mid = (easeMin + easeMax) / 2;
    const distFromMid = Math.abs(effectiveChestEase - mid);
    chestScore = Math.max(90, Math.round(100 - distFromMid * 1.5));
    chestTone = 'ideal';
  } else if (effectiveChestEase < easeMin) {
    const deficit = easeMin - effectiveChestEase;
    chestScore = Math.max(25, Math.round(88 - deficit * 10));
    chestTone = deficit > 3.5 ? 'critical' : 'warning';
  } else {
    const excess = effectiveChestEase - easeMax;
    chestScore = Math.max(30, Math.round(88 - excess * 8.5));
    chestTone = excess > 5.5 ? 'critical' : 'warning';
  }

  // 2. Shoulder Drop Physics (Per Side = (garmentShoulder - userShoulder) / 2)
  const shoulderDelta = Math.round((spec.shoulder_cm - userShoulder) * 10) / 10;
  const shoulderDropPerSide = Math.round((shoulderDelta / 2) * 10) / 10;
  const targetDropPerSideRange =
    getTargetShoulderDropPerSideBand(targetPreference);
  const [dropSideMin, dropSideMax] = targetDropPerSideRange;

  let shoulderScore = 100;
  let shoulderTone: FitStatusTone = 'ideal';

  if (
    shoulderDropPerSide >= dropSideMin &&
    shoulderDropPerSide <= dropSideMax
  ) {
    shoulderScore = 100;
    shoulderTone = 'ideal';
  } else if (shoulderDropPerSide < dropSideMin) {
    const deficitSide = dropSideMin - shoulderDropPerSide;
    shoulderScore = Math.max(25, Math.round(90 - deficitSide * 24));
    shoulderTone =
      shoulderDropPerSide < -0.9 || deficitSide > 1.8 ? 'critical' : 'warning';
  } else {
    const excessSide = shoulderDropPerSide - dropSideMax;
    shoulderScore = Math.max(35, Math.round(90 - excessSide * 18));
    shoulderTone = excessSide > 2.2 ? 'critical' : 'warning';
  }

  // 3. Fit-Aware Sleeve Reach (Back-to-Cuff for Shirt vs. Upper-Arm Ratio for T-Shirt)
  const garmentReach =
    Math.round((spec.shoulder_cm / 2 + spec.sleeve_cm) * 10) / 10;
  const sleevePastShoulder =
    Math.round((garmentReach - userShoulder / 2) * 10) / 10;
  const upperArmLenEst = Math.round(0.186 * userHeight * 10) / 10;
  const upperArmCoverageRatio =
    Math.round((sleevePastShoulder / Math.max(1, upperArmLenEst)) * 1000) /
    1000;

  let userTargetReach: number;
  let sleeveDelta: number;
  let sleeveScore = 100;
  let sleeveTone: FitStatusTone = 'ideal';
  let slvMeterVal: number;
  let slvMeterMin: number;
  let slvMeterMax: number;
  let slvMeterPad: number;

  if (garment.category === 'shirt' || garment.sleeve_style === 'full-sleeve') {
    // Full-sleeve shirt: compare garmentReach against (userShoulder / 2) + userArmLen
    // Ideal wrist landing: -1.0 to +2.5 cm
    userTargetReach = Math.round((userShoulder / 2 + userArm) * 10) / 10;
    sleeveDelta = Math.round((garmentReach - userTargetReach) * 10) / 10;
    const slvMin = -1.0;
    const slvMax = 2.5;
    slvMeterVal = sleeveDelta;
    slvMeterMin = slvMin;
    slvMeterMax = slvMax;
    slvMeterPad = 4.0;

    if (sleeveDelta >= slvMin && sleeveDelta <= slvMax) {
      sleeveScore = 100;
      sleeveTone = 'ideal';
    } else if (sleeveDelta < slvMin) {
      const shortBy = slvMin - sleeveDelta;
      sleeveScore = Math.max(25, Math.round(86 - shortBy * 15));
      sleeveTone = sleeveDelta < -2.5 || shortBy > 2.0 ? 'critical' : 'warning';
    } else {
      const longBy = sleeveDelta - slvMax;
      sleeveScore = Math.max(40, Math.round(88 - longBy * 11));
      sleeveTone = longBy > 3.5 ? 'critical' : 'warning';
    }
  } else {
    // Half-sleeve T-Shirt: compare pastShoulder against upperArmLen = 0.186 * heightCm
    // Slim / Regular target: 55%-72% of upperArmLen (mid-bicep)
    // Oversized target: 80%-102% of upperArmLen (lower bicep to elbow-grazing)
    const [ratioMin, ratioMax]: [number, number] =
      targetPreference === 'oversized' ? [0.8, 1.02] : [0.55, 0.72];
    const ratioMid = (ratioMin + ratioMax) / 2;
    const targetPastShoulderMid = upperArmLenEst * ratioMid;

    userTargetReach =
      Math.round((userShoulder / 2 + targetPastShoulderMid) * 10) / 10;
    sleeveDelta = Math.round((garmentReach - userTargetReach) * 10) / 10;

    const minPastShoulder = upperArmLenEst * ratioMin;
    const maxPastShoulder = upperArmLenEst * ratioMax;
    slvMeterVal = sleevePastShoulder;
    slvMeterMin = minPastShoulder;
    slvMeterMax = maxPastShoulder;
    slvMeterPad = upperArmLenEst * 0.22;

    if (
      upperArmCoverageRatio >= ratioMin &&
      upperArmCoverageRatio <= ratioMax
    ) {
      sleeveScore = 100;
      sleeveTone = 'ideal';
    } else if (upperArmCoverageRatio < ratioMin) {
      const deficitPct = (ratioMin - upperArmCoverageRatio) * 100;
      sleeveScore = Math.max(30, Math.round(88 - deficitPct * 2.4));
      sleeveTone = deficitPct > 16 ? 'critical' : 'warning';
    } else {
      const excessPct = (upperArmCoverageRatio - ratioMax) * 100;
      sleeveScore = Math.max(40, Math.round(88 - excessPct * 2.0));
      sleeveTone = excessPct > 18 ? 'critical' : 'warning';
    }
  }

  // 4. Height-Anchored Garment Length (HPS to Hem % of Height, with Pure Linen -1.5cm wash shrinkage)
  const lengthShrinkage = garment.fabric_profile === 'linen-shrink' ? -1.5 : 0;
  const effectiveLengthCm =
    Math.round((spec.length_cm + lengthShrinkage) * 10) / 10;
  const lengthRatio =
    Math.round((effectiveLengthCm / userHeight) * 1000) / 1000;

  const [lenRatioMin, lenRatioMax]: [number, number] =
    targetPreference === 'oversized' ? [0.415, 0.44] : [0.385, 0.415];
  const lenRatioMid = (lenRatioMin + lenRatioMax) / 2;

  const targetLengthRangeEst: [number, number] = [
    Math.round(userHeight * lenRatioMin * 10) / 10,
    Math.round(userHeight * lenRatioMax * 10) / 10,
  ];
  const targetLengthMidEst = Math.round(userHeight * lenRatioMid * 10) / 10;
  const lengthDelta =
    Math.round((effectiveLengthCm - targetLengthMidEst) * 10) / 10;

  const hemLanding = classifyHeightAnchoredLength(
    effectiveLengthCm,
    userHeight
  );

  // Trigger physical skin-tight cling & stomach ride-up ONLY when actual physical chest ease <= 1.0 cm
  const isPhysicallyTightRideUp = effectiveChestEase <= 1.0;
  const renderedHemLanding = isPhysicallyTightRideUp
    ? 'Rides Up (Above Belt)'
    : hemLanding;

  let lengthScore = 100;
  let lengthTone: FitStatusTone = 'ideal';

  if (
    !isPhysicallyTightRideUp &&
    effectiveLengthCm >= targetLengthRangeEst[0] &&
    effectiveLengthCm <= targetLengthRangeEst[1]
  ) {
    lengthScore = 100;
    lengthTone = 'ideal';
  } else if (
    isPhysicallyTightRideUp ||
    effectiveLengthCm < targetLengthRangeEst[0]
  ) {
    const shortCm = Math.max(0, targetLengthRangeEst[0] - effectiveLengthCm);
    lengthScore = isPhysicallyTightRideUp
      ? 35
      : Math.max(35, Math.round(88 - shortCm * 10));
    lengthTone =
      isPhysicallyTightRideUp || lengthRatio < 0.365 ? 'critical' : 'warning';
  } else {
    const longCm = effectiveLengthCm - targetLengthRangeEst[1];
    lengthScore = Math.max(40, Math.round(88 - longCm * 9));
    lengthTone = lengthRatio > 0.445 || longCm > 4.0 ? 'critical' : 'warning';
  }

  // 5. Unclamped raw fit error (never clamped to 0!) & hard veto check
  const easeMid = (easeMin + easeMax) / 2;
  const dropMid = (dropSideMin + dropSideMax) / 2;

  const rawChestError =
    effectiveChestEase <= physicalTightLimit
      ? 60 + (physicalTightLimit - effectiveChestEase) * 8.0
      : effectiveChestEase < easeMin
      ? 12 + (easeMin - effectiveChestEase) * 5.0
      : effectiveChestEase > easeMax + 5.5
      ? 45 + (effectiveChestEase - easeMax) * 6.0
      : effectiveChestEase > easeMax
      ? 10 + (effectiveChestEase - easeMax) * 3.8
      : Math.abs(effectiveChestEase - easeMid) * 1.8;

  const rawShoulderError =
    shoulderDropPerSide < -1.2
      ? 50 + (-1.2 - shoulderDropPerSide) * 14
      : shoulderDropPerSide < dropSideMin
      ? 8 + (dropSideMin - shoulderDropPerSide) * 9
      : shoulderDropPerSide > dropSideMax
      ? 8 + (shoulderDropPerSide - dropSideMax) * 7
      : Math.abs(shoulderDropPerSide - dropMid) * 2.5;

  const rawSleeveError =
    garment.category === 'shirt' && sleeveDelta < -3.5
      ? 45 + (-3.5 - sleeveDelta) * 10
      : Math.max(0, 100 - sleeveScore) * 0.35;

  const rawLengthError = Math.max(0, 100 - lengthScore) * 0.25;

  const rawError =
    Math.round(
      (rawChestError + rawShoulderError + rawSleeveError + rawLengthError) * 10
    ) / 10;

  const hasTightVeto =
    effectiveChestEase <= physicalTightLimit ||
    shoulderDropPerSide < -1.2 ||
    (garment.category === 'shirt' && sleeveDelta < -3.5);

  const hasOversizeVeto =
    effectiveChestEase > easeMax + 5.5 ||
    (effectiveChestEase > 25.0 && shoulderDropPerSide > 5.8);

  const isVetoed = hasTightVeto || hasOversizeVeto;

  // Keep match_score unclamped in rank differentiation so ties never happen
  const matchScore = Math.round((1000 - rawError) * 10) / 10;

  let overallTone: FitStatusTone = 'ideal';
  if (
    isVetoed ||
    chestTone === 'critical' ||
    shoulderTone === 'critical' ||
    sleeveTone === 'critical'
  ) {
    overallTone = 'critical';
  } else if (
    chestTone === 'warning' ||
    shoulderTone === 'warning' ||
    sleeveTone === 'warning' ||
    lengthTone === 'warning'
  ) {
    overallTone = 'warning';
  }

  // 6. Plain-English Layer 1 Fit Meters
  const chestPos = computeMeterPosition(
    effectiveChestEase,
    easeMin,
    easeMax,
    7.5
  );
  let chestHumanLabel = `Ideal ${capitalize(targetPreference)} Room`;
  if (effectiveChestEase <= physicalTightLimit) {
    chestHumanLabel =
      garment.category === 'shirt'
        ? 'Restrictive · Button Pull'
        : 'Restrictive & Tight';
  } else if (effectiveChestEase < easeMin) {
    chestHumanLabel =
      targetPreference === 'oversized'
        ? 'Fitted (Not Oversized)'
        : 'Fitted (Snugger)';
  } else if (effectiveChestEase > easeMax) {
    chestHumanLabel =
      chestTone === 'critical' ? 'Overly Baggy Drape' : 'Extra Roomy Drape';
  }

  const shoulderPos = computeMeterPosition(
    shoulderDropPerSide,
    dropSideMin,
    dropSideMax,
    2.5
  );
  let shoulderHumanLabel =
    targetPreference === 'oversized'
      ? 'Ideal Drop-Shoulder'
      : 'Aligned on Shoulder Bone';
  if (shoulderDropPerSide < dropSideMin) {
    shoulderHumanLabel =
      shoulderDropPerSide < -0.5
        ? 'Pinches Upper Back'
        : targetPreference === 'oversized'
        ? 'Less Drop Than Oversized'
        : 'Narrow Across Shoulders';
  } else if (shoulderDropPerSide > dropSideMax) {
    shoulderHumanLabel = 'Heavy Slouching Drop';
  }

  const combinedLenSlvTone: FitStatusTone =
    sleeveTone === 'critical' || lengthTone === 'critical'
      ? 'critical'
      : sleeveTone === 'warning' || lengthTone === 'warning'
      ? 'warning'
      : 'ideal';
  const slvPos = computeMeterPosition(
    slvMeterVal,
    slvMeterMin,
    slvMeterMax,
    slvMeterPad
  );
  const lenPos = computeMeterPosition(
    effectiveLengthCm,
    targetLengthRangeEst[0],
    targetLengthRangeEst[1],
    5.0
  );
  const lengthSleevePos = Math.round(slvPos * 0.55 + lenPos * 0.45);

  let lengthSleeveHumanLabel =
    garment.sleeve_style === 'full-sleeve'
      ? 'Hits Wrist & Clean Hem'
      : 'Balanced Bicep & Hip Line';
  if (isPhysicallyTightRideUp) {
    lengthSleeveHumanLabel = 'Rides Up Above Belt';
  } else if (slvMeterVal < slvMeterMin) {
    lengthSleeveHumanLabel =
      garment.sleeve_style === 'full-sleeve'
        ? 'Sleeves Stop Short of Wrist'
        : 'High-Cut Short Sleeves';
  } else if (effectiveLengthCm < targetLengthRangeEst[0]) {
    lengthSleeveHumanLabel = 'Cropped High at Belt';
  } else if (slvMeterVal > slvMeterMax) {
    lengthSleeveHumanLabel =
      garment.sleeve_style === 'full-sleeve'
        ? 'Sleeves Stack Past Wrist'
        : 'Long Elbow-Covering Sleeve';
  } else if (effectiveLengthCm > targetLengthRangeEst[1]) {
    lengthSleeveHumanLabel = 'Long Tunic-Length Hem';
  }

  const meters: [FitMeterReading, FitMeterReading, FitMeterReading] = [
    {
      id: 'chest',
      title: 'Chest & Torso',
      position_pct: chestPos,
      short_human_label: chestHumanLabel,
      tone: chestTone,
    },
    {
      id: 'shoulders',
      title: 'Shoulders',
      position_pct: shoulderPos,
      short_human_label: shoulderHumanLabel,
      tone: shoulderTone,
    },
    {
      id: 'length_sleeves',
      title: 'Length & Sleeves',
      position_pct: lengthSleevePos,
      short_human_label: lengthSleeveHumanLabel,
      tone: combinedLenSlvTone,
    },
  ];

  // 7. Layer 2 Detailed Tailor Math Callouts
  const callouts: AnatomicalCallout[] = [];
  const easeDisplay = formatMeasure(effectiveChestEase, unit, { signed: true });
  const shrinkNote =
    garment.fabric_profile === 'linen-shrink'
      ? ` (after ${formatMeasure(-2.5, unit, { signed: true })} linen wash shrinkage)`
      : '';

  callouts.push({
    zone: 'chest',
    label: 'Chest Ease',
    metric_text: easeDisplay,
    summary:
      chestTone === 'ideal'
        ? `Delivers ${easeDisplay} chest room${shrinkNote} inside the ${targetPreference} target band.`
        : effectiveChestEase < easeMin
        ? `Only ${easeDisplay} ease${shrinkNote} — snugger than ${targetPreference}.`
        : `Adds ${easeDisplay} ease${shrinkNote} — looser than ${targetPreference}.`,
    tone: chestTone,
  });

  const dropDisplay = formatMeasure(Math.abs(shoulderDropPerSide), unit);
  callouts.push({
    zone: 'shoulder',
    label: 'Shoulder Seam',
    metric_text: `${formatMeasure(shoulderDropPerSide, unit, { signed: true })}/side`,
    summary:
      shoulderDropPerSide >= 1.2
        ? `Drops ${dropDisplay} per side past your shoulder bone.`
        : shoulderDropPerSide >= -0.4
        ? `Aligns within ${dropDisplay} of your natural shoulder bone.`
        : `Sits ${dropDisplay} per side inside your shoulder bone.`,
    tone: shoulderTone,
  });

  const sleeveDeltaAbs = formatMeasure(Math.abs(sleeveDelta), unit);
  const coveragePct = Math.round(upperArmCoverageRatio * 100);
  callouts.push({
    zone: 'sleeve',
    label: 'Effective Sleeve Reach',
    metric_text: formatMeasure(sleeveDelta, unit, { signed: true }),
    summary:
      garment.sleeve_style === 'full-sleeve'
        ? Math.abs(sleeveDelta) <= 0.4
          ? 'Lands squarely on your wrist bone.'
          : sleeveDelta > 0
          ? `Extends ${sleeveDeltaAbs} past wrist bone.`
          : `Stops ${sleeveDeltaAbs} short of wrist bone.`
        : `Covers ${coveragePct}% of upper arm (Est.).`,
    tone: sleeveTone,
  });

  callouts.push({
    zone: 'length',
    label: 'Garment Length',
    metric_text: formatMeasure(lengthDelta, unit, { signed: true }),
    summary: renderedHemLanding,
    tone: lengthTone,
  });

  let verdictHeadline = `Ideal ${capitalize(targetPreference)} Fit`;
  if (overallTone === 'warning') {
    verdictHeadline =
      effectiveChestEase < easeMin
        ? `Snugger Than ${capitalize(targetPreference)}`
        : effectiveChestEase > easeMax
        ? `Roomier Than ${capitalize(targetPreference)}`
        : `Alternative ${capitalize(targetPreference)} Fit`;
  } else if (overallTone === 'critical') {
    verdictHeadline =
      effectiveChestEase <= physicalTightLimit || shoulderDropPerSide < -0.9
        ? 'Too Tight Across Frame'
        : effectiveChestEase > easeMax + 5.5
        ? 'Excessively Oversized'
        : `Outside ${capitalize(targetPreference)} Fit`;
  }

  // Initial status tag (refined in analyzeGarmentFit once bestSize is identified)
  const initialStatusTag = classifySizeStatusTag(
    {
      size: spec.size,
      effective_chest_ease_cm: effectiveChestEase,
      target_ease_range_cm: targetEaseRange,
      shoulder_drop_per_side_cm: shoulderDropPerSide,
      sleeve_delta_cm: sleeveDelta,
    },
    !isVetoed && overallTone === 'ideal',
    garment.category,
    garment.fabric_profile
  );

  const qualitativeTierBadge = getQualitativeTierBadge(
    initialStatusTag,
    targetPreference
  );
  const drapeTag = getDrapeVisualTag(effectiveChestEase);

  return {
    size: spec.size,
    spec,
    target_preference: targetPreference,
    match_score: matchScore,
    raw_error: rawError,
    is_vetoed: isVetoed,
    overall_tone: overallTone,
    verdict_headline: verdictHeadline,
    verdict_subline: qualitativeTierBadge,
    size_status_tag: initialStatusTag,
    qualitative_tier_badge: qualitativeTierBadge,
    drape_tag: drapeTag,
    is_physically_tight_ride_up: isPhysicallyTightRideUp,
    effective_chest_cm: effectiveChestCm,
    raw_chest_ease_cm: rawChestEase,
    effective_chest_ease_cm: effectiveChestEase,
    target_ease_range_cm: targetEaseRange,
    shoulder_delta_cm: shoulderDelta,
    shoulder_drop_per_side_cm: shoulderDropPerSide,
    target_shoulder_drop_per_side_range_cm: targetDropPerSideRange,
    garment_reach_cm: garmentReach,
    user_target_reach_cm: userTargetReach,
    sleeve_delta_cm: sleeveDelta,
    sleeve_past_shoulder_cm: sleevePastShoulder,
    upper_arm_len_est_cm: upperArmLenEst,
    upper_arm_coverage_ratio: upperArmCoverageRatio,
    effective_length_cm: effectiveLengthCm,
    target_length_mid_est_cm: targetLengthMidEst,
    target_length_range_est_cm: targetLengthRangeEst,
    length_ratio_to_height: lengthRatio,
    length_delta_cm: lengthDelta,
    hem_landing: hemLanding,
    rendered_hem_landing: renderedHemLanding,
    meters,
    callouts,
  };
}

export function analyzeGarmentFit(
  garment: Pick<
    GarmentSKU,
    'sizes' | 'category' | 'sleeve_style' | 'fabric_profile' | 'gsm'
  >,
  passport: FitPassport,
  targetPreference: FitPreference,
  unit: MeasurementUnit = 'cm'
): GarmentFitAnalysis {
  const rawVerdicts = garment.sizes.map((spec) =>
    evaluateSizeFit(spec, passport, targetPreference, garment, unit)
  );

  // 1. First consider ONLY non-vetoed sizes and pick the one with the lowest unclamped raw_error
  const nonVetoed = rawVerdicts
    .filter((v) => !v.is_vetoed)
    .sort((a, b) => (a.raw_error ?? 0) - (b.raw_error ?? 0));

  const sortedAllByRawError = [...rawVerdicts].sort(
    (a, b) => (a.raw_error ?? 0) - (b.raw_error ?? 0)
  );

  const bestSize: SizeLabel | null =
    nonVetoed.length > 0 ? nonVetoed[0].size : null;

  const closestFallback = sortedAllByRawError[0];
  const recommendedSize: SizeLabel = bestSize ?? closestFallback.size;

  // Finalize exact size_status_tag and qualitative_tier_badge knowing bestSize (or null if out-of-range)
  const verdicts = rawVerdicts.map((v) => {
    const isBestPick = bestSize !== null && v.size === bestSize;
    const isClosestFallback =
      bestSize === null && v.size === closestFallback.size;
    const statusTag = classifySizeStatusTag(
      v,
      isBestPick,
      garment.category,
      garment.fabric_profile
    );
    const tierBadge = getQualitativeTierBadge(
      statusTag,
      targetPreference,
      bestSize === null
    );
    const closestFallbackLabel:
      | 'Closest (Still Too Tight)'
      | 'Closest (Still Too Loose)'
      | undefined = isClosestFallback
      ? v.effective_chest_ease_cm < v.target_ease_range_cm[0] ||
        v.shoulder_drop_per_side_cm < -1.2 ||
        (garment.category === 'shirt' && v.sleeve_delta_cm < -3.5)
        ? 'Closest (Still Too Tight)'
        : 'Closest (Still Too Loose)'
      : undefined;

    return {
      ...v,
      size_status_tag: statusTag,
      qualitative_tier_badge: tierBadge,
      verdict_subline: closestFallbackLabel ?? tierBadge,
      is_closest_fallback: isClosestFallback,
      closest_fallback_label: closestFallbackLabel,
    };
  });

  const verdictsBySize = verdicts.reduce((acc, v) => {
    acc[v.size] = v;
    return acc;
  }, {} as Record<SizeLabel, FitVerdict>);

  const recommendedVerdict = verdictsBySize[recommendedSize];
  const rankedVerdicts = sortedAllByRawError.map((v) => verdictsBySize[v.size]);

  return {
    bestSize,
    recommended_size: recommendedSize,
    recommended_verdict: recommendedVerdict,
    ranked_verdicts: rankedVerdicts,
    verdicts_by_size: verdictsBySize,
  };
}

/**
 * Local deterministic parser for pasted size chart text (works 100% offline without an API key,
 * or as an instant pre-parser before/alongside Gemini Flash).
 */
export function parseRawSizeChartTextLocally(
  rawText: string,
  garmentType: GarmentCategory
): SizeSpec[] | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sizeOrder: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const parsedRows: SizeSpec[] = [];

  for (const line of lines) {
    const matchSize = line.match(
      /^(?:size\s*)?(XS|XXL|XL|S|M|L)\b[\s:|-]*(.*)$/i
    );
    if (!matchSize) continue;

    const sizeTag = matchSize[1].toUpperCase() as SizeLabel;
    if (!sizeOrder.includes(sizeTag)) continue;

    const nums = (matchSize[2].match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (nums.length < 2) continue;

    let chest = nums[0];
    let shoulder = nums[1] ?? (garmentType === 'tshirt' ? 50 : 45);
    let length = nums[2] ?? 72;
    let sleeve = nums[3] ?? (garmentType === 'tshirt' ? 23 : 62);

    if (chest >= 18 && chest <= 27 && length >= 24 && length <= 33) {
      chest = chest * 2 * CM_PER_INCH;
      shoulder = shoulder * CM_PER_INCH;
      length = length * CM_PER_INCH;
      sleeve = sleeve * CM_PER_INCH;
    } else if (chest >= 34 && chest <= 56 && length >= 24 && length <= 34) {
      chest = chest * CM_PER_INCH;
      shoulder = shoulder * CM_PER_INCH;
      length = length * CM_PER_INCH;
      sleeve = sleeve * CM_PER_INCH;
    } else if (chest >= 46 && chest <= 68 && length >= 62 && length <= 84) {
      chest = chest * 2;
    }

    parsedRows.push({
      size: sizeTag,
      chest_cm: Math.round(chest * 10) / 10,
      shoulder_cm: Math.round(shoulder * 10) / 10,
      length_cm: Math.round(length * 10) / 10,
      sleeve_cm: Math.round(sleeve * 10) / 10,
    });
  }

  return parsedRows.length > 0 ? parsedRows : null;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
