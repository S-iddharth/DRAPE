import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGarmentFit,
  calibrateBodyFromFavoriteGarment,
  classifyHeightAnchoredLength,
  computeDisplayDifference,
  computeDisplayReachFormula,
  convertCmToUnit,
  convertUnitToCm,
  deriveBodyMeasurementsFromTier1,
  evaluateSizeFit,
  getTargetChestEaseBand,
  getTargetShoulderDropPerSideBand,
  parseRawSizeChartTextLocally,
} from './fitPhysics';
import {
  generateStylistVerdictCopy,
  getDrapeVisualTag,
} from './stylistCopy';
import { FABRIC_SWATCH_PRESETS, FitPassport, SizeSpec } from '../types/fit';
import { DEFAULT_FIT_PASSPORT, SAMPLE_PRESETS } from '../data/catalog';

const samplePassport: FitPassport = {
  tier: 2,
  accuracy_pct: 95,
  height_cm: 178,
  weight_kg: 74,
  torso_build: 'Athletic',
  default_preference: 'regular',
  chest_cm: 100,
  shoulder_cm: 45,
  arm_length_cm: 60.5,
  torso_length_cm: 65,
  saved_closet_ids: [],
  updated_at: '2026-12-04T00:00:00.000Z',
};

test('CM and INCH conversions and rounding-drift-free display arithmetic work cleanly', () => {
  assert.equal(convertCmToUnit(101.6, 'in'), 40);
  assert.equal(convertUnitToCm(40, 'in'), 101.6);

  // Verify halfShoulder + sleeve = total in IN has zero 0.1 rounding drift
  const reachIn = computeDisplayReachFormula(57.5, 25.5, 'in');
  assert.equal(
    Math.round((reachIn.halfShoulderDisplay + reachIn.sleeveDisplay) * 10) / 10,
    reachIn.totalDisplay
  );

  // Verify Garment - Body = Difference in IN has zero 0.1 rounding drift
  const diffIn = computeDisplayDifference(116, 100.3, 'in');
  assert.equal(
    Math.round((diffIn.garmentDisplay - diffIn.bodyDisplay) * 10) / 10,
    diffIn.diffDisplay
  );

  // Verify Forest Green (#2F4234) is the default swatch (index 0) and default sample passport is 180cm
  assert.equal(FABRIC_SWATCH_PRESETS[0].id, 'forest');
  assert.equal(FABRIC_SWATCH_PRESETS[0].baseColorHex, '#2F4234');
  assert.equal(DEFAULT_FIT_PASSPORT.height_cm, 180);
});

test('Separate Knit (tshirt) vs. Woven (shirt) chest ease bands and Tier 2 reverse-calibration', () => {
  assert.deepEqual(
    getTargetChestEaseBand('slim', 'heavy-cotton', 'tshirt'),
    [4, 8]
  );
  assert.deepEqual(
    getTargetChestEaseBand('regular', 'heavy-cotton', 'tshirt'),
    [9, 14]
  );
  assert.deepEqual(
    getTargetChestEaseBand('oversized', 'heavy-cotton', 'tshirt'),
    [15, 24]
  );

  assert.deepEqual(
    getTargetChestEaseBand('slim', 'non-stretch', 'shirt'),
    [7, 10]
  );
  assert.deepEqual(
    getTargetChestEaseBand('regular', 'non-stretch', 'shirt'),
    [11, 15]
  );
  assert.deepEqual(
    getTargetChestEaseBand('oversized', 'non-stretch', 'shirt'),
    [16, 24]
  );

  // Stretchy Blend shifts woven ease targets down by 2.0 cm
  assert.deepEqual(
    getTargetChestEaseBand('regular', 'slight-stretch', 'shirt'),
    [9, 13]
  );

  // Tier 2 calibration subtracts matching knit vs. woven ease band
  const calibratedTee = calibrateBodyFromFavoriteGarment(
    116,
    51,
    73,
    'oversized',
    178,
    'tshirt'
  );
  const calibratedShirt = calibrateBodyFromFavoriteGarment(
    116,
    51,
    73,
    'oversized',
    178,
    'shirt'
  );
  assert.equal(calibratedTee.chest_cm, 100);
  assert.equal(calibratedShirt.chest_cm, 97);

  // Tier 1 default arm length estimate uses 0.34 * height_cm
  const tier1 = deriveBodyMeasurementsFromTier1(178, 74, 'Athletic');
  assert.equal(tier1.arm_length_cm, 60.5);
});

test('Pure Linen wash shrinkage subtracts 2.5cm from chest and 1.5cm from length', () => {
  const spec: SizeSpec = {
    size: 'L',
    chest_cm: 114.5,
    shoulder_cm: 46,
    sleeve_cm: 62.5,
    length_cm: 73.5,
  };

  const verdict = evaluateSizeFit(spec, samplePassport, 'regular', {
    category: 'shirt',
    sleeve_style: 'full-sleeve',
    fabric_profile: 'linen-shrink',
  });

  assert.equal(verdict.raw_chest_ease_cm, 14.5);
  assert.equal(verdict.effective_chest_cm, 112.0);
  assert.equal(verdict.effective_chest_ease_cm, 12.0);
  assert.equal(verdict.effective_length_cm, 72.0);
  assert.equal(verdict.overall_tone, 'ideal');
});

