import {
  DrapeHistoryItem,
  DrapeScreen,
  FitPassport,
  GarmentSKU,
  MeasurementUnit,
} from '../types/fit';
import { analyzeGarmentFit, resolveFabricProfile } from './fitPhysics';

export const CALIBRATED_STORAGE_KEY = 'drape_profile_calibrated';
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
  return {
    id: item.id,
    brand: 'SAVED CLOSET',
    title: item.title,
    subtitle:
      item.garmentType === 'shirt'
        ? 'Saved Shirt Chart'
        : 'Saved T-Shirt Chart',
    category: item.garmentType,
    sleeve_style:
      item.garmentType === 'shirt' ? 'full-sleeve' : 'half-sleeve',
    fabric_profile: resolveFabricProfile(item.garmentType, item.fabric),
    default_intended_fit: item.fitStyle,
    style_tags: [item.fitStyle],
    sizes: item.chartData,
  };
}

export function recalculateHistoryItemForPassport(
  item: DrapeHistoryItem,
  passport: FitPassport,
  unit: MeasurementUnit = 'cm'
) {
  const garment = buildGarmentFromHistoryItem(item);
  const analysis = analyzeGarmentFit(garment, passport, item.fitStyle, unit);
  return {
    garment,
    analysis,
    freshRecommendedSize: analysis.recommended_size,
  };
}
