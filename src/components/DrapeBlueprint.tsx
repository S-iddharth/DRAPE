import React from 'react';
import {
  FitMode,
  FitPassport,
  FitVerdict,
  GarmentSKU,
  MeasurementUnit,
  WomenBodyProfile,
  WomenGarmentType,
} from '../types/fit';
import { formatMeasure } from '../engine/fitPhysics';

export type BlueprintViewAngle = 'front' | 'side' | 'back';
export type BlueprintSwatchId = 'chalk' | 'forest' | 'black' | 'espresso';

export const BLUEPRINT_SWATCHES: {
  id: BlueprintSwatchId;
  label: string;
  dotHex: string;
  fillRgba: string;
}[] = [
  {
    id: 'chalk',
    label: 'Chalk',
    dotHex: '#FFFFFF',
    fillRgba: 'rgba(255, 255, 255, 0.14)',
  },
  {
    id: 'forest',
    label: 'Forest',
    dotHex: '#166534',
    fillRgba: 'rgba(22, 101, 52, 0.24)',
  },
  {
    id: 'black',
    label: 'Black',
    dotHex: '#141413',
    fillRgba: 'rgba(20, 20, 19, 0.25)',
  },
  {
    id: 'espresso',
    label: 'Espresso',
    dotHex: '#6E4730',
    fillRgba: 'rgba(110, 71, 48, 0.25)',
  },
];

interface DrapeBlueprintProps {
  viewAngle?: BlueprintViewAngle;
  swatchId?: BlueprintSwatchId;
  fitMode?: FitMode;
  passport: FitPassport;
  womenProfile?: WomenBodyProfile;
  womenGarmentType?: WomenGarmentType;
  garment: Pick<GarmentSKU, 'category' | 'sleeve_style' | 'women_garment_type'>;
  verdict: FitVerdict;
  recommendedSize: string;
  unit?: MeasurementUnit;
}

/**
 * Unified FRONT | SIDE | BACK 2D Tailor's Blueprint rendered directly on the
 * #1565C0 Blue Cutting-Mat for BOTH Men's and Women's garments.
 *
 * Key architectural rules:
 * 1. Main garment silhouette is always drawn in crisp Chalk White (#FFFFFF, 2px) for high legibility on #1565C0.
 * 2. Only the specific tight/snug seam or zone arc is highlighted in Amber (#FFB347) or Coral (#FF6B6B).
 * 3. Height-normalized full-body coordinate system (Neck -> Shoulders -> Bust/Chest -> Waist -> Belt/Hip -> Mid-Thigh -> Knee -> Calf)
 *    where garment hem Y scales strictly from (garment.length / user.heightCm).
 * 4. Horizontal datum labels (BELT LINE, BUST, WAIST, HIP, KNEE) are anchored in the far-left margin with zero overlap.
 */