test('Oversized shoulder drop band (+2.5 to +5.5 cm/side) marks +5.0 cm/side as Ideal and upper-arm ratio works', () => {
  assert.deepEqual(getTargetShoulderDropPerSideBand('slim'), [-0.5, 1.0]);
  assert.deepEqual(getTargetShoulderDropPerSideBand('regular'), [0.0, 1.8]);
  assert.deepEqual(getTargetShoulderDropPerSideBand('oversized'), [2.5, 5.5]);

  const spec: SizeSpec = {
    size: 'L',
    chest_cm: 118,
    shoulder_cm: 55, // +10cm total -> +5.0 cm/side
    sleeve_cm: 24,
    length_cm: 75,
  };

  const verdict = evaluateSizeFit(spec, samplePassport, 'oversized', {
    category: 'tshirt',
    sleeve_style: 'half-sleeve',
    fabric_profile: 'heavy-cotton',
  });

  assert.equal(verdict.shoulder_drop_per_side_cm, 5.0);
  assert.equal(verdict.callouts[1].tone, 'ideal'); // +5.0 cm/side is Ideal Drop-Shoulder!
  assert.equal(verdict.garment_reach_cm, 51.5);
  assert.equal(verdict.sleeve_past_shoulder_cm, 29.0);
  assert.equal(verdict.upper_arm_len_est_cm, 33.1);
  assert.ok(
    verdict.upper_arm_coverage_ratio >= 0.8 &&
      verdict.upper_arm_coverage_ratio <= 1.02
  );
  assert.equal(verdict.callouts[2].tone, 'ideal');
});

test('Height-anchored garment length classifies ratio = effectiveLength / heightCm accurately', () => {
  const height = 178;
  assert.equal(
    classifyHeightAnchoredLength(64.0, height),
    'Cropped / Above Belt'
  ); // 0.359
  assert.equal(classifyHeightAnchoredLength(67.0, height), 'Clean Belt-Line'); // 0.376
  assert.equal(classifyHeightAnchoredLength(71.5, height), 'Standard Mid-Fly'); // 0.402
  assert.equal(classifyHeightAnchoredLength(76.0, height), 'Extended Low-Hip'); // 0.427
  assert.equal(
    classifyHeightAnchoredLength(80.0, height),
    'Long / Tunic Length'
  ); // 0.449
});

test('Physical tightness threshold triggers stomach ride-up ONLY when chestEase <= 1.0cm and Honest Stylist copy covers all 4 cases', () => {
  const largeChestPassport: FitPassport = {
    ...samplePassport,
    chest_cm: 111.0, // 43.7 in chest
    shoulder_cm: 47.5,
  };

  const analysis = analyzeGarmentFit(
    SAMPLE_PRESETS.oversized_tee,
    largeChestPassport,
    'oversized'
  );

  // XS (106 cm on 111 cm chest -> -5.0 cm ease <= 1.0 cm) MUST trigger physical ride-up & PHYSICALLY TIGHT · RIDES UP
  const xsVerdict = analysis.verdicts_by_size.XS;
  assert.equal(xsVerdict.is_physically_tight_ride_up, true);
  assert.equal(xsVerdict.drape_tag, 'PHYSICALLY TIGHT · RIDES UP');
  assert.equal(xsVerdict.rendered_hem_landing, 'Rides Up (Above Belt)');
  assert.equal(xsVerdict.size_status_tag, 'Too Small');

  // S (111 cm on 111 cm chest -> 0.0 cm ease <= 1.0 cm) is also Too Small, and gets a distinct witty line from XS
  const sVerdict = analysis.verdicts_by_size.S;
  assert.equal(sVerdict.size_status_tag, 'Too Small');

  const xsCopy = generateStylistVerdictCopy(xsVerdict, analysis, 'tshirt');
  const sCopy = generateStylistVerdictCopy(sVerdict, analysis, 'tshirt');
  assert.equal(xsCopy.heroActionHeading, 'SKIP SIZE XS');
  assert.equal(sCopy.heroActionHeading, 'SKIP SIZE S');
  assert.notEqual(xsCopy.stylistNote, sCopy.stylistNote);

  // M (116 cm on 111 cm chest -> +5.0 cm ease > 1.0 cm) has positive room:
  // MUST NOT trigger false stomach ride-up; renders as FITTED CLOSE and wearable Snug/Alt Look,
  // and its Chest meter label is 'Fitted (Not Oversized)' instead of 'Too Tight on Chest'!
  const mVerdict = analysis.verdicts_by_size.M;
  assert.equal(mVerdict.is_physically_tight_ride_up, false);
  assert.equal(mVerdict.drape_tag, 'FITTED CLOSE');
  assert.notEqual(mVerdict.rendered_hem_landing, 'Rides Up (Above Belt)');
  assert.equal(mVerdict.meters[0].short_human_label, 'Fitted (Not Oversized)');
  const mCopy = generateStylistVerdictCopy(mVerdict, analysis, 'tshirt');
  assert.equal(mCopy.heroActionHeading, 'INSPECTING SIZE M');

  // Recommended size XL (126 cm on 111 cm chest -> +15.0 cm ease) is Best Pick & BOXY DRAPE
  const recVerdict = analysis.recommended_verdict;
  assert.equal(recVerdict.size_status_tag, 'Best Pick');
  assert.equal(getDrapeVisualTag(recVerdict.effective_chest_ease_cm), 'BOXY DRAPE');
  const recCopy = generateStylistVerdictCopy(recVerdict, analysis, 'tshirt');
  assert.equal(recCopy.heroActionHeading, `BUY SIZE ${recVerdict.size}`);

  // Local text parser still normalizes inches to cm
  const parsed = parseRawSizeChartTextLocally(
    'S: 40 17.5 28 24\nM: 42 18.0 29 24.5\nL: 44 18.5 30 25',
    'shirt'
  );
  assert.ok(parsed);
  assert.equal(parsed[0].chest_cm, 101.6);
});
