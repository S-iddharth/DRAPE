import React from 'react';
import {
  BodyGuideField,
  GarmentCategory,
  GarmentGuideField,
} from '../types/fit';

type MeasurementGuideProps =
  | {
      mode: 'garment';
      garmentType: GarmentCategory;
      activeField: GarmentGuideField | null;
      compact?: boolean;
    }
  | {
      mode: 'body';
      activeField: BodyGuideField | null;
      compact?: boolean;
    };

const GARMENT_INSTRUCTIONS: Record<
  GarmentGuideField,
  { title: string; sentence: string }
> = {
  chest: {
    title: 'Chest Width (Armpit to Armpit)',
    sentence:
      'Measure a straight horizontal line ~2cm below the left armpit seam to the right armpit seam.',
  },
  shoulder: {
    title: 'Shoulder Width (Stitch to Stitch)',
    sentence:
      'Measure a straight horizontal line across the top from the left shoulder stitch to the right shoulder stitch.',
  },
  length: {
    title: 'Shirt Length (Collar to Bottom)',
    sentence:
      'Measure a vertical line from the highest shoulder point next to the collar straight down to the bottom hem.',
  },
  sleeve: {
    title: 'Sleeve Length (Shoulder to Edge)',
    sentence:
      'Measure a diagonal line from the top shoulder seam stitch down to the sleeve cuff edge.',
  },
};

const BODY_INSTRUCTIONS: Record<
  BodyGuideField,
  { title: string; sentence: string }
> = {
  chest: {
    title: 'Chest Around (Fullest Part)',
    sentence:
      'Wrap the tape level under your armpits around the fullest part of your chest while breathing normally.',
  },
  shoulder: {
    title: 'Shoulder Width (Bone to Bone)',
    sentence:
      'Measure across your upper back from the outer edge of your left shoulder bone to the right shoulder bone.',
  },
  arm: {
    title: 'Arm Length (Shoulder to Wrist)',
    sentence:
      'With your arm relaxed at your side, measure from the outer shoulder bone down to your prominent wrist bone.',
  },
  torso: {
    title: 'Torso Length (Neck Base to Belt)',
    sentence:
      'Measure from the base of your neck (highest shoulder point) straight down to your natural trouser belt line.',
  },
};

