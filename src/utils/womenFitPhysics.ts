import {
  AnatomicalCallout,
  DrapeVisualTag,
  FabricOverride,
  FitMeterReading,
  FitPassport,
  FitPreference,
  FitStatusTone,
  FitVerdict,
  GarmentFitAnalysis,
  GarmentSKU,
  HemLandingClass,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
  SizeStatusTag,
  WomenBodyProfile,
  WomenBodyProportion,
  WomenFabricBehavior,
  WomenFitStyle,
  WomenGarmentType,
  WomenIndianSizeLabel,
  WomenKurtiHemLanding,
  WomenTopHemLanding,
  WomenZoneMathDetail,
} from '../types/fit';

/**
 * Tier 1 (Quick 15s Setup — No Tape) baseline mapping from Indian size labels (body measurements in cm)
 */
export const WOMEN_INDIAN_SIZE_BASELINES: Record<
  WomenIndianSizeLabel,
  { label: string; bustCm: number; waistCm: number; hipCm: number }
> = {
  XS: { label: 'XS (34)', bustCm: 81, waistCm: 66, hipCm: 89 },
  S: { label: 'S (36)', bustCm: 86, waistCm: 71, hipCm: 94 },
  M: { label: 'M (38)', bustCm: 91, waistCm: 76, hipCm: 99 },
  L: { label: 'L (40)', bustCm: 96, waistCm: 81, hipCm: 104 },
  XL: { label: 'XL (42)', bustCm: 102, waistCm: 87, hipCm: 110 },
  XXL: { label: 'XXL (44)', bustCm: 107, waistCm: 92, hipCm: 115 },
  '3XL': { label: '3XL (46)', bustCm: 112, waistCm: 98, hipCm: 120 },
};

/**
 * Deterministic silhouette modifiers for Women's Tier 1 Quick Setup
 */
export const WOMEN_PROPORTION_MODIFIERS: Record<
  WomenBodyProportion,
  {
    label: string;
    desc: string;
    bustDeltaCm: number;
    waistDeltaCm: number;
    hipDeltaCm: number;
  }
> = {
  balanced: {
    label: 'Balanced',
    desc: 'Proportional bust & hip',
    bustDeltaCm: 0,
    waistDeltaCm: 0,
    hipDeltaCm: 0,
  },
  pear: {
    label: 'Fuller Hip (Pear)',
    desc: 'Curvier lower frame (+6 cm hip)',
    bustDeltaCm: -2,
    waistDeltaCm: -2,
    hipDeltaCm: 6,
  },
  busty: {
    label: 'Fuller Bust',
    desc: 'Fuller upper frame (+5 cm bust)',
    bustDeltaCm: 5,
    waistDeltaCm: 1,
    hipDeltaCm: -2,
  },
  straight: {
    label: 'Straight / Athletic',
    desc: 'Relaxed waist & sleeker hip',
    bustDeltaCm: 0,
    waistDeltaCm: 5,
    hipDeltaCm: -3,
  },
};

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Auto-estimates women's seam-to-seam shoulder bone width in cm from height and bust
 * if omitted by the user.
 */
export function estimateWomenShoulderCm(
  heightCm: number,
  bustCm: number
): number {
  const raw = heightCm * 0.175 + bustCm * 0.105;
  return round1(clamp(raw, 30.0, 65.0));
}

/**
 * Tier 1: Derive body Bust, Waist, Hip, and Shoulder from Height, Usual Indian Size, and Body Proportion
 */
export function deriveWomenBodyFromTier1(
  heightCm: number,
  indianSize: WomenIndianSizeLabel,
  proportion: WomenBodyProportion
): {
  bustCm: number;
  waistCm: number;
  hipCm: number;
  shoulderCm: number;
} {
  const base = WOMEN_INDIAN_SIZE_BASELINES[indianSize];
  const mod = WOMEN_PROPORTION_MODIFIERS[proportion];

  const bustCm = round1(clamp(base.bustCm + mod.bustDeltaCm, 55, 180));
  const waistCm = round1(clamp(base.waistCm + mod.waistDeltaCm, 55, 180));
  const hipCm = round1(clamp(base.hipCm + mod.hipDeltaCm, 55, 180));
  const shoulderCm = estimateWomenShoulderCm(heightCm, bustCm);

  return {
    bustCm,
    waistCm,
    hipCm,
    shoulderCm,
  };
}

/**
 * Tier 2 (Option B): Back-calculate true body Bust, Waist, Hip, and Shoulder from 1 favorite Kurti or Top
 * measured either Laid Flat (Half) or Full Around, given how it fits (Fitted | Regular | Relaxed).
 */
export function calibrateWomenBodyFromFavoriteGarment(params: {
  garmentBustCm: number;
  garmentWaistCm?: number;
  garmentHipCm?: number;
  garmentShoulderCm?: number;
  measureMode: 'half' | 'full';
  howItFits: WomenFitStyle;
  garmentType: WomenGarmentType;
  heightCm: number;
}): {
  bustCm: number;
  waistCm: number;
  hipCm: number;
  shoulderCm: number;
} {
  const mult = params.measureMode === 'half' ? 2 : 1;
  const fullBust = params.garmentBustCm * mult;
  const fullWaist =
    params.garmentWaistCm && params.garmentWaistCm > 0
      ? params.garmentWaistCm * mult
      : fullBust - 8;
  const fullHip =
    params.garmentHipCm && params.garmentHipCm > 0
      ? params.garmentHipCm * mult
      : fullBust + 7;

  const easeByStyle: Record<
    WomenFitStyle,
    { bustEase: number; waistEase: number; hipEase: number; shoulderEase: number }
  > = {
    fitted: { bustEase: 4.5, waistEase: 5.5, hipEase: 5.5, shoulderEase: 0.5 },
    regular: { bustEase: 8.0, waistEase: 9.5, hipEase: 8.5, shoulderEase: 1.5 },
    relaxed: { bustEase: 12.5, waistEase: 14.0, hipEase: 13.0, shoulderEase: 3.0 },
  };

  const ease = easeByStyle[params.howItFits];
  const bustCm = round1(clamp(fullBust - ease.bustEase, 55, 180));
  const waistCm = round1(clamp(fullWaist - ease.waistEase, 55, 180));

  // If the favorite garment was an A-line kurti or top and hip wasn't explicitly measured cleanly,
  // ensure hip stays anatomically consistent
  const rawBodyHip =
    params.garmentType === 'aline_kurti' && fullHip - fullBust > 16
      ? bustCm + 8
      : fullHip - ease.hipEase;
  const hipCm = round1(clamp(rawBodyHip, 55, 180));

  const shoulderCm =
    params.garmentShoulderCm && params.garmentShoulderCm > 0
      ? round1(clamp(params.garmentShoulderCm - ease.shoulderEase, 30.0, 65.0))
      : estimateWomenShoulderCm(params.heightCm, bustCm);

  return {
    bustCm,
    waistCm,
    hipCm,
    shoulderCm,
  };
}

