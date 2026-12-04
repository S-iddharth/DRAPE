import { useEffect, useMemo, useState } from 'react';
import {
  ClothDesignLook,
  FABRIC_SWATCH_PRESETS,
  FabricOverride,
  FitPassport,
  FitPreference,
  GarmentCategory,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
} from './types/fit';
import { DEFAULT_FIT_PASSPORT, SAMPLE_PRESETS } from './data/catalog';
import {
  analyzeGarmentFit,
  resolveFabricProfile,
} from './engine/fitPhysics';
import { GarmentInputPanel } from './components/GarmentInputPanel';
import { FitVerdictPanel } from './components/FitVerdictPanel';
import { FitPassportModal } from './components/FitPassportModal';

const PASSPORT_STORAGE_KEY = 'drape_fit_passport_v1';
const UNIT_STORAGE_KEY = 'drape_measurement_unit_v1';
const CALIBRATED_FLAG_STORAGE_KEY = 'drape_has_calibrated_v1';

export default function App() {
  const [passport, setPassport] = useState<FitPassport>(() => {
    try {
      const raw = window.localStorage.getItem(PASSPORT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FitPassport;
        if (parsed && typeof parsed.chest_cm === 'number') {
          return parsed;
        }
      }
    } catch {
      // fallback to default seed
    }
    return DEFAULT_FIT_PASSPORT;
  });

  const [unit, setUnit] = useState<MeasurementUnit>(() => {
    try {
      const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
      if (saved === 'cm' || saved === 'in') return saved;
    } catch {
      // default cm
    }
    return 'cm';
  });

  const [hasCalibratedProfile, setHasCalibratedProfile] = useState<boolean>(
    () => {
      try {
        return (
          window.localStorage.getItem(CALIBRATED_FLAG_STORAGE_KEY) === 'true'
        );
      } catch {
        return false;
      }
    }
  );

  const [activeGarment, setActiveGarment] = useState<GarmentSKU>(
    SAMPLE_PRESETS.oversized_tee
  );
  const [targetPreference, setTargetPreference] = useState<FitPreference>(
    SAMPLE_PRESETS.oversized_tee.default_intended_fit
  );
  const [fabricOverride, setFabricOverride] =
    useState<FabricOverride>('standard');
  const [clothLook, setClothLook] = useState<ClothDesignLook>(
    FABRIC_SWATCH_PRESETS[0]
  );
  const [isPassportModalOpen, setIsPassportModalOpen] = useState<boolean>(
    () => {
      try {
        return (
          window.localStorage.getItem(CALIBRATED_FLAG_STORAGE_KEY) !== 'true'
        );
      } catch {
        return true;
      }
    }
  );

  const effectiveGarment = useMemo<GarmentSKU>(() => {
    return {
      ...activeGarment,
      fabric_profile: resolveFabricProfile(
        activeGarment.category,
        fabricOverride
      ),
    };
  }, [activeGarment, fabricOverride]);

  const analysis = useMemo(
    () =>
      analyzeGarmentFit(
        effectiveGarment,
        passport,
        targetPreference,
        unit
      ),
    [effectiveGarment, passport, targetPreference, unit]
  );

  const [selectedSize, setSelectedSize] = useState<SizeLabel>(
    analysis.recommended_size
  );

  useEffect(() => {
    setSelectedSize(analysis.recommended_size);
  }, [
    effectiveGarment.id,
    effectiveGarment.category,
    targetPreference,
    analysis.recommended_size,
  ]);

  const handleSavePassport = (updated: FitPassport) => {
    setPassport(updated);
    setHasCalibratedProfile(true);
    setTargetPreference(updated.default_preference);
    try {
      window.localStorage.setItem(
        PASSPORT_STORAGE_KEY,
        JSON.stringify(updated)
      );
      window.localStorage.setItem(CALIBRATED_FLAG_STORAGE_KEY, 'true');
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSkipOnboarding = () => {
    setIsPassportModalOpen(false);
  };

  const handleToggleUnit = (nextUnit: MeasurementUnit) => {
    setUnit(nextUnit);
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, nextUnit);
    } catch {
      // ignore
    }
  };

  const handleChangeGarmentType = (nextType: GarmentCategory) => {
    if (nextType === activeGarment.category) return;
    if (nextType === 'shirt') {
      setActiveGarment(SAMPLE_PRESETS.slim_oxford);
      setTargetPreference('regular');
    } else {
      setActiveGarment(SAMPLE_PRESETS.oversized_tee);
      setTargetPreference('oversized');
    }
  };

  const handleApplyPreset = (presetKey: 'oversized_tee' | 'slim_oxford') => {
    const preset = SAMPLE_PRESETS[presetKey];
    setActiveGarment(preset);
    setTargetPreference(preset.default_intended_fit);
    setFabricOverride('standard');
  };

  const handleUpdateSizeChart = (
    sizes: SizeSpec[],
    title?: string,
    explicitSize?: SizeLabel
  ) => {
    setActiveGarment((prev) => ({
      ...prev,
      id: `custom-${prev.category}`,
      title: title || prev.title,
      sizes,
    }));
    if (explicitSize) {
      setSelectedSize(explicitSize);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413] flex flex-col justify-between">
      {/* MINIMAL TOP HEADER (Warm Luxury-Atelier Palette) */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-8 py-4 border-b border-[#E7E3DC] bg-white">
        {/* Left: DRAPE wordmark + subtle label FIT VERDICT ENGINE */}
        <div className="flex items-baseline gap-3">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleApplyPreset('oversized_tee');
            }}
            className="text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            DRAPE
          </a>
          <span className="text-[11px] uppercase tracking-widest text-[#7C4D34] font-semibold whitespace-nowrap">
            FIT VERDICT ENGINE
          </span>
        </div>

        {/* Right: CM / IN toggle (Warm Stone active pill) + compact My Fit Profile primary button */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div
            className="inline-flex border border-[#E7E3DC] bg-[#F3F0EA] p-0.5 gap-0.5"
            role="group"
            aria-label="Toggle centimeters or inches"
          >
            <button
              type="button"
              onClick={() => handleToggleUnit('cm')}
              className={`px-2.5 py-1.5 text-[11px] font-mono-tabular border transition-colors whitespace-nowrap shrink-0 ${
                unit === 'cm'
                  ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                  : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
              }`}
            >
              CM
            </button>
            <button
              type="button"
              onClick={() => handleToggleUnit('in')}
              className={`px-2.5 py-1.5 text-[11px] font-mono-tabular border transition-colors whitespace-nowrap shrink-0 ${
                unit === 'in'
                  ? 'bg-[#F0EBE3] border-[#6E4730] text-[#141413] font-bold'
                  : 'border-transparent text-[#6B665E] font-semibold hover:text-[#141413]'
              }`}
            >
              IN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsPassportModalOpen(true)}
            data-testid="header-profile-pill"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#141413] hover:bg-black/85 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {hasCalibratedProfile ? (
              <>
                <span
                  className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Your Fit ·{' '}
                  <span className="font-mono-tabular">
                    {passport.height_cm}cm
                  </span>{' '}
                  · Edit
                </span>
              </>
            ) : (
              <>
                <span
                  className="w-2 h-2 rounded-full bg-[#F59E0B] shrink-0"
                  aria-hidden="true"
                />
                <span>Set Your Fit (15s)</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* SAMPLE-BODY SAFEGUARD BANNER (Visible only when user skips onboarding / !hasCalibratedProfile) */}
      {!hasCalibratedProfile && (
        <div
          className="bg-[#F0EBE3] border-b border-[#E7E3DC] px-4 sm:px-8 py-2.5"
          data-testid="sample-body-safeguard-banner"
        >
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#141413]">
              <span
                className="w-2 h-2 rounded-full bg-[#B45309] shrink-0"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold">
                  Showing fit for a sample 180cm body
                </strong>{' '}
                · Your results will differ.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsPassportModalOpen(true)}
              data-testid="banner-set-measurements-btn"
              className="px-3 py-1 bg-[#141413] text-white text-[11px] font-semibold uppercase tracking-widest hover:bg-black/85 transition-colors whitespace-nowrap shrink-0"
            >
              Set My Measurements (15s)
            </button>
          </div>
        </div>
      )}

      {/* MAIN 2-COLUMN FIT UTILITY HERO EXPERIENCE */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel (6 Cols): Check Any T-Shirt or Shirt */}
          <div className="lg:col-span-6">
            <GarmentInputPanel
              garment={effectiveGarment}
              garmentType={effectiveGarment.category}
              onChangeGarmentType={handleChangeGarmentType}
              targetPreference={targetPreference}
              onChangeTargetPreference={setTargetPreference}
              fabricOverride={fabricOverride}
              onChangeFabricOverride={setFabricOverride}
              onUpdateSizeChart={handleUpdateSizeChart}
              onApplyPreset={handleApplyPreset}
              unit={unit}
            />
          </div>

          {/* Right Panel (6 Cols): The 3-Second Fit Verdict + Side-by-Side 3D (60%) & 2D (40%) */}
          <div className="lg:col-span-6 lg:sticky lg:top-6">
            <FitVerdictPanel
              passport={passport}
              garment={effectiveGarment}
              targetPreference={targetPreference}
              selectedSize={selectedSize}
              onSelectSize={setSelectedSize}
              analysis={analysis}
              unit={unit}
              clothLook={clothLook}
              onChangeClothLook={setClothLook}
            />
          </div>
        </div>
      </main>

      {/* QUIET UTILITY FOOTER */}
      <footer className="border-t border-[#E7E3DC] bg-white px-4 sm:px-8 py-5 mt-10 text-xs text-[#6B665E]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <p>
            DRAPE Fit Verdict Engine · Deterministic Tailoring Physics &amp;
            Parametric 3D Drape for T-Shirts &amp; Shirts
          </p>
          <button
            type="button"
            onClick={() => setIsPassportModalOpen(true)}
            className="text-[#7C4D34] hover:text-[#141413] underline underline-offset-4 font-semibold"
          >
            Edit Fit Passport (
            {passport.tier === 2 ? 'Calibrated Profile' : 'Estimated Profile'})
          </button>
        </div>
      </footer>

      {/* FIT PASSPORT CALIBRATION MODAL */}
      <FitPassportModal
        isOpen={isPassportModalOpen}
        onClose={() => setIsPassportModalOpen(false)}
        onSkipOnboarding={handleSkipOnboarding}
        hasCalibratedProfile={hasCalibratedProfile}
        passport={passport}
        onSavePassport={handleSavePassport}
        unit={unit}
        onToggleUnit={handleToggleUnit}
      />
    </div>
  );
}
