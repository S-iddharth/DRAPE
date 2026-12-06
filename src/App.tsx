import { useEffect, useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  ClothDesignLook,
  DrapeHistoryItem,
  DrapeScreen,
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
import {
  buildGarmentFromHistoryItem,
  CALIBRATED_STORAGE_KEY,
  deleteHistoryItemFromList,
  HISTORY_STORAGE_KEY,
  renameHistoryItemInList,
  resolveInitialScreen,
  upsertHistoryItem,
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
  // 1. Check first-time calibration status in localStorage
  const [isCalibrated, setIsCalibrated] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(CALIBRATED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // 2. Screen state: 'splash' | 'passport' | 'scan' | 'verdict' | 'history' | 'inspect2d' | 'inspect3d'
  const [screen, setScreen] = useState<DrapeScreen>(() => {
    try {
      const calibratedVal = window.localStorage.getItem(CALIBRATED_STORAGE_KEY);
      return resolveInitialScreen(calibratedVal, window.location.search);
    } catch {
      return 'splash';
    }
  });

  const [previousScreen, setPreviousScreen] = useState<DrapeScreen | null>(
    null
  );
  const [, setSessionSkipped] = useState<boolean>(false);
  const [desktopMatMode, setDesktopMatMode] = useState<'2d' | '3d'>('2d');

  // 3. Fit Passport state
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
  const [activeGarment, setActiveGarment] = useState<GarmentSKU>(
    SAMPLE_PRESETS.oversized_tee
  );
  const [hasLoadedChart, setHasLoadedChart] = useState<boolean>(false);
  const [hasActiveVerdict, setHasActiveVerdict] = useState<boolean>(false);
  const [targetPreference, setTargetPreference] = useState<FitPreference>(
    SAMPLE_PRESETS.oversized_tee.default_intended_fit
  );
  const [fabricOverride, setFabricOverride] =
    useState<FabricOverride>('standard');
  const [clothLook, setClothLook] = useState<ClothDesignLook>(
    FABRIC_SWATCH_PRESETS[0]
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

  // Screen 0: Skip & explore with sample body
  const handleSkipWithSample = () => {
    setSessionSkipped(true);
    setPreviousScreen('splash');
    setScreen('scan');
  };

  // Screen 1: Save & Stamp Passport
  const handleSaveAndStampPassport = (updated: FitPassport) => {
    setPassport(updated);
    setIsCalibrated(true);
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

  // Screen 2: Scan Hub chart handlers
  const handleChangeGarmentType = (nextType: GarmentCategory) => {
    if (nextType === activeGarment.category) return;
    setActiveGarment((prev) => ({
      ...prev,
      category: nextType,
      sleeve_style: nextType === 'shirt' ? 'full-sleeve' : 'half-sleeve',
    }));
  };

  const handleApplySamplePreset = (
    presetKey: 'oversized_tee' | 'slim_oxford'
  ) => {
    const preset = SAMPLE_PRESETS[presetKey];
    setActiveGarment(preset);
    setTargetPreference(preset.default_intended_fit);
    setFabricOverride('standard');
    setHasLoadedChart(true);
  };

  const handleLoadSizeChart = (
    sizes: SizeSpec[],
    title?: string,
    category?: GarmentCategory,
    intendedFit?: FitPreference,
    explicitSize?: SizeLabel
  ) => {
    setActiveGarment((prev) => {
      const nextCat = category ?? prev.category;
      return {
        ...prev,
        id: `chart-${Date.now()}`,
        title: title || prev.title,
        category: nextCat,
        sleeve_style: nextCat === 'shirt' ? 'full-sleeve' : 'half-sleeve',
        sizes,
      };
    });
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
    const itemId =
      activeGarment.id.startsWith('sample-') ||
      activeGarment.id.startsWith('saved-')
        ? `${activeGarment.id}-${targetPreference}-${fabricOverride}`
        : activeGarment.id;

    const freshAnalysis = analyzeGarmentFit(
      effectiveGarment,
      passport,
      targetPreference,
      unit
    );

    const newEntry: DrapeHistoryItem = {
      id: itemId,
      title: activeGarment.title,
      timestamp: new Date().toISOString(),
      garmentType: activeGarment.category,
      fitStyle: targetPreference,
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

  // Screen 4: Closet / History item actions
  const handleSelectHistoryItem = (item: DrapeHistoryItem) => {
    const restoredGarment = buildGarmentFromHistoryItem(item);
    setActiveGarment(restoredGarment);
    setTargetPreference(item.fitStyle);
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
          passport={passport}
          isCalibrated={isCalibrated}
          onNavigate={handleNavigate}
        />
      )}

      <main className="flex-1">
        {/* SCREEN 0 — SPLASH */}
        {screen === 'splash' && (
          <SplashScreen
            onGetStarted={() => handleNavigate('passport')}
            onSkipWithSample={handleSkipWithSample}
          />
        )}

        {/* SCREEN 1 — PHYSICAL FIT PASSPORT */}
        {screen === 'passport' && (
          <PassportScreen
            passport={passport}
            isReturningUser={
              isCalibrated ||
              previousScreen === 'scan' ||
              previousScreen === 'verdict' ||
              previousScreen === 'history'
            }
            unit={unit}
            onSaveAndStampPassport={handleSaveAndStampPassport}
          />
        )}

        {/* SCREEN 2 — SCAN HUB */}
        {screen === 'scan' && (
          <ScanHubScreen
            garment={effectiveGarment}
            hasLoadedChart={hasLoadedChart}
            garmentType={effectiveGarment.category}
            onChangeGarmentType={handleChangeGarmentType}
            targetPreference={targetPreference}
            onChangeTargetPreference={setTargetPreference}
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
                  passport={passport}
                  isCalibrated={isCalibrated}
                  garment={effectiveGarment}
                  targetPreference={targetPreference}
                  onChangeTargetPreference={setTargetPreference}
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
                  onSeeIn2D={() => {
                    setDesktopMatMode('2d');
                    handleNavigate('inspect2d');
                  }}
                  onSeeIn3D={() => {
                    setDesktopMatMode('3d');
                    handleNavigate('inspect3d');
                  }}
                />
              </div>

              {/* Right 55% (7 of 12 cols on desktop): Sticky Blue Cutting-Mat Stage (5 & 6) */}
              <div
                className="hidden min-[900px]:block min-[900px]:col-span-7 min-[900px]:sticky min-[900px]:top-6"
                data-testid="desktop-sticky-cutting-mat"
              >
                <BlueCuttingMatStage
                  mode={desktopMatMode}
                  onChangeMode={setDesktopMatMode}
                  passport={passport}
                  garment={effectiveGarment}
                  selectedSize={selectedSize}
                  onSelectSize={setSelectedSize}
                  analysis={analysis}
                  unit={unit}
                  clothLook={clothLook}
                  onChangeClothLook={setClothLook}
                  isStandaloneScreen={false}
                />
              </div>
            </div>
          </div>
        )}

        {/* SCREENS 5 & 6 — STANDALONE BLUE CUTTING-MAT INSPECTION (2D BLUEPRINT & 3D MODEL) */}
        {(screen === 'inspect2d' || screen === 'inspect3d') && (
          <div
            className="max-w-lg mx-auto px-3 py-4"
            data-testid={
              screen === 'inspect2d' ? 'inspect-2d-screen' : 'inspect-3d-screen'
            }
          >
            <BlueCuttingMatStage
              mode={screen === 'inspect2d' ? '2d' : '3d'}
              onChangeMode={(nextMode) => {
                setDesktopMatMode(nextMode);
                handleNavigate(nextMode === '2d' ? 'inspect2d' : 'inspect3d');
              }}
              passport={passport}
              garment={effectiveGarment}
              selectedSize={selectedSize}
              onSelectSize={setSelectedSize}
              analysis={analysis}
              unit={unit}
              clothLook={clothLook}
              onChangeClothLook={setClothLook}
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
          isTier2Calibrated={isCalibrated && passport.tier >= 2}
          historyCount={history.length}
          onNavigate={handleNavigate}
        />
      )}

      <Analytics />
    </div>
  );
}
