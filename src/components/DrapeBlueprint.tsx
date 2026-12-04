import React from 'react';
import {
  FitPassport,
  FitStatusTone,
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

const TONE_HEX: Record<FitStatusTone, string> = {
  ideal: '#166534',
  warning: '#B45309',
  critical: '#B91C1C',
};

/**
 * Minimalist 2D Silhouette Blueprint (40% Side-by-Side Companion to 3D Fit Model):
 * Uncluttered dotted body frame vs. solid obsidian garment shape,
 * synced in real time with the 3D tightness, ride-up, and drop-shoulder physics.
 */
export const DrapeBlueprint: React.FC<DrapeBlueprintProps> = ({
  passport,
  garment,
  verdict,
  recommendedSize,
  unit = 'cm',
}) => {
  const cx = 180;
  const pxPerCm = 2.55;
  const neckY = 44;

  // Body geometry locked to user FitPassport
  const userChestHalfW = ((passport.chest_cm / Math.PI) * 1.14 * pxPerCm) / 2;
  const userShoulderHalfW = (passport.shoulder_cm * pxPerCm) / 2;
  const userTorsoH = passport.torso_length_cm * 2.15;
  const userArmH = passport.arm_length_cm * 2.05;
  const beltY = neckY + userTorsoH;
  const hipY = beltY + 38;

  const uShLeftX = cx - userShoulderHalfW;
  const uShRightX = cx + userShoulderHalfW;
  const shoulderY = neckY + 15;

  const armAngleRad = (14 * Math.PI) / 180;
  const uWristLeftX = uShLeftX - Math.sin(armAngleRad) * userArmH;
  const uWristLeftY = shoulderY + Math.cos(armAngleRad) * userArmH;
  const uWristRightX = uShRightX + Math.sin(armAngleRad) * userArmH;
  const uWristRightY = shoulderY + Math.cos(armAngleRad) * userArmH;

  // Garment geometry scaled from selected SizeSpec (strictly synced with 3D tightness & ride-up threshold)
  const spec = verdict.spec;
  const chestEaseCm = verdict.effective_chest_ease_cm;
  const isTightRestrictive = verdict.is_physically_tight_ride_up;

  const gRawChestHalfW =
    ((verdict.effective_chest_cm / Math.PI) * 1.14 * pxPerCm) / 2;
  const gChestHalfW = isTightRestrictive
    ? userChestHalfW + 1.5
    : chestEaseCm <= 8.0
    ? Math.max(userChestHalfW + 2.5, gRawChestHalfW)
    : Math.max(userChestHalfW + 4.5, gRawChestHalfW);

  const gShoulderHalfW = (spec.shoulder_cm * pxPerCm) / 2;

  const effectiveTightnessCm = Math.max(
    2.5,
    Math.abs(chestEaseCm) + (1.5 - chestEaseCm) * 1.4
  );
  const rideUpCm = isTightRestrictive
    ? Math.min(6.0, Math.max(3.6, effectiveTightnessCm * 0.55))
    : 0;

  const gLengthH = (verdict.effective_length_cm - rideUpCm) * 2.15;
  const gHemY = isTightRestrictive
    ? Math.min(beltY - 12, neckY + gLengthH)
    : Math.min(294, neckY + gLengthH);

  const dropSlopeY = Math.max(0, (gShoulderHalfW - userShoulderHalfW) * 0.25);
  const gShLeftX = cx - gShoulderHalfW;
  const gShRightX = cx + gShoulderHalfW;
  const gShY = shoulderY + dropSlopeY;

  const gSleeveH =
    (isTightRestrictive ? spec.sleeve_cm - 1.2 : spec.sleeve_cm) * 2.05;
  const gCuffLeftX = gShLeftX - Math.sin(armAngleRad) * gSleeveH;
  const gCuffLeftY = gShY + Math.cos(armAngleRad) * gSleeveH;
  const gCuffRightX = gShRightX + Math.sin(armAngleRad) * gSleeveH;
  const gCuffRightY = gShY + Math.cos(armAngleRad) * gSleeveH;

  const sleeveWidth = isTightRestrictive
    ? garment.sleeve_style === 'half-sleeve'
      ? 19
      : 14
    : chestEaseCm <= 8.0
    ? garment.sleeve_style === 'half-sleeve'
      ? 23
      : 16
    : garment.sleeve_style === 'half-sleeve'
    ? 27
    : 19;
  const armpitY = gShY + 36;
  const hemAccentColor = TONE_HEX[verdict.overall_tone];

  return (
    <div
      className="w-full h-full bg-[#F3F0EA] border border-[#E7E3DC] p-3.5 select-none flex flex-col justify-between space-y-2.5"
      data-testid="drape-blueprint-container"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#E7E3DC]">
        <span className="text-[11px] uppercase tracking-widest text-[#141413] font-bold">
          2D BLUEPRINT · {verdict.size}
          {verdict.size === recommendedSize ? ' (BEST)' : ''}
        </span>

        <div className="flex items-center gap-2.5 text-[10px] uppercase tracking-widest text-[#6B665E]">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-0.5 border-b border-dashed border-[#7C4D34]" />
            Body
          </span>
          <span className="flex items-center gap-1 text-[#141413] font-semibold">
            <span className="inline-block w-2.5 h-0.5 bg-[#141413]" />
            Garment
          </span>
        </div>
      </div>

      <div className="w-full flex-1 flex items-center justify-center bg-[#FAF9F6] border border-[#E7E3DC] p-2">
        <svg
          viewBox="0 0 360 315"
          className="w-full max-w-[280px] h-auto"
          role="img"
          aria-label={`2D silhouette blueprint comparing your body frame with size ${verdict.size}`}
        >
          {/* Distinct Dark Belt-Line Datum (#3A3530) matching 3D mannequin belt ring */}
          <line
            x1="46"
            y1={beltY}
            x2="314"
            y2={beltY}
            stroke="#3A3530"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text
            x="50"
            y={beltY - 4}
            fill="#3A3530"
            fontSize="8.5"
            fontWeight="700"
            letterSpacing="0.08em"
          >
            BELT LINE
          </text>

          {/* 1. Dotted Human Body Frame (Neck to Pelvis/Upper Thigh) */}
          <g id="user-body-outline">
            <path
              d={`M ${cx - 14} ${neckY - 15} L ${cx - 14} ${neckY} Q ${cx} ${
                neckY + 7
              } ${cx + 14} ${neckY} L ${cx + 14} ${neckY - 15}`}
              fill="none"
              stroke="#7C4D34"
              strokeWidth="1.4"
              strokeDasharray="3 3"
            />
            <path
              d={`
                M ${cx - 14} ${neckY}
                L ${uShLeftX} ${shoulderY}
                L ${cx - userChestHalfW} ${shoulderY + 38}
                L ${cx - userChestHalfW * 0.88} ${beltY - 22}
                L ${cx - userChestHalfW * 0.91} ${beltY}
                L ${cx - userChestHalfW * 0.96} ${hipY}
                M ${cx + 14} ${neckY}
                L ${uShRightX} ${shoulderY}
                L ${cx + userChestHalfW} ${shoulderY + 38}
                L ${cx + userChestHalfW * 0.88} ${beltY - 22}
                L ${cx + userChestHalfW * 0.91} ${beltY}
                L ${cx + userChestHalfW * 0.96} ${hipY}
              `}
              fill="none"
              stroke="#7C4D34"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <line
              x1={uShLeftX}
              y1={shoulderY}
              x2={uWristLeftX}
              y2={uWristLeftY}
              stroke="#7C4D34"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <line
              x1={uShRightX}
              y1={shoulderY}
              x2={uWristRightX}
              y2={uWristRightY}
              stroke="#7C4D34"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <circle
              cx={uShLeftX}
              cy={shoulderY}
              r="3"
              fill="#FFFFFF"
              stroke="#7C4D34"
              strokeWidth="1.6"
            />
            <circle
              cx={uShRightX}
              cy={shoulderY}
              r="3"
              fill="#FFFFFF"
              stroke="#7C4D34"
              strokeWidth="1.6"
            />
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

          {/* 2. Solid Garment Silhouette Overlay */}
          <g id="garment-silhouette-overlay">
            <path
              d={`
                M ${cx - 18} ${neckY - 2}
                Q ${cx} ${neckY + 10} ${cx + 18} ${neckY - 2}
                L ${Math.max(uShRightX, gShRightX)} ${gShY}
                L ${gCuffRightX + Math.cos(armAngleRad) * 4} ${
                gCuffRightY - Math.sin(armAngleRad) * 4
              }
                L ${gCuffRightX - Math.cos(armAngleRad) * sleeveWidth} ${
                gCuffRightY + Math.sin(armAngleRad) * sleeveWidth
              }
                L ${cx + gChestHalfW} ${armpitY}
                L ${cx + gChestHalfW} ${gHemY}
                L ${cx - gChestHalfW} ${gHemY}
                L ${cx - gChestHalfW} ${armpitY}
                L ${gCuffLeftX + Math.cos(armAngleRad) * sleeveWidth} ${
                gCuffLeftY + Math.sin(armAngleRad) * sleeveWidth
              }
                L ${gCuffLeftX - Math.cos(armAngleRad) * 4} ${
                gCuffLeftY - Math.sin(armAngleRad) * 4
              }
                L ${Math.min(uShLeftX, gShLeftX)} ${gShY}
                Z
              `}
              fill={
                isTightRestrictive
                  ? 'rgba(185, 28, 28, 0.08)'
                  : 'rgba(20, 20, 19, 0.08)'
              }
              stroke="#141413"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />

            {garment.category === 'shirt' && (
              <line
                x1={cx}
                y1={neckY + 6}
                x2={cx}
                y2={gHemY}
                stroke="#141413"
                strokeWidth="1.1"
              />
            )}

            {/* Stitched Shoulder Seam Drop / Pull-In Indicators at ±(garmentShoulder / 2) */}
            <line
              x1={gShLeftX}
              y1={gShY}
              x2={cx - gChestHalfW}
              y2={armpitY}
              stroke={isTightRestrictive ? '#B91C1C' : '#141413'}
              strokeWidth="1.3"
              strokeDasharray="2 2"
            />
            <line
              x1={gShRightX}
              y1={gShY}
              x2={cx + gChestHalfW}
              y2={armpitY}
              stroke={isTightRestrictive ? '#B91C1C' : '#141413'}
              strokeWidth="1.3"
              strokeDasharray="2 2"
            />

            {/* Status Accent Line along Bottom Hem */}
            <line
              x1={cx - gChestHalfW}
              y1={gHemY}
              x2={cx + gChestHalfW}
              y2={gHemY}
              stroke={hemAccentColor}
              strokeWidth="2.6"
            />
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
            Shoulder Seam
          </span>
          <span className="font-mono-tabular font-semibold text-[#141413] text-right">
            {formatMeasure(verdict.shoulder_drop_per_side_cm, unit, {
              signed: true,
            })}
            /side
          </span>
        </div>
      </div>
    </div>
  );
};