export const MeasurementGuideDiagram: React.FC<MeasurementGuideProps> = (
  props
) => {
  const { mode, activeField, compact = false } = props;

  const activeInfo =
    mode === 'garment'
      ? activeField
        ? GARMENT_INSTRUCTIONS[activeField]
        : {
            title: 'Live Flat-Lay Measurement Guide',
            sentence:
              'Click or focus any measurement box to highlight the exact tailor line in Emerald.',
          }
      : activeField
      ? BODY_INSTRUCTIONS[activeField]
      : {
          title: 'Live Body Measurement Guide',
          sentence:
            'Click or focus any input box to see exactly where to place the measuring tape.',
        };

  return (
    <div
      className="bg-[#F3F0EA] border border-[#E7E3DC] p-3.5 sm:p-4 select-none flex flex-col justify-between"
      data-testid={`measurement-guide-${mode}`}
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E7E3DC]">
        <span className="text-[10px] uppercase tracking-widest font-semibold text-[#6B665E]">
          {mode === 'garment'
            ? props.garmentType === 'shirt'
              ? 'FULL-SLEEVE SHIRT GUIDE'
              : 'T-SHIRT FLAT-LAY GUIDE'
            : 'BODY MEASUREMENT GUIDE'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-semibold text-[#166534]">
          <span className="w-2 h-2 rounded-full bg-[#166534]" />
          Active Line
        </span>
      </div>

      {/* Crisp Monochrome Inline SVG with #166534 Forest Green Active Guide Lines */}
      <div className="my-2 flex items-center justify-center">
        {mode === 'garment' ? (
          <GarmentGuideSvg
            garmentType={props.garmentType}
            activeField={props.activeField}
            compact={compact}
          />
        ) : (
          <BodyGuideSvg activeField={props.activeField} compact={compact} />
        )}
      </div>

      {/* 1-Sentence Plain-English Instruction Underneath */}
      <div className="pt-2.5 border-t border-[#E7E3DC]">
        <p className="text-xs font-bold text-[#141413]">{activeInfo.title}</p>
        <p className="text-xs text-[#6B665E] leading-relaxed mt-0.5">
          {activeInfo.sentence}
        </p>
      </div>
    </div>
  );
};

const GarmentGuideSvg: React.FC<{
  garmentType: GarmentCategory;
  activeField: GarmentGuideField | null;
  compact: boolean;
}> = ({ garmentType, activeField, compact }) => {
  const isShirt = garmentType === 'shirt';

  // Coordinates for flat-lay garment silhouette inside 240x210 viewBox
  const shLeftX = isShirt ? 60 : 54;
  const shRightX = isShirt ? 180 : 186;
  const shY = 44;

  const pitLeftX = 64;
  const pitRightX = 176;
  const chestLineY = 92;

  const collarLeftX = 94;
  const hemY = 186;

  const cuffRightX = isShirt ? 214 : 210;
  const cuffRightY = isShirt ? 158 : 96;

  return (
    <svg
      viewBox="0 0 240 205"
      className={compact ? 'w-full max-w-[180px] h-auto' : 'w-full max-w-[230px] h-auto'}
      role="img"
      aria-label={`Measurement diagram for ${isShirt ? 'shirt' : 't-shirt'}`}
    >
      {/* Base Garment Outline */}
      {isShirt ? (
        <g>
          <path
            d="M 94 26 L 146 26 L 180 44 L 218 154 L 196 162 L 176 84 L 176 186 L 64 186 L 64 84 L 44 162 L 22 154 L 60 44 Z"
            fill="#FFFFFF"
            stroke="#141413"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Collar & Placket */}
          <path
            d="M 94 26 L 106 42 L 120 34 L 134 42 L 146 26"
            fill="none"
            stroke="#141413"
            strokeWidth="1.4"
          />
          <line
            x1="120"
            y1="34"
            x2="120"
            y2="186"
            stroke="#E7E3DC"
            strokeWidth="1.4"
          />
        </g>
      ) : (
        <g>
          <path
            d="M 92 28 Q 120 42 148 28 L 186 44 L 214 90 L 188 104 L 176 82 L 176 186 L 64 186 L 64 82 L 52 104 L 26 90 L 54 44 Z"
            fill="#FFFFFF"
            stroke="#141413"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Ribbed Crew Collar */}
          <path
            d="M 88 31 Q 120 47 152 31"
            fill="none"
            stroke="#141413"
            strokeWidth="1.3"
          />
        </g>
      )}

      {/* Subtle Inactive Reference Lines */}
      {activeField !== 'shoulder' && (
        <line
          x1={shLeftX}
          y1={shY}
          x2={shRightX}
          y2={shY}
          stroke="#C8C2B8"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}
      {activeField !== 'chest' && (
        <line
          x1={pitLeftX}
          y1={chestLineY}
          x2={pitRightX}
          y2={chestLineY}
          stroke="#C8C2B8"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}
      {activeField !== 'length' && (
        <line
          x1={collarLeftX}
          y1={28}
          x2={collarLeftX}
          y2={hemY}
          stroke="#C8C2B8"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}
      {activeField !== 'sleeve' && (
        <line
          x1={shRightX}
          y1={shY}
          x2={cuffRightX}
          y2={cuffRightY}
          stroke="#C8C2B8"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}

      {/* ACTIVE FOREST GREEN GUIDE LINE (#166534) — ONLY the active field is highlighted! */}
      {(activeField === 'chest' || activeField === null) && (
        <g data-guide-active="chest">
          <line
            x1={pitLeftX}
            y1={chestLineY}
            x2={pitRightX}
            y2={chestLineY}
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx={pitLeftX} cy={chestLineY} r="4" fill="#166534" />
          <circle cx={pitRightX} cy={chestLineY} r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'shoulder' && (
        <g data-guide-active="shoulder">
          <line
            x1={shLeftX}
            y1={shY}
            x2={shRightX}
            y2={shY}
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx={shLeftX} cy={shY} r="4" fill="#166534" />
          <circle cx={shRightX} cy={shY} r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'length' && (
        <g data-guide-active="length">
          <line
            x1={collarLeftX}
            y1={28}
            x2={collarLeftX}
            y2={hemY}
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx={collarLeftX} cy={28} r="4" fill="#166534" />
          <circle cx={collarLeftX} cy={hemY} r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'sleeve' && (
        <g data-guide-active="sleeve">
          <line
            x1={shRightX}
            y1={shY}
            x2={cuffRightX}
            y2={cuffRightY}
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx={shRightX} cy={shY} r="4" fill="#166534" />
          <circle cx={cuffRightX} cy={cuffRightY} r="4" fill="#166534" />
        </g>
      )}
    </svg>
  );
};

const BodyGuideSvg: React.FC<{
  activeField: BodyGuideField | null;
  compact: boolean;
}> = ({ activeField, compact }) => {
  return (
    <svg
      viewBox="0 0 240 205"
      className={compact ? 'w-full max-w-[180px] h-auto' : 'w-full max-w-[230px] h-auto'}
      role="img"
      aria-label="Upper body measurement guide diagram"
    >
      {/* Minimalist Upper Body Silhouette */}
      <path
        d="M 104 20 L 104 34 Q 120 42 136 34 L 136 20 M 104 34 L 58 48 L 34 156 L 52 160 L 68 82 L 72 186 L 168 186 L 172 82 L 188 160 L 206 156 L 182 48 L 136 34"
        fill="#FFFFFF"
        stroke="#141413"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Belt Line Reference */}
      <line
        x1="71"
        y1="164"
        x2="169"
        y2="164"
        stroke="#C8C2B8"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />

      {/* ACTIVE FOREST GREEN GUIDE LINE (#166534) */}
      {(activeField === 'chest' || activeField === null) && (
        <g data-guide-active="chest">
          <path
            d="M 69 92 Q 120 102 171 92"
            fill="none"
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx="69" cy="92" r="4" fill="#166534" />
          <circle cx="171" cy="92" r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'shoulder' && (
        <g data-guide-active="shoulder">
          <line
            x1="58"
            y1="48"
            x2="182"
            y2="48"
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx="58" cy="48" r="4" fill="#166534" />
          <circle cx="182" cy="48" r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'arm' && (
        <g data-guide-active="arm">
          <line
            x1="182"
            y1="48"
            x2="198"
            y2="158"
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx="182" cy="48" r="4" fill="#166534" />
          <circle cx="198" cy="158" r="4" fill="#166534" />
        </g>
      )}

      {activeField === 'torso' && (
        <g data-guide-active="torso">
          <line
            x1="104"
            y1="34"
            x2="104"
            y2="164"
            stroke="#166534"
            strokeWidth="2.8"
          />
          <circle cx="104" cy="34" r="4" fill="#166534" />
          <circle cx="104" cy="164" r="4" fill="#166534" />
        </g>
      )}
    </svg>
  );
};