export function mapFabricOverrideToWomenBehavior(
  fabricOverride: FabricOverride
): WomenFabricBehavior {
  if (fabricOverride === 'stretchy') return 'stretchy';
  if (fabricOverride === 'linen') return 'linen';
  return 'cotton';
}

export function mapWomenFitStyleToPreference(
  style: WomenFitStyle
): FitPreference {
  if (style === 'fitted') return 'slim';
  if (style === 'relaxed') return 'oversized';
  return 'regular';
}

export function mapPreferenceToWomenFitStyle(
  pref: FitPreference
): WomenFitStyle {
  if (pref === 'slim') return 'fitted';
  if (pref === 'oversized') return 'relaxed';
  return 'regular';
}

/**
 * Converts a WomenBodyProfile into a compatible FitPassport so existing 2D/3D Cutting-Mat
 * components and header chips work without modification.
 */
export function womenProfileToFitPassport(
  profile: WomenBodyProfile
): FitPassport {
  const shoulderCm =
    profile.shoulderCm ??
    estimateWomenShoulderCm(profile.heightCm, profile.bustCm);
  return {
    tier: profile.tier === 'tier2' ? 2 : 1,
    accuracy_pct: profile.tier === 'tier2' ? 95 : 85,
    height_cm: profile.heightCm,
    weight_kg: 58,
    torso_build: 'Athletic',
    default_preference: mapWomenFitStyleToPreference(
      profile.defaultFitStyle ?? 'regular'
    ),
    chest_cm: profile.bustCm,
    shoulder_cm: shoulderCm,
    arm_length_cm: round1(profile.heightCm * 0.33),
    torso_length_cm: round1(profile.heightCm * 0.36),
    calibrated_from_garment_label: profile.calibratedFromLabel,
    saved_closet_ids: [],
    updated_at: profile.updatedAt ?? new Date().toISOString(),
  };
}

export function classifyWomenKurtiHemLanding(
  hemRatio: number
): WomenKurtiHemLanding {
  if (hemRatio < 0.52) return 'High-Thigh';
  if (hemRatio < 0.61) return 'Above-Knee';
  if (hemRatio < 0.68) return 'Knee-Length';
  if (hemRatio < 0.76) return 'Below-Knee / Midi';
  return 'Calf-Length';
}

export function classifyWomenTopHemLanding(
  hemRatio: number
): WomenTopHemLanding {
  if (hemRatio < 0.305) return 'Cropped';
  if (hemRatio < 0.355) return 'Waist-Skimming';
  if (hemRatio < 0.415) return 'Mid-Hip';
  return 'Low-Hip / Tunic';
}

function getWomenEaseBands(
  garmentType: WomenGarmentType,
  fitStyle: WomenFitStyle,
  fabric: WomenFabricBehavior
): {
  bustRange: [number, number];
  bustVetoMin: number;
  waistRange: [number, number];
  waistVetoMin: number;
  hipRange: [number, number];
  hipVetoMin: number;
} {
  // Stretchy knit/lycra reduces required minimum ease by 3.5 cm
  const stretchOffset = fabric === 'stretchy' ? 3.5 : 0;

  if (garmentType === 'straight_kurti') {
    if (fitStyle === 'fitted') {
      return {
        bustRange: [4.0 - stretchOffset, 7.5 - stretchOffset * 0.5],
        bustVetoMin: 2.5 - stretchOffset,
        waistRange: [4.5 - stretchOffset, 9.5 - stretchOffset * 0.5],
        waistVetoMin: 2.5 - stretchOffset,
        hipRange: [4.5 - stretchOffset, 8.5 - stretchOffset * 0.5],
        hipVetoMin: 3.0 - stretchOffset,
      };
    }
    if (fitStyle === 'relaxed') {
      return {
        bustRange: [10.0 - stretchOffset * 0.5, 16.0],
        bustVetoMin: 6.0 - stretchOffset,
        waistRange: [10.0 - stretchOffset * 0.5, 18.0],
        waistVetoMin: 6.0 - stretchOffset,
        hipRange: [9.5 - stretchOffset * 0.5, 16.0],
        hipVetoMin: 5.5 - stretchOffset,
      };
    }
    // Regular Straight Kurti: Woven regular sweet spot +6 to +11 cm at Bust & Hip; tight veto below +4 cm
    return {
      bustRange: [6.0 - stretchOffset, 11.0 - stretchOffset * 0.4],
      bustVetoMin: 4.0 - stretchOffset,
      waistRange: [6.0 - stretchOffset, 14.0 - stretchOffset * 0.4],
      waistVetoMin: 3.5 - stretchOffset,
      hipRange: [6.0 - stretchOffset, 11.0 - stretchOffset * 0.4],
      hipVetoMin: 4.0 - stretchOffset,
    };
  }

  if (garmentType === 'aline_kurti') {
    if (fitStyle === 'fitted') {
      return {
        bustRange: [4.0 - stretchOffset, 7.5 - stretchOffset * 0.5],
        bustVetoMin: 2.5 - stretchOffset,
        waistRange: [5.0 - stretchOffset, 12.0],
        waistVetoMin: 2.0 - stretchOffset,
        hipRange: [10.0, 28.0],
        hipVetoMin: -99, // Non-blocking flared hip
      };
    }
    if (fitStyle === 'relaxed') {
      return {
        bustRange: [9.5 - stretchOffset * 0.5, 15.5],
        bustVetoMin: 5.5 - stretchOffset,
        waistRange: [10.0 - stretchOffset * 0.5, 22.0],
        waistVetoMin: 5.0 - stretchOffset,
        hipRange: [14.0, 34.0],
        hipVetoMin: -99,
      };
    }
    // Regular A-Line Kurti
    return {
      bustRange: [6.0 - stretchOffset, 11.0 - stretchOffset * 0.4],
      bustVetoMin: 4.0 - stretchOffset,
      waistRange: [6.5 - stretchOffset, 16.0],
      waistVetoMin: 2.5 - stretchOffset,
      hipRange: [12.0, 30.0],
      hipVetoMin: -99,
    };
  }

  // Top / Tee ('top')
  if (fitStyle === 'fitted') {
    return {
      bustRange: [3.0 - stretchOffset, 7.0 - stretchOffset * 0.5],
      bustVetoMin: 1.5 - stretchOffset,
      waistRange: [4.0 - stretchOffset, 10.0 - stretchOffset * 0.5],
      waistVetoMin: 2.0 - stretchOffset,
      hipRange: [4.0 - stretchOffset, 12.0],
      hipVetoMin: -99, // Hip non-blocking for tops
    };
  }
  if (fitStyle === 'relaxed') {
    return {
      bustRange: [10.0 - stretchOffset * 0.5, 17.0],
      bustVetoMin: 6.0 - stretchOffset,
      waistRange: [10.0 - stretchOffset * 0.5, 20.0],
      waistVetoMin: 5.5 - stretchOffset,
      hipRange: [8.0, 22.0],
      hipVetoMin: -99,
    };
  }
  // Regular Top
  return {
    bustRange: [5.5 - stretchOffset, 10.5 - stretchOffset * 0.4],
    bustVetoMin: 3.5 - stretchOffset,
    waistRange: [6.0 - stretchOffset, 14.0 - stretchOffset * 0.4],
    waistVetoMin: 3.0 - stretchOffset,
    hipRange: [6.0 - stretchOffset, 14.0],
    hipVetoMin: -99,
  };
}

