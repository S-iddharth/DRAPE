import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeWomenGarmentFit,
  calibrateWomenBodyFromFavoriteGarment,
  classifyWomenKurtiHemLanding,
  classifyWomenTopHemLanding,
  deriveWomenBodyFromTier1,
  estimateWomenShoulderCm,
} from './womenFitPhysics';
import { SAMPLE_PRESETS } from '../data/catalog';
import { WomenBodyProfile } from '../types/fit';

test('Tier 1 Indian size baseline mapping and silhouette modifiers are exact', () => {
  const balancedM = deriveWomenBodyFromTier1(162, 'M', 'balanced');
  assert.equal(balancedM.bustCm, 91);
  assert.equal(balancedM.waistCm, 76);
  assert.equal(balancedM.hipCm, 99);

  const pearM = deriveWomenBodyFromTier1(162, 'M', 'pear');
  assert.equal(pearM.bustCm, 89); // 91 - 2
  assert.equal(pearM.waistCm, 74); // 76 - 2
  assert.equal(pearM.hipCm, 105); // 99 + 6

  const bustyL = deriveWomenBodyFromTier1(164, 'L', 'busty');
  assert.equal(bustyL.bustCm, 101); // 96 + 5
  assert.equal(bustyL.waistCm, 82); // 81 + 1
  assert.equal(bustyL.hipCm, 102); // 104 - 2

  const straightS = deriveWomenBodyFromTier1(158, 'S', 'straight');
  assert.equal(straightS.bustCm, 86); // 86 + 0
  assert.equal(straightS.waistCm, 76); // 71 + 5
  assert.equal(straightS.hipCm, 91); // 94 - 3
});

test('Tier 2 favorite kurti/top calibration supports Laid Flat (Half) and Full Around', () => {
  const fromHalf = calibrateWomenBodyFromFavoriteGarment({
    garmentBustCm: 49.5, // 99 cm full around
    garmentWaistCm: 44.5, // 89 cm full around
    garmentHipCm: 53.25, // 106.5 cm full around
    garmentShoulderCm: 39.5,
    measureMode: 'half',
    howItFits: 'regular',
    garmentType: 'straight_kurti',
    heightCm: 162,
  });

  const fromFull = calibrateWomenBodyFromFavoriteGarment({
    garmentBustCm: 99.0,
    garmentWaistCm: 89.0,
    garmentHipCm: 106.5,
    garmentShoulderCm: 39.5,
    measureMode: 'full',
    howItFits: 'regular',
    garmentType: 'straight_kurti',
    heightCm: 162,
  });

  assert.equal(fromHalf.bustCm, fromFull.bustCm);
  assert.equal(fromHalf.waistCm, fromFull.waistCm);
  assert.equal(fromHalf.hipCm, fromFull.hipCm);
  assert.equal(fromHalf.bustCm, 91.0); // 99 - 8.0 regular ease
});

test('Straight Kurti enforces tight hip veto and triggers splitSizeAdvice on Pear frame', () => {
  const pearProfile: WomenBodyProfile = {
    heightCm: 162,
    bustCm: 89, // Fits Size S or M at bust
    waistCm: 74,
    hipCm: 105, // Needs Size L (112 cm) for +7 cm woven hip ease; Size M (106.5 cm) is only +1.5 cm (tight veto!)
    shoulderCm: estimateWomenShoulderCm(162, 89),
    tier: 'tier1',
  };

  const straightResult = analyzeWomenGarmentFit(
    SAMPLE_PRESETS.straight_kurti,
    pearProfile,
    'straight_kurti',
    'regular',
    'standard'
  );

  // Straight kurti must veto Size S/M due to tight hip and recommend Size L, with clear splitSizeAdvice
  assert.equal(straightResult.recommended_size, 'L');
  assert.ok(straightResult.splitSizeAdvice);
  assert.match(straightResult.splitSizeAdvice!, /A-Line/i);

  // Switching the exact same chart & body to A-Line Kurti treats Hip as flared/non-blocking!
  const alineResult = analyzeWomenGarmentFit(
    SAMPLE_PRESETS.straight_kurti,
    pearProfile,
    'aline_kurti',
    'regular',
    'standard'
  );
  // Now bust dictates the size (S or M) without hip blocking
  assert.ok(
    alineResult.recommended_size === 'S' || alineResult.recommended_size === 'M'
  );
  assert.equal(
    alineResult.verdicts_by_size.M.women_detail?.hipNonBlocking,
    true
  );
});

test('Height-anchored hem landing classifies Kurtis and Tops accurately', () => {
  assert.equal(classifyWomenKurtiHemLanding(112 / 162), 'Below-Knee / Midi');
  assert.equal(classifyWomenKurtiHemLanding(102 / 162), 'Knee-Length');
  assert.equal(classifyWomenTopHemLanding(58 / 162), 'Mid-Hip');
  assert.equal(classifyWomenTopHemLanding(46 / 162), 'Cropped');
});
