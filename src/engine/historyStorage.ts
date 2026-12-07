import {
  DrapeHistoryItem,
  DrapeScreen,
  FitPassport,
  GarmentSKU,
  MeasurementUnit,
  WomenBodyProfile,
} from '../types/fit';
import { DEFAULT_WOMEN_BODY_PROFILE } from '../data/catalog';
import { analyzeGarmentFit, resolveFabricProfile } from './fitPhysics';
import {
  analyzeWomenGarmentFit,
  mapPreferenceToWomenFitStyle,
} from '../utils/womenFitPhysics';

export const CALIBRATED_STORAGE_KEY = 'drape_profile_calibrated';
export const FIT_MODE_STORAGE_KEY = 'drape_fit_mode';
export const WOMEN_PASSPORT_STORAGE_KEY = 'drape_women_passport_v1';
export const WOMEN_CALIBRATED_STORAGE_KEY = 'drape_women_calibrated_v1';
export const HISTORY_STORAGE_KEY = 'drape_history';
export const MAX_HISTORY_ITEMS = 20;

export function resolveInitialScreen(
  calibratedValue: string | null,
  searchQuery = ''
): DrapeScreen {
  if (searchQuery.includes('autostart=1')) {
    return 'scan';
  }
  return calibratedValue === 'true' ? 'scan' : 'splash';
}

export function upsertHistoryItem(
  existing: DrapeHistoryItem[],
  nextItem: DrapeHistoryItem
): DrapeHistoryItem[] {
  const filtered = existing.filter((item) => item.id !== nextItem.id);
  return [nextItem, ...filtered].slice(0, MAX_HISTORY_ITEMS);
}

export function renameHistoryItemInList(
  existing: DrapeHistoryItem[],
  id: string,
  newTitle: string
): DrapeHistoryItem[] {
  const trimmed = newTitle.trim();
  if (!trimmed) return existing;
  return existing.map((item) =>
    item.id === id ? { ...item, title: trimmed } : item
  );
}

export function deleteHistoryItemFromList(
  existing: DrapeHistoryItem[],
  id: string
): DrapeHistoryItem[] {
  return existing.filter((item) => item.id !== id);
}

export function buildGarmentFromHistoryItem(item: DrapeHistoryItem): GarmentSKU {
  const isWomen = item.fitMode === 'womens';
  return {
    id: item.id,
    brand: 'SAVED CLOSET',
    title: item.title,
    subtitle: isWomen
      ? item.womenGarmentType === 'straight_kurti'
        ? 'Saved Straight Kurti Chart'
        : item.womenGarmentType === 'aline_kurti'
        ? 'Saved A-Line Kurti Chart'
        : 'Saved Top Chart'
      : item.garmentType === 'shirt'
      ? 'Saved Shirt Chart'
      : 'Saved T-Shirt Chart',
    category: item.garmentType,
    women_garment_type: item.womenGarmentType,
    women_default_fit:
      item.womenFitStyle ?? mapPreferenceToWomenFitStyle(item.fitStyle),
    sleeve_style:
      item.garmentType === 'shirt' ? 'full-sleeve' : 'half-sleeve',
    fabric_profile: resolveFabricProfile(item.garmentType, item.fabric),
    default_intended_fit: item.fitStyle,
    style_tags: [item.womenFitStyle ?? item.fitStyle],
    sizes: item.chartData,
  };
}

export function recalculateHistoryItemForPassport(
  item: DrapeHistoryItem,
  passport: FitPassport,
  unit: MeasurementUnit = 'cm',
  womenProfile: WomenBodyProfile = DEFAULT_WOMEN_BODY_PROFILE
) {
  const garment = buildGarmentFromHistoryItem(item);
  if (item.fitMode === 'womens') {
    const wType = item.womenGarmentType ?? 'straight_kurti';
    const wFit =
      item.womenFitStyle ?? mapPreferenceToWomenFitStyle(item.fitStyle);
    const analysis = analyzeWomenGarmentFit(
      garment,
      womenProfile,
      wType,
      wFit,
      item.fabric,
      unit
    );
    return {
      garment,
      analysis,
      freshRecommendedSize: analysis.recommended_size,
    };
  }

  const analysis = analyzeGarmentFit(garment, passport, item.fitStyle, unit);
  return {
    garment,
    analysis,
    freshRecommendedSize: analysis.recommended_size,
  };
}