function computeMeterPosition(
  val: number,
  minIdeal: number,
  maxIdeal: number,
  span: number
): number {
  const mid = (minIdeal + maxIdeal) / 2;
  const halfBand = Math.max(0.5, (maxIdeal - minIdeal) / 2);

  if (val >= minIdeal && val <= maxIdeal) {
    const t = (val - mid) / halfBand;
    return Math.round(clamp(50 + t * 14, 36, 64));
  }
  if (val < minIdeal) {
    const deficit = minIdeal - val;
    const pct = 35 - (deficit / span) * 31;
    return Math.round(clamp(pct, 5, 35));
  }
  const excess = val - maxIdeal;
  const pct = 65 + (excess / span) * 31;
  return Math.round(clamp(pct, 65, 95));
}

/**
 * Resolve row measurements with conservative fallback estimation when a chart omits waist or hip.
 */
export function resolveWomenRowSpec(
  spec: SizeSpec,
  garmentType: WomenGarmentType
): {
  rawBustCm: number;
  rawWaistCm: number;
  rawHipCm: number;
  rawShoulderCm: number;
  waistEstimated: boolean;
  hipEstimated: boolean;
  shoulderEstimated: boolean;
} {
  const rawBustCm = round1(
    Number(spec.bust_cm ?? spec.bust ?? spec.chest_cm ?? 96)
  );

  const hasExplicitWaist =
    (spec.waist_cm !== undefined && spec.waist_cm > 0) ||
    (spec.waist !== undefined && spec.waist > 0);
  const rawWaistCm = hasExplicitWaist
    ? round1(Number(spec.waist_cm ?? spec.waist))
    : round1(
        garmentType === 'straight_kurti'
          ? rawBustCm - 6.0
          : garmentType === 'aline_kurti'
          ? rawBustCm - 4.0
          : rawBustCm - 5.0
      );

  const hasExplicitHip =
    (spec.hip_cm !== undefined && spec.hip_cm > 0) ||
    (spec.hip !== undefined && spec.hip > 0);
  const rawHipCm = hasExplicitHip
    ? round1(Number(spec.hip_cm ?? spec.hip))
    : round1(
        garmentType === 'straight_kurti'
          ? rawBustCm + 6.5
          : garmentType === 'aline_kurti'
          ? rawBustCm + 16.0
          : rawBustCm + 5.0
      );

  const hasExplicitShoulder = spec.shoulder_cm !== undefined && spec.shoulder_cm > 0;
  const rawShoulderCm = hasExplicitShoulder
    ? round1(spec.shoulder_cm)
    : round1(clamp(32.0 + (rawBustCm - 80) * 0.35, 35.0, 45.0));

  return {
    rawBustCm,
    rawWaistCm,
    rawHipCm,
    rawShoulderCm,
    waistEstimated: !hasExplicitWaist,
    hipEstimated: !hasExplicitHip,
    shoulderEstimated: !hasExplicitShoulder,
  };
}

/**
 * Purely deterministic 3-zone physics engine for Women's Tops, Straight Kurtis & A-Line Kurtis.
 */
