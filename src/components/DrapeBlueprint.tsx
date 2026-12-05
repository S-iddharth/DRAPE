import React from 'react';
import {
  FitPassport,
  FitVerdict,
  GarmentSKU,
  MeasurementUnit,
} from '../types/fit';
import { formatMeasure } from '../engine/fitPhysics';

interface DrapeBlueprintProps {
  passport: FitPassport;
  garment: Pick<GarmentSKU, 'category' | 'sleeve_style'>;
  verdict: FitVerdict;
  recommendedSize: string;
  unit?: MeasurementUnit;
}

/**
 * High-Precision 2D Anatomical Seam Overlay Blueprint (40% Side-by-Side Companion to 3D Fit Model):
 * Directly visualizes body frame vs. garment silhouette, migrating curved armhole seams,
 * and gravity-draped sleeves across sizes XS–XXL.
 */
export const DrapeBlueprint: React.FC<DrapeBlueprintProps> = ({
  passport,
  garment,
  verdict,
  recommendedSize,
  unit = 'cm',
}) => {
  const cx = 180;
  const pxPerCm = 2.42;
  const neckY = 36;

  // --- 1. ANATOMICAL BODY LAYER GEOMETRY (Locked to User FitPassport) ---
  const userChestHalfW = ((passport.chest_cm / Math.PI) * 1.13 * pxPerCm) / 2;
  const userShoulderHalfW = (passport.shoulder_cm * pxPerCm) / 2;
  const userTorsoH = passport.torso_length_cm * 2.52;
  const userArmH = passport.arm_length_cm * 2.34;

  const shoulderY = neckY + 16;
  const armpitBodyY = shoulderY + 32;
  const waistY = neckY + userTorsoH * 0.68;
  const beltY = neckY + userTorsoH;
  const hipY = beltY + 52;

  const uNeckHalfW = 15;
  const uShLeftX = cx - userShoulderHalfW;
  const uShRightX = cx + userShoulderHalfW;
  const uWaistHalfW = userChestHalfW * 0.85;
  const uBeltHalfW = userChestHalfW * 0.89;
  const uHipHalfW = userChestHalfW * 0.96;

  // Anatomical arms angling downward at ~19.5° from vertical for tall architectural portrait framing
  const armAngleDeg = 19.5;
  const armAngleRad = (armAngleDeg * Math.PI) / 180;
  const sinArm = Math.sin(armAngleRad);
  const cosArm = Math.cos(armAngleRad);

  // Perp vector to arm axis (pointing outward away from torso)
  const perpX = cosArm;
  const perpY = sinArm;

  const armUpperHalfThick = 11.0;
  const armWristHalfThick = 7.0;

  const uWristLeftX = uShLeftX - sinArm * userArmH;
  const uWristLeftY = shoulderY + cosArm * userArmH;
  const uWristRightX = uShRightX + sinArm * userArmH;
  const uWristRightY = shoulderY + cosArm * userArmH;

  // Outer & inner anatomical arm contour endpoints for realistic body silhouette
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

  // --- 2. GARMENT LAYER GEOMETRY & MIGRATING ARMHOLE SEAM PHYSICS ---
  const spec = verdict.spec;
  const chestEaseCm = verdict.effective_chest_ease_cm;
  const shoulderDropPerSideCm = verdict.shoulder_drop_per_side_cm;
  const isTightRestrictive = verdict.is_physically_tight_ride_up;
  const isShoulderPinched = shoulderDropPerSideCm < -0.35;

  // Garment torso half-widths (Chest -> Waist -> Hem)
  const gRawChestHalfW =
    ((verdict.effective_chest_cm / Math.PI) * 1.13 * pxPerCm) / 2;

  const gChestHalfW = isTightRestrictive
    ? userChestHalfW + 1.4
    : chestEaseCm <= 8.0
    ? Math.max(userChestHalfW + 3.0, gRawChestHalfW * 0.96)
    : Math.max(userChestHalfW + 6.0, gRawChestHalfW * 1.03);

  const gWaistHalfW = isTightRestrictive
    ? uWaistHalfW + 1.2
    : chestEaseCm <= 8.0
    ? Math.max(uWaistHalfW + 2.8, gChestHalfW * 0.92)
    : gChestHalfW * 0.985; // Boxy straight-hanging torso on relaxed/oversized sizes

  // Vertical hem landing (with horizontal-stretch stomach ride-up when physically tight)
  const effectiveTightnessCm = Math.max(
    2.5,
    Math.abs(chestEaseCm) + (1.5 - chestEaseCm) * 1.4
  );
  const rideUpCm = isTightRestrictive
    ? Math.min(6.0, Math.max(3.6, effectiveTightnessCm * 0.55))
    : 0;

  const gLengthH = (verdict.effective_length_cm - rideUpCm) * 2.52;
  const gHemY = isTightRestrictive
    ? Math.min(beltY - 14, neckY + gLengthH)
    : Math.min(300, neckY + gLengthH);

  const gHemHalfW = isTightRestrictive
    ? uBeltHalfW + 1.2
    : chestEaseCm <= 8.0
    ? Math.max(uBeltHalfW + 3.0, gChestHalfW * 0.94)
    : gChestHalfW * 1.0;

  // --- KEY VISUAL: MIGRATING ARMHOLE SEAM POSITION ALONG SHOULDER / UPPER ARM ---
  const dropAlongArmPx =
    shoulderDropPerSideCm <= 0
      ? Math.max(-11, shoulderDropPerSideCm * pxPerCm * 1.15)
      : Math.min(34, shoulderDropPerSideCm * pxPerCm * 1.38);

  const gSeamTopLeftX =
    dropAlongArmPx <= 0
      ? uShLeftX - dropAlongArmPx
      : uShLeftX - sinArm * dropAlongArmPx - perpX * 1.5;
  const gSeamTopLeftY =
    dropAlongArmPx <= 0
      ? shoulderY + dropAlongArmPx * 0.22
      : shoulderY + cosArm * dropAlongArmPx * 0.82;

  const gSeamTopRightX =
    dropAlongArmPx <= 0
      ? uShRightX + dropAlongArmPx
      : uShRightX + sinArm * dropAlongArmPx + perpX * 1.5;
  const gSeamTopRightY = gSeamTopLeftY;

  // Armpit (scye base) coordinates: lowers & widens on oversized drop-shoulder blocks
  const dropDepthFactor = Math.max(0, shoulderDropPerSideCm);
  const gArmpitY = isTightRestrictive
    ? armpitBodyY - 1.5
    : armpitBodyY + Math.min(20, dropDepthFactor * 2.3 + Math.max(0, chestEaseCm - 6) * 0.35);
  const gArmpitLeftX = cx - gChestHalfW;
  const gArmpitRightX = cx + gChestHalfW;

  // --- GRAVITY SLEEVE DRAPE FROM THE MIGRATED ARMHOLE SEAM ---
  const rawSleevePx =
    (isTightRestrictive ? spec.sleeve_cm - 1.2 : spec.sleeve_cm) * 2.26;
  const gSleeveLenPx =
    garment.sleeve_style === 'half-sleeve'
      ? Math.max(35, rawSleevePx * 0.92)
      : Math.max(90, rawSleevePx * 0.94);

  const outerHangAngleDeg = isTightRestrictive
    ? 19.5
    : shoulderDropPerSideCm >= 2.0
    ? Math.max(12.5, 18.5 - (shoulderDropPerSideCm - 1.5) * 1.2)
    : 18.5;
  const outerHangRad = (outerHangAngleDeg * Math.PI) / 180;

  const gCuffOuterLeftX =
    gSeamTopLeftX - Math.sin(outerHangRad) * gSleeveLenPx;
  const gCuffOuterLeftY =
    gSeamTopLeftY + Math.cos(outerHangRad) * gSleeveLenPx;

  const gCuffOuterRightX =
    gSeamTopRightX + Math.sin(outerHangRad) * gSleeveLenPx;
  const gCuffOuterRightY =
    gSeamTopRightY + Math.cos(outerHangRad) * gSleeveLenPx;

  // Sleeve opening width at the cuff (perpendicular to sleeve hang):
  const cuffWidthPx = isTightRestrictive
    ? garment.sleeve_style === 'half-sleeve'
      ? 23
      : 16
    : chestEaseCm <= 8.0
    ? garment.sleeve_style === 'half-sleeve'
      ? 28
      : 19
    : garment.sleeve_style === 'half-sleeve'
    ? Math.min(40, 32 + Math.max(0, shoulderDropPerSideCm) * 1.2)
    : Math.min(27, 22 + Math.max(0, shoulderDropPerSideCm) * 0.7);

  const cuffInwardAngleRad =
    ((outerHangAngleDeg + (shoulderDropPerSideCm >= 2.0 ? 6 : 2)) * Math.PI) /
    180;
  const gCuffInnerLeftX =
    gCuffOuterLeftX + Math.cos(cuffInwardAngleRad) * cuffWidthPx;
  const gCuffInnerLeftY =
    gCuffOuterLeftY + Math.sin(cuffInwardAngleRad) * cuffWidthPx;

  const gCuffInnerRightX =
    gCuffOuterRightX - Math.cos(cuffInwardAngleRad) * cuffWidthPx;
  const gCuffInnerRightY =
    gCuffOuterRightY + Math.sin(cuffInwardAngleRad) * cuffWidthPx;

  // --- CURVED ARMHOLE SEAM CONTROL POINTS ---
  const isDropShoulderVisual = shoulderDropPerSideCm >= 1.2;
  const seamCtrlLeftX = isDropShoulderVisual
    ? (gSeamTopLeftX + gArmpitLeftX) * 0.5 + 2.5
    : Math.max(gSeamTopLeftX, gArmpitLeftX) + 5.5;
  const seamCtrlLeftY = isDropShoulderVisual
    ? (gSeamTopLeftY + gArmpitY) * 0.5 + 3.5
    : (gSeamTopLeftY + gArmpitY) * 0.5 + 2.0;

  const seamCtrlRightX = isDropShoulderVisual
    ? (gSeamTopRightX + gArmpitRightX) * 0.5 - 2.5
    : Math.min(gSeamTopRightX, gArmpitRightX) - 5.5;
  const seamCtrlRightY = seamCtrlLeftY;

  // Color of the Migrating Armhole Seam Curve & Garment Accent
  // Bold 2.5px stroke in #7C4D34 Warm Umber (or #B91C1C Terracotta when tight)
  const armholeSeamColor =
    isTightRestrictive || isShoulderPinched ? '#B91C1C' : '#7C4D34';

  const garmentFillColor = isTightRestrictive
    ? 'rgba(185, 28, 28, 0.10)'
    : verdict.overall_tone === 'ideal'
    ? 'rgba(47, 66, 52, 0.13)'
    : 'rgba(20, 20, 19, 0.10)';

  const garmentStrokeColor = isTightRestrictive ? '#B91C1C' : '#1C1C1B';
  const hemAccentColor = isTightRestrictive
    ? '#B91C1C'
    : verdict.overall_tone === 'ideal'
    ? '#166534'
    : '#7C4D34';

  // Complete continuous garment contour path (with smooth shoulder roll over the deltoid on drop-shoulder sizes)
  const gNeckHalfW = uNeckHalfW + 3.2;
  const garmentContourPath = `
    M ${cx - gNeckHalfW} ${neckY - 1}
    Q ${cx} ${neckY + 9} ${cx + gNeckHalfW} ${neckY - 1}
    Q ${uShRightX + 2} ${shoulderY - 1} ${gSeamTopRightX} ${gSeamTopRightY}
    Q ${(gSeamTopRightX + gCuffOuterRightX) * 0.5 + 1.5} ${(gSeamTopRightY + gCuffOuterRightY) * 0.5} ${gCuffOuterRightX} ${gCuffOuterRightY}
    L ${gCuffInnerRightX} ${gCuffInnerRightY}
    L ${gArmpitRightX} ${gArmpitY}
    Q ${cx + gWaistHalfW} ${waistY} ${cx + gHemHalfW} ${gHemY}
    L ${cx - gHemHalfW} ${gHemY}
    Q ${cx - gWaistHalfW} ${waistY} ${gArmpitLeftX} ${gArmpitY}
    L ${gCuffInnerLeftX} ${gCuffInnerLeftY}
    L ${gCuffOuterLeftX} ${gCuffOuterLeftY}
    Q ${(gSeamTopLeftX + gCuffOuterLeftX) * 0.5 - 1.5} ${(gSeamTopLeftY + gCuffOuterLeftY) * 0.5} ${gSeamTopLeftX} ${gSeamTopLeftY}
    Q ${uShLeftX - 2} ${shoulderY - 1} ${cx - gNeckHalfW} ${neckY - 1}
    Z
  `;

  // Tightly crop the SVG viewBox around the upper-body + garment + callouts so the drawing fills ~85% of the card
  const viewBoxMinX = 48;
  const viewBoxMinY = 8;
  const viewBoxWidth = 258;
  const lowestDrawingY = Math.max(
    hipY + 6,
    gHemY + 8,
    uWristLeftY + 8,
    gCuffOuterLeftY + 8
  );
  const viewBoxHeight = Math.round(lowestDrawingY - viewBoxMinY + 6);

  // Leader tick coordinates for upper-right shoulder seam callout (zero collision with arm outline)
  const leaderStartX =
    shoulderDropPerSideCm >= 0.5 ? gSeamTopRightX + 2 : uShRightX + 2;
  const leaderStartY =
    (shoulderDropPerSideCm >= 0.5 ? gSeamTopRightY : shoulderY) - 3;
  const leaderElbowX = Math.max(uShRightX + 8, gSeamTopRightX + 6);
  const leaderElbowY = shoulderY - 14;
  const leaderEndX = leaderElbowX + 10;

  const shoulderCalloutText =
    isTightRestrictive || isShoulderPinched
      ? 'TIGHT SHOULDER'
      : `DROP ${formatMeasure(shoulderDropPerSideCm, unit, { signed: true })}`;

  // Belt line horizontal bounds: start right next to left torso/hip edge so "BELT LINE" sits cleanly to the left with zero edge clipping
  const beltLineStartX = Math.max(
    118,
    Math.round(cx - Math.max(uHipHalfW, gHemHalfW) - 6)
  );
  const beltLineEndX = Math.min(
    252,
    Math.round(cx + Math.max(uHipHalfW, gHemHalfW) + 12)
  );

  return (
    <div
      className="w-full h-full bg-[#F3F0EA] border border-[#E7E3DC] p-3.5 select-none flex flex-col justify-between space-y-2"
      data-testid="drape-blueprint-container"
    >
      {/* Header + Tiny Ultra-Clean 3-Item Legend (Body · Cloth · Armhole Seam) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#E7E3DC]">
        <span className="text-[11px] uppercase tracking-widest text-[#141413] font-bold">
          2D BLUEPRINT · {verdict.size}
          {verdict.size === recommendedSize ? ' (BEST)' : ''}
        </span>

        <div className="flex flex-wrap items-center gap-2 text-[9.5px] uppercase tracking-wider text-[#6B665E]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-2.5 h-0.5 border-b border-dashed border-[#6B665E]" />
            Body
          </span>
          <span className="inline-flex items-center gap-1 text-[#141413] font-semibold">
            <span className="inline-block w-2.5 h-0.5 bg-[#141413]" />
            Cloth
          </span>
          <span
            className="inline-flex items-center gap-1 font-bold"
            style={{ color: armholeSeamColor }}
          >
            <span
              className="inline-block w-2.5 h-0.5"
              style={{ backgroundColor: armholeSeamColor }}
            />
            Armhole Seam
          </span>
        </div>
      </div>

      {/* Architectural Front-View Anatomical Seam Overlay Canvas (Scaled to ~85% of container) */}
      <div className="w-full flex-1 min-h-[290px] sm:min-h-[320px] flex items-center justify-center bg-[#FAF9F6] border border-[#E7E3DC] p-1 overflow-hidden">
        <svg
          viewBox={`${viewBoxMinX} ${viewBoxMinY} ${viewBoxWidth} ${viewBoxHeight}`}
          className="w-full h-full max-h-[325px]"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`2D anatomical seam overlay comparing your body frame with size ${verdict.size}`}
        >
          {/* Distinct Dark Belt-Line Datum (#3A3530) with label cleanly to the left (zero overlap) */}
          <text
            x={beltLineStartX - 4}
            y={beltY + 4}
            textAnchor="end"
            fill="#3A3530"
            fontSize="13"
            fontWeight="700"
            letterSpacing="0.04em"
          >
            BELT LINE
          </text>
          <line
            x1={beltLineStartX}
            y1={beltY}
            x2={beltLineEndX}
            y2={beltY}
            stroke="#3A3530"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />

          {/* ================================================================= */}
          {/* LAYER 1: ANATOMICAL HUMAN BODY (Subtle Dashed Warm-Slate Outline) */}
          {/* ================================================================= */}
          <g id="user-body-outline">
            {/* Neck & collarbone base */}
            <path
              d={`
                M ${cx - uNeckHalfW} ${neckY - 12}
                L ${cx - uNeckHalfW} ${neckY}
                Q ${cx} ${neckY + 6} ${cx + uNeckHalfW} ${neckY}
                L ${cx + uNeckHalfW} ${neckY - 12}
              `}
              fill="none"
              stroke="#7A7369"
              strokeWidth="1.4"
              strokeDasharray="3 2.5"
            />

            {/* Natural sloped trapezius/shoulders + tapered chest-to-waist-to-hip torso */}
            <path
              d={`
                M ${cx - uNeckHalfW} ${neckY}
                Q ${cx - userShoulderHalfW * 0.55} ${shoulderY - 5} ${uShLeftX} ${shoulderY}
                Q ${uArmOuterTopLX} ${uArmOuterTopLY} ${uArmOuterWristLX} ${uArmOuterWristLY}
                M ${uArmInnerWristLX} ${uArmInnerWristLY}
                L ${cx - userChestHalfW} ${armpitBodyY}
                Q ${cx - userChestHalfW * 0.99} ${(armpitBodyY + waistY) * 0.5} ${cx - uWaistHalfW} ${waistY}
                Q ${cx - uBeltHalfW} ${beltY} ${cx - uHipHalfW} ${hipY}
                M ${cx + uNeckHalfW} ${neckY}
                Q ${cx + userShoulderHalfW * 0.55} ${shoulderY - 5} ${uShRightX} ${shoulderY}
                Q ${uArmOuterTopRX} ${uArmOuterTopRY} ${uArmOuterWristRX} ${uArmOuterWristRY}
                M ${uArmInnerWristRX} ${uArmInnerWristRY}
                L ${cx + userChestHalfW} ${armpitBodyY}
                Q ${cx + userChestHalfW * 0.99} ${(armpitBodyY + waistY) * 0.5} ${cx + uWaistHalfW} ${waistY}
                Q ${cx + uBeltHalfW} ${beltY} ${cx + uHipHalfW} ${hipY}
              `}
              fill="none"
              stroke="#7A7369"
              strokeWidth="1.5"
              strokeDasharray="3.5 2.5"
            />

            {/* Anatomical Arm Center Axis Lines (~28° downward from vertical) */}
            <line
              x1={uShLeftX}
              y1={shoulderY}
              x2={uWristLeftX}
              y2={uWristLeftY}
              stroke="#8C8275"
              strokeWidth="1.15"
              strokeDasharray="2.5 2.5"
            />
            <line
              x1={uShRightX}
              y1={shoulderY}
              x2={uWristRightX}
              y2={uWristRightY}
              stroke="#8C8275"
              strokeWidth="1.15"
              strokeDasharray="2.5 2.5"
            />

            {/* Wrist Anchor Dots */}
            <circle
              cx={uWristLeftX}
              cy={uWristLeftY}
              r="2.8"
              fill="#FFFFFF"
              stroke="#7C4D34"
              strokeWidth="1.5"
            />
            <circle
              cx={uWristRightX}
              cy={uWristRightY}
              r="2.8"
              fill="#FFFFFF"
              stroke="#7C4D34"
              strokeWidth="1.5"
            />
          </g>

          {/* ================================================================= */}
          {/* LAYER 2: GARMENT SILHOUETTE + MIGRATING CURVED ARMHOLE SEAM       */}
          {/* ================================================================= */}
          <g id="garment-silhouette-overlay">
            {/* Semi-Translucent Garment Fill + Crisp Solid Contour */}
            <path
              d={garmentContourPath}
              fill={garmentFillColor}
              stroke={garmentStrokeColor}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />

            {/* Shirt Center Front Placket Line */}
            {garment.category === 'shirt' && (
              <line
                x1={cx}
                y1={neckY + 7}
                x2={cx}
                y2={gHemY}
                stroke={garmentStrokeColor}
                strokeWidth="1.2"
              />
            )}

            {/* Bold, Unmistakable MIGRATING ARMHOLE SEAM CURVES (2.5px stroke in #7C4D34 Umber / #B91C1C when tight) */}
            <path
              id="left-armhole-seam-curve"
              d={`M ${gSeamTopLeftX} ${gSeamTopLeftY} Q ${seamCtrlLeftX} ${seamCtrlLeftY} ${gArmpitLeftX} ${gArmpitY}`}
              fill="none"
              stroke={armholeSeamColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              id="right-armhole-seam-curve"
              d={`M ${gSeamTopRightX} ${gSeamTopRightY} Q ${seamCtrlRightX} ${seamCtrlRightY} ${gArmpitRightX} ${gArmpitY}`}
              fill="none"
              stroke={armholeSeamColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Armhole Seam Top Anchor Dots on Shoulder / Upper Arm */}
            <circle
              cx={gSeamTopLeftX}
              cy={gSeamTopLeftY}
              r="2.8"
              fill={armholeSeamColor}
            />
            <circle
              cx={gSeamTopRightX}
              cy={gSeamTopRightY}
              r="2.8"
              fill={armholeSeamColor}
            />

            {/* Horizontal Terracotta Pull Lines Across Chest When Physically Tight */}
            {isTightRestrictive && (
              <g stroke="#B91C1C" strokeWidth="1.25" strokeDasharray="3 2">
                <line
                  x1={cx - gChestHalfW + 6}
                  y1={armpitBodyY + 4}
                  x2={cx + gChestHalfW - 6}
                  y2={armpitBodyY + 4}
                />
                <line
                  x1={cx - gWaistHalfW + 6}
                  y1={waistY - 6}
                  x2={cx + gWaistHalfW - 6}
                  y2={waistY - 6}
                />
              </g>
            )}

            {/* Status Accent Line along Bottom Hem */}
            <line
              x1={cx - gHemHalfW}
              y1={gHemY}
              x2={cx + gHemHalfW}
              y2={gHemY}
              stroke={hemAccentColor}
              strokeWidth="2.6"
            />
          </g>

          {/* ================================================================= */}
          {/* LAYER 3: ANATOMICAL SHOULDER-BONE DOTS & UPPER-RIGHT CALLOUT      */}
          {/* ================================================================= */}
          <g id="shoulder-bone-and-migration-guides">
            {/* Distinct Anatomical Shoulder-Bone Anchor Dots (Always visible on top) */}
            <circle
              cx={uShLeftX}
              cy={shoulderY}
              r="3.6"
              fill="#FAF9F6"
              stroke="#7C4D34"
              strokeWidth="2.0"
            />
            <circle
              cx={uShRightX}
              cy={shoulderY}
              r="3.6"
              fill="#FAF9F6"
              stroke="#7C4D34"
              strokeWidth="2.0"
            />

            {/* Crisp Upper-Right Callout Label with Thin Leader Tick (Never collides with arm outline) */}
            <g id="shoulder-seam-leader-callout">
              <polyline
                points={`${leaderStartX},${leaderStartY} ${leaderElbowX},${leaderElbowY} ${Math.max(leaderEndX, 266)},${leaderElbowY}`}
                fill="none"
                stroke={armholeSeamColor}
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="301"
                y={leaderElbowY - 4.5}
                textAnchor="end"
                fill={armholeSeamColor}
                fontSize="13.5"
                fontWeight="700"
                letterSpacing="0.02em"
              >
                {shoulderCalloutText}
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Technical Summary Stacked Cleanly on Two Rows (Zero Collision) */}
      <div className="space-y-1 pt-1 border-t border-[#E7E3DC] text-[10px]">
        <div className="flex items-center justify-between gap-2">
          <span className="uppercase tracking-wider text-[#6B665E] font-semibold">
            Hem Landing
          </span>
          <span
            className="font-semibold text-right"
            style={{
              color: isTightRestrictive ? '#B91C1C' : '#141413',
            }}
            data-testid="blueprint-hem-label"
          >
            {verdict.rendered_hem_landing}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="uppercase tracking-wider text-[#6B665E] font-semibold">
            Armhole Seam
          </span>
          <span
            className="font-mono-tabular font-semibold text-right"
            style={{ color: armholeSeamColor }}
          >
            {formatMeasure(verdict.shoulder_drop_per_side_cm, unit, {
              signed: true,
            })}
            /side{' '}
            {verdict.shoulder_drop_per_side_cm >= 2.0
              ? '(Dropped)'
              : verdict.shoulder_drop_per_side_cm < -0.3
              ? '(Inward)'
              : '(On Bone)'}
          </span>
        </div>
      </div>
    </div>
  );
};
