import { useEffect, useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  DrapeHistoryItem,
  DrapeScreen,
  FabricOverride,
  FitMode,
  FitPassport,
  FitPreference,
  GarmentCategory,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  SizeSpec,
  WomenBodyProfile,
  WomenFitStyle,
  WomenGarmentType,
} from './types/fit';
import {
  DEFAULT_FIT_PASSPORT,
  DEFAULT_WOMEN_BODY_PROFILE,
  SAMPLE_PRESETS,
  SamplePresetKey,
} from './data/catalog';
import {
  analyzeGarmentFit,
  resolveFabricProfile,
} from './engine/fitPhysics';
import {
  analyzeWomenGarmentFit,
  mapWomenFitStyleToPreference,
  womenProfileToFitPassport,
} from './utils/womenFitPhysics';
import {
  buildGarmentFromHistoryItem,
  CALIBRATED_STORAGE_KEY,
  deleteHistoryItemFromList,
  FIT_MODE_STORAGE_KEY,
  HISTORY_STORAGE_KEY,
  renameHistoryItemInList,
  resolveInitialScreen,
  upsertHistoryItem,
  WOMEN_CALIBRATED_STORAGE_KEY,
  WOMEN_PASSPORT_STORAGE_KEY,
} from './engine/historyStorage';
import { TailorBottomNav, TailorHeader } from './components/TailorShellNav';
import { SplashScreen } from './components/SplashScreen';
import { PassportScreen } from './components/PassportScreen';
import { ScanHubScreen } from './components/ScanHubScreen';
import { ClosetHistoryScreen } from './components/ClosetHistoryScreen';
import { TailorNotebookVerdict } from './components/TailorNotebookVerdict';
import { BlueCuttingMatStage } from './components/BlueCuttingMatStage';

const PASSPORT_STORAGE_KEY = 'drape_fit_passport_v1';
const UNIT_STORAGE_KEY = 'drape_measurement_unit_v1';

