export type FitMode = 'mens' | 'womens';

export type FitPreference = 'slim' | 'regular' | 'oversized';

export type WomenFitStyle = 'fitted' | 'regular' | 'relaxed';

export type WomenGarmentType = 'top' | 'straight_kurti' | 'aline_kurti';

export type WomenIndianSizeLabel =
  | 'XS'
  | 'S'
  | 'M'
  | 'L'
  | 'XL'
  | 'XXL'
  | '3XL';

export type WomenBodyProportion = 'balanced' | 'pear' | 'busty' | 'straight';

export type WomenFabricBehavior = 'cotton' | 'stretchy' | 'linen';

export type WomenKurtiHemLanding =
  | 'High-Thigh'
  | 'Above-Knee'
  | 'Knee-Length'
  | 'Below-Knee / Midi'
  | 'Calf-Length';

export type WomenTopHemLanding =
  | 'Cropped'
  | 'Waist-Skimming'
  | 'Mid-Hip'
  | 'Low-Hip / Tunic';

export interface WomenBodyProfile {
  heightCm: number;
  bustCm: number;
  waistCm: number;
  hipCm: number;
  shoulderCm?: number;
  tier: 'sample' | 'tier1' | 'tier2';
  indianSizeLabel?: WomenIndianSizeLabel;
  bodyProportion?: WomenBodyProportion;
  defaultFitStyle?: WomenFitStyle;
  tier2Method?: 'body_tape' | 'favorite_garment';
  calibratedFromLabel?: string;
  updatedAt?: string;
}

export type FabricProfile =
  | 'non-stretch'
  | 'slight-stretch'
  | 'heavy-cotton'
  | 'linen-shrink';

export type FabricOverride = 'standard' | 'stretchy' | 'linen';

export type GarmentCategory = 'tshirt' | 'shirt';

export type SleeveStyle = 'half-sleeve' | 'full-sleeve';

export type TorsoBuild = 'Lean' | 'Athletic' | 'Broad' | 'Fuller';

export type MeasurementUnit = 'cm' | 'in';

export type SizeLabel = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export type HemLandingClass =
  | 'Cropped / Above Belt'
  | 'Clean Belt-Line'
  | 'Standard Mid-Fly'
  | 'Extended Low-Hip'
  | 'Long / Tunic Length';

export type SizeStatusTag =
  | 'Best Pick'
  | 'Alt Look'
  | 'Snug'
  | 'Loose'
  | 'Too Tight'
  | 'Too Small'
  | 'Too Huge';

export type DrapeVisualTag =
  | 'BOXY DRAPE'
  | 'RELAXED ROOM'
  | 'FITTED CLOSE'
  | 'PHYSICALLY TIGHT · RIDES UP';

export type FitStatusTone = 'ideal' | 'warning' | 'critical';

export type GarmentGuideField = 'chest' | 'shoulder' | 'length' | 'sleeve';
export type BodyGuideField = 'chest' | 'shoulder' | 'arm' | 'torso';

export interface SizeSpec {
  size: SizeLabel;
  /** Garment full chest circumference in cm (flat-lay half-chest * 2) */
  chest_cm: number;
  /** Seam-to-seam shoulder width in cm */
  shoulder_cm: number;
  /** Outer sleeve length from shoulder seam to cuff/hem in cm */
  sleeve_cm: number;
  /** High-point shoulder (HPS) next to collar to bottom hem length in cm */
  length_cm: number;
  neck_cm?: number;
  /** Optional Women's chart fields in cm (full circumference) */
  bust_cm?: number;
  waist_cm?: number;
  hip_cm?: number;
  bust?: number;
  waist?: number;
  hip?: number;
}

export interface GarmentSKU {
  id: string;
  brand: string;
  title: string;
  subtitle: string;
  category: GarmentCategory;
  women_garment_type?: WomenGarmentType;
  women_default_fit?: WomenFitStyle;
  sleeve_style: SleeveStyle;
  fabric_profile: FabricProfile;
  default_intended_fit: FitPreference;
  sizes: SizeSpec[];
  /** Hidden optional metadata field */
  gsm?: number;
  sku_qr_url?: string;
  store_locations?: string[];
  stock_source?: 'static' | 'shopify' | 'pos_api' | 'ondc';
  style_tags: string[];
}

export interface FitPassport {
  tier: 1 | 2 | 3;
  accuracy_pct: number;
  height_cm: number;
  weight_kg: number;
  torso_build: TorsoBuild;
  default_preference: FitPreference;
  // Core anatomical body dimensions in cm
  chest_cm: number;
  shoulder_cm: number;
  arm_length_cm: number;
  torso_length_cm: number;
  calibrated_from_garment_label?: string;
  return_offset_cm?: number;
  saved_closet_ids: string[];
  updated_at: string;
}

export interface FitMeterReading {
  id:
    | 'chest'
    | 'shoulders'
    | 'length_sleeves'
    | 'bust_shoulder'
    | 'waist'
    | 'hip_hem';
  title: string;
  /** Normalized meter marker position from 0 (Tight/Short) to 50 (Ideal) to 100 (Loose/Long) */
  position_pct: number;
  short_human_label: string;
  tone: FitStatusTone;
}

export interface AnatomicalCallout {
  zone:
    | 'chest'
    | 'shoulder'
    | 'sleeve'
    | 'length'
    | 'bust'
    | 'waist'
    | 'hip';
  label: string;
  metric_text: string;
  summary: string;
  tone: FitStatusTone;
}

