import React, { useState } from 'react';
import {
  BodyGuideField,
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
import { X, ShieldCheck, Sliders, Check, HelpCircle, Camera } from 'lucide-react';

interface FitPassportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSkipOnboarding?: () => void;
  hasCalibratedProfile?: boolean;
  passport: FitPassport;
  onSavePassport: (updated: FitPassport) => void;
  unit: MeasurementUnit;
  onToggleUnit: (unit: MeasurementUnit) => void;
}

const TORSO_BUILDS: {
  id: TorsoBuild;
  label: string;
  desc: string;
}[] = [
  { id: 'Lean', label: 'Lean', desc: 'Narrower frame & slim torso' },
  { id: 'Athletic', label: 'Athletic', desc: 'V-taper chest & defined shoulder' },
  { id: 'Broad', label: 'Broad', desc: 'Wider shoulder frame & upper chest' },
  { id: 'Fuller', label: 'Fuller', desc: 'Relaxed midsection & fuller chest' },
];

const FIT_STYLES: { id: FitPreference; label: string; easeDesc: string }[] = [
  { id: 'slim', label: 'Slim', easeDesc: 'Close, tailored silhouette' },
  { id: 'regular', label: 'Regular', easeDesc: 'Classic everyday comfort' },
  { id: 'oversized', label: 'Oversized', easeDesc: 'Boxy, relaxed drop drape' },
];

