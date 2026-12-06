import React from 'react';
import {
  ClothDesignLook,
  FitPassport,
  GarmentFitAnalysis,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
} from '../types/fit';
import { DrapeBlueprint } from './DrapeBlueprint';
import { Drape3DViewer } from './Drape3DViewer';
import { ArrowLeft } from 'lucide-react';

interface BlueCuttingMatStageProps {
  mode: '2d' | '3d';
  onChangeMode: (nextMode: '2d' | '3d') => void;
  passport: FitPassport;
  garment: GarmentSKU;
  selectedSize: SizeLabel;
  onSelectSize: (size: SizeLabel) => void;
  analysis: GarmentFitAnalysis;
  unit: MeasurementUnit;
  clothLook: ClothDesignLook;
  onChangeClothLook: (look: ClothDesignLook) => void;
  isStandaloneScreen?: boolean;
  onBackToVerdict?: () => void;
}

export const BlueCuttingMatStage: React.FC<BlueCuttingMatStageProps> = ({
  mode,
  onChangeMode,
  passport,
  garment,
  selectedSize,
  onSelectSize,
  analysis,
  unit,
  clothLook,
  onChangeClothLook,
  isStandaloneScreen = false,
  onBackToVerdict,
}) => {
  const activeVerdict =
    analysis.verdicts_by_size[selectedSize] ?? analysis.recommended_verdict;

  // Generate ruler tick marks along top/bottom (44 ticks) and left/right (56 ticks)
  const horizontalTicks = Array.from({ length: 45 }, (_, i) => i);
  const verticalTicks = Array.from({ length: 57 }, (_, i) => i);

  return (
    <section
      aria-label={
        mode === '2d'
          ? '2D Blueprint Cutting-Mat Inspection'
          : '3D Fit Model Cutting-Mat Inspection'
      }
      className="relative rounded-[24px] bg-[#1565C0] border-[1.5px] border-[#141413] shadow-[4px_4px_0px_#141413] p-5 sm:p-6 overflow-hidden select-none"
      data-testid="blue-cutting-mat-stage"
    >
      {/* CUTTING-MAT SELF-HEALING GRID LINES */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.48) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.48) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      {/* TOP EDGE WHITE RULER TICKS */}
      <svg
        viewBox="0 0 440 16"
        preserveAspectRatio="none"
        className="absolute top-0 left-4 right-4 w-[calc(100%-2rem)] h-3.5 pointer-events-none text-white/85"
        aria-hidden="true"
      >
        {horizontalTicks.map((t) => {
          const x = t * 10;
          const isMajor = t % 5 === 0;
          const isMid = t % 5 === 2 || t % 5 === 3;
          const h = isMajor ? 11 : isMid ? 7.5 : 5;
          return (
            <line
              key={`top-${t}`}
              x1={x}
              y1={0}
              x2={x}
              y2={h}
              stroke="currentColor"
              strokeWidth={isMajor ? '1.4' : '1'}
            />
          );
        })}
      </svg>

      {/* BOTTOM EDGE WHITE RULER TICKS */}
      <svg
        viewBox="0 0 440 16"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-4 right-4 w-[calc(100%-2rem)] h-3.5 pointer-events-none text-white/85"
        aria-hidden="true"
      >
        {horizontalTicks.map((t) => {
          const x = t * 10;
          const isMajor = t % 5 === 0;
          const isMid = t % 5 === 2 || t % 5 === 3;
          const h = isMajor ? 11 : isMid ? 7.5 : 5;
          return (
            <line
              key={`bot-${t}`}
              x1={x}
              y1={16}
              x2={x}
              y2={16 - h}
              stroke="currentColor"
              strokeWidth={isMajor ? '1.4' : '1'}
            />
          );
        })}
      </svg>

      {/* LEFT EDGE WHITE RULER TICKS */}
      <svg
        viewBox="0 0 16 560"
        preserveAspectRatio="none"
        className="absolute top-4 bottom-4 left-0 w-3.5 h-[calc(100%-2rem)] pointer-events-none text-white/85"
        aria-hidden="true"
      >
        {verticalTicks.map((t) => {
          const y = t * 10;
          const isMajor = t % 5 === 0;
          const isMid = t % 5 === 2 || t % 5 === 3;
          const w = isMajor ? 11 : isMid ? 7.5 : 5;
          return (
            <line
              key={`left-${t}`}
              x1={0}
              y1={y}
              x2={w}
              y2={y}
              stroke="currentColor"
              strokeWidth={isMajor ? '1.4' : '1'}
            />
          );
        })}
      </svg>

      {/* RIGHT EDGE WHITE RULER TICKS */}
      <svg
        viewBox="0 0 16 560"
        preserveAspectRatio="none"
        className="absolute top-4 bottom-4 right-0 w-3.5 h-[calc(100%-2rem)] pointer-events-none text-white/85"
        aria-hidden="true"
      >
        {verticalTicks.map((t) => {
          const y = t * 10;
          const isMajor = t % 5 === 0;
          const isMid = t % 5 === 2 || t % 5 === 3;
          const w = isMajor ? 11 : isMid ? 7.5 : 5;
          return (
            <line
              key={`right-${t}`}
              x1={16}
              y1={y}
              x2={16 - w}
              y2={y}
              stroke="currentColor"
              strokeWidth={isMajor ? '1.4' : '1'}
            />
          );
        })}
      </svg>

      {/* COMPACT FLOATING TOOLBAR AT THE TOP OF THE BLUE CUTTING MAT */}
      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2 bg-[#0D47A1]/90 border border-white/30 rounded-2xl px-2.5 py-2 text-white">
        <div className="flex items-center gap-2">
          {isStandaloneScreen && onBackToVerdict && (
            <button
              type="button"
              onClick={onBackToVerdict}
              data-testid="cutting-mat-back-verdict-btn"
              className="px-2.5 py-1 rounded-full bg-[#F5C542] text-[#141413] border border-[#141413] text-[11px] font-bold inline-flex items-center gap-1 shadow-[1.5px_1.5px_0px_#141413] cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" strokeWidth={2.5} />
              <span>Verdict</span>
            </button>
          )}

          {/* Segmented 2D | 3D Toggle */}
          <div
            className="inline-flex rounded-full bg-[#093170] border border-white/35 p-0.5"
            role="group"
            aria-label="Switch between 2D Blueprint and 3D Fit Model"
          >
            <button
              type="button"
              onClick={() => onChangeMode('2d')}
              data-testid="cutting-mat-mode-2d"
              className={`px-3 py-1 rounded-full text-[11px] font-mono-tabular font-bold uppercase tracking-wider transition-all cursor-pointer ${
                mode === '2d'
                  ? 'bg-[#F5C542] text-[#141413] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              2D Blueprint
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('3d')}
              data-testid="cutting-mat-mode-3d"
              className={`px-3 py-1 rounded-full text-[11px] font-mono-tabular font-bold uppercase tracking-wider transition-all cursor-pointer ${
                mode === '3d'
                  ? 'bg-[#F5C542] text-[#141413] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              3D Model
            </button>
          </div>
        </div>

        {/* Live XS–XXL Size Pills right on the cutting mat */}
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="Compare sizes on cutting mat"
        >
          {garment.sizes.map((sz) => {
            const isSelected = sz.size === selectedSize;
            const isRec = sz.size === analysis.recommended_size;
            return (
              <button
                key={sz.size}
                type="button"
                onClick={() => onSelectSize(sz.size)}
                data-testid={`cutting-mat-size-${sz.size}`}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono-tabular font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#F5C542] text-[#141413] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                    : isRec
                    ? 'bg-white/20 text-white border-[#F5C542]'
                    : 'bg-white/10 text-white/85 border-white/25 hover:bg-white/20'
                }`}
              >
                {sz.size}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2D BLUEPRINT & 3D MODEL RENDERED STRAIGHT ON THE BLUE CUTTING-MAT BACKGROUND */}
      <div
        className="relative z-10 overflow-hidden"
        data-testid="cutting-mat-drafting-card"
      >
        {mode === '2d' ? (
          <DrapeBlueprint
            passport={passport}
            garment={garment}
            verdict={activeVerdict}
            recommendedSize={analysis.recommended_size}
            unit={unit}
          />
        ) : (
          <Drape3DViewer
            passport={passport}
            garment={garment}
            verdict={activeVerdict}
            recommendedSize={analysis.recommended_size}
            clothLook={clothLook}
            onChangeClothLook={onChangeClothLook}
          />
        )}
      </div>
    </section>
  );
};