export function analyzeWomenGarmentFit(
  garment: GarmentSKU,
  profile: WomenBodyProfile,
  womenGarmentType: WomenGarmentType,
  fitStyle: WomenFitStyle,
  fabricOverride: FabricOverride = 'standard',
  _unit: MeasurementUnit = 'cm'
): GarmentFitAnalysis {
  const fabric = mapFabricOverrideToWomenBehavior(fabricOverride);
  const washShrinkageCm = fabric === 'linen' ? 2.5 : 0;
  const lengthShrinkageCm = fabric === 'linen' ? 1.5 : 0;
  const userShoulderCm =
    profile.shoulderCm ??
    estimateWomenShoulderCm(profile.heightCm, profile.bustCm);

  const bands = getWomenEaseBands(womenGarmentType, fitStyle, fabric);
  const bustMid = (bands.bustRange[0] + bands.bustRange[1]) / 2;
  const waistMid = (bands.waistRange[0] + bands.waistRange[1]) / 2;
  const hipMid = (bands.hipRange[0] + bands.hipRange[1]) / 2;

  const hipNonBlocking =
    womenGarmentType === 'aline_kurti' || womenGarmentType === 'top';

  // Determine best individual size for Bust and best individual size for Hip (for split-size detection)
  let bestBustSize: SizeLabel = garment.sizes[0]?.size ?? 'M';
  let bestBustScore = -Infinity;

  let bestHipSize: SizeLabel = garment.sizes[0]?.size ?? 'M';
  let bestHipScore = -Infinity;

  // For split-size comparison on Tops/Kurtis, compare against standard hip comfort sweet spot (+6 to +11 cm)
  const splitHipTargetMid = fitStyle === 'fitted' ? 6.0 : fitStyle === 'relaxed' ? 12.0 : 8.5;
  const splitHipMinEase = fitStyle === 'fitted' ? 3.0 : 4.0;

  for (const spec of garment.sizes) {
    const resolved = resolveWomenRowSpec(spec, womenGarmentType);
    const effBust = resolved.rawBustCm - washShrinkageCm;
    const effHip = resolved.rawHipCm - washShrinkageCm;

    const dBust = effBust - profile.bustCm;
    const bustVetoPenalty = dBust < bands.bustVetoMin ? 60 : 0;
    const bScore = 100 - Math.abs(dBust - bustMid) * 4.5 - bustVetoPenalty;
    if (bScore > bestBustScore) {
      bestBustScore = bScore;
      bestBustSize = spec.size;
    }

    const dHip = effHip - profile.hipCm;
    const hipVetoPenalty =
      dHip < splitHipMinEase - (fabric === 'stretchy' ? 3.5 : 0) ? 60 : 0;
    const hScore =
      100 - Math.abs(dHip - splitHipTargetMid) * 4.5 - hipVetoPenalty;
    if (hScore > bestHipScore) {
      bestHipScore = hScore;
      bestHipSize = spec.size;
    }
  }

  const sizeOrder: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const bustSizeIdx = sizeOrder.indexOf(bestBustSize);
  const hipSizeIdx = sizeOrder.indexOf(bestHipSize);
  const sizeStepDiff =
    bustSizeIdx >= 0 && hipSizeIdx >= 0 ? Math.abs(hipSizeIdx - bustSizeIdx) : 0;

  // Split-Size & Tailor Verdict trigger:
  // Whenever best Bust size and best Hip size disagree by >= 1 size on a Straight Kurti or Fitted Top
  let splitSizeAdvice: string | null = null;
  if (
    sizeStepDiff >= 1 &&
    (womenGarmentType === 'straight_kurti' ||
      (womenGarmentType === 'top' && fitStyle === 'fitted'))
  ) {
    if (hipSizeIdx > bustSizeIdx) {
      if (womenGarmentType === 'straight_kurti') {
        splitSizeAdvice = `Bust fits ${bestBustSize}, Hip needs ${bestHipSize} — buy Size ${bestHipSize} for side-slit & hip comfort (easy side-seam nip at bust/waist) or switch to an A-Line cut in Size ${bestBustSize} for zero tailoring.`;
      } else {
        splitSizeAdvice = `Bust fits ${bestBustSize}, Hip needs ${bestHipSize} — choose Size ${bestBustSize} if the top hem lands at or above mid-hip, or size up to ${bestHipSize} for lower-hip ease.`;
      }
    } else {
      splitSizeAdvice = `Bust needs ${bestBustSize}, Hip fits ${bestHipSize} — buy Size ${bestBustSize} so the bust & shoulder seam sit without pulling, with a relaxed drape over the hips.`;
    }
  }

  // Evaluate all sizes in the chart
  const evaluated = garment.sizes.map((spec) => {
    const resolved = resolveWomenRowSpec(spec, womenGarmentType);
    const effectiveBustCm = round1(resolved.rawBustCm - washShrinkageCm);
    const effectiveWaistCm = round1(resolved.rawWaistCm - washShrinkageCm);
    const effectiveHipCm = round1(resolved.rawHipCm - washShrinkageCm);
    const effectiveShoulderCm = resolved.rawShoulderCm;
    const effectiveLengthCm = round1(spec.length_cm - lengthShrinkageCm);

    const deltaBustCm = round1(effectiveBustCm - profile.bustCm);
    const deltaWaistCm = round1(effectiveWaistCm - profile.waistCm);
    const deltaHipCm = round1(effectiveHipCm - profile.hipCm);
    const deltaShoulderCm = round1(effectiveShoulderCm - userShoulderCm);

    const hemRatio = round1((effectiveLengthCm / profile.heightCm) * 100) / 100;
    const hemLanding =
      womenGarmentType === 'top'
        ? classifyWomenTopHemLanding(effectiveLengthCm / profile.heightCm)
        : classifyWomenKurtiHemLanding(effectiveLengthCm / profile.heightCm);

    // 1. Bust & Shoulder Tone + Score
    let bustTone: FitStatusTone = 'ideal';
    let bustPenalty = 0;
    let bustLabel = `Ideal ${capitalize(fitStyle)} Bust`;

    if (deltaBustCm < bands.bustVetoMin) {
      bustTone = 'critical';
      bustPenalty += 45 + (bands.bustVetoMin - deltaBustCm) * 7;
      bustLabel =
        deltaBustCm <= 1.0 ? 'Tight · Pulls at Bust' : 'Too Snug at Bust';
    } else if (deltaBustCm < bands.bustRange[0]) {
      bustTone = 'warning';
      bustPenalty += (bands.bustRange[0] - deltaBustCm) * 5.5;
      bustLabel = 'Close / Snug Bust';
    } else if (deltaBustCm > bands.bustRange[1] + 5.5) {
      bustTone = 'critical';
      bustPenalty += 28 + (deltaBustCm - bands.bustRange[1]) * 4.2;
      bustLabel = 'Oversized / Pooly at Bust';
    } else if (deltaBustCm > bands.bustRange[1]) {
      bustTone = 'warning';
      bustPenalty += (deltaBustCm - bands.bustRange[1]) * 3.8;
      bustLabel = 'Relaxed Room at Bust';
    }

    // 2. Waist Tone + Score
    let waistTone: FitStatusTone = 'ideal';
    let waistPenalty = 0;
    let waistLabel = 'Comfortable Waist Taper';

    if (deltaWaistCm < bands.waistVetoMin) {
      waistTone = 'critical';
      waistPenalty += 38 + (bands.waistVetoMin - deltaWaistCm) * 6;
      waistLabel = 'Constricts Waist';
    } else if (deltaWaistCm < bands.waistRange[0]) {
      waistTone = 'warning';
      waistPenalty += (bands.waistRange[0] - deltaWaistCm) * 4.5;
      waistLabel = 'Contoured / Snug Waist';
    } else if (deltaWaistCm > bands.waistRange[1] + 7) {
      waistTone = 'warning';
      waistPenalty += (deltaWaistCm - bands.waistRange[1]) * 2.2;
      waistLabel = 'Boxy / Unshaped Waist';
    } else if (deltaWaistCm > bands.waistRange[1]) {
      waistTone = 'ideal';
      waistPenalty += (deltaWaistCm - bands.waistRange[1]) * 1.2;
      waistLabel = 'Easy Relaxed Waist';
    }

    // 3. Hip & Hem Tone + Score (Cut-Aware!)
    let hipTone: FitStatusTone = 'ideal';
    let hipPenalty = 0;
    let hipLabel = '';

    if (womenGarmentType === 'straight_kurti') {
      if (deltaHipCm < bands.hipVetoMin) {
        hipTone = 'critical';
        hipPenalty += 48 + (bands.hipVetoMin - deltaHipCm) * 7.5;
        hipLabel = `Pulls at Hip Slit · ${hemLanding}`;
      } else if (deltaHipCm < bands.hipRange[0]) {
        hipTone = 'warning';
        hipPenalty += (bands.hipRange[0] - deltaHipCm) * 5.5;
        hipLabel = `Snug at Hip · ${hemLanding}`;
      } else if (deltaHipCm > bands.hipRange[1] + 6.5) {
        hipTone = 'warning';
        hipPenalty += (deltaHipCm - bands.hipRange[1]) * 3.2;
        hipLabel = `Wide Hip Frame · ${hemLanding}`;
      } else {
        hipTone = 'ideal';
        hipPenalty += Math.abs(deltaHipCm - hipMid) * 1.1;
        hipLabel = `Clean Slit Drape · ${hemLanding}`;
      }
    } else if (womenGarmentType === 'aline_kurti') {
      // A-Line / Flared Kurti: Hip is flared/non-blocking!
      hipTone = 'ideal';
      hipPenalty = 0;
      hipLabel = `Flared A-Line Sweep · ${hemLanding}`;
    } else {
      // Top / Tee: Hip circumference is non-blocking; evaluate hem landing
      hipTone = 'ideal';
      hipPenalty = 0;
      hipLabel = `${hemLanding} Hem (Free Hip)`;
    }

    const distanceFromIdealBust = Math.abs(deltaBustCm - bustMid) * 1.8;
    const distanceFromIdealWaist = Math.abs(deltaWaistCm - waistMid) * 0.9;
    const distanceFromIdealHip =
      womenGarmentType === 'straight_kurti'
        ? Math.abs(deltaHipCm - hipMid) * 1.6
        : 0;

    // Unclamped raw fit error (never clamped to 0!)
    const rawError = round1(
      bustPenalty +
        waistPenalty +
        hipPenalty +
        distanceFromIdealBust +
        distanceFromIdealWaist +
        distanceFromIdealHip
    );

    // Keep match_score unclamped in rank differentiation so ties never happen
    const matchScore = Math.round((1000 - rawError) * 10) / 10;

    const bustMeter: FitMeterReading = {
      id: 'bust_shoulder',
      title: 'Bust & Shoulder',
      position_pct: computeMeterPosition(
        deltaBustCm,
        bands.bustRange[0],
        bands.bustRange[1],
        10
      ),
      short_human_label: bustLabel,
      tone: bustTone,
    };

    const waistMeter: FitMeterReading = {
      id: 'waist',
      title: 'Waist',
      position_pct: computeMeterPosition(
        deltaWaistCm,
        bands.waistRange[0],
        bands.waistRange[1],
        12
      ),
      short_human_label: waistLabel,
      tone: waistTone,
    };

    const hipMeter: FitMeterReading = {
      id: 'hip_hem',
      title: 'Hip & Hem',
      position_pct: hipNonBlocking
        ? 50
        : computeMeterPosition(
            deltaHipCm,
            bands.hipRange[0],
            bands.hipRange[1],
            10
          ),
      short_human_label: hipLabel,
      tone: hipTone,
    };

    const hasTightVeto =
      deltaBustCm < bands.bustVetoMin ||
      deltaWaistCm < bands.waistVetoMin ||
      (womenGarmentType === 'straight_kurti' && deltaHipCm < bands.hipVetoMin);

    const hasOversizeVeto =
      deltaBustCm > bands.bustRange[1] + 5.5 ||
      (womenGarmentType === 'straight_kurti' &&
        deltaHipCm > bands.hipRange[1] + 6.5);

    const isVetoed = hasTightVeto || hasOversizeVeto;

    const isPhysicallyTight =
      deltaBustCm <= 1.5 ||
      (womenGarmentType === 'straight_kurti' && deltaHipCm <= 1.5);

    const drapeTag: DrapeVisualTag = isPhysicallyTight
      ? 'PHYSICALLY TIGHT · RIDES UP'
      : deltaBustCm >= 11
      ? 'BOXY DRAPE'
      : deltaBustCm >= 6.5
      ? 'RELAXED ROOM'
      : 'FITTED CLOSE';

    const womenDetail: WomenZoneMathDetail = {
      effectiveBustCm,
      effectiveWaistCm,
      effectiveHipCm,
      effectiveShoulderCm,
      effectiveLengthCm,
      deltaBustCm,
      deltaWaistCm,
      deltaHipCm,
      deltaShoulderCm,
      hemRatio,
      hemLanding,
      waistEstimated: resolved.waistEstimated,
      hipEstimated: resolved.hipEstimated,
      shoulderEstimated: resolved.shoulderEstimated,
      hipNonBlocking,
      targetBustEaseRangeCm: [
        round1(bands.bustRange[0]),
        round1(bands.bustRange[1]),
      ],
      targetWaistEaseRangeCm: [
        round1(bands.waistRange[0]),
        round1(bands.waistRange[1]),
      ],
      targetHipEaseRangeCm: [
        round1(bands.hipRange[0]),
        round1(bands.hipRange[1]),
      ],
      bustTone,
      waistTone,
      hipTone,
    };

    const callouts: AnatomicalCallout[] = [
      {
        zone: 'bust',
        label: 'Bust & Shoulder',
        metric_text: `${deltaBustCm >= 0 ? '+' : ''}${deltaBustCm} cm`,
        summary: bustLabel,
        tone: bustTone,
      },
      {
        zone: 'waist',
        label: 'Waist',
        metric_text: `${deltaWaistCm >= 0 ? '+' : ''}${deltaWaistCm} cm`,
        summary: waistLabel,
        tone: waistTone,
      },
      {
        zone: 'hip',
        label: 'Hip / Slit',
        metric_text: hipNonBlocking
          ? 'Flared / Free'
          : `${deltaHipCm >= 0 ? '+' : ''}${deltaHipCm} cm`,
        summary: hipLabel,
        tone: hipTone,
      },
      {
        zone: 'length',
        label: 'Length & Hem',
        metric_text: `${effectiveLengthCm} cm`,
        summary: hemLanding,
        tone: 'ideal',
      },
    ];

    const mappedPref = mapWomenFitStyleToPreference(fitStyle);
    const targetLengthMidEst =
      womenGarmentType === 'top'
        ? round1(profile.heightCm * 0.36)
        : round1(profile.heightCm * 0.66);

    const baseVerdict: FitVerdict = {
      size: spec.size,
      spec: {
        ...spec,
        chest_cm: resolved.rawBustCm,
        bust_cm: resolved.rawBustCm,
        waist_cm: resolved.rawWaistCm,
        hip_cm: resolved.rawHipCm,
        shoulder_cm: resolved.rawShoulderCm,
      },
      target_preference: mappedPref,
      match_score: matchScore,
      raw_error: rawError,
      is_vetoed: isVetoed,
      overall_tone: isVetoed
        ? 'critical'
        : bustTone === 'warning' ||
          waistTone === 'warning' ||
          hipTone === 'warning'
        ? 'warning'
        : 'ideal',
      verdict_headline: `Size ${spec.size}`,
      verdict_subline: bustLabel,
      size_status_tag: 'Alt Look',
      qualitative_tier_badge: `IDEAL ${fitStyle.toUpperCase()} FIT`,
      drape_tag: drapeTag,
      is_physically_tight_ride_up: isPhysicallyTight,
      effective_chest_cm: effectiveBustCm,
      raw_chest_ease_cm: round1(resolved.rawBustCm - profile.bustCm),
      effective_chest_ease_cm: deltaBustCm,
      target_ease_range_cm: [
        round1(bands.bustRange[0]),
        round1(bands.bustRange[1]),
      ],
      shoulder_delta_cm: deltaShoulderCm,
      shoulder_drop_per_side_cm: round1(deltaShoulderCm / 2),
      target_shoulder_drop_per_side_range_cm: [-0.5, 1.8],
      garment_reach_cm: round1(effectiveShoulderCm / 2 + spec.sleeve_cm),
      user_target_reach_cm: round1(userShoulderCm / 2 + profile.heightCm * 0.25),
      sleeve_delta_cm: 0,
      sleeve_past_shoulder_cm: round1(
        Math.max(4, deltaShoulderCm / 2 + spec.sleeve_cm)
      ),
      upper_arm_len_est_cm: round1(profile.heightCm * 0.182),
      upper_arm_coverage_ratio: clamp(
        (deltaShoulderCm / 2 + spec.sleeve_cm) / (profile.heightCm * 0.182),
        0.2,
        1.45
      ),
      effective_length_cm: effectiveLengthCm,
      target_length_mid_est_cm: targetLengthMidEst,
      target_length_range_est_cm: [
        round1(targetLengthMidEst - 3.5),
        round1(targetLengthMidEst + 3.5),
      ],
      length_ratio_to_height: hemRatio,
      length_delta_cm: round1(effectiveLengthCm - targetLengthMidEst),
      hem_landing: mapToLegacyHemLanding(hemLanding),
      rendered_hem_landing: hemLanding,
      meters: [bustMeter, waistMeter, hipMeter],
      callouts,
      women_detail: womenDetail,
    };

    return {
      verdict: baseVerdict,
      rawError,
      isVetoed,
      hasTightVeto,
      hasOversizeVeto,
    };
  });

  // 1. First consider ONLY non-vetoed sizes and pick the one with the lowest unclamped rawError
  const nonVetoed = evaluated
    .filter((item) => !item.isVetoed)
    .sort((a, b) => a.rawError - b.rawError);

  const sortedAllByRawError = [...evaluated].sort(
    (a, b) => a.rawError - b.rawError
  );

  const bestSize: SizeLabel | null =
    nonVetoed.length > 0 ? nonVetoed[0].verdict.size : null;

  // Closest physical size (used as active selection fallback when bestSize === null)
  const closestFallbackItem = sortedAllByRawError[0];
  const recommendedSize: SizeLabel =
    bestSize ?? closestFallbackItem.verdict.size;

  // Suppress split-size advice when zero sizes in the chart fit the user
  if (bestSize === null) {
    splitSizeAdvice = null;
  }

  const verdictsBySize = {} as Record<SizeLabel, FitVerdict>;
  const rankedVerdicts: FitVerdict[] = [];

  for (const item of evaluated) {
    const v = item.verdict;
    const d = v.women_detail!;
    const isBest = bestSize !== null && v.size === bestSize;
    const isClosestFallback =
      bestSize === null && v.size === closestFallbackItem.verdict.size;

    // Strict physics-based pill label computed ONLY from THIS size's own actual ease deltas
    // (NEVER label a size 'Too Huge' just because sizeIndex > bestIndex!)
    let statusTag: SizeStatusTag;
    let tierBadge: string;
    let overallTone: FitStatusTone;

    const isBelowIdealMin =
      d.deltaBustCm < bands.bustRange[0] ||
      d.deltaWaistCm < bands.waistRange[0] ||
      (womenGarmentType === 'straight_kurti' &&
        d.deltaHipCm < bands.hipRange[0]);

    const isAboveIdealMax =
      d.deltaBustCm > bands.bustRange[1] ||
      (womenGarmentType === 'straight_kurti' &&
        d.deltaHipCm > bands.hipRange[1]);

    if (item.hasTightVeto) {
      statusTag = 'Too Tight';
      overallTone = 'critical';
      tierBadge = bestSize === null ? 'OUT OF RANGE' : 'HARD PASS';
    } else if (item.hasOversizeVeto) {
      statusTag = 'Too Huge';
      overallTone = 'critical';
      tierBadge = bestSize === null ? 'OUT OF RANGE' : 'HARD PASS';
    } else if (isBest) {
      statusTag = 'Best Pick';
      overallTone = 'ideal';
      tierBadge = `IDEAL ${fitStyle.toUpperCase()} FIT`;
    } else if (isBelowIdealMin) {
      statusTag = 'Snug';
      overallTone = 'warning';
      tierBadge = bestSize === null ? 'OUT OF RANGE' : 'ALTERNATIVE LOOK';
    } else if (isAboveIdealMax) {
      statusTag = 'Loose';
      overallTone = 'warning';
      tierBadge = bestSize === null ? 'OUT OF RANGE' : 'ALTERNATIVE LOOK';
    } else {
      statusTag = 'Alt Look';
      overallTone = 'warning';
      tierBadge = bestSize === null ? 'OUT OF RANGE' : 'ALTERNATIVE LOOK';
    }

    const closestFallbackLabel:
      | 'Closest (Still Too Tight)'
      | 'Closest (Still Too Loose)'
      | undefined = isClosestFallback
      ? item.hasTightVeto
        ? 'Closest (Still Too Tight)'
        : 'Closest (Still Too Loose)'
      : undefined;

    const { heroHeading, stylistNote } = buildWomenStylistCopy({
      verdict: v,
      statusTag,
      bestSize,
      closestFallbackVerdict: closestFallbackItem.verdict,
      closestFallbackHasTightVeto: closestFallbackItem.hasTightVeto,
      recommendedSize,
      womenGarmentType,
      fitStyle,
      bands,
    });

    const finalized: FitVerdict = {
      ...v,
      verdict_headline:
        bestSize === null ? 'NO SIZE FITS THIS CHART' : v.verdict_headline,
      size_status_tag: statusTag,
      qualitative_tier_badge: tierBadge,
      overall_tone: overallTone,
      verdict_subline: closestFallbackLabel ?? v.verdict_subline,
      is_closest_fallback: isClosestFallback,
      closest_fallback_label: closestFallbackLabel,
      women_hero_heading: heroHeading,
      women_stylist_note: stylistNote,
    };

    verdictsBySize[v.size] = finalized;
    rankedVerdicts.push(finalized);
  }

  rankedVerdicts.sort(
    (a, b) => (a.raw_error ?? 0) - (b.raw_error ?? 0)
  );

  return {
    bestSize,
    recommended_size: recommendedSize,
    recommended_verdict: verdictsBySize[recommendedSize],
    ranked_verdicts: rankedVerdicts,
    verdicts_by_size: verdictsBySize,
    splitSizeAdvice,
    bestBustSize,
    bestHipSize,
  };
}