export const FitPassportModal: React.FC<FitPassportModalProps> = ({
  isOpen,
  onClose,
  onSkipOnboarding,
  hasCalibratedProfile = false,
  passport,
  onSavePassport,
  unit,
  onToggleUnit,
}) => {
  const [activeTierTab, setActiveTierTab] = useState<1 | 2>(
    hasCalibratedProfile && passport.tier === 2 ? 2 : 1
  );
  const [tier2SubMode, setTier2SubMode] = useState<'direct' | 'garment'>(
    'garment'
  );

  // Active SVG guide highlight state
  const [activeBodyField, setActiveBodyField] =
    useState<BodyGuideField | null>('chest');
  const [activeGarmentField, setActiveGarmentField] =
    useState<GarmentGuideField | null>('chest');

  // Tier 1 state
  const [heightCm, setHeightCm] = useState<number>(passport.height_cm);
  const [weightKg, setWeightKg] = useState<number>(passport.weight_kg);
  const [torsoBuild, setTorsoBuild] = useState<TorsoBuild>(
    passport.torso_build
  );
  const [defaultPreference, setDefaultPreference] = useState<FitPreference>(
    passport.default_preference
  );

  // Tier 2 direct body cm state
  const [chestCm, setChestCm] = useState<number>(passport.chest_cm);
  const [shoulderCm, setShoulderCm] = useState<number>(passport.shoulder_cm);
  const [armLengthCm, setArmLengthCm] = useState<number>(
    passport.arm_length_cm
  );
  const [torsoLengthCm, setTorsoLengthCm] = useState<number>(
    passport.torso_length_cm
  );
  const [calibratedLabel, setCalibratedLabel] = useState<string | undefined>(
    passport.calibrated_from_garment_label
  );

  // Tier 2 "Measure 1 Favorite Garment" helper state
  const [favGarmentType, setFavGarmentType] =
    useState<GarmentCategory>('tshirt');
  const [favGarmentName] = useState<string>('My Favorite Well-Fitting Tee');
  const [favFitStyle, setFavFitStyle] = useState<FitPreference>('oversized');
  const [favChestMode, setFavChestMode] = useState<'half' | 'full'>('half');
  const [favFullChestCm, setFavFullChestCm] = useState<number>(116); // 58cm flat half * 2
  const [favShoulderCm, setFavShoulderCm] = useState<number>(51);
  const [favLengthCm, setFavLengthCm] = useState<number>(73);
  const [calibrationAppliedMessage, setCalibrationAppliedMessage] =
    useState<string>('');

  if (!isOpen) return null;

  const tier1Preview = deriveBodyMeasurementsFromTier1(
    heightCm,
    weightKg,
    torsoBuild
  );

  const handleApplyTier1Save = () => {
    const derived = deriveBodyMeasurementsFromTier1(
      heightCm,
      weightKg,
      torsoBuild
    );
    const updated: FitPassport = {
      ...passport,
      tier: 1,
      accuracy_pct: 85,
      height_cm: heightCm,
      weight_kg: weightKg,
      torso_build: torsoBuild,
      default_preference: defaultPreference,
      chest_cm: derived.chest_cm,
      shoulder_cm: derived.shoulder_cm,
      arm_length_cm: derived.arm_length_cm,
      torso_length_cm: derived.torso_length_cm,
      calibrated_from_garment_label: undefined,
      updated_at: new Date().toISOString(),
    };
    onSavePassport(updated);
    onClose();
  };

  // Subtracts the matching knit vs. woven ease band in calibrateBodyFromFavoriteGarment
  const handleApplyFavoriteGarmentCalibration = () => {
    const calibrated = calibrateBodyFromFavoriteGarment(
      favFullChestCm,
      favShoulderCm,
      favLengthCm,
      favFitStyle,
      heightCm,
      favGarmentType
    );
    setChestCm(calibrated.chest_cm);
    setShoulderCm(calibrated.shoulder_cm);
    setArmLengthCm(calibrated.arm_length_cm);
    setTorsoLengthCm(calibrated.torso_length_cm);
    setCalibratedLabel(favGarmentName);
    setCalibrationAppliedMessage(
      `Calibrated from "${favGarmentName}" (${formatMeasure(
        favFullChestCm,
        unit
      )} full chest). Click Save below to lock in.`
    );
    setTier2SubMode('direct');
  };

  const handleApplyTier2Save = () => {
    const updated: FitPassport = {
      ...passport,
      tier: 2,
      accuracy_pct: 95,
      height_cm: heightCm,
      weight_kg: weightKg,
      torso_build: torsoBuild,
      default_preference: defaultPreference,
      chest_cm: Math.min(145, Math.max(75, chestCm)),
      shoulder_cm: Math.min(60, Math.max(36, shoulderCm)),
      arm_length_cm: Math.min(78, Math.max(48, armLengthCm)),
      torso_length_cm: Math.min(82, Math.max(52, torsoLengthCm)),
      calibrated_from_garment_label: calibratedLabel,
      updated_at: new Date().toISOString(),
    };
    onSavePassport(updated);
    onClose();
  };

  const displayedFavChestVal =
    favChestMode === 'half'
      ? convertCmToUnit(favFullChestCm / 2, unit)
      : convertCmToUnit(favFullChestCm, unit);

  const handleFavChestChange = (rawVal: number) => {
    const inCm = convertUnitToCm(rawVal, unit);
    setFavFullChestCm(
      Math.round((favChestMode === 'half' ? inCm * 2 : inCm) * 10) / 10
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fit-passport-modal-title"
    >
      <div className="bg-white border border-[#E7E3DC] w-full max-w-3xl my-6 overflow-hidden shadow-2xl">
        {/* Top Modal Header — Calm, Inviting Welcome & 15-Second Setup */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-5 border-b border-[#E7E3DC] bg-[#FAF9F6]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-widest text-[#7C4D34] font-semibold">
                {hasCalibratedProfile
                  ? 'MY FIT PASSPORT'
                  : 'WELCOME · 15-SECOND FIT SETUP'}
              </span>
              <span className="text-[11px] text-[#6B665E]">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#166534] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                100% Saved Privately on Your Device
              </span>
            </div>
            <h2
              id="fit-passport-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#141413]"
            >
              Stop guessing M vs. L online.
            </h2>
            <p className="text-xs sm:text-[13px] text-[#6B665E] max-w-xl leading-relaxed">
              Enter your frame once (100% saved privately on your device), then
              paste any brand&apos;s size chart to see how each size actually
              drapes on you.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5"
              role="group"
              aria-label="Measurement unit toggle"
            >
              <button
                type="button"
                onClick={() => onToggleUnit('cm')}
                className={`px-2.5 py-1 text-[11px] font-mono-tabular uppercase tracking-widest border transition-colors ${
                  unit === 'cm'
                    ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                    : 'border-transparent text-[#6B665E] hover:text-[#141413]'
                }`}
              >
                CM
              </button>
              <button
                type="button"
                onClick={() => onToggleUnit('in')}
                className={`px-2.5 py-1 text-[11px] font-mono-tabular uppercase tracking-widest border transition-colors ${
                  unit === 'in'
                    ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                    : 'border-transparent text-[#6B665E] hover:text-[#141413]'
                }`}
              >
                IN
              </button>
            </div>

            <button
              type="button"
              onClick={onSkipOnboarding ?? onClose}
              aria-label="Close Fit Passport Modal"
              className="p-2 text-[#6B665E] hover:text-[#141413] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean 2-Tab Setup */}
        <div className="grid grid-cols-2 border-b border-[#E7E3DC] bg-[#F3F0EA]">
          <button
            type="button"
            onClick={() => setActiveTierTab(1)}
            className={`px-4 sm:px-5 py-3.5 text-left border-r border-[#E7E3DC] transition-colors ${
              activeTierTab === 1
                ? 'bg-white text-[#141413] border-b-2 border-b-[#6E4730]'
                : 'text-[#6B665E] hover:text-[#141413]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs sm:text-[13px] font-bold text-[#141413]">
                Quick Setup (15 sec)
              </span>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#B45309] font-semibold">
                Default
              </span>
            </div>
            <p className="text-[11px] text-[#6B665E] mt-0.5">
              Height, Weight, Chest Build &amp; Fit Style
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTierTab(2)}
            className={`px-4 sm:px-5 py-3.5 text-left transition-colors ${
              activeTierTab === 2
                ? 'bg-white text-[#141413] border-b-2 border-b-[#6E4730]'
                : 'text-[#6B665E] hover:text-[#141413]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs sm:text-[13px] font-bold text-[#141413]">
                Measure 1 Favorite Shirt (Most Accurate)
              </span>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#166534] font-semibold">
                Tier 02
              </span>
            </div>
            <p className="text-[11px] text-[#6B665E] mt-0.5">
              Reverse-calibrate from 1 garment or body tape
            </p>
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* TIER 1: QUICK PROFILE */}
          {activeTierTab === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3F0EA] p-3 border border-[#E7E3DC]">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#7C4D34]" />
                  <p className="text-xs text-[#141413]">
                    Estimates your chest, shoulder, arm, and torso in 15 seconds.
                  </p>
                </div>
                <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#B45309] font-semibold">
                  Anthropometric (Est.)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-[#E7E3DC] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="tier1-height-input"
                      className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold"
                    >
                      Height
                    </label>
                    <span className="text-sm font-mono-tabular font-bold text-[#141413]">
                      {heightCm} cm ({Math.floor(heightCm / 30.48)}&apos;
                      {Math.round((heightCm % 30.48) / 2.54)}&quot;)
                    </span>
                  </div>
                  <input
                    id="tier1-height-input"
                    type="range"
                    min={150}
                    max={205}
                    step={1}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                    className="w-full accent-[#7C4D34] cursor-pointer"
                  />
                </div>

                <div className="border border-[#E7E3DC] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="tier1-weight-input"
                      className="text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold"
                    >
                      Weight
                    </label>
                    <span className="text-sm font-mono-tabular font-bold text-[#141413]">
                      {weightKg} kg
                    </span>
                  </div>
                  <input
                    id="tier1-weight-input"
                    type="range"
                    min={45}
                    max={125}
                    step={1}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full accent-[#7C4D34] cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold mb-2">
                  Upper-Body Frame Build
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {TORSO_BUILDS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setTorsoBuild(b.id)}
                      className={`p-3 text-left border transition-colors ${
                        torsoBuild === b.id
                          ? 'border-[#6E4730] bg-[#F0EBE3] text-[#141413]'
                          : 'border-[#E7E3DC] bg-white text-[#141413] hover:border-[#6E4730]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{b.label}</span>
                      <span className="block text-[11px] mt-0.5 leading-snug text-[#6B665E]">
                        {b.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] uppercase tracking-widest text-[#6B665E] font-semibold mb-2">
                  Default Preferred Fit Style
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {FIT_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setDefaultPreference(st.id)}
                      className={`p-3 text-left border transition-colors ${
                        defaultPreference === st.id
                          ? 'border-[#6E4730] bg-[#F0EBE3] text-[#141413]'
                          : 'border-[#E7E3DC] bg-white text-[#141413] hover:border-[#6E4730]'
                      }`}
                    >
                      <span className="block text-xs font-bold uppercase tracking-wider">
                        {st.label}
                      </span>
                      <span className="block text-[11px] mt-0.5 text-[#6B665E]">
                        {st.easeDesc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#F3F0EA] border border-[#E7E3DC] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#141413]">
                  <span className="text-[10px] uppercase tracking-widest text-[#6B665E] block font-semibold">
                    Estimated Body Dimensions
                  </span>
                  <span className="font-mono-tabular font-semibold mt-0.5 block">
                    Chest {formatMeasure(tier1Preview.chest_cm, unit)} · Shoulder{' '}
                    {formatMeasure(tier1Preview.shoulder_cm, unit)} · Arm{' '}
                    {formatMeasure(tier1Preview.arm_length_cm, unit)} · Torso{' '}
                    {formatMeasure(tier1Preview.torso_length_cm, unit)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChestCm(tier1Preview.chest_cm);
                    setShoulderCm(tier1Preview.shoulder_cm);
                    setArmLengthCm(tier1Preview.arm_length_cm);
                    setTorsoLengthCm(tier1Preview.torso_length_cm);
                    setActiveTierTab(2);
                  }}
                  className="text-xs font-semibold text-[#7C4D34] underline underline-offset-4 hover:text-[#141413]"
                >
                  Calibrate From 1 Favorite Garment →
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onSkipOnboarding ?? onClose}
                  className="text-xs text-[#6B665E] hover:text-[#141413] underline underline-offset-4"
                  data-testid="skip-onboarding-link"
                >
                  Skip for now — explore with a sample 180cm body
                </button>
                <button
                  type="button"
                  onClick={handleApplyTier1Save}
                  className="px-6 py-3 bg-[#166534] text-white text-xs font-bold uppercase tracking-widest hover:bg-[#14532D] transition-colors"
                  data-testid="save-quick-fit-cta"
                >
                  Save My Fit &amp; Start Checking →
                </button>
              </div>
            </div>
          )}

          {/* TIER 2: PRECISION MODE (MEASURE 1 FAVORITE GARMENT OR DIRECT BODY TAPE) */}
          {activeTierTab === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3F0EA] p-1.5 border border-[#E7E3DC]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTier2SubMode('garment')}
                    className={`px-3.5 py-2 text-xs border transition-colors ${
                      tier2SubMode === 'garment'
                        ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                        : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
                    }`}
                  >
                    Measure 1 Favorite Garment
                  </button>
                  <button
                    type="button"
                    onClick={() => setTier2SubMode('direct')}
                    className={`px-3.5 py-2 text-xs border transition-colors ${
                      tier2SubMode === 'direct'
                        ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                        : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
                    }`}
                  >
                    Direct Body Measurements
                  </button>
                </div>
                <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#166534] font-semibold px-2">
                  Calibrated Mode
                </span>
              </div>

              {calibrationAppliedMessage && (
                <div className="flex items-center gap-2 p-3 bg-[#ECFDF3] border border-[#166534] text-xs text-[#166534] font-medium">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{calibrationAppliedMessage}</span>
                </div>
              )}

              {tier2SubMode === 'garment' ? (
                /* MODE A: MEASURE 1 FAVORITE GARMENT WITH LIVE SVG GUIDE */
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Mobile Live Guide Card Above Active Field */}
                  <div className="md:hidden">
                    <MeasurementGuideDiagram
                      mode="garment"
                      garmentType={favGarmentType}
                      activeField={activeGarmentField}
                      compact
                    />
                  </div>

                  <div className="md:col-span-7 space-y-4">
                    <p className="text-xs text-[#6B665E] leading-relaxed">
                      Lay 1 t-shirt or shirt you already love flat on a table.
                      Enter its 3 flat measurements below — DRAPE reverse-calculates
                      your exact body profile automatically.
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="block text-[10px] uppercase tracking-widest text-[#6B665E] font-semibold mb-1">
                          Garment Type
                        </span>
                        <div className="grid grid-cols-2 border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5">
                          <button
                            type="button"
                            onClick={() => setFavGarmentType('tshirt')}
                            className={`py-1.5 text-xs border ${
                              favGarmentType === 'tshirt'
                                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                                : 'border-transparent text-[#6B665E] font-semibold'
                            }`}
                          >
                            T-Shirt
                          </button>
                          <button
                            type="button"
                            onClick={() => setFavGarmentType('shirt')}
                            className={`py-1.5 text-xs border ${
                              favGarmentType === 'shirt'
                                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                                : 'border-transparent text-[#6B665E] font-semibold'
                            }`}
                          >
                            Shirt
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] uppercase tracking-widest text-[#6B665E] font-semibold mb-1">
                          How It Fits You
                        </span>
                        <div className="grid grid-cols-3 border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5">
                          {(['slim', 'regular', 'oversized'] as FitPreference[]).map(
                            (f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setFavFitStyle(f)}
                                className={`py-1.5 text-[11px] capitalize border ${
                                  favFitStyle === f
                                    ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                                    : 'border-transparent text-[#6B665E] font-semibold'
                                }`}
                              >
                                {f}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 1. Chest Width (Armpit to Armpit) + Laid Flat / Full Around toggle */}
                    <div
                      onMouseEnter={() => setActiveGarmentField('chest')}
                      className={`border p-3.5 transition-colors ${
                        activeGarmentField === 'chest'
                          ? 'border-[#166534] bg-[#ECFDF3]/40'
                          : 'border-[#E7E3DC]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <label
                          htmlFor="fav-chest-input"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5"
                        >
                          <span>Chest Width (Armpit to Armpit)</span>
                          <button
                            type="button"
                            onClick={() => setActiveGarmentField('chest')}
                            aria-label="Preview Chest Width guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>

                        <div className="inline-flex border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 text-[10px] gap-0.5">
                          <button
                            type="button"
                            onClick={() => setFavChestMode('half')}
                            className={`px-2 py-0.5 border font-semibold ${
                              favChestMode === 'half'
                                ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                                : 'border-transparent text-[#6B665E]'
                            }`}
                          >
                            Laid Flat (Half)
                          </button>
                          <button
                            type="button"
                            onClick={() => setFavChestMode('full')}
                            className={`px-2 py-0.5 border font-semibold ${
                              favChestMode === 'full'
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
                          id="fav-chest-input"
                          type="number"
                          step="0.5"
                          value={displayedFavChestVal}
                          onFocus={() => setActiveGarmentField('chest')}
                          onChange={(e) =>
                            handleFavChestChange(Number(e.target.value) || 0)
                          }
                          className="w-32 border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                        <span className="text-xs font-mono-tabular text-[#166534] font-semibold">
                          = {formatMeasure(favFullChestCm, unit)} full chest
                        </span>
                      </div>
                    </div>

                    {/* 2. Shoulder Width (Stitch to Stitch) & 3. Shirt Length (Collar to Bottom) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        onMouseEnter={() => setActiveGarmentField('shoulder')}
                        className={`border p-3.5 transition-colors ${
                          activeGarmentField === 'shoulder'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="fav-shoulder-input"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-2"
                        >
                          <span>Shoulder Width (Stitch to Stitch)</span>
                          <button
                            type="button"
                            onClick={() => setActiveGarmentField('shoulder')}
                            aria-label="Preview Shoulder Width guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <input
                          id="fav-shoulder-input"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(favShoulderCm, unit)}
                          onFocus={() => setActiveGarmentField('shoulder')}
                          onChange={(e) =>
                            setFavShoulderCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>

                      <div
                        onMouseEnter={() => setActiveGarmentField('length')}
                        className={`border p-3.5 transition-colors ${
                          activeGarmentField === 'length'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="fav-length-input"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-2"
                        >
                          <span>Shirt Length (Collar to Bottom)</span>
                          <button
                            type="button"
                            onClick={() => setActiveGarmentField('length')}
                            aria-label="Preview Shirt Length guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <input
                          id="fav-length-input"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(favLengthCm, unit)}
                          onFocus={() => setActiveGarmentField('length')}
                          onChange={(e) =>
                            setFavLengthCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleApplyFavoriteGarmentCalibration}
                        className="px-5 py-2.5 bg-[#141413] text-white text-xs font-semibold uppercase tracking-widest hover:bg-black/85 transition-colors"
                      >
                        Calibrate Profile From This Garment
                      </button>
                    </div>
                  </div>

                  {/* Desktop Live Guide Card Beside Inputs */}
                  <div className="hidden md:block md:col-span-5">
                    <MeasurementGuideDiagram
                      mode="garment"
                      garmentType={favGarmentType}
                      activeField={activeGarmentField}
                    />
                  </div>
                </div>
              ) : (
                /* MODE B: DIRECT BODY MEASUREMENTS WITH LIVE BODY SVG GUIDE */
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  <div className="md:hidden">
                    <MeasurementGuideDiagram
                      mode="body"
                      activeField={activeBodyField}
                      compact
                    />
                  </div>

                  <div className="md:col-span-7 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        onMouseEnter={() => setActiveBodyField('chest')}
                        className={`border p-3.5 transition-colors ${
                          activeBodyField === 'chest'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="tier2-chest"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-1"
                        >
                          <span>Chest Around ({unit.toUpperCase()})</span>
                          <button
                            type="button"
                            onClick={() => setActiveBodyField('chest')}
                            aria-label="Preview Chest body guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <p className="text-[11px] text-[#6B665E] mb-2">
                          Fullest part under armpits
                        </p>
                        <input
                          id="tier2-chest"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(chestCm, unit)}
                          onFocus={() => setActiveBodyField('chest')}
                          onChange={(e) =>
                            setChestCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>

                      <div
                        onMouseEnter={() => setActiveBodyField('shoulder')}
                        className={`border p-3.5 transition-colors ${
                          activeBodyField === 'shoulder'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="tier2-shoulder"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-1"
                        >
                          <span>Shoulder Width ({unit.toUpperCase()})</span>
                          <button
                            type="button"
                            onClick={() => setActiveBodyField('shoulder')}
                            aria-label="Preview Shoulder body guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <p className="text-[11px] text-[#6B665E] mb-2">
                          Across upper back bone-to-bone
                        </p>
                        <input
                          id="tier2-shoulder"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(shoulderCm, unit)}
                          onFocus={() => setActiveBodyField('shoulder')}
                          onChange={(e) =>
                            setShoulderCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>

                      <div
                        onMouseEnter={() => setActiveBodyField('arm')}
                        className={`border p-3.5 transition-colors ${
                          activeBodyField === 'arm'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="tier2-arm"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-1"
                        >
                          <span>Arm Length ({unit.toUpperCase()})</span>
                          <button
                            type="button"
                            onClick={() => setActiveBodyField('arm')}
                            aria-label="Preview Arm Length body guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <p className="text-[11px] text-[#6B665E] mb-2">
                          Outer shoulder bone to wrist bone
                        </p>
                        <input
                          id="tier2-arm"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(armLengthCm, unit)}
                          onFocus={() => setActiveBodyField('arm')}
                          onChange={(e) =>
                            setArmLengthCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>

                      <div
                        onMouseEnter={() => setActiveBodyField('torso')}
                        className={`border p-3.5 transition-colors ${
                          activeBodyField === 'torso'
                            ? 'border-[#166534] bg-[#ECFDF3]/40'
                            : 'border-[#E7E3DC]'
                        }`}
                      >
                        <label
                          htmlFor="tier2-torso"
                          className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5 mb-1"
                        >
                          <span>Torso Length ({unit.toUpperCase()})</span>
                          <button
                            type="button"
                            onClick={() => setActiveBodyField('torso')}
                            aria-label="Preview Torso Length body guide"
                            className="text-[#6B665E] hover:text-[#166534]"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </label>
                        <p className="text-[11px] text-[#6B665E] mb-2">
                          Neck base down to belt line
                        </p>
                        <input
                          id="tier2-torso"
                          type="number"
                          step="0.5"
                          value={convertCmToUnit(torsoLengthCm, unit)}
                          onFocus={() => setActiveBodyField('torso')}
                          onChange={(e) =>
                            setTorsoLengthCm(
                              convertUnitToCm(Number(e.target.value) || 0, unit)
                            )
                          }
                          className="w-full border border-[#E7E3DC] bg-white px-3 py-1.5 text-sm font-mono-tabular font-bold text-[#141413] focus:outline-none focus:border-[#166534]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#6B665E] hover:text-[#141413]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyTier2Save}
                        className="px-6 py-3 bg-[#141413] text-white text-xs font-semibold uppercase tracking-widest hover:bg-black/85 transition-colors"
                      >
                        Save Calibrated Profile
                      </button>
                    </div>
                  </div>

                  <div className="hidden md:block md:col-span-5">
                    <MeasurementGuideDiagram
                      mode="body"
                      activeField={activeBodyField}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Escape Hatch + Compact Tier 3 Note */}
          <div className="border-t border-[#E7E3DC] pt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B665E]">
            {activeTierTab === 2 ? (
              <button
                type="button"
                onClick={onSkipOnboarding ?? onClose}
                className="text-xs text-[#6B665E] hover:text-[#141413] underline underline-offset-4"
                data-testid="skip-onboarding-link"
              >
                Skip for now — explore with a sample 180cm body
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Camera className="w-3.5 h-3.5 text-[#7C4D34]" />
                <span>
                  <strong className="text-[#141413] font-semibold">
                    Tier 03 (Coming Soon):
                  </strong>{' '}
                  100% On-Device Browser Camera Scan (Zero Photo Upload).
                </span>
              </div>
            )}
            <span className="text-[10px] font-mono-tabular uppercase tracking-widest">
              100% On-Device · Zero Server Tracking
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
