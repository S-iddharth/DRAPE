import React, { useMemo, useState } from 'react';
import {
  FitPassport,
  FitPreference,
  GarmentCategory,
  GarmentGuideField,
  MeasurementUnit,
  TorsoBuild,
} from '../types/fit';
import {
  calibrateBodyFromFavoriteGarment,
  convertCmToUnit,
  convertUnitToCm,
  deriveBodyMeasurementsFromTier1,
  formatMeasure,
} from '../engine/fitPhysics';
import { MeasurementGuideDiagram } from './MeasurementGuideDiagram';
import { BookOpen, HelpCircle } from 'lucide-react';

interface PassportScreenProps {
  passport: FitPassport;
  isReturningUser: boolean;
  unit: MeasurementUnit;
  onSaveAndStampPassport: (updated: FitPassport) => void;
}

const TORSO_BUILDS: { id: TorsoBuild; label: string; desc: string }[] = [
  { id: 'Lean', label: 'Lean', desc: 'Narrower frame' },
  { id: 'Athletic', label: 'Athletic', desc: 'V-taper chest' },
  { id: 'Broad', label: 'Broad', desc: 'Wider shoulder' },
  { id: 'Fuller', label: 'Fuller', desc: 'Relaxed waist' },
];

export const PassportScreen: React.FC<PassportScreenProps> = ({
  passport,
  isReturningUser,
  unit,
  onSaveAndStampPassport,
}) => {
  // Starts as a CLOSED physical passport booklet cover; clicking opens the internal biometric page
  const [isPassportOpen, setIsPassportOpen] = useState<boolean>(false);

  // Tab 1 (Default / Highlighted): 'best_shirt' (Tier 2) | Tab 2: 'quick' (Tier 1)
  const [activeTab, setActiveTab] = useState<'best_shirt' | 'quick'>(
    'best_shirt'
  );

  // Shared baseline height & weight
  const [heightCm, setHeightCm] = useState<number>(passport.height_cm);
  const [weightKg, setWeightKg] = useState<number>(passport.weight_kg);
  const [torsoBuild, setTorsoBuild] = useState<TorsoBuild>(
    passport.torso_build
  );
  const [defaultPreference, setDefaultPreference] = useState<FitPreference>(
    passport.default_preference
  );

  // Tab 1: 1 Best-Fit Shirt ★ (Tier 2 favorite-garment calibration fields)
  const [favGarmentType, setFavGarmentType] =
    useState<GarmentCategory>('tshirt');
  const [favFitStyle, setFavFitStyle] = useState<FitPreference>(
    passport.default_preference || 'oversized'
  );
  const [favChestMode, setFavChestMode] = useState<'half' | 'full'>('half');
  const [favFullChestCm, setFavFullChestCm] = useState<number>(116); // 58cm flat half * 2
  const [favShoulderCm, setFavShoulderCm] = useState<number>(51);
  const [favLengthCm, setFavLengthCm] = useState<number>(73);
  const [activeGarmentField, setActiveGarmentField] =
    useState<GarmentGuideField | null>('chest');
  const [showSvgGuide, setShowSvgGuide] = useState<boolean>(false);

  // Live computed bio-data based on active tab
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

  const handleSave = () => {
    const nextPreference =
      activeTab === 'best_shirt' ? favFitStyle : defaultPreference;
    const updated: FitPassport = {
      ...passport,
      tier: liveBioData.tier,
      accuracy_pct: liveBioData.accuracy_pct,
      height_cm: heightCm,
      weight_kg: weightKg,
      torso_build: torsoBuild,
      default_preference: nextPreference,
      chest_cm: Math.min(145, Math.max(75, liveBioData.chest_cm)),
      shoulder_cm: Math.min(60, Math.max(36, liveBioData.shoulder_cm)),
      arm_length_cm: Math.min(78, Math.max(48, liveBioData.arm_length_cm)),
      torso_length_cm: Math.min(82, Math.max(52, liveBioData.torso_length_cm)),
      calibrated_from_garment_label:
        activeTab === 'best_shirt'
          ? `Favorite ${favGarmentType === 'shirt' ? 'Shirt' : 'T-Shirt'}`
          : undefined,
      updated_at: new Date().toISOString(),
    };
    onSaveAndStampPassport(updated);
  };

  const isTier2Active = liveBioData.tier === 2;

  // Dynamic Machine-Readable Zone (MRZ) lines at the bottom of the open passport page
  const mrzLine1 = `P<INDDRAPE<<FIT<PASSPORT<<${(activeTab === 'best_shirt'
    ? 'VERIFIED'
    : 'ESTIMATE'
  ).padEnd(18, '<')}`;
  const mrzLine2 = `DRP2026IN${liveBioData.tier}<<HT${String(
    Math.round(heightCm)
  ).padStart(3, '0')}CH${String(Math.round(liveBioData.chest_cm)).padStart(
    3,
    '0'
  )}SH${String(Math.round(liveBioData.shoulder_cm)).padStart(2, '0')}<<<<<<08`;

  return (
    <div
      className="w-full max-w-md mx-auto px-4 pt-4 pb-24"
      data-testid="passport-screen"
    >
      {/* Frame 1 Card Wrapper */}
      <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-3xl shadow-[5px_5px_0px_#141413] overflow-hidden">
        {/* Top Bar with Full-Width Horizontal Ink Rule (matching Frame 1) */}
        <div className="px-5 pt-4 pb-3 border-b-[1.5px] border-[#141413] flex items-center justify-between gap-2 bg-[#FBF9F5]">
          <h1 className="font-serif-editorial text-xl sm:text-2xl font-bold tracking-tight text-[#141413]">
            {isReturningUser ? 'Your FIT Passport' : 'Set your FIT Passport'}
          </h1>

          {isPassportOpen ? (
            <button
              type="button"
              onClick={() => setIsPassportOpen(false)}
              data-testid="passport-close-cover-btn"
              className="px-2.5 py-1 rounded-full border border-[#141413]/40 bg-white text-[10px] font-mono-tabular uppercase tracking-wider text-[#141413] font-bold hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            >
              Close Cover
            </button>
          ) : (
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#166534] font-bold">
              100% On-Device
            </span>
          )}
        </div>

        {/* STAGE A: CLOSED PHYSICAL PASSPORT FRONT COVER (WITH T-SHIRT CREST ICON) */}
        {!isPassportOpen ? (
          <div
            className="p-5 flex flex-col items-center space-y-5"
            data-testid="closed-passport-stage"
          >
            <p className="text-xs text-[#141413]/75 text-center max-w-xs leading-relaxed">
              Tap your personal tailor passport cover below to open your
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
                  <div className="w-full flex items-center justify-between text-[9px] font-mono-tabular tracking-[0.25em] text-[#F5C542]/80 uppercase">
                    <span>DRP-IN-2026</span>
                    <span>TIER {liveBioData.tier}</span>
                  </div>

                  {/* Top Foil Header */}
                  <div className="space-y-1 pt-1">
                    <span className="block text-[9px] font-mono-tabular uppercase tracking-[0.28em] text-[#F5C542]/85 font-bold">
                      REPUBLIC OF DRAPE
                    </span>
                    <span className="block font-serif-editorial text-2xl sm:text-[26px] font-bold tracking-[0.12em] text-[#F5C542] drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]">
                      PASSPORT
                    </span>
                    <span className="block text-[9px] font-mono-tabular uppercase tracking-[0.22em] text-[#F5C542]/80">
                      PERSONAL GARMENT FIT &amp; SILHOUETTE ID
                    </span>
                  </div>

                  {/* Center Embossed Gold-Foil T-Shirt Emblem Medallion */}
                  <div className="my-2 relative flex items-center justify-center">
                    <div className="w-36 h-36 rounded-full border-[1.5px] border-[#F5C542]/80 bg-[#0F1E30]/75 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                      <svg
                        viewBox="0 0 120 120"
                        className="w-32 h-32 text-[#F5C542]"
                        aria-hidden="true"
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

                        {/* Embossed T-Shirt Icon on Front Cover */}
                        <path
                          d="M44 33 C50 40, 70 40, 76 33 L95 43 L87 61 L77 55 L77 90 L43 90 L43 55 L33 61 L25 43 Z"
                          fill="rgba(245, 197, 66, 0.16)"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* Collar & Tailor Measurement Crosshairs on T-Shirt */}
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
                      </svg>
                    </div>
                  </div>

                  {/* Bottom Biometric Chip Emblem + Open Prompt */}
                  <div className="space-y-2 w-full">
                    {/* International Biometric E-Passport Symbol */}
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
                  CURRENT STAMPED PROFILE
                </span>
                <span className="block text-xs font-mono-tabular font-bold text-[#141413] mt-0.5">
                  {heightCm} cm · Chest {formatMeasure(liveBioData.chest_cm, unit)} ·
                  Shoulder {formatMeasure(liveBioData.shoulder_cm, unit)}
                </span>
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
          /* STAGE B: OPEN PHYSICAL BIOMETRIC PASSPORT INTERNAL PAGES (Frame 1) */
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

                  {/* Central High-Visibility Iridescent Guilloché Medallion Rosette (matching Frame 1) */}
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
                    {/* Center T-Shirt Watermark inside the Guilloché Rosette */}
                    <path
                      d="M-8 -11 C-4 -7, 4 -7, 8 -11 L17 -6 L14 3 L9 0 L9 15 L-9 15 L-9 0 L-14 3 L-17 -6 Z"
                      fill="rgba(255,255,255,0.45)"
                      stroke="#0F172A"
                      strokeWidth="1.3"
                      strokeOpacity="0.75"
                    />
                  </g>
                </svg>

                {/* Vertical Perforated Serial Number along Left Margin (matching AB 0123456789 in Frame 1) */}
                <div className="absolute top-0 bottom-9 left-2.5 flex items-center">
                  <span
                    className="font-mono-tabular text-[14px] font-bold tracking-[0.2em] text-[#1E293B]/80 select-none"
                    style={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                    }}
                  >
                    DRP-IN-2026
                  </span>
                </div>

                {/* Official Circular Passport Visa Ink Stamp (Top-Left/Center-Left) */}
                <div className="absolute top-2.5 left-9 pointer-events-none select-none -rotate-6">
                  <div className="px-2 py-0.5 rounded-full border-[1.5px] border-dashed border-[#C84B31]/80 bg-white/60 text-[8.5px] font-mono-tabular font-bold uppercase tracking-widest text-[#C84B31]">
                    DRAPE ATELIER · ISSUED 2026
                  </div>
                </div>

                {/* Crisp Corner Status Stamp (Top-Right of Passport Page) */}
                <div className="absolute top-2.5 right-3">
                  <div
                    data-testid="passport-corner-stamp"
                    className={`px-2.5 py-1 border-[1.5px] rounded-md font-mono-tabular text-[10px] font-bold uppercase tracking-wider -rotate-2 shadow-xs whitespace-nowrap ${
                      isTier2Active
                        ? 'border-[#166534] bg-[#ECFDF3] text-[#166534]'
                        : 'border-[#B45309] bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    {isTier2Active ? 'TIER 2 · VERIFIED ✓' : 'TIER 1 · ESTIMATED'}
                  </div>
                </div>

                {/* Bottom Band of Biometric Watermark: INTERNATIONAL PASSPORT [emblem] INTERNATIONAL PASSPORT */}
                <div className="absolute bottom-0 left-0 right-0 bg-[#E6F3F6]/95 border-t-[1.5px] border-[#1E4E5F]/45 px-4 py-1.5 flex items-center justify-between">
                  <div className="leading-none">
                    <span className="block text-[7.5px] font-mono-tabular uppercase tracking-[0.24em] text-[#1E4E5F] font-bold">
                      INTERNATIONAL
                    </span>
                    <span className="block text-[15px] font-mono-tabular font-bold tracking-[0.15em] text-[#0F3644]">
                      PASSPORT
                    </span>
                  </div>

                  {/* Biometric Passport Emblem Shield */}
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

              {/* CENTER BOOKLET SPINE FOLD CREASE (Separating Upper Watermark Page & Lower Biometric Data Page) */}
              <div
                className="h-2.5 w-full bg-gradient-to-b from-[#141413]/20 via-[#141413]/5 to-transparent border-b border-dashed border-[#141413]/40 flex items-center justify-between px-3"
                aria-hidden="true"
              >
                <span className="w-2 h-[1.5px] bg-[#C84B31]" />
                <span className="w-2 h-[1.5px] bg-[#C84B31]" />
              </div>

              {/* LOWER BIOMETRIC DATA PAGE (Where User Sets Measurements Inside the Open Passport) */}
              <div
                className="p-3.5 space-y-3.5 relative"
                style={{
                  background:
                    'linear-gradient(180deg, #F6F3EB 0%, #EFECE2 100%)',
                }}
              >
                {/* Official Biometric Data Page Header Strip */}
                <div className="flex items-center justify-between border-b border-[#1E4E5F]/35 pb-1.5 text-[9px] font-mono-tabular uppercase tracking-[0.16em] text-[#0F3644] font-bold">
                  <span>PAGE 02 · BIOMETRIC FIT SPECIFICATION</span>
                  <span>TYPE: P · CODE: IND</span>
                </div>

                {/* Passport Identity & Bio-Data Summary Row (With Mini Garment Biometric Frame + Numbered Passport Fields) */}
                <div
                  data-testid="passport-biodata-grid"
                  className="grid grid-cols-[56px_1fr] gap-2 bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-xl p-2 shadow-[2px_2px_0px_rgba(20,20,19,0.15)]"
                >
                  {/* Mini Passport Holder Garment Photo Frame */}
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

                  {/* Numbered Official Passport Bio-Data Fields */}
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

                {/* Two Clean Tabs Inside Passport Data Page */}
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

                {/* TAB 1 (DEFAULT / HIGHLIGHTED): 1 Best-Fit Shirt ★ (Tier 2 Favorite-Garment Calibration) */}
                {activeTab === 'best_shirt' && (
                  <div className="space-y-3" data-testid="passport-tier2-panel">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-[#141413]/85 font-medium leading-snug">
                        Measure 1 tee or shirt you love flat on a table.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowSvgGuide((prev) => !prev)}
                        className="text-[11px] font-mono-tabular font-semibold text-[#C84B31] underline underline-offset-2 shrink-0 cursor-pointer"
                      >
                        {showSvgGuide ? 'Hide Flat Guide ▴' : 'Where to Measure ▾'}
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

                    {/* Garment Type + Fit Style */}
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
                            ['slim', 'regular', 'oversized'] as FitPreference[]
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

                    {/* 1. Chest Width (Pit-to-Pit or Full Around) */}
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
                              handleFavChestChange(Number(e.target.value) || 0)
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

                    {/* 2. Shoulder Width & 3. Shirt Length + Your Height */}
                    <div className="grid grid-cols-3 gap-2">
                      <div
                        onMouseEnter={() => setActiveGarmentField('shoulder')}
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
                              convertUnitToCm(Number(e.target.value) || 0, unit)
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
                              convertUnitToCm(Number(e.target.value) || 0, unit)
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
                          min={145}
                          max={215}
                          value={heightCm}
                          onChange={(e) =>
                            setHeightCm(
                              Math.min(
                                215,
                                Math.max(145, Number(e.target.value) || 175)
                              )
                            )
                          }
                          className="w-full border-[1.5px] border-[#141413] rounded-lg bg-white px-2 py-1 text-sm font-mono-tabular font-bold text-[#141413]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: Quick Setup (15s) (Tier 1 Height, Weight, Build) */}
                {activeTab === 'quick' && (
                  <div className="space-y-3" data-testid="passport-tier1-panel">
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
                          onChange={(e) => setHeightCm(Number(e.target.value))}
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
                          onChange={(e) => setWeightKg(Number(e.target.value))}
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
                          ['slim', 'regular', 'oversized'] as FitPreference[]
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
              data-testid="save-stamp-passport-cta"
              className="w-full py-3 px-6 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] font-serif-editorial font-bold text-sm tracking-wide shadow-[3px_3px_0px_#141413] hover:translate-y-[-1px] active:translate-y-[1px] transition-all cursor-pointer"
            >
              Save &amp; Stamp Passport
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