function buildWomenStylistCopy(params: {
  verdict: FitVerdict;
  statusTag: SizeStatusTag;
  bestSize: SizeLabel | null;
  closestFallbackVerdict: FitVerdict;
  closestFallbackHasTightVeto: boolean;
  recommendedSize: SizeLabel;
  womenGarmentType: WomenGarmentType;
  fitStyle: WomenFitStyle;
  bands: {
    bustRange: [number, number];
    bustVetoMin: number;
    waistRange: [number, number];
    waistVetoMin: number;
    hipRange: [number, number];
    hipVetoMin: number;
  };
}): { heroHeading: string; stylistNote: string } {
  const {
    verdict,
    statusTag,
    bestSize,
    closestFallbackVerdict,
    closestFallbackHasTightVeto,
    recommendedSize,
    womenGarmentType,
    fitStyle,
    bands,
  } = params;
  const d = verdict.women_detail!;
  const cutName =
    womenGarmentType === 'straight_kurti'
      ? 'straight kurti'
      : womenGarmentType === 'aline_kurti'
      ? 'A-line kurti'
      : 'top';

  // OUT OF RANGE: ZERO sizes in this chart pass hard tight/oversize vetoes
  if (bestSize === null) {
    const heroHeading = 'NO SIZE FITS THIS CHART';
    const cd = closestFallbackVerdict.women_detail!;
    const cSize = closestFallbackVerdict.size;

    if (closestFallbackHasTightVeto) {
      // Identify the primary tight bottleneck on the largest/closest size
      const bustDeficit =
        cd.deltaBustCm < 0
          ? Math.round(Math.abs(cd.deltaBustCm))
          : Math.max(1, Math.round(bands.bustRange[0] - cd.deltaBustCm));
      const waistDeficit =
        cd.deltaWaistCm < 0
          ? Math.round(Math.abs(cd.deltaWaistCm))
          : Math.max(1, Math.round(bands.waistRange[0] - cd.deltaWaistCm));
      const hipDeficit =
        womenGarmentType === 'straight_kurti'
          ? cd.deltaHipCm < 0
            ? Math.round(Math.abs(cd.deltaHipCm))
            : Math.max(1, Math.round(bands.hipRange[0] - cd.deltaHipCm))
          : 0;

      let bottleneckZone = 'bust';
      let bottleneckCm = bustDeficit;
      if (
        womenGarmentType === 'straight_kurti' &&
        cd.deltaHipCm < bands.hipVetoMin &&
        hipDeficit > bottleneckCm
      ) {
        bottleneckZone = 'hip';
        bottleneckCm = hipDeficit;
      } else if (
        cd.deltaWaistCm < bands.waistVetoMin &&
        waistDeficit > bottleneckCm
      ) {
        bottleneckZone = 'waist';
        bottleneckCm = waistDeficit;
      }

      return {
        heroHeading,
        stylistNote: `Even ${cSize} is ${bottleneckCm} cm too tight at the ${bottleneckZone} — this brand's size chart does not cover your measurement. Showing ${cSize} as Closest (Still Too Tight) so you can inspect the gap on the blueprint.`,
      };
    }

    const excessBustCm = Math.max(
      1,
      Math.round(cd.deltaBustCm - bands.bustRange[1])
    );
    return {
      heroHeading,
      stylistNote: `Even ${cSize} is ${excessBustCm} cm too wide at the bust — this brand's size chart runs too large for your measurement. Showing ${cSize} as Closest (Still Too Loose) on the blueprint.`,
    };
  }

  if (statusTag === 'Best Pick') {
    const heroHeading = `BUY SIZE ${verdict.size}`;
    if (womenGarmentType === 'straight_kurti') {
      return {
        heroHeading,
        stylistNote: `Buy ${verdict.size} for a balanced ${fitStyle} ${cutName} silhouette with +${d.deltaBustCm} cm ease at the bust and +${d.deltaHipCm} cm at the hip slit so the side slits hang straight without pulling. The hem lands at ${d.hemLanding.toLowerCase()} on your ${Math.round(
          d.effectiveLengthCm / Math.max(0.1, d.hemRatio)
        )} cm frame.`,
      };
    }
    if (womenGarmentType === 'aline_kurti') {
      return {
        heroHeading,
        stylistNote: `Buy ${verdict.size} for a clean ${fitStyle} fit across your bust (+${d.deltaBustCm} cm) and shoulders while the flared A-line sweep drapes freely over your hips with zero pulling. The hem lands at ${d.hemLanding.toLowerCase()}.`,
      };
    }
    return {
      heroHeading,
      stylistNote: `Buy ${verdict.size} for the intended ${fitStyle} top drape across your bust (+${d.deltaBustCm} cm) and waist (+${d.deltaWaistCm} cm), finishing with a ${d.hemLanding.toLowerCase()} hem.`,
    };
  }

  if (
    statusTag === 'Too Tight' ||
    statusTag === 'Too Small' ||
    statusTag === 'Snug'
  ) {
    const heroHeading =
      statusTag === 'Too Tight' || statusTag === 'Too Small'
        ? `SKIP SIZE ${verdict.size} — TOO TIGHT`
        : `SIZE ${verdict.size} IS SNUG`;
    const tightZone =
      womenGarmentType === 'straight_kurti' && d.deltaHipCm < d.deltaBustCm
        ? `hip slit (${d.deltaHipCm >= 0 ? '+' : ''}${d.deltaHipCm} cm)`
        : `bust (${d.deltaBustCm >= 0 ? '+' : ''}${d.deltaBustCm} cm)`;
    return {
      heroHeading,
      stylistNote: `Size ${verdict.size} pinches across your ${tightZone} for a ${fitStyle} ${cutName}. Step up to Size ${recommendedSize} for clean drape and breathing room.`,
    };
  }

  if (statusTag === 'Too Huge') {
    return {
      heroHeading: `SKIP SIZE ${verdict.size} — TOO LOOSE`,
      stylistNote: `Size ${verdict.size} adds +${d.deltaBustCm} cm at the bust and overwhelms your shoulder line for a ${fitStyle} ${cutName}. Size down to ${recommendedSize} for balanced proportions.`,
    };
  }

  return {
    heroHeading: `SIZE ${verdict.size} · ALTERNATIVE DRAPE`,
    stylistNote: `Size ${verdict.size} is wearable as a ${
      d.deltaBustCm > d.targetBustEaseRangeCm[1] ? 'looser' : 'closer'
    } alternative (+${d.deltaBustCm} cm bust ease), though Size ${recommendedSize} hits the exact ${fitStyle} sweet spot.`,
  };
}

