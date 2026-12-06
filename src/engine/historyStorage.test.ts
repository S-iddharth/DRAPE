import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteHistoryItemFromList,
  MAX_HISTORY_ITEMS,
  recalculateHistoryItemForPassport,
  renameHistoryItemInList,
  resolveInitialScreen,
  upsertHistoryItem,
} from './historyStorage';
import { DEFAULT_FIT_PASSPORT, SAMPLE_PRESETS } from '../data/catalog';
import { DrapeHistoryItem } from '../types/fit';

test('resolveInitialScreen starts on splash when drape_profile_calibrated !== true', () => {
  assert.equal(resolveInitialScreen(null), 'splash');
  assert.equal(resolveInitialScreen('false'), 'splash');
  assert.equal(resolveInitialScreen('true'), 'scan');
  assert.equal(resolveInitialScreen(null, '?autostart=1'), 'scan');
});

test('upsertHistoryItem enforces max 20 items and deduplicates by id', () => {
  let list: DrapeHistoryItem[] = [];
  for (let i = 1; i <= 25; i++) {
    list = upsertHistoryItem(list, {
      id: `item-${i}`,
      title: `Garment ${i}`,
      timestamp: new Date(2026, 11, 6, 10, i).toISOString(),
      garmentType: 'tshirt',
      fitStyle: 'oversized',
      fabric: 'standard',
      chartData: SAMPLE_PRESETS.oversized_tee.sizes,
      recommendedSize: 'L',
    });
  }
  assert.equal(list.length, MAX_HISTORY_ITEMS);
  assert.equal(list[0].id, 'item-25');
  assert.equal(list[list.length - 1].id, 'item-6');

  // Rename and delete
  const renamed = renameHistoryItemInList(list, 'item-25', 'My Boxy Black Tee');
  assert.equal(renamed[0].title, 'My Boxy Black Tee');

  const afterDelete = deleteHistoryItemFromList(renamed, 'item-25');
  assert.equal(afterDelete.length, 19);
  assert.equal(afterDelete[0].id, 'item-24');
});

test('recalculateHistoryItemForPassport recalculates fresh against current Fit Passport', () => {
  const sampleHistoryItem: DrapeHistoryItem = {
    id: 'test-tee',
    title: 'Heavyweight Oversized Tee',
    timestamp: '2026-12-06T10:00:00.000Z',
    garmentType: 'tshirt',
    fitStyle: 'oversized',
    fabric: 'standard',
    chartData: SAMPLE_PRESETS.oversized_tee.sizes,
    recommendedSize: 'L',
  };

  const defaultResult = recalculateHistoryItemForPassport(
    sampleHistoryItem,
    DEFAULT_FIT_PASSPORT
  );
  assert.equal(defaultResult.freshRecommendedSize, 'L');

  // Smaller user frame should dynamically recalculate to a smaller size (e.g. XS or S)
  const smallerPassport = {
    ...DEFAULT_FIT_PASSPORT,
    height_cm: 165,
    chest_cm: 88,
    shoulder_cm: 41,
  };
  const smallerResult = recalculateHistoryItemForPassport(
    sampleHistoryItem,
    smallerPassport
  );
  assert.notEqual(smallerResult.freshRecommendedSize, 'XL');
  assert.ok(['XS', 'S'].includes(smallerResult.freshRecommendedSize));
});