export default function App() {
  // 0. Profile Mode state: 'mens' | 'womens' (persisted in localStorage 'drape_fit_mode', default 'mens')
  const [fitMode, setFitMode] = useState<FitMode>(() => {
    try {
      const saved = window.localStorage.getItem(FIT_MODE_STORAGE_KEY);
      if (saved === 'womens' || saved === 'mens') return saved;
    } catch {
      // default mens
    }
    return 'mens';
  });

  // 1. Calibration status for Men's and Women's profiles (tracked separately so switching never erases the other)
  const [isMensCalibrated, setIsMensCalibrated] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(CALIBRATED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [isWomensCalibrated, setIsWomensCalibrated] = useState<boolean>(() => {
    try {
      return (
        window.localStorage.getItem(WOMEN_CALIBRATED_STORAGE_KEY) === 'true'
      );
    } catch {
      return false;
    }
  });

  const isCurrentModeCalibrated =
    fitMode === 'womens' ? isWomensCalibrated : isMensCalibrated;

  // 2. Screen state: 'splash' | 'passport' | 'scan' | 'verdict' | 'history' | 'inspect2d' | 'inspect3d'
  const [screen, setScreen] = useState<DrapeScreen>(() => {
    try {
      const modeVal = window.localStorage.getItem(FIT_MODE_STORAGE_KEY);
      const calibratedVal =
        modeVal === 'womens'
          ? window.localStorage.getItem(WOMEN_CALIBRATED_STORAGE_KEY)
          : window.localStorage.getItem(CALIBRATED_STORAGE_KEY);
      return resolveInitialScreen(calibratedVal, window.location.search);
    } catch {
      return 'splash';
    }
  });

  const [previousScreen, setPreviousScreen] = useState<DrapeScreen | null>(
    null
  );
  const [, setSessionSkipped] = useState<boolean>(false);

  // 3A. Men's Fit Passport state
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

  // 3B. Women's Fit Passport state (separate saved passport in localStorage)
  const [womenProfile, setWomenProfile] = useState<WomenBodyProfile>(() => {
    try {
      const raw = window.localStorage.getItem(WOMEN_PASSPORT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WomenBodyProfile;
        if (parsed && typeof parsed.bustCm === 'number') {
          return parsed;
        }
      }
    } catch {
      // fallback to default seed
    }
    return DEFAULT_WOMEN_BODY_PROFILE;
  });

  // Compatible FitPassport adapter for active mode (used by TailorHeader and 2D/3D Cutting-Mat stage)
  const activePassportForChrome = useMemo<FitPassport>(() => {
    if (fitMode === 'womens') {
      return womenProfileToFitPassport(womenProfile);
    }
    return passport;
  }, [fitMode, womenProfile, passport]);

  // 4. Measurement Unit (cm | in)
  const [unit, setUnit] = useState<MeasurementUnit>(() => {
    try {
      const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
      if (saved === 'cm' || saved === 'in') return saved;
    } catch {
      // default cm
    }
    return 'cm';
  });

  // 5. History / Closet state (localStorage 'drape_history', max 20 items)
  const [history, setHistory] = useState<DrapeHistoryItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DrapeHistoryItem[];
        if (Array.isArray(parsed)) return parsed.slice(0, 20);
      }
    } catch {
      // default empty
    }
    return [];
  });

  // 6. Active Garment & Scan Hub state
  const [activeGarment, setActiveGarment] = useState<GarmentSKU>(() =>
    fitMode === 'womens'
      ? SAMPLE_PRESETS.straight_kurti
      : SAMPLE_PRESETS.oversized_tee
  );
  const [hasLoadedChart, setHasLoadedChart] = useState<boolean>(false);
  const [hasActiveVerdict, setHasActiveVerdict] = useState<boolean>(false);

  const [targetPreference, setTargetPreference] = useState<FitPreference>(
    SAMPLE_PRESETS.oversized_tee.default_intended_fit
  );
  const [womenGarmentType, setWomenGarmentType] =
    useState<WomenGarmentType>('straight_kurti');
  const [womenFitStyle, setWomenFitStyle] = useState<WomenFitStyle>(
    womenProfile.defaultFitStyle ?? 'regular'
  );
  const [fabricOverride, setFabricOverride] =
    useState<FabricOverride>('standard');

  const handleChangeFitMode = (nextMode: FitMode) => {
    setFitMode(nextMode);
    try {
      window.localStorage.setItem(FIT_MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore
    }

    // If no chart is currently loaded, switch the standby preset to match the active mode
    if (!hasLoadedChart) {
      if (nextMode === 'womens') {
        setActiveGarment(SAMPLE_PRESETS.straight_kurti);
        setWomenGarmentType('straight_kurti');
        setWomenFitStyle(womenProfile.defaultFitStyle ?? 'regular');
      } else {
        setActiveGarment(SAMPLE_PRESETS.oversized_tee);
        setTargetPreference(passport.default_preference ?? 'oversized');
      }
    }
  };

  const effectiveGarment = useMemo<GarmentSKU>(() => {
    return {
      ...activeGarment,
      women_garment_type:
        fitMode === 'womens' ? womenGarmentType : undefined,
      fabric_profile: resolveFabricProfile(
        activeGarment.category,
        fabricOverride
      ),
    };
  }, [activeGarment, fitMode, womenGarmentType, fabricOverride]);

  const analysis = useMemo(() => {
    if (fitMode === 'womens') {
      return analyzeWomenGarmentFit(
        effectiveGarment,
        womenProfile,
        womenGarmentType,
        womenFitStyle,
        fabricOverride,
        unit
      );
    }
    return analyzeGarmentFit(
      effectiveGarment,
      passport,
      targetPreference,
      unit
    );
  }, [
    fitMode,
    effectiveGarment,
    womenProfile,
    womenGarmentType,
    womenFitStyle,
    fabricOverride,
    passport,
    targetPreference,
    unit,
  ]);

  const [selectedSize, setSelectedSize] = useState<SizeLabel>(
    analysis.recommended_size
  );

  useEffect(() => {
    setSelectedSize(analysis.recommended_size);
  }, [
    fitMode,
    effectiveGarment.id,
    effectiveGarment.category,
    womenGarmentType,
    womenFitStyle,
    targetPreference,
    analysis.recommended_size,
  ]);

  const persistHistory = (nextList: DrapeHistoryItem[]) => {
    setHistory(nextList);
    try {
      window.localStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify(nextList)
      );
    } catch {
      // ignore quota error
    }
  };

  const handleNavigate = (nextScreen: DrapeScreen) => {
    setPreviousScreen(screen);
    setScreen(nextScreen);
  };

  const handleToggleUnit = (nextUnit: MeasurementUnit) => {
    setUnit(nextUnit);
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, nextUnit);
    } catch {
      // ignore
    }
  };

  // Screen 0: Select mode on onboarding fork -> Navigate directly to Screen 1 (FIT Passport)
  const handleSelectModeOnSplash = (chosenMode: FitMode) => {
    handleChangeFitMode(chosenMode);
    setPreviousScreen('splash');
    setScreen('passport');
  };

  // Screen 0: Skip & explore with sample body
  const handleSkipWithSample = () => {
    setSessionSkipped(true);
    setPreviousScreen('splash');
    setScreen('scan');
  };

  // Screen 1A: Save & Stamp Men's Passport
  const handleSaveAndStampPassport = (updated: FitPassport) => {
    setPassport(updated);
    setIsMensCalibrated(true);
    setTargetPreference(updated.default_preference);
    try {
      window.localStorage.setItem(
        PASSPORT_STORAGE_KEY,
        JSON.stringify(updated)
      );
      window.localStorage.setItem(CALIBRATED_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }

    if (previousScreen === 'verdict' && hasActiveVerdict) {
      setScreen('verdict');
    } else {
      setScreen('scan');
    }
  };

  // Screen 1B: Save & Stamp Women's Passport
  const handleSaveAndStampWomenPassport = (updated: WomenBodyProfile) => {
    setWomenProfile(updated);
    setIsWomensCalibrated(true);
    if (updated.defaultFitStyle) {
      setWomenFitStyle(updated.defaultFitStyle);
    }
    try {
      window.localStorage.setItem(
        WOMEN_PASSPORT_STORAGE_KEY,
        JSON.stringify(updated)
      );
      window.localStorage.setItem(WOMEN_CALIBRATED_STORAGE_KEY, 'true');
      window.localStorage.setItem(CALIBRATED_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }

    if (previousScreen === 'verdict' && hasActiveVerdict) {
      setScreen('verdict');
    } else {
      setScreen('scan');
    }
  };

  // Screen 2: Scan Hub chart handlers
  const handleChangeGarmentType = (nextType: GarmentCategory) => {
    if (nextType === activeGarment.category) return;
    setActiveGarment((prev) => ({
      ...prev,
      category: nextType,
      sleeve_style: nextType === 'shirt' ? 'full-sleeve' : 'half-sleeve',
    }));
  };

  const handleChangeWomenGarmentType = (nextWType: WomenGarmentType) => {
    setWomenGarmentType(nextWType);
    const mappedCategory: GarmentCategory =
      nextWType === 'top' ? 'tshirt' : 'shirt';
    setActiveGarment((prev) => ({
      ...prev,
      category: mappedCategory,
      women_garment_type: nextWType,
      sleeve_style: mappedCategory === 'shirt' ? 'full-sleeve' : 'half-sleeve',
    }));
  };

  const handleApplySamplePreset = (presetKey: SamplePresetKey) => {
    const preset = SAMPLE_PRESETS[presetKey];
    setActiveGarment(preset);
    if (preset.women_garment_type) {
      setWomenGarmentType(preset.women_garment_type);
      setWomenFitStyle(preset.women_default_fit ?? 'regular');
    } else {
      setTargetPreference(preset.default_intended_fit);
    }
    setFabricOverride('standard');
    setHasLoadedChart(true);
  };

  const handleLoadSizeChart = (
    sizes: SizeSpec[],
    title?: string,
    category?: GarmentCategory,
    intendedFit?: FitPreference,
    explicitSize?: SizeLabel,
    womenType?: WomenGarmentType,
    womenStyle?: WomenFitStyle
  ) => {
    setActiveGarment((prev) => {
      const nextCat =
        category ??
        (fitMode === 'womens'
          ? (womenType ?? womenGarmentType) === 'top'
            ? 'tshirt'
            : 'shirt'
          : prev.category);
      return {
        ...prev,
        id: `chart-${Date.now()}`,
        title: title || prev.title,
        category: nextCat,
        women_garment_type:
          fitMode === 'womens' ? womenType ?? womenGarmentType : undefined,
        sleeve_style: nextCat === 'shirt' ? 'full-sleeve' : 'half-sleeve',
        sizes,
      };
    });
    if (womenType) {
      setWomenGarmentType(womenType);
    }
    if (womenStyle) {
      setWomenFitStyle(womenStyle);
    }
    if (intendedFit) {
      setTargetPreference(intendedFit);
    }
    if (explicitSize) {
      setSelectedSize(explicitSize);
    }
    setHasLoadedChart(true);
  };

  const handleClearChart = () => {
    setHasLoadedChart(false);
    setHasActiveVerdict(false);
  };

  // Screen 2 -> Screen 3: Get my Size (auto-saves to localStorage 'drape_history')
  const handleGetMySize = () => {
    if (!hasLoadedChart) return;
    const styleSuffix =
      fitMode === 'womens'
        ? `${womenGarmentType}-${womenFitStyle}`
        : `${targetPreference}`;
    const itemId =
      activeGarment.id.startsWith('sample-') ||
      activeGarment.id.startsWith('saved-')
        ? `${activeGarment.id}-${fitMode}-${styleSuffix}-${fabricOverride}`
        : activeGarment.id;

    const freshAnalysis =
      fitMode === 'womens'
        ? analyzeWomenGarmentFit(
            effectiveGarment,
            womenProfile,
            womenGarmentType,
            womenFitStyle,
            fabricOverride,
            unit
          )
        : analyzeGarmentFit(
            effectiveGarment,
            passport,
            targetPreference,
            unit
          );

    const newEntry: DrapeHistoryItem = {
      id: itemId,
      title: activeGarment.title,
      timestamp: new Date().toISOString(),
      fitMode,
      garmentType: activeGarment.category,
      womenGarmentType: fitMode === 'womens' ? womenGarmentType : undefined,
      fitStyle:
        fitMode === 'womens'
          ? mapWomenFitStyleToPreference(womenFitStyle)
          : targetPreference,
      womenFitStyle: fitMode === 'womens' ? womenFitStyle : undefined,
      fabric: fabricOverride,
      chartData: activeGarment.sizes,
      recommendedSize: freshAnalysis.recommended_size,
    };

    const nextHistory = upsertHistoryItem(history, newEntry);
    persistHistory(nextHistory);
    setHasActiveVerdict(true);
    setPreviousScreen('scan');
    setScreen('verdict');
  };

  // Rename active garment on Screen 3 (syncs to history as well)
  const handleRenameCurrentGarment = (nextTitle: string) => {
    setActiveGarment((prev) => ({ ...prev, title: nextTitle }));
    if (history.length > 0) {
      const targetId = history[0].id;
      const updated = renameHistoryItemInList(history, targetId, nextTitle);
      persistHistory(updated);
    }
  };

  // Screen 4: Closet / History item actions (restores matching fitMode automatically when tapped!)
  const handleSelectHistoryItem = (item: DrapeHistoryItem) => {
    const itemMode: FitMode = item.fitMode ?? 'mens';
    if (itemMode !== fitMode) {
      setFitMode(itemMode);
      try {
        window.localStorage.setItem(FIT_MODE_STORAGE_KEY, itemMode);
      } catch {
        // ignore
      }
    }

    const restoredGarment = buildGarmentFromHistoryItem(item);
    setActiveGarment(restoredGarment);

    if (itemMode === 'womens') {
      setWomenGarmentType(item.womenGarmentType ?? 'straight_kurti');
      setWomenFitStyle(item.womenFitStyle ?? 'regular');
    } else {
      setTargetPreference(item.fitStyle);
    }

    setFabricOverride(item.fabric);
    setHasLoadedChart(true);
    setHasActiveVerdict(true);
    setPreviousScreen('history');
    setScreen('verdict');
  };

  const handleRenameHistoryItem = (id: string, nextTitle: string) => {
    const updated = renameHistoryItemInList(history, id, nextTitle);
    persistHistory(updated);
    if (
      activeGarment.id === id ||
      activeGarment.id === `saved-${id}`
    ) {
      setActiveGarment((prev) => ({ ...prev, title: nextTitle }));
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = deleteHistoryItemFromList(history, id);
    persistHistory(updated);
  };

  // Header & Bottom Nav shown on Screens 1, 2, 3, 4; hidden on 0, 5, 6
  const showGlobalChrome =
    screen === 'passport' ||
    screen === 'scan' ||
    screen === 'verdict' ||
    screen === 'history';

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#141413] flex flex-col">
      {showGlobalChrome && (
        <TailorHeader
          unit={unit}
          onToggleUnit={handleToggleUnit}
          passport={activePassportForChrome}
          isCalibrated={isCurrentModeCalibrated}
          onNavigate={handleNavigate}
        />
      )}

      <main className="flex-1">
        {/* SCREEN 0 — SPLASH (+ ONBOARDING MODE FORK) */}
        {screen === 'splash' && (
          <SplashScreen
            onSelectModeAndContinue={handleSelectModeOnSplash}
            onSkipWithSample={handleSkipWithSample}
          />
        )}

        {/* SCREEN 1 — PHYSICAL FIT PASSPORT (MEN'S & WOMEN'S) */}
        {screen === 'passport' && (
          <PassportScreen
            fitMode={fitMode}
            onChangeFitMode={handleChangeFitMode}
            passport={passport}
            isMensCalibrated={isMensCalibrated}
            womenProfile={womenProfile}
            isWomensCalibrated={isWomensCalibrated}
            isReturningUser={
              isCurrentModeCalibrated ||
              previousScreen === 'scan' ||
              previousScreen === 'verdict' ||
              previousScreen === 'history'
            }
            unit={unit}
            onSaveAndStampPassport={handleSaveAndStampPassport}
            onSaveAndStampWomenPassport={handleSaveAndStampWomenPassport}
          />
        )}

        {/* SCREEN 2 — SCAN HUB */}
        {screen === 'scan' && (
          <ScanHubScreen
            fitMode={fitMode}
            garment={effectiveGarment}
            hasLoadedChart={hasLoadedChart}
            garmentType={effectiveGarment.category}
            onChangeGarmentType={handleChangeGarmentType}
            womenGarmentType={womenGarmentType}
            onChangeWomenGarmentType={handleChangeWomenGarmentType}
            targetPreference={targetPreference}
            onChangeTargetPreference={setTargetPreference}
            womenFitStyle={womenFitStyle}
            onChangeWomenFitStyle={setWomenFitStyle}
            fabricOverride={fabricOverride}
            onChangeFabricOverride={setFabricOverride}
            onLoadSizeChart={handleLoadSizeChart}
            onApplySamplePreset={handleApplySamplePreset}
            onClearChart={handleClearChart}
            onGetMySize={handleGetMySize}
            unit={unit}
          />
        )}

        {/* SCREEN 3 — TAILOR'S NOTEBOOK VERDICT (+ DESKTOP STICKY 45%/55% SPLIT) */}
        {screen === 'verdict' && (
          <div
            className="max-w-lg min-[900px]:max-w-6xl mx-auto px-4 pt-5 pb-24"
            data-testid="verdict-screen"
          >
            <div className="min-[900px]:grid min-[900px]:grid-cols-12 min-[900px]:gap-6 min-[900px]:items-start">
              {/* Left 45% (5 of 12 cols on desktop): Screen 3 Tailor's Notebook */}
              <div className="min-[900px]:col-span-5">
                <TailorNotebookVerdict
                  fitMode={fitMode}
                  passport={passport}
                  womenProfile={womenProfile}
                  isCalibrated={isCurrentModeCalibrated}
                  garment={effectiveGarment}
                  womenGarmentType={womenGarmentType}
                  targetPreference={targetPreference}
                  onChangeTargetPreference={setTargetPreference}
                  womenFitStyle={womenFitStyle}
                  onChangeWomenFitStyle={setWomenFitStyle}
                  selectedSize={selectedSize}
                  onSelectSize={setSelectedSize}
                  analysis={analysis}
                  unit={unit}
                  onEditChart={() => handleNavigate('scan')}
                  onStartNewCheck={() => {
                    handleClearChart();
                    handleNavigate('scan');
                  }}
                  onRenameGarmentTitle={handleRenameCurrentGarment}
                  onOpenPassportCalibration={() => handleNavigate('passport')}
                  onSeeIn2D={() => handleNavigate('inspect2d')}
                />
              </div>

              {/* Right 55% (7 of 12 cols on desktop): Sticky Blue Cutting-Mat Stage (FRONT | SIDE | BACK) */}
              <div
                className="hidden min-[900px]:block min-[900px]:col-span-7 min-[900px]:sticky min-[900px]:top-6"
                data-testid="desktop-sticky-cutting-mat"
              >
                <BlueCuttingMatStage
                  fitMode={fitMode}
                  passport={activePassportForChrome}
                  womenProfile={womenProfile}
                  womenGarmentType={womenGarmentType}
                  garment={effectiveGarment}
                  selectedSize={selectedSize}
                  onSelectSize={setSelectedSize}
                  analysis={analysis}
                  unit={unit}
                  isStandaloneScreen={false}
                />
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 5 — STANDALONE BLUE CUTTING-MAT INSPECTION (FRONT | SIDE | BACK 2D BLUEPRINT) */}
        {(screen === 'inspect2d' || screen === 'inspect3d') && (
          <div
            className="max-w-lg mx-auto px-3 py-4"
            data-testid="inspect-2d-screen"
          >
            <BlueCuttingMatStage
              fitMode={fitMode}
              passport={activePassportForChrome}
              womenProfile={womenProfile}
              womenGarmentType={womenGarmentType}
              garment={effectiveGarment}
              selectedSize={selectedSize}
              onSelectSize={setSelectedSize}
              analysis={analysis}
              unit={unit}
              isStandaloneScreen={true}
              onBackToVerdict={() => handleNavigate('verdict')}
            />
          </div>
        )}

        {/* SCREEN 4 — CLOSET / HISTORY */}
        {screen === 'history' && (
          <ClosetHistoryScreen
            history={history}
            passport={passport}
            womenProfile={womenProfile}
            unit={unit}
            onSelectHistoryItem={handleSelectHistoryItem}
            onRenameHistoryItem={handleRenameHistoryItem}
            onDeleteHistoryItem={handleDeleteHistoryItem}
            onStartNewCheck={() => {
              setHasActiveVerdict(false);
              handleNavigate('scan');
            }}
          />
        )}
      </main>

      {showGlobalChrome && (
        <TailorBottomNav
          currentScreen={screen}
          hasActiveVerdict={hasActiveVerdict}
          isTier2Calibrated={
            isCurrentModeCalibrated && activePassportForChrome.tier >= 2
          }
          historyCount={history.length}
          onNavigate={handleNavigate}
        />
      )}

      <Analytics />
    </div>
  );
}