function mapToLegacyHemLanding(
  landing: WomenKurtiHemLanding | WomenTopHemLanding
): HemLandingClass {
  if (landing === 'Cropped') return 'Cropped / Above Belt';
  if (landing === 'Waist-Skimming') return 'Clean Belt-Line';
  if (landing === 'Mid-Hip') return 'Standard Mid-Fly';
  if (landing === 'Low-Hip / Tunic') return 'Extended Low-Hip';
  return 'Long / Tunic Length';
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/**
 * Local deterministic text parser for Women's size charts (supports Bust, Waist, Hip, Length, Shoulder in inches or cm).
 */
export function parseWomenRawSizeChartTextLocally(
  rawText: string,
  garmentType: WomenGarmentType
): SizeSpec[] | null {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const validSizes: SizeLabel[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const parsedRows: SizeSpec[] = [];

  for (const line of lines) {
    const match = line.match(
      /^(XS|S|M|L|XL|XXL)\b[:\s|-]*(.*)$/i
    );
    if (!match) continue;
    const sizeLabel = match[1].toUpperCase() as SizeLabel;
    if (!validSizes.includes(sizeLabel)) continue;

    const nums = (match[2].match(/\d+(\.\d+)?/g) || []).map(Number);
    if (nums.length < 2) continue;

    // Detect if values are in inches (e.g. Bust 32..48) vs cm (80..130)
    const first = nums[0];
    const isInches = first >= 28 && first <= 52;
    const isHalfCm = first >= 40 && first <= 64;

    const toFullCm = (val: number, isCircumference: boolean) => {
      if (isInches) return round1(val * 2.54);
      if (isCircumference && isHalfCm && val <= 66) return round1(val * 2);
      return round1(val);
    };

    const bustCm = toFullCm(nums[0], true);
    let waistCm: number | undefined;
    let hipCm: number | undefined;
    let lengthCm = garmentType === 'top' ? 58.0 : 112.0;
    let shoulderCm = round1(clamp(36 + validSizes.indexOf(sizeLabel) * 1.4, 35, 44));

    if (nums.length >= 4) {
      // Typically: Bust, Waist, Hip, Length (or Bust, Waist, Shoulder, Length)
      waistCm = toFullCm(nums[1], true);
      if (nums[2] >= (isInches ? 32 : 82)) {
        hipCm = toFullCm(nums[2], true);
        lengthCm = toFullCm(nums[3], false);
      } else {
        shoulderCm = toFullCm(nums[2], false);
        lengthCm = toFullCm(nums[3], false);
      }
      if (nums.length >= 5) {
        shoulderCm = toFullCm(nums[4], false);
      }
    } else if (nums.length === 3) {
      // Typically: Bust, Waist, Length
      waistCm = toFullCm(nums[1], true);
      lengthCm = toFullCm(nums[2], false);
    } else if (nums.length === 2) {
      // Bust, Length
      lengthCm = toFullCm(nums[1], false);
    }

    const resolved = resolveWomenRowSpec(
      {
        size: sizeLabel,
        chest_cm: bustCm,
        bust_cm: bustCm,
        waist_cm: waistCm,
        hip_cm: hipCm,
        shoulder_cm: shoulderCm,
        length_cm: lengthCm,
        sleeve_cm: garmentType === 'top' ? 19.5 : 44.0,
      },
      garmentType
    );

    parsedRows.push({
      size: sizeLabel,
      chest_cm: resolved.rawBustCm,
      bust_cm: resolved.rawBustCm,
      waist_cm: waistCm,
      hip_cm: hipCm,
      shoulder_cm: resolved.rawShoulderCm,
      length_cm: lengthCm,
      sleeve_cm: garmentType === 'top' ? 19.5 : 44.0,
    });
  }

  return parsedRows.length > 0 ? parsedRows : null;
}