export const DrapeBlueprint: React.FC<DrapeBlueprintProps> = ({
  viewAngle = 'front',
  swatchId = 'chalk',
  fitMode = 'mens',
  passport,
  womenProfile,
  womenGarmentType,
  garment,
  verdict,
  recommendedSize,
  unit = 'cm',
}) => {
  const isWomens = fitMode === 'womens';
  const activeWomenCut: WomenGarmentType =
    womenGarmentType ?? garment.women_garment_type ?? 'straight_kurti';

  const activeSwatch =
    BLUEPRINT_SWATCHES.find((s) => s.id === swatchId) ?? BLUEPRINT_SWATCHES[0];

  // ============================================================================
  // 1. HEIGHT-NORMALIZED FULL-BODY VERTICAL COORDINATE SYSTEM
  // ============================================================================
  // SVG coordinate space: 0..380 wide, 0..385 tall
  // Far-left margin (x = 8..72) is reserved strictly for datum labels so they NEVER collide with sleeves or wrists.
  const cx = 212;
  const sideCenterX = 206;
  const neckY = 34;
  // fullHeightScalePx maps 1.00 * userHeightCm from HPS (neckY)
  const fullHeightScalePx = 410;

  const userHeightCm =
    isWomens && womenProfile
      ? Math.max(142, womenProfile.heightCm)
      : Math.max(148, passport.height_cm);

  // Anatomical vertical landmarks as exact height-normalized ratios from HPS (neckY)
  const shoulderY = neckY + 0.039 * fullHeightScalePx; // ~50
  const armpitBodyY = neckY + 0.112 * fullHeightScalePx; // ~80
  const bustChestY = neckY + 0.148 * fullHeightScalePx; // ~95
  const waistY = neckY + 0.255 * fullHeightScalePx; // ~138.5
  const beltY = neckY + 0.345 * fullHeightScalePx; // ~175.5
  const hipY = neckY + 0.398 * fullHeightScalePx; // ~197
  const midThighY = neckY + 0.515 * fullHeightScalePx; // ~245
  const kneeY = neckY + 0.65 * fullHeightScalePx; // ~300.5
  const calfY = neckY + 0.775 * fullHeightScalePx; // ~352

  // ============================================================================
  // 2. USER BODY WIDTHS & GARMENT DIMENSIONS (MEN'S VS WOMEN'S)
  // ============================================================================
  const pxPerCm = 2.05;

  // Body circumferences
  const bodyChestBustCm =
    isWomens && womenProfile ? womenProfile.bustCm : passport.chest_cm;
  const bodyWaistCm =
    isWomens && womenProfile ? womenProfile.waistCm : passport.chest_cm * 0.84;
  const bodyHipCm =
    isWomens && womenProfile ? womenProfile.hipCm : passport.chest_cm * 0.96;
  const bodyShoulderCm =
    isWomens && womenProfile
      ? womenProfile.shoulderCm ??
        Math.round((34 + (womenProfile.bustCm - 81) * 0.18) * 10) / 10
      : passport.shoulder_cm;

  // Convert circumferences to front/back half-widths in SVG px
  const uBustChestHalfW = ((bodyChestBustCm / Math.PI) * 1.12 * pxPerCm) / 2;
  const uWaistHalfW = ((bodyWaistCm / Math.PI) * 1.1 * pxPerCm) / 2;
  const uBeltHalfW = isWomens
    ? (uWaistHalfW + ((bodyHipCm / Math.PI) * 1.13 * pxPerCm) / 2) * 0.52
    : uBustChestHalfW * 0.89;
  const uHipHalfW = ((bodyHipCm / Math.PI) * 1.14 * pxPerCm) / 2;
  const uShoulderHalfW = (bodyShoulderCm * pxPerCm) / 2;
  const uNeckHalfW = isWomens ? 12.5 : 14.0;
  const uThighHalfW = uHipHalfW * 0.88;
  const uKneeHalfW = uHipHalfW * 0.72;
  const uCalfHalfW = uHipHalfW * 0.66;

  // Garment effective ease values (Men's vs Women's)
  const wDetail = verdict.women_detail;
  const bustChestEaseCm =
    isWomens && wDetail ? wDetail.deltaBustCm : verdict.effective_chest_ease_cm;
  const waistEaseCm =
    isWomens && wDetail
      ? wDetail.deltaWaistCm
      : verdict.effective_chest_ease_cm;
  const hipEaseCm =
    isWomens && wDetail ? wDetail.deltaHipCm : verdict.effective_chest_ease_cm;

  const shoulderDropPerSideCm = verdict.shoulder_drop_per_side_cm;

  // Zone-specific tightness / snugness detection (so ONLY the problem zone is highlighted in Coral/Amber)
  const isShoulderTight = shoulderDropPerSideCm < -0.5;
  const isShoulderSnug =
    !isShoulderTight && shoulderDropPerSideCm < -0.15;

  const isBustChestTight = isWomens
    ? bustChestEaseCm < 2.0
    : verdict.is_physically_tight_ride_up || bustChestEaseCm < 1.5;
  const isBustChestSnug =
    !isBustChestTight &&
    (isWomens ? bustChestEaseCm < 5.0 : bustChestEaseCm < 5.5);

  const isWaistTight = isWomens
    ? waistEaseCm < 1.5
    : verdict.is_physically_tight_ride_up;
  const isWaistSnug = !isWaistTight && isWomens && waistEaseCm < 4.0;

  const isHipTight = isWomens
    ? activeWomenCut === 'straight_kurti'
      ? hipEaseCm < 3.0
      : activeWomenCut === 'aline_kurti'
      ? hipEaseCm < 2.0
      : hipEaseCm < 1.5
    : false;
  const isHipSnug =
    !isHipTight &&
    isWomens &&
    (activeWomenCut === 'straight_kurti'
      ? hipEaseCm < 5.0
      : activeWomenCut === 'aline_kurti'
      ? hipEaseCm < 6.0
      : hipEaseCm < 3.5);

  // Helper to convert body half-width + ease (cm) into crisp visual garment half-width
  const computeGarmentZoneHalfW = (bodyHalfW: number, easeCm: number) => {
    if (easeCm < 0) {
      // Visually hugs closely right at/inside body edge
      return Math.max(bodyHalfW - 0.8, bodyHalfW + easeCm * 0.25);
    }
    if (easeCm < 3.0) {
      return bodyHalfW + 1.8 + easeCm * 0.55;
    }
    return bodyHalfW + 3.4 + Math.min(26, easeCm * 0.92);
  };

  const gBustChestHalfW = computeGarmentZoneHalfW(
    uBustChestHalfW,
    bustChestEaseCm
  );
  const gWaistHalfW = isWomens
    ? computeGarmentZoneHalfW(uWaistHalfW, waistEaseCm)
    : isBustChestTight
    ? uWaistHalfW + 1.4
    : bustChestEaseCm <= 8.0
    ? Math.max(uWaistHalfW + 2.8, gBustChestHalfW * 0.92)
    : gBustChestHalfW * 0.985;

  const gHipHalfW = isWomens
    ? activeWomenCut === 'aline_kurti'
      ? Math.max(
          computeGarmentZoneHalfW(uHipHalfW, hipEaseCm),
          gWaistHalfW * 1.18
        )
      : computeGarmentZoneHalfW(uHipHalfW, hipEaseCm)
    : gWaistHalfW * 1.01;

  // ============================================================================
  // 3. HEIGHT-NORMALIZED GARMENT HEM Y-COORDINATE (garment.length / user.heightCm)
  // ============================================================================
  const menRideUpCm =
    !isWomens && verdict.is_physically_tight_ride_up
      ? Math.min(
          6.0,
          Math.max(
            3.6,
            Math.max(
              2.5,
              Math.abs(bustChestEaseCm) + (1.5 - bustChestEaseCm) * 1.4
            ) * 0.55
          )
        )
      : 0;

  const womenRideUpCm =
    isWomens && (isBustChestTight || isHipTight) ? 2.2 : 0;

  const effectiveLengthForDrawCm = Math.max(
    36,
    verdict.effective_length_cm - menRideUpCm - womenRideUpCm
  );
  const lengthToHeightRatio = effectiveLengthForDrawCm / userHeightCm;

  // Strictly proportional to (garment.length / user.heightCm)
  const gHemY = Math.min(
    364,
    Math.max(waistY - 14, neckY + lengthToHeightRatio * fullHeightScalePx)
  );

  // Hem half-width depends on garment silhouette (A-Line flares outward; Straight Kurti stays vertical; Top/Tee lands near hip/waist)
  const gHemHalfW = isWomens
    ? activeWomenCut === 'aline_kurti'
      ? gHipHalfW * 1.24 + Math.max(0, (gHemY - hipY) * 0.11)
      : activeWomenCut === 'straight_kurti'
      ? gHipHalfW * 1.02
      : gHemY <= waistY + 12
      ? gWaistHalfW * 1.02
      : gHipHalfW
    : gBustChestHalfW * (bustChestEaseCm > 8 ? 1.0 : 0.95);

  // Side slit top Y-coordinate for Straight Kurtis (starts at hip line)
  const hasSideSlit =
    isWomens && activeWomenCut === 'straight_kurti' && gHemY > hipY + 16;
  const slitTopY = hipY - 3;

  // ============================================================================
  // 4. ANATOMICAL ARMS & MIGRATING ARMHOLE SEAM GEOMETRY (FRONT & BACK)
  // ============================================================================
  const uShLeftX = cx - uShoulderHalfW;
  const uShRightX = cx + uShoulderHalfW;

  const armAngleDeg = 17.5;
  const armAngleRad = (armAngleDeg * Math.PI) / 180;
  const sinArm = Math.sin(armAngleRad);
  const cosArm = Math.cos(armAngleRad);
  const perpX = cosArm;
  const perpY = sinArm;

  const userArmH =
    (passport.arm_length_cm || userHeightCm * 0.345) *
    (fullHeightScalePx / userHeightCm);

  const armUpperHalfThick = isWomens ? 9.2 : 10.5;
  const armWristHalfThick = isWomens ? 6.0 : 6.8;

  const uWristLeftX = uShLeftX - sinArm * userArmH;
  const uWristLeftY = shoulderY + cosArm * userArmH;
  const uWristRightX = uShRightX + sinArm * userArmH;
  const uWristRightY = shoulderY + cosArm * userArmH;

  const uArmOuterTopLX = uShLeftX - perpX * (armUpperHalfThick * 0.65);
  const uArmOuterTopLY = shoulderY + perpY * (armUpperHalfThick * 0.35);
  const uArmOuterWristLX = uWristLeftX - perpX * armWristHalfThick;
  const uArmOuterWristLY = uWristLeftY - perpY * armWristHalfThick;
  const uArmInnerWristLX = uWristLeftX + perpX * armWristHalfThick;
  const uArmInnerWristLY = uWristLeftY + perpY * armWristHalfThick;

  const uArmOuterTopRX = uShRightX + perpX * (armUpperHalfThick * 0.65);
  const uArmOuterTopRY = shoulderY + perpY * (armUpperHalfThick * 0.35);
  const uArmOuterWristRX = uWristRightX + perpX * armWristHalfThick;
  const uArmOuterWristRY = uWristRightY - perpY * armWristHalfThick;
  const uArmInnerWristRX = uWristRightX - perpX * armWristHalfThick;
  const uArmInnerWristRY = uWristRightY + perpY * armWristHalfThick;

  // Migrating shoulder seam tip along shoulder/deltoid
  const dropAlongArmPx =
    shoulderDropPerSideCm <= 0
      ? Math.max(-10, shoulderDropPerSideCm * pxPerCm * 1.15)
      : Math.min(30, shoulderDropPerSideCm * pxPerCm * 1.35);

  const gSeamTopLeftX =
    dropAlongArmPx <= 0
      ? uShLeftX - dropAlongArmPx
      : uShLeftX - sinArm * dropAlongArmPx - perpX * 1.4;
  const gSeamTopLeftY =
    dropAlongArmPx <= 0
      ? shoulderY + dropAlongArmPx * 0.22
      : shoulderY + cosArm * dropAlongArmPx * 0.82;

  const gSeamTopRightX =
    dropAlongArmPx <= 0
      ? uShRightX + dropAlongArmPx
      : uShRightX + sinArm * dropAlongArmPx + perpX * 1.4;
  const gSeamTopRightY = gSeamTopLeftY;

  const dropDepthFactor = Math.max(0, shoulderDropPerSideCm);
  const gArmpitY = isBustChestTight
    ? armpitBodyY - 1.5
    : armpitBodyY +
      Math.min(
        18,
        dropDepthFactor * 2.1 + Math.max(0, bustChestEaseCm - 6) * 0.32
      );
  const gArmpitLeftX = cx - gBustChestHalfW;
  const gArmpitRightX = cx + gBustChestHalfW;

  // Sleeve length in height-normalized units
  const rawSleevePx =
    verdict.spec.sleeve_cm * (fullHeightScalePx / userHeightCm) * 1.04;
  const gSleeveLenPx = isWomens
    ? activeWomenCut === 'top'
      ? Math.max(34, rawSleevePx * 0.92)
      : Math.max(66, rawSleevePx * 0.96) // 3/4 sleeve on Kurtis
    : garment.sleeve_style === 'half-sleeve'
    ? Math.max(36, rawSleevePx * 0.94)
    : Math.max(88, rawSleevePx * 0.96);

  const outerHangAngleDeg = isBustChestTight
    ? 17.5
    : shoulderDropPerSideCm >= 2.0
    ? Math.max(12.0, 17.0 - (shoulderDropPerSideCm - 1.5) * 1.1)
    : 17.0;
  const outerHangRad = (outerHangAngleDeg * Math.PI) / 180;

  const gCuffOuterLeftX =
    gSeamTopLeftX - Math.sin(outerHangRad) * gSleeveLenPx;
  const gCuffOuterLeftY =
    gSeamTopLeftY + Math.cos(outerHangRad) * gSleeveLenPx;
  const gCuffOuterRightX =
    gSeamTopRightX + Math.sin(outerHangRad) * gSleeveLenPx;
  const gCuffOuterRightY =
    gSeamTopRightY + Math.cos(outerHangRad) * gSleeveLenPx;

  const cuffWidthPx = isWomens
    ? activeWomenCut === 'top'
      ? 20
      : 16
    : garment.sleeve_style === 'half-sleeve'
    ? bustChestEaseCm > 8
      ? 30
      : 23
    : 18;

  const cuffInwardAngleRad =
    ((outerHangAngleDeg + (shoulderDropPerSideCm >= 2.0 ? 5 : 2)) * Math.PI) /
    180;
  const gCuffInnerLeftX =
    gCuffOuterLeftX + Math.cos(cuffInwardAngleRad) * cuffWidthPx;
  const gCuffInnerLeftY =
    gCuffOuterLeftY + Math.sin(cuffInwardAngleRad) * cuffWidthPx;
  const gCuffInnerRightX =
    gCuffOuterRightX - Math.cos(cuffInwardAngleRad) * cuffWidthPx;
  const gCuffInnerRightY =
    gCuffOuterRightY + Math.sin(cuffInwardAngleRad) * cuffWidthPx;

  const isDropShoulderVisual = shoulderDropPerSideCm >= 1.2;
  const seamCtrlLeftX = isDropShoulderVisual
    ? (gSeamTopLeftX + gArmpitLeftX) * 0.5 + 2.2
    : Math.max(gSeamTopLeftX, gArmpitLeftX) + 5.0;
  const seamCtrlLeftY = (gSeamTopLeftY + gArmpitY) * 0.5 + 2.5;
  const seamCtrlRightX = isDropShoulderVisual
    ? (gSeamTopRightX + gArmpitRightX) * 0.5 - 2.2
    : Math.min(gSeamTopRightX, gArmpitRightX) - 5.0;
  const seamCtrlRightY = seamCtrlLeftY;

  // ============================================================================
  // 5. HIGH-CONTRAST BLUEPRINT COLORS ON #1565C0 (CRISP WHITE + TARGETED CORAL/AMBER)
  // ============================================================================
  // Main garment contour is ALWAYS crisp Chalk White (#FFFFFF, 2px)
  const mainGarmentStroke = '#FFFFFF';
  const mainGarmentFill = activeSwatch.fillRgba;

  // Armhole / shoulder seam color
  const armholeSeamColor =
    isShoulderTight || isBustChestTight
      ? '#FF6B6B'
      : isShoulderSnug || isBustChestSnug
      ? '#FFB347'
      : '#F5C542';

  // Zone problem highlight colors (null when comfortable/ideal so we only highlight problem arcs)
  const bustHighlightColor = isBustChestTight
    ? '#FF6B6B'
    : isBustChestSnug
    ? '#FFB347'
    : null;
  const waistHighlightColor = isWaistTight
    ? '#FF6B6B'
    : isWaistSnug
    ? '#FFB347'
    : null;
  const hipHighlightColor = isHipTight
    ? '#FF6B6B'
    : isHipSnug
    ? '#FFB347'
    : null;

  const hemAccentColor =
    verdict.overall_tone === 'critical'
      ? '#FF6B6B'
      : verdict.overall_tone === 'ideal'
      ? '#4ADE80'
      : '#F5C542';

  // Front/Back garment torso contour path (supports short Tops, Tees/Shirts, Straight Kurtis, and A-Line Kurtis)
  const gNeckHalfW = uNeckHalfW + 2.8;
  const buildFrontOrBackGarmentPath = (isBackView: boolean) => {
    const neckDepth = isBackView ? 3.5 : isWomens ? 10.5 : 8.5;
    const reachesHip = gHemY > waistY + 18;

    const rightTorsoSegment = reachesHip
      ? `Q ${cx + gBustChestHalfW} ${(gArmpitY + waistY) * 0.5} ${cx + gWaistHalfW} ${waistY}
         Q ${cx + (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + hipY) * 0.5} ${cx + gHipHalfW} ${Math.min(hipY, gHemY)}
         L ${cx + gHemHalfW} ${gHemY}`
      : `Q ${cx + gWaistHalfW} ${(gArmpitY + gHemY) * 0.5} ${cx + gHemHalfW} ${gHemY}`;

    const leftTorsoSegment = reachesHip
      ? `L ${cx - gHipHalfW} ${Math.min(hipY, gHemY)}
         Q ${cx - (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + hipY) * 0.5} ${cx - gWaistHalfW} ${waistY}
         Q ${cx - gBustChestHalfW} ${(gArmpitY + waistY) * 0.5} ${gArmpitLeftX} ${gArmpitY}`
      : `Q ${cx - gWaistHalfW} ${(gArmpitY + gHemY) * 0.5} ${gArmpitLeftX} ${gArmpitY}`;

    return `
      M ${cx - gNeckHalfW} ${neckY - 1}
      Q ${cx} ${neckY + neckDepth} ${cx + gNeckHalfW} ${neckY - 1}
      Q ${uShRightX + 1.5} ${shoulderY - 1} ${gSeamTopRightX} ${gSeamTopRightY}
      Q ${(gSeamTopRightX + gCuffOuterRightX) * 0.5 + 1.2} ${(gSeamTopRightY + gCuffOuterRightY) * 0.5} ${gCuffOuterRightX} ${gCuffOuterRightY}
      L ${gCuffInnerRightX} ${gCuffInnerRightY}
      L ${gArmpitRightX} ${gArmpitY}
      ${rightTorsoSegment}
      L ${cx - gHemHalfW} ${gHemY}
      ${leftTorsoSegment}
      L ${gCuffInnerLeftX} ${gCuffInnerLeftY}
      L ${gCuffOuterLeftX} ${gCuffOuterLeftY}
      Q ${(gSeamTopLeftX + gCuffOuterLeftX) * 0.5 - 1.2} ${(gSeamTopLeftY + gCuffOuterLeftY) * 0.5} ${gSeamTopLeftX} ${gSeamTopLeftY}
      Q ${uShLeftX - 1.5} ${shoulderY - 1} ${cx - gNeckHalfW} ${neckY - 1}
      Z
    `;
  };

  // ============================================================================
  // 6. SIDE VIEW GEOMETRY (FACING RIGHT: BACK ON LEFT, FRONT ON RIGHT)
  // ============================================================================
  // Body sagittal depths (half-depths around sideCenterX)
  const uNeckBackX = sideCenterX - 9;
  const uNeckFrontX = sideCenterX + 8;
  const uUpperBackX = sideCenterX - (isWomens ? 17 : 20);
  const uBackWaistX = sideCenterX - (isWomens ? 12 : 16);
  const uSeatBackX =
    sideCenterX - (isWomens ? uHipHalfW * 0.54 : uHipHalfW * 0.45);
  const uThighBackX = sideCenterX - uHipHalfW * 0.36;
  const uKneeBackX = sideCenterX - 12;
  const uCalfBackX = sideCenterX - 13;

  const uBustChestFrontX =
    sideCenterX +
    (isWomens ? uBustChestHalfW * 0.58 : uBustChestHalfW * 0.48);
  const uWaistFrontX =
    sideCenterX + (isWomens ? uWaistHalfW * 0.42 : uWaistHalfW * 0.45);
  const uHipFrontX =
    sideCenterX + (isWomens ? uHipHalfW * 0.44 : uHipHalfW * 0.44);
  const uThighFrontX = sideCenterX + uHipHalfW * 0.36;
  const uKneeFrontX = sideCenterX + 12;
  const uCalfFrontX = sideCenterX + 10;

  // Garment sagittal front & back drape lines
  const sideFrontBustAllowance =
    bustChestEaseCm < 0
      ? 1.0
      : 2.2 + Math.min(16, Math.max(0, bustChestEaseCm) * 0.58);
  const sideFrontWaistAllowance = isWomens
    ? waistEaseCm < 0
      ? 1.0
      : 2.5 + Math.min(18, Math.max(0, waistEaseCm) * 0.62)
    : bustChestEaseCm > 8
    ? sideFrontBustAllowance + 2.5 // boxy straight front hang from chest apex
    : 2.5 + Math.max(0, bustChestEaseCm) * 0.45;
  const sideBackSeatAllowance =
    (isWomens ? hipEaseCm : bustChestEaseCm) < 0
      ? 1.0
      : 2.4 +
        Math.min(
          16,
          Math.max(0, isWomens ? hipEaseCm : bustChestEaseCm) * 0.55
        );

  const gSideBackTopX = uUpperBackX - 2.5;
  const gSideBackWaistX = isWomens
    ? activeWomenCut === 'aline_kurti'
      ? uBackWaistX - Math.max(3, sideBackSeatAllowance * 0.65)
      : uBackWaistX - Math.max(2, sideBackSeatAllowance * 0.5)
    : uUpperBackX - (bustChestEaseCm > 8 ? 3.5 : 1.5);
  const gSideBackHipX = uSeatBackX - sideBackSeatAllowance;
  const gSideBackHemX =
    isWomens && activeWomenCut === 'aline_kurti'
      ? gSideBackHipX - 13
      : isWomens && activeWomenCut === 'straight_kurti'
      ? gSideBackHipX - 1.5
      : gSideBackHipX;

  const gSideFrontBustX = uBustChestFrontX + sideFrontBustAllowance;
  const gSideFrontWaistX = isWomens
    ? uWaistFrontX + sideFrontWaistAllowance
    : bustChestEaseCm > 8
    ? gSideFrontBustX + 1.0 // straight boxy hang from chest projection
    : uWaistFrontX + sideFrontWaistAllowance;
  const gSideFrontHipX = isWomens
    ? uHipFrontX + sideBackSeatAllowance * 0.9
    : gSideFrontWaistX;
  const gSideFrontHemX =
    isWomens && activeWomenCut === 'aline_kurti'
      ? gSideFrontHipX + 13
      : isWomens && activeWomenCut === 'straight_kurti'
      ? gSideFrontHipX + 1.5
      : gSideFrontHipX;

  const sideGarmentContourPath = `
    M ${uNeckBackX - 1.5} ${neckY}
    L ${uNeckFrontX + 2} ${neckY + 3}
    Q ${gSideFrontBustX + 1.5} ${bustChestY} ${gSideFrontWaistX} ${waistY}
    Q ${gSideFrontHipX} ${Math.min(hipY, gHemY)} ${gSideFrontHemX} ${gHemY}
    L ${gSideBackHemX} ${gHemY}
    Q ${gSideBackHipX} ${Math.min(hipY, gHemY)} ${gSideBackWaistX} ${waistY}
    Q ${gSideBackTopX} ${bustChestY} ${uNeckBackX - 1.5} ${neckY}
    Z
  `;

  // ============================================================================
  // 7. FAR-LEFT MARGIN HORIZONTAL REFERENCE DATUMS (ZERO OVERLAP)
  // ============================================================================
  const datumLines = isWomens
    ? [
        { id: 'bust', label: 'BUST', y: bustChestY, prominent: false },
        { id: 'waist', label: 'WAIST', y: waistY, prominent: false },
        { id: 'hip', label: 'HIP', y: hipY, prominent: true },
        { id: 'knee', label: 'KNEE', y: kneeY, prominent: true },
      ]
    : [
        { id: 'chest', label: 'CHEST', y: bustChestY, prominent: false },
        { id: 'belt', label: 'BELT LINE', y: beltY, prominent: true },
        { id: 'hip', label: 'LOW HIP', y: hipY, prominent: false },
        { id: 'knee', label: 'KNEE', y: kneeY, prominent: false },
      ];

  // Upper-right shoulder callout text
  const shoulderCalloutText = isShoulderTight
    ? `TIGHT ${formatMeasure(shoulderDropPerSideCm, unit, { signed: true })}`
    : `DROP ${formatMeasure(shoulderDropPerSideCm, unit, { signed: true })}`;

  const leaderStartX =
    shoulderDropPerSideCm >= 0.5 ? gSeamTopRightX + 2 : uShRightX + 2;
  const leaderStartY =
    (shoulderDropPerSideCm >= 0.5 ? gSeamTopRightY : shoulderY) - 3;
  const leaderElbowX = Math.max(uShRightX + 8, gSeamTopRightX + 6);
  const leaderElbowY = shoulderY - 15;

  // Dynamic Bottom Spec Strip (2 rows tailored to FRONT | SIDE | BACK)
  const bottomSpecs =
    viewAngle === 'front'
      ? [
          {
            label: 'HEM LANDING',
            value: verdict.rendered_hem_landing,
            color:
              verdict.overall_tone === 'critical' ? '#FF6B6B' : '#FFFFFF',
            testId: 'blueprint-hem-label',
          },
          {
            label: 'ARMHOLE SEAM',
            value: `${formatMeasure(verdict.shoulder_drop_per_side_cm, unit, {
              signed: true,
            })}/side ${
              verdict.shoulder_drop_per_side_cm >= 2.0
                ? '(Dropped)'
                : verdict.shoulder_drop_per_side_cm < -0.3
                ? '(Inward)'
                : '(On Bone)'
            }`,
            color: armholeSeamColor,
            testId: 'blueprint-armhole-label',
          },
        ]
      : viewAngle === 'side'
      ? [
          {
            label: isWomens ? 'TORSO / SLIT DRAPE' : 'TORSO PROFILE DRAPE',
            value: isWomens
              ? activeWomenCut === 'straight_kurti'
                ? isHipTight
                  ? 'Side Slit Pulls at Hip'
                  : 'Clean Vertical Side-Slit Hang'
                : activeWomenCut === 'aline_kurti'
                ? 'Flared A-Line Hem Sweep'
                : isBustChestTight
                ? 'Clings & Rides Up'
                : 'Balanced Torso Skim'
              : verdict.drape_tag,
            color:
              isHipTight || isBustChestTight
                ? '#FF6B6B'
                : isHipSnug || isBustChestSnug
                ? '#FFB347'
                : '#FFFFFF',
            testId: 'blueprint-side-drape-label',
          },
          {
            label: isWomens ? 'HIP CLEARANCE' : 'CHEST EASE GAP',
            value: isWomens
              ? `${formatMeasure(hipEaseCm, unit, { signed: true })} around hip`
              : `${formatMeasure(bustChestEaseCm, unit, {
                  signed: true,
                })} around chest`,
            color:
              (isWomens ? isHipTight : isBustChestTight)
                ? '#FF6B6B'
                : (isWomens ? isHipSnug : isBustChestSnug)
                ? '#FFB347'
                : '#F5C542',
            testId: 'blueprint-side-clearance-label',
          },
        ]
      : [
          {
            label: 'ACROSS-BACK',
            value: `${formatMeasure(verdict.spec.shoulder_cm, unit)} (${formatMeasure(
              verdict.shoulder_drop_per_side_cm,
              unit,
              { signed: true }
            )}/side)`,
            color: armholeSeamColor,
            testId: 'blueprint-back-shoulder-label',
          },
          {
            label: 'SEAT COVERAGE',
            value: isWomens
              ? activeWomenCut === 'top'
                ? verdict.rendered_hem_landing
                : `Full Seat + ${verdict.rendered_hem_landing}`
              : gHemY >= hipY - 3
              ? 'Full Belt & Upper-Seat Coverage'
              : 'Short / Rides Above Belt Line',
            color:
              isHipTight || isBustChestTight ? '#FF6B6B' : '#FFFFFF',
            testId: 'blueprint-back-seat-label',
          },
        ];

  return (
    <div
      className="w-full h-full bg-transparent px-1.5 py-1 select-none flex flex-col justify-between space-y-2 text-white"
      data-testid="drape-blueprint-container"
    >
      {/* Top Sub-Header + 3-Item Technical Legend directly on the Blue Cutting Mat */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-white/25">
        <span
          className="text-[11px] font-mono-tabular uppercase tracking-widest text-white font-bold"
          data-testid="blueprint-active-heading"
        >
          {viewAngle.toUpperCase()} BLUEPRINT · {verdict.size}
          {verdict.size === recommendedSize ? ' (BEST)' : ''}
        </span>

        <div className="flex flex-wrap items-center gap-2.5 text-[9.5px] font-mono-tabular uppercase tracking-wider text-white/85">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-3 h-0.5 border-b border-dashed border-[#BAE6FD]" />
            Body
          </span>
          <span className="inline-flex items-center gap-1 text-white font-bold">
            <span className="inline-block w-3 h-0.5 bg-white" />
            Cloth
          </span>
          <span
            className="inline-flex items-center gap-1 font-bold"
            style={{
              color:
                bustHighlightColor ||
                waistHighlightColor ||
                hipHighlightColor ||
                armholeSeamColor,
            }}
          >
            <span
              className="inline-block w-3 h-0.5"
              style={{
                backgroundColor:
                  bustHighlightColor ||
                  waistHighlightColor ||
                  hipHighlightColor ||
                  armholeSeamColor,
              }}
            />
            {bustHighlightColor || waistHighlightColor || hipHighlightColor
              ? 'Tight Zone'
              : 'Seam / Slit'}
          </span>
        </div>
      </div>

      {/* Height-Normalized Full-Body Architectural SVG Canvas */}
      <div className="w-full flex-1 min-h-[320px] sm:min-h-[360px] flex items-center justify-center bg-transparent overflow-hidden">
        <svg
          viewBox="0 8 360 364"
          className="w-full h-full max-h-[380px]"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${viewAngle} 2D tailor blueprint comparing your body frame with size ${verdict.size}`}
        >
          {/* ================================================================= */}
          {/* LAYER 0: FAR-LEFT MARGIN HORIZONTAL REFERENCE DATUMS (NO OVERLAP) */}
          {/* ================================================================= */}
          <g id="far-left-reference-datums">
            {datumLines.map((d) => (
              <g key={d.id}>
                <text
                  x="64"
                  y={d.y + 3.2}
                  textAnchor="end"
                  fill={d.prominent ? '#FFFFFF' : 'rgba(255,255,255,0.72)'}
                  fontSize={d.prominent ? '9.5' : '8.5'}
                  fontWeight="700"
                  letterSpacing="0.05em"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {d.label}
                </text>
                <line
                  x1="70"
                  y1={d.y}
                  x2="334"
                  y2={d.y}
                  stroke={d.prominent ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
                  strokeWidth={d.prominent ? '1.2' : '0.85'}
                  strokeDasharray={d.prominent ? '4 3' : '2.5 3'}
                />
              </g>
            ))}
          </g>

          {/* ================================================================= */}
          {/* VIEW 1 & VIEW 3: FRONT & BACK ORTHOGRAPHIC VIEWS                  */}
          {/* ================================================================= */}
          {(viewAngle === 'front' || viewAngle === 'back') && (
            <g id={`orthographic-${viewAngle}-view`}>
              {/* 1A. FULL REFERENCE ANATOMICAL BODY (Neck -> Shoulders -> Bust/Chest -> Waist -> Hip -> Thigh -> Knee -> Calf) */}
              <g
                id="user-body-outline"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="1.45"
                strokeDasharray="3.2 2.4"
              >
                {/* Neck & trapezius */}
                <path
                  d={`
                    M ${cx - uNeckHalfW} ${neckY - 10}
                    L ${cx - uNeckHalfW} ${neckY}
                    Q ${cx} ${neckY + (viewAngle === 'back' ? 2.5 : 5.5)} ${cx + uNeckHalfW} ${neckY}
                    L ${cx + uNeckHalfW} ${neckY - 10}
                  `}
                />

                {/* Upper body + angled arms + torso + lower legs down to Calf */}
                <path
                  d={`
                    M ${cx - uNeckHalfW} ${neckY}
                    Q ${cx - uShoulderHalfW * 0.55} ${shoulderY - 4} ${uShLeftX} ${shoulderY}
                    Q ${uArmOuterTopLX} ${uArmOuterTopLY} ${uArmOuterWristLX} ${uArmOuterWristLY}
                    M ${uArmInnerWristLX} ${uArmInnerWristLY}
                    L ${cx - uBustChestHalfW} ${armpitBodyY}
                    Q ${cx - uBustChestHalfW * (isWomens ? 1.04 : 0.99)} ${bustChestY} ${cx - uWaistHalfW} ${waistY}
                    Q ${cx - uBeltHalfW} ${beltY} ${cx - uHipHalfW} ${hipY}
                    Q ${cx - uThighHalfW} ${midThighY} ${cx - uKneeHalfW} ${kneeY}
                    L ${cx - uCalfHalfW} ${calfY}
                    M ${cx + uNeckHalfW} ${neckY}
                    Q ${cx + uShoulderHalfW * 0.55} ${shoulderY - 4} ${uShRightX} ${shoulderY}
                    Q ${uArmOuterTopRX} ${uArmOuterTopRY} ${uArmOuterWristRX} ${uArmOuterWristRY}
                    M ${uArmInnerWristRX} ${uArmInnerWristRY}
                    L ${cx + uBustChestHalfW} ${armpitBodyY}
                    Q ${cx + uBustChestHalfW * (isWomens ? 1.04 : 0.99)} ${bustChestY} ${cx + uWaistHalfW} ${waistY}
                    Q ${cx + uBeltHalfW} ${beltY} ${cx + uHipHalfW} ${hipY}
                    Q ${cx + uThighHalfW} ${midThighY} ${cx + uKneeHalfW} ${kneeY}
                    L ${cx + uCalfHalfW} ${calfY}
                  `}
                />

                {/* Inner leg split line from below hip down to calf for clear knee/calf reference */}
                <path
                  d={`
                    M ${cx - 4} ${hipY + 14}
                    L ${cx - 6} ${kneeY}
                    L ${cx - 6} ${calfY}
                    M ${cx + 4} ${hipY + 14}
                    L ${cx + 6} ${kneeY}
                    L ${cx + 6} ${calfY}
                  `}
                  strokeOpacity="0.65"
                />

                {/* Back view anatomical shoulder blades / spine center axis */}
                {viewAngle === 'back' && (
                  <g strokeOpacity="0.65" strokeWidth="1.1">
                    <line x1={cx} y1={neckY + 3} x2={cx} y2={hipY} />
                    <path
                      d={`
                        M ${cx - uShoulderHalfW * 0.62} ${shoulderY + 12}
                        Q ${cx - uShoulderHalfW * 0.4} ${armpitBodyY + 6} ${cx - 10} ${armpitBodyY + 10}
                        M ${cx + uShoulderHalfW * 0.62} ${shoulderY + 12}
                        Q ${cx + uShoulderHalfW * 0.4} ${armpitBodyY + 6} ${cx + 10} ${armpitBodyY + 10}
                      `}
                    />
                  </g>
                )}

                {/* Front view subtle Women's bust / Men's chest anatomical contour arcs */}
                {viewAngle === 'front' && isWomens && (
                  <path
                    d={`
                      M ${cx - uBustChestHalfW + 3} ${bustChestY - 4}
                      Q ${cx - uBustChestHalfW * 0.55} ${bustChestY + 7} ${cx - 5} ${bustChestY - 2}
                      M ${cx + uBustChestHalfW - 3} ${bustChestY - 4}
                      Q ${cx + uBustChestHalfW * 0.55} ${bustChestY + 7} ${cx + 5} ${bustChestY - 2}
                    `}
                    strokeOpacity="0.65"
                    strokeWidth="1.15"
                  />
                )}

                {/* Wrist anchor dots */}
                <circle
                  cx={uWristLeftX}
                  cy={uWristLeftY}
                  r="2.5"
                  fill="#1565C0"
                  stroke="#F5C542"
                  strokeWidth="1.5"
                  strokeDasharray="none"
                />
                <circle
                  cx={uWristRightX}
                  cy={uWristRightY}
                  r="2.5"
                  fill="#1565C0"
                  stroke="#F5C542"
                  strokeWidth="1.5"
                  strokeDasharray="none"
                />
              </g>

              {/* 1B. GARMENT SILHOUETTE IN CRISP CHALK WHITE (#FFFFFF, 2px) + SWATCH FILL */}
              <g id="garment-silhouette-overlay">
                <path
                  d={buildFrontOrBackGarmentPath(viewAngle === 'back')}
                  fill={mainGarmentFill}
                  stroke={mainGarmentStroke}
                  strokeWidth="2.0"
                  strokeLinejoin="round"
                  className="transition-all duration-200 ease-out"
                />

                {/* Front View Details: Mandarin V-Neck / Placket or Shirt Center Placket */}
                {viewAngle === 'front' && isWomens && (
                  <g
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                    fill="none"
                    className="transition-all duration-200 ease-out"
                  >
                    <path
                      d={`M ${cx - 8} ${neckY + 3} L ${cx} ${neckY + 16} L ${cx + 8} ${neckY + 3}`}
                    />
                    {activeWomenCut !== 'top' && (
                      <line
                        x1={cx}
                        y1={neckY + 16}
                        x2={cx}
                        y2={bustChestY + 4}
                      />
                    )}
                  </g>
                )}

                {viewAngle === 'front' &&
                  !isWomens &&
                  garment.category === 'shirt' && (
                    <line
                      x1={cx}
                      y1={neckY + 8}
                      x2={cx}
                      y2={gHemY}
                      stroke="#FFFFFF"
                      strokeWidth="1.25"
                      className="transition-all duration-200 ease-out"
                    />
                  )}

                {/* Back View Details: Across-Back Yoke Seam & Back Waist Darts */}
                {viewAngle === 'back' && (
                  <g
                    stroke="rgba(255,255,255,0.75)"
                    strokeWidth="1.25"
                    strokeDasharray="3 2"
                    className="transition-all duration-200 ease-out"
                  >
                    {/* Horizontal across-back yoke line */}
                    <line
                      x1={cx - gBustChestHalfW + 3}
                      y1={shoulderY + 16}
                      x2={cx + gBustChestHalfW - 3}
                      y2={shoulderY + 16}
                    />
                    {/* Subtle back waist shaping darts on Women's garments */}
                    {isWomens && (
                      <>
                        <path
                          d={`M ${cx - uWaistHalfW * 0.48} ${bustChestY + 10} Q ${cx - uWaistHalfW * 0.42} ${waistY} ${cx - uWaistHalfW * 0.48} ${ Math.min(hipY - 8, gHemY - 6)}`}
                          fill="none"
                        />
                        <path
                          d={`M ${cx + uWaistHalfW * 0.48} ${bustChestY + 10} Q ${cx + uWaistHalfW * 0.42} ${waistY} ${cx + uWaistHalfW * 0.48} ${Math.min(hipY - 8, gHemY - 6)}`}
                          fill="none"
                        />
                      </>
                    )}
                  </g>
                )}

                {/* Women's Straight Kurti Side-Slit Notches (Visible from Hip down to Hem) */}
                {hasSideSlit && (
                  <g
                    id="straight-kurti-side-slits"
                    className="transition-all duration-200 ease-out"
                  >
                    {/* Left side-slit notch & bartack tick */}
                    <line
                      x1={cx - gHipHalfW + 2.5}
                      y1={slitTopY}
                      x2={cx - gHemHalfW + 3}
                      y2={gHemY}
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="2.1"
                    />
                    <line
                      x1={cx - gHipHalfW - 1}
                      y1={slitTopY}
                      x2={cx - gHipHalfW + 6}
                      y2={slitTopY}
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="2.0"
                    />
                    {/* Right side-slit notch & bartack tick */}
                    <line
                      x1={cx + gHipHalfW - 2.5}
                      y1={slitTopY}
                      x2={cx + gHemHalfW - 3}
                      y2={gHemY}
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="2.1"
                    />
                    <line
                      x1={cx + gHipHalfW - 6}
                      y1={slitTopY}
                      x2={cx + gHipHalfW + 1}
                      y2={slitTopY}
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="2.0"
                    />
                  </g>
                )}

                {/* Women's A-Line Kurti Flared Godet Sweep Guides */}
                {isWomens &&
                  activeWomenCut === 'aline_kurti' &&
                  gHemY > hipY && (
                    <g
                      stroke="rgba(245, 197, 66, 0.7)"
                      strokeWidth="1.2"
                      strokeDasharray="3 2.5"
                      className="transition-all duration-200 ease-out"
                    >
                      <line
                        x1={cx - gWaistHalfW * 0.55}
                        y1={waistY + 6}
                        x2={cx - gHemHalfW * 0.68}
                        y2={gHemY}
                      />
                      <line
                        x1={cx + gWaistHalfW * 0.55}
                        y1={waistY + 6}
                        x2={cx + gHemHalfW * 0.68}
                        y2={gHemY}
                      />
                    </g>
                  )}

                {/* MIGRATING CURVED ARMHOLE SEAMS */}
                <path
                  d={`M ${gSeamTopLeftX} ${gSeamTopLeftY} Q ${seamCtrlLeftX} ${seamCtrlLeftY} ${gArmpitLeftX} ${gArmpitY}`}
                  fill="none"
                  stroke={armholeSeamColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="transition-all duration-200 ease-out"
                />
                <path
                  d={`M ${gSeamTopRightX} ${gSeamTopRightY} Q ${seamCtrlRightX} ${seamCtrlRightY} ${gArmpitRightX} ${gArmpitY}`}
                  fill="none"
                  stroke={armholeSeamColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="transition-all duration-200 ease-out"
                />
                <circle
                  cx={gSeamTopLeftX}
                  cy={gSeamTopLeftY}
                  r="2.8"
                  fill={armholeSeamColor}
                  className="transition-all duration-200 ease-out"
                />
                <circle
                  cx={gSeamTopRightX}
                  cy={gSeamTopRightY}
                  r="2.8"
                  fill={armholeSeamColor}
                  className="transition-all duration-200 ease-out"
                />

                {/* TARGETED PROBLEM-ZONE HIGHLIGHT ARCS (ONLY the specific tight/snug zone turns Amber/Coral) */}
                {bustHighlightColor && (
                  <g
                    id="tight-bust-chest-zone-highlight"
                    stroke={bustHighlightColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  >
                    <path
                      d={`M ${gArmpitLeftX} ${gArmpitY} Q ${cx - gBustChestHalfW} ${bustChestY} ${cx - (gBustChestHalfW + gWaistHalfW) * 0.5} ${(bustChestY + waistY) * 0.5}`}
                    />
                    <path
                      d={`M ${gArmpitRightX} ${gArmpitY} Q ${cx + gBustChestHalfW} ${bustChestY} ${cx + (gBustChestHalfW + gWaistHalfW) * 0.5} ${(bustChestY + waistY) * 0.5}`}
                    />
                    {isBustChestTight && (
                      <line
                        x1={cx - gBustChestHalfW + 4}
                        y1={bustChestY}
                        x2={cx + gBustChestHalfW - 4}
                        y2={bustChestY}
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    )}
                  </g>
                )}

                {waistHighlightColor && (
                  <g
                    id="tight-waist-zone-highlight"
                    stroke={waistHighlightColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  >
                    <path
                      d={`M ${cx - (gBustChestHalfW + gWaistHalfW) * 0.5} ${(bustChestY + waistY) * 0.5} Q ${cx - gWaistHalfW} ${waistY} ${cx - (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + Math.min(hipY, gHemY)) * 0.5}`}
                    />
                    <path
                      d={`M ${cx + (gBustChestHalfW + gWaistHalfW) * 0.5} ${(bustChestY + waistY) * 0.5} Q ${cx + gWaistHalfW} ${waistY} ${cx + (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + Math.min(hipY, gHemY)) * 0.5}`}
                    />
                  </g>
                )}

                {hipHighlightColor && gHemY > waistY + 18 && (
                  <g
                    id="tight-hip-zone-highlight"
                    stroke={hipHighlightColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  >
                    <path
                      d={`M ${cx - (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + hipY) * 0.5} L ${cx - gHipHalfW} ${Math.min(hipY + 16, gHemY)}`}
                    />
                    <path
                      d={`M ${cx + (gWaistHalfW + gHipHalfW) * 0.5} ${(waistY + hipY) * 0.5} L ${cx + gHipHalfW} ${Math.min(hipY + 16, gHemY)}`}
                    />
                    {isHipTight && (
                      <line
                        x1={cx - gHipHalfW + 4}
                        y1={hipY}
                        x2={cx + gHipHalfW - 4}
                        y2={hipY}
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    )}
                  </g>
                )}

                {/* Bottom Hem Status Bar */}
                <line
                  x1={cx - gHemHalfW}
                  y1={gHemY}
                  x2={cx + gHemHalfW}
                  y2={gHemY}
                  stroke={hemAccentColor}
                  strokeWidth="2.8"
                  className="transition-all duration-200 ease-out"
                />
              </g>

              {/* 1C. ANATOMICAL SHOULDER-BONE DOTS & CALLOUT TAGS */}
              <g id="shoulder-bone-and-callouts">
                <circle
                  cx={uShLeftX}
                  cy={shoulderY}
                  r="3.4"
                  fill="#1565C0"
                  stroke="#FFFFFF"
                  strokeWidth="2.0"
                />
                <circle
                  cx={uShRightX}
                  cy={shoulderY}
                  r="3.4"
                  fill="#1565C0"
                  stroke="#FFFFFF"
                  strokeWidth="2.0"
                />

                {/* Upper-right shoulder drop / across-back callout */}
                <polyline
                  points={`${leaderStartX},${leaderStartY} ${leaderElbowX},${leaderElbowY} 348,${leaderElbowY}`}
                  fill="none"
                  stroke={armholeSeamColor}
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x="348"
                  y={leaderElbowY - 4}
                  textAnchor="end"
                  fill={armholeSeamColor}
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {viewAngle === 'back'
                    ? `BACK ${formatMeasure(verdict.spec.shoulder_cm, unit)}`
                    : shoulderCalloutText}
                </text>

                {/* Crisp right-margin callout tag with leader tick & navy backing pill when a specific zone has a tight veto */}
                {(isHipTight || isBustChestTight || isWaistTight) && (
                  <g
                    transform={`translate(0, ${
                      isHipTight
                        ? hipY
                        : isBustChestTight
                        ? bustChestY
                        : waistY
                    })`}
                  >
                    <line
                      x1={
                        cx +
                        (isHipTight
                          ? gHipHalfW
                          : isBustChestTight
                          ? gBustChestHalfW
                          : gWaistHalfW) +
                        2
                      }
                      y1="0"
                      x2="352"
                      y2="0"
                      stroke="#FF6B6B"
                      strokeWidth="1.25"
                    />
                    <rect
                      x="248"
                      y="-13"
                      width="106"
                      height="12"
                      rx="3"
                      fill="#0D47A1"
                      fillOpacity="0.9"
                    />
                    <text
                      x="351"
                      y="-4"
                      textAnchor="end"
                      fill="#FF6B6B"
                      fontSize="9.2"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {isHipTight
                        ? `TIGHT HIP (${formatMeasure(hipEaseCm, unit, { signed: true })})`
                        : isBustChestTight
                        ? `TIGHT ${isWomens ? 'BUST' : 'CHEST'} (${formatMeasure(bustChestEaseCm, unit, { signed: true })})`
                        : `TIGHT WAIST (${formatMeasure(waistEaseCm, unit, { signed: true })})`}
                    </text>
                  </g>
                )}
              </g>
            </g>
          )}

          {/* ================================================================= */}
          {/* VIEW 2: ARCHITECTURAL SIDE PROFILE VIEW                           */}
          {/* ================================================================= */}
          {viewAngle === 'side' && (
            <g id="orthographic-side-view">
              {/* 2A. DASHED SIDE BODY PROFILE (Back on left, Front on right) */}
              <g
                id="side-body-outline"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="1.5"
                strokeDasharray="3.2 2.4"
              >
                {/* Rear body profile: Neck -> Upper Back -> Back Waist -> Seat/Hip -> Thigh -> Knee -> Calf */}
                <path
                  d={`
                    M ${uNeckBackX} ${neckY - 10}
                    L ${uNeckBackX} ${neckY}
                    Q ${uUpperBackX} ${bustChestY - 10} ${uUpperBackX} ${bustChestY + 4}
                    Q ${uBackWaistX} ${waistY} ${uSeatBackX} ${hipY}
                    Q ${uThighBackX} ${midThighY} ${uKneeBackX} ${kneeY}
                    L ${uCalfBackX} ${calfY}
                  `}
                />

                {/* Front body profile: Neck -> Chest/Bust Projection -> Waist Hollow -> Front Hip -> Thigh -> Knee -> Calf */}
                <path
                  d={`
                    M ${uNeckFrontX} ${neckY - 10}
                    L ${uNeckFrontX} ${neckY + 2}
                    Q ${uBustChestFrontX + (isWomens ? 4 : 1)} ${bustChestY} ${uWaistFrontX} ${waistY}
                    Q ${uHipFrontX} ${hipY} ${uThighFrontX} ${midThighY}
                    Q ${uKneeFrontX} ${kneeY} ${uCalfFrontX} ${calfY}
                  `}
                />

                {/* Side arm outline from shoulder joint down to wrist */}
                <path
                  d={`
                    M ${sideCenterX - 6} ${shoulderY + 2}
                    L ${sideCenterX - 9} ${shoulderY + userArmH * 0.92}
                    M ${sideCenterX + 6} ${shoulderY + 2}
                    L ${sideCenterX + 3} ${shoulderY + userArmH * 0.92}
                  `}
                  strokeOpacity="0.65"
                />
                <circle
                  cx={sideCenterX - 3}
                  cy={shoulderY + userArmH * 0.92}
                  r="2.4"
                  fill="#1565C0"
                  stroke="#F5C542"
                  strokeWidth="1.5"
                  strokeDasharray="none"
                />
              </g>

              {/* 2B. GARMENT SIDE SILHOUETTE IN CRISP CHALK WHITE (#FFFFFF, 2px) */}
              <g id="side-garment-overlay">
                <path
                  d={sideGarmentContourPath}
                  fill={mainGarmentFill}
                  stroke={mainGarmentStroke}
                  strokeWidth="2.0"
                  strokeLinejoin="round"
                  className="transition-all duration-200 ease-out"
                />

                {/* Side Sleeve Outline Pitching Forward slightly from Shoulder Bone */}
                <path
                  d={`
                    M ${sideCenterX - 9} ${shoulderY + 1}
                    L ${sideCenterX - 13} ${shoulderY + gSleeveLenPx * 0.95}
                    L ${sideCenterX + 8} ${shoulderY + gSleeveLenPx * 0.95}
                    L ${sideCenterX + 9} ${shoulderY + 3}
                  `}
                  fill="rgba(255,255,255,0.08)"
                  stroke="#FFFFFF"
                  strokeWidth="1.65"
                  className="transition-all duration-200 ease-out"
                />

                {/* Side Seam Line + Kurti Side-Slit Opening (for Straight Kurtis) */}
                {hasSideSlit ? (
                  <g
                    id="side-profile-kurti-slit"
                    className="transition-all duration-200 ease-out"
                  >
                    {/* Upper side seam from armpit down to slit top */}
                    <line
                      x1={sideCenterX}
                      y1={gArmpitY}
                      x2={sideCenterX}
                      y2={slitTopY}
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth="1.4"
                      strokeDasharray="3 2"
                    />
                    {/* Inverted V side-slit vent opening from hip datum down to hem */}
                    <path
                      d={`
                        M ${sideCenterX - 7} ${gHemY}
                        L ${sideCenterX} ${slitTopY}
                        L ${sideCenterX + 7} ${gHemY}
                      `}
                      fill="rgba(21, 101, 192, 0.55)"
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {/* Slit top bartack anchor dot */}
                    <circle
                      cx={sideCenterX}
                      cy={slitTopY}
                      r="2.8"
                      fill={hipHighlightColor ?? '#F5C542'}
                    />
                  </g>
                ) : (
                  <line
                    x1={sideCenterX}
                    y1={gArmpitY}
                    x2={sideCenterX}
                    y2={gHemY}
                    stroke="rgba(255,255,255,0.65)"
                    strokeWidth="1.3"
                    strokeDasharray="3 2.5"
                    className="transition-all duration-200 ease-out"
                  />
                )}

                {/* Targeted Tight Zone Highlight Arcs on Side Profile */}
                {bustHighlightColor && (
                  <path
                    d={`M ${uNeckFrontX + 2} ${neckY + 3} Q ${gSideFrontBustX + 1.5} ${bustChestY} ${gSideFrontWaistX} ${waistY}`}
                    fill="none"
                    stroke={bustHighlightColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                )}

                {hipHighlightColor && gHemY > waistY + 15 && (
                  <path
                    d={`M ${gSideBackWaistX} ${waistY} Q ${gSideBackHipX} ${Math.min(hipY, gHemY)} ${gSideBackHemX} ${Math.min(hipY + 24, gHemY)}`}
                    fill="none"
                    stroke={hipHighlightColor}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                )}

                {/* Bottom Hem Status Line */}
                <line
                  x1={gSideBackHemX}
                  y1={gHemY}
                  x2={gSideFrontHemX}
                  y2={gHemY}
                  stroke={hemAccentColor}
                  strokeWidth="2.8"
                  className="transition-all duration-200 ease-out"
                />
              </g>

              {/* 2C. SIDE PROFILE ANNOTATIONS (Bust Ease, Seat/Hip Ease, Side-Slit / A-Line Sweep) */}
              <g id="side-profile-callouts">
                <circle
                  cx={sideCenterX}
                  cy={shoulderY}
                  r="3.4"
                  fill="#1565C0"
                  stroke="#FFFFFF"
                  strokeWidth="2.0"
                />

                {/* Front Chest/Bust Projection Callout */}
                <line
                  x1={gSideFrontBustX + 3}
                  y1={bustChestY}
                  x2="352"
                  y2={bustChestY}
                  stroke={bustHighlightColor ?? '#F5C542'}
                  strokeWidth="1.2"
                />
                <text
                  x="351"
                  y={bustChestY - 4}
                  textAnchor="end"
                  fill={bustHighlightColor ?? '#F5C542'}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {isWomens ? 'BUST EASE ' : 'CHEST EASE '}
                  {formatMeasure(bustChestEaseCm, unit, { signed: true })}
                </text>

                {/* Side-Slit or Hip/Seat Callout positioned cleanly outside front hip edge */}
                {hasSideSlit ? (
                  <g>
                    <line
                      x1={gSideFrontHipX + 3}
                      y1={slitTopY}
                      x2="352"
                      y2={slitTopY}
                      stroke={hipHighlightColor ?? '#F5C542'}
                      strokeWidth="1.2"
                    />
                    <text
                      x="351"
                      y={slitTopY - 4}
                      textAnchor="end"
                      fill={hipHighlightColor ?? '#F5C542'}
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {isHipTight
                        ? `SLIT PULLS (${formatMeasure(hipEaseCm, unit, { signed: true })})`
                        : `SIDE SLIT (${formatMeasure(hipEaseCm, unit, { signed: true })} HIP)`}
                    </text>
                  </g>
                ) : (
                  isWomens && (
                    <g>
                      <line
                        x1={gSideFrontHemX + 3}
                        y1={Math.min(hipY, gHemY)}
                        x2="352"
                        y2={Math.min(hipY, gHemY)}
                        stroke={hipHighlightColor ?? '#F5C542'}
                        strokeWidth="1.2"
                      />
                      <text
                        x="351"
                        y={Math.min(hipY, gHemY) - 4}
                        textAnchor="end"
                        fill={hipHighlightColor ?? '#F5C542'}
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {activeWomenCut === 'aline_kurti'
                          ? `A-LINE SWEEP (${formatMeasure(hipEaseCm, unit, { signed: true })})`
                          : `HIP EASE ${formatMeasure(hipEaseCm, unit, { signed: true })}`}
                      </text>
                    </g>
                  )
                )}
              </g>
            </g>
          )}
        </svg>
      </div>

      {/* Dynamic Bottom Spec Strip (Updates per view: FRONT | SIDE | BACK) */}
      <div className="space-y-1.5 pt-2 border-t border-white/25 text-[10.5px]">
        {bottomSpecs.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-2"
          >
            <span className="font-mono-tabular uppercase tracking-wider text-white/80 font-semibold">
              {row.label}
            </span>
            <span
              className="font-mono-tabular font-bold text-right"
              style={{ color: row.color }}
              data-testid={row.testId}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
