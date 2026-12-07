import React, { useState } from 'react';
import {
  FitMode,
  FitPassport,
  GarmentFitAnalysis,
  GarmentSKU,
  MeasurementUnit,
  SizeLabel,
  WomenBodyProfile,
  WomenGarmentType,
} from '../types/fit';
import {
  BLUEPRINT_SWATCHES,
  BlueprintSwatchId,
  BlueprintViewAngle,
  DrapeBlueprint,
} from './DrapeBlueprint';
import { ArrowLeft } from 'lucide-react';

interface BlueCuttingMatStageProps {
  fitMode?: FitMode;
  passport: FitPassport;
  womenProfile?: WomenBodyProfile;
  womenGarmentType?: WomenGarmentType;
  garment: GarmentSKU;
  selectedSize: SizeLabel;
  onSelectSize: (size: SizeLabel) => void;
  analysis: GarmentFitAnalysis;
  unit: MeasurementUnit;
  isStandaloneScreen?: boolean;
  onBackToVerdict?: () => void;
}

const VIEW_ANGLE_TABS: { id: BlueprintViewAngle; label: string }[] = [
  { id: 'front', label: 'FRONT' },
  { id: 'side', label: 'SIDE' },
  { id: 'back', label: 'BACK' },
];

export const BlueCuttingMatStage: React.FC<BlueCuttingMatStageProps> = ({
  fitMode = 'mens',
  passport,
  womenProfile,
  womenGarmentType,
  garment,
  selectedSize,
  onSelectSize,
  analysis,
  unit,
  isStandaloneScreen = false,
  onBackToVerdict,
}) => {
  const [viewAngle, setViewAngle] = useState<BlueprintViewAngle>('front');
  const [swatchId, setSwatchId] = useState<BlueprintSwatchId>('chalk');

  const activeVerdict =
    analysis.verdicts_by_size[selectedSize] ?? analysis.recommended_verdict;

  // Generate ruler tick marks along top/bottom (44 ticks) and left/right (56 ticks)
  const horizontalTicks = Array.from({ length: 45 }, (_, i) => i);
  const verticalTicks = Array.from({ length: 57 }, (_, i) => i);

  return (
    <section
      aria-label="2D Tailor's Blueprint Cutting-Mat Inspection (Front, Side, Back)"
      className="relative rounded-[24px] bg-[#1565C0] border-[1.5px] border-[#141413] shadow-[4px_4px_0px_#141413] p-4 sm:p-5 overflow-hidden select-none"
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

      {/* TOP FLOATING 2-ROW TOOLBAR INSIDE THE #1565C0 BLUE CUTTING MAT */}
      <div className="relative z-10 mb-2.5 bg-[#0D47A1]/92 border border-white/30 rounded-2xl px-3 py-2 text-white space-y-2">
        {/* ROW 1: ← Verdict (mobile only) + Segmented Toggle FRONT | SIDE | BACK */}
        <div className="flex flex-wrap items-center justify-between gap-2">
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
            <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-white/80 font-bold hidden sm:inline">
              ORTHOGRAPHIC VIEW
            </span>
          </div>

          <div
            className="inline-flex rounded-full bg-[#093170] border border-white/35 p-0.5"
            role="group"
            aria-label="Switch 2D Blueprint orthographic angle"
            data-testid="blueprint-view-angle-toggle"
          >
            {VIEW_ANGLE_TABS.map((tab) => {
              const active = viewAngle === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewAngle(tab.id)}
                  data-testid={`blueprint-view-${tab.id}`}
                  className={`px-3 py-1 rounded-full text-[11px] font-mono-tabular font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    active
                      ? 'bg-[#F5C542] text-[#141413] shadow-xs'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ROW 2: Live XS–XXL Size Pills (with Best Pick indicator) + Compact Fabric Tint Swatches */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/20">
          {/* Size Pills */}
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Compare sizes on cutting mat"
          >
            {garment.sizes.map((sz) => {
              const isSelected = sz.size === selectedSize;
              const isBest =
                analysis.bestSize !== null && sz.size === analysis.bestSize;
              const isClosestFallback =
                analysis.bestSize === null &&
                sz.size === analysis.recommended_size;
              return (
                <button
                  key={sz.size}
                  type="button"
                  onClick={() => onSelectSize(sz.size)}
                  data-testid={`cutting-mat-size-${sz.size}`}
                  className={`relative px-2.5 py-1 rounded-lg text-[10.5px] font-mono-tabular font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                    isSelected
                      ? 'bg-[#F5C542] text-[#141413] border-[#141413] shadow-[1.5px_1.5px_0px_#141413]'
                      : isBest
                      ? 'bg-white/20 text-white border-[#F5C542]'
                      : isClosestFallback
                      ? 'bg-white/15 text-white border-dashed border-[#FF6B6B]'
                      : 'bg-white/10 text-white/85 border-white/25 hover:bg-white/20'
                  }`}
                >
                  <span>{sz.size}</span>
                  {isBest && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-[#166534]' : 'bg-[#F5C542]'
                      }`}
                      title="Best Pick"
                    />
                  )}
                  {isClosestFallback && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#FF6B6B]"
                      title={
                        analysis.recommended_verdict.closest_fallback_label ??
                        'Closest (Still Too Tight)'
                      }
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Fabric Tint Swatches: Chalk | Forest | Black | Espresso */}
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Garment fill swatch tint"
            data-testid="blueprint-swatch-selector"
          >
            {BLUEPRINT_SWATCHES.map((sw) => {
              const active = swatchId === sw.id;
              return (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setSwatchId(sw.id)}
                  data-testid={`blueprint-swatch-${sw.id}`}
                  title={`${sw.label} silhouette tint`}
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono-tabular font-bold border inline-flex items-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#141413] border-[#141413] shadow-2xs'
                      : 'bg-[#093170]/80 text-white/85 border-white/30 hover:border-white/60'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full border border-black/40 shrink-0"
                    style={{ backgroundColor: sw.dotHex }}
                  />
                  <span className="hidden sm:inline">{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* UNIFIED 2D TAILOR'S BLUEPRINT RENDERED STRAIGHT ON THE BLUE CUTTING MAT */}
      <div
        className="relative z-10 overflow-hidden"
        data-testid="cutting-mat-drafting-card"
      >
        <DrapeBlueprint
          viewAngle={viewAngle}
          swatchId={swatchId}
          fitMode={fitMode}
          passport={passport}
          womenProfile={womenProfile}
          womenGarmentType={womenGarmentType}
          garment={garment}
          verdict={activeVerdict}
          bestSize={analysis.bestSize}
          recommendedSize={analysis.recommended_size}
          unit={unit}
        />
      </div>
    </section>
  );
};