export interface WomenZoneMathDetail {
  effectiveBustCm: number;
  effectiveWaistCm: number;
  effectiveHipCm: number;
  effectiveShoulderCm: number;
  effectiveLengthCm: number;
  deltaBustCm: number;
  deltaWaistCm: number;
  deltaHipCm: number;
  deltaShoulderCm: number;
  hemRatio: number;
  hemLanding: WomenKurtiHemLanding | WomenTopHemLanding;
  waistEstimated: boolean;
  hipEstimated: boolean;
  shoulderEstimated: boolean;
  hipNonBlocking: boolean;
  targetBustEaseRangeCm: [number, number];
  targetWaistEaseRangeCm: [number, number];
  targetHipEaseRangeCm: [number, number];
  bustTone: FitStatusTone;
  waistTone: FitStatusTone;
  hipTone: FitStatusTone;
}

export interface FitVerdict {
  size: SizeLabel;
  spec: SizeSpec;
  target_preference: FitPreference;
  /** Internal ranking score used only to sort sizes deterministically (never shown as a fake % in UI) */
  match_score: number;
  overall_tone: FitStatusTone;
  verdict_headline: string;
  verdict_subline: string;
  /** Qualitative 1-2 word button tag: Best Pick | Alt Look | Snug | Too Small | Too Huge */
  size_status_tag: SizeStatusTag;
  /** Qualitative hero pill badge: IDEAL OVERSIZED FIT | ALTERNATIVE LOOK | HARD PASS */
  qualitative_tier_badge: string;
  /** Honest 3D drape tag: BOXY DRAPE | RELAXED ROOM | FITTED CLOSE | PHYSICALLY TIGHT · RIDES UP */
  drape_tag: DrapeVisualTag;
  /** True only when physical chest ease <= 1.0 cm (triggers 3D/2D stomach ride-up & pull lines) */
  is_physically_tight_ride_up: boolean;
  // Exact physics deltas in cm
  effective_chest_cm: number;
  raw_chest_ease_cm: number;
  effective_chest_ease_cm: number;
  target_ease_range_cm: [number, number];
  shoulder_delta_cm: number;
  shoulder_drop_per_side_cm: number;
  target_shoulder_drop_per_side_range_cm: [number, number];
  garment_reach_cm: number;
  user_target_reach_cm: number;
  sleeve_delta_cm: number;
  /** For tshirt: extension past shoulder bone in cm */
  sleeve_past_shoulder_cm: number;
  /** For tshirt: anthropometric upper-arm length (0.186 * height_cm) */
  upper_arm_len_est_cm: number;
  /** For tshirt: ratio (0..1.5) of sleeve_past_shoulder_cm / upper_arm_len_est_cm */
  upper_arm_coverage_ratio: number;
  effective_length_cm: number;
  target_length_mid_est_cm: number;
  target_length_range_est_cm: [number, number];
  length_ratio_to_height: number;
  length_delta_cm: number;
  hem_landing: HemLandingClass;
  /** Rendered hem landing (reflects stomach ride-up when is_physically_tight_ride_up is true) */
  rendered_hem_landing: string;
  meters: [FitMeterReading, FitMeterReading, FitMeterReading];
  callouts: AnatomicalCallout[];
  /** Optional Women's 3-zone physics detail & stylist copy */
  women_detail?: WomenZoneMathDetail;
  women_stylist_note?: string;
  women_hero_heading?: string;
  /** Unclamped raw fit error (distance from ideal ease) used for deterministic ranking */
  raw_error?: number;
  /** True if any required zone fails a hard tight veto or extreme-oversize veto */
  is_vetoed?: boolean;
  /** True when zero sizes pass and this size is the closest physical fallback */
  is_closest_fallback?: boolean;
  closest_fallback_label?:
    | 'Closest (Still Too Tight)'
    | 'Closest (Still Too Loose)';
}

export interface GarmentFitAnalysis {
  /** Null when zero sizes in the chart pass hard tight/oversize vetoes */
  bestSize?: SizeLabel | null;
  recommended_size: SizeLabel;
  recommended_verdict: FitVerdict;
  ranked_verdicts: FitVerdict[];
  verdicts_by_size: Record<SizeLabel, FitVerdict>;
  /** Populated in Women's mode when best Bust size and best Hip size disagree by >= 1 size on a Straight Kurti or Fitted Top */
  splitSizeAdvice?: string | null;
  bestBustSize?: SizeLabel;
  bestHipSize?: SizeLabel;
}

export interface ClothDesignLook {
  id: 'black' | 'forest' | 'espresso';
  label: 'Black' | 'Forest' | 'Espresso';
  baseColorHex: string;
  seamColorHex: string;
}

export const FABRIC_SWATCH_PRESETS: ClothDesignLook[] = [
  {
    id: 'forest',
    label: 'Forest',
    baseColorHex: '#2F4234',
    seamColorHex: '#9A7B56',
  },
  {
    id: 'black',
    label: 'Black',
    baseColorHex: '#1C1C1B',
    seamColorHex: '#8C6248',
  },
  {
    id: 'espresso',
    label: 'Espresso',
    baseColorHex: '#4B362A',
    seamColorHex: '#A68364',
  },
];

export type DrapeScreen =
  | 'splash'
  | 'passport'
  | 'scan'
  | 'verdict'
  | 'history'
  | 'inspect2d'
  | 'inspect3d';

export interface DrapeHistoryItem {
  id: string;
  title: string;
  timestamp: string;
  fitMode?: FitMode;
  garmentType: GarmentCategory;
  womenGarmentType?: WomenGarmentType;
  fitStyle: FitPreference;
  womenFitStyle?: WomenFitStyle;
  fabric: FabricOverride;
  chartData: SizeSpec[];
  recommendedSize: SizeLabel;
}


