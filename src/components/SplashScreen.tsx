import React, { useState } from 'react';
import { FitMode } from '../types/fit';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { KurtiTunicIcon } from './KurtiTunicIcon';

interface SplashScreenProps {
  onSelectModeAndContinue: (mode: FitMode) => void;
  onSkipWithSample: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onSelectModeAndContinue,
  onSkipWithSample,
}) => {
  const [showModeFork, setShowModeFork] = useState<boolean>(false);

  return (
    <div
      className="min-h-screen w-full bg-[#FBF9F5] text-[#141413] flex items-center justify-center sm:p-6 relative overflow-hidden"
      data-testid="splash-screen"
    >
      {/* Centered max-w-md column on desktop (with subtle card framing) and full-bleed on mobile */}
      <div className="relative w-full max-w-md min-h-screen sm:min-h-[660px] bg-[#FBF9F5] sm:border-[1.5px] sm:border-[#141413] sm:rounded-3xl sm:shadow-[6px_6px_0px_#141413] flex flex-col justify-between px-6 py-10 overflow-hidden">
        {/* Tiled diagonal line-art pattern of clothes (tees, shirts, dresses, trousers) darkened for crisp visibility */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.42]"
          aria-hidden="true"
          data-testid="splash-garment-pattern"
        >
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="diagonal-tailor-garments"
                width="180"
                height="92"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-28)"
              >
                {/* Diagonal ribbon band behind each row of garment icons (matching Frame 0) */}
                <rect
                  x="0"
                  y="14"
                  width="180"
                  height="52"
                  fill="rgba(20, 20, 19, 0.09)"
                />
                <line
                  x1="0"
                  y1="14"
                  x2="180"
                  y2="14"
                  stroke="rgba(20, 20, 19, 0.16)"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="66"
                  x2="180"
                  y2="66"
                  stroke="rgba(20, 20, 19, 0.16)"
                  strokeWidth="1"
                />

                {/* 1. Crewneck T-Shirt */}
                <g
                  transform="translate(8, 22) scale(0.74)"
                  fill="#FBF9F5"
                  fillOpacity="0.65"
                  stroke="#141413"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 4 C20 9, 28 9, 32 4 L46 11 L41 24 L35 20 L35 46 L13 46 L13 20 L7 24 L2 11 Z" />
                </g>

                {/* 2. Belted Dress */}
                <g
                  transform="translate(54, 20) scale(0.74)"
                  fill="#FBF9F5"
                  fillOpacity="0.65"
                  stroke="#141413"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 4 L28 4 L31 18 L40 46 L4 46 L13 18 Z" />
                  <line x1="13" y1="18" x2="31" y2="18" />
                </g>

                {/* 3. Pleated Skirt / Kurta Block */}
                <g
                  transform="translate(98, 22) scale(0.74)"
                  fill="#FBF9F5"
                  fillOpacity="0.65"
                  stroke="#141413"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 6 L32 6 L40 44 L4 44 Z" />
                  <line x1="12" y1="12" x2="32" y2="12" />
                  <line x1="22" y1="12" x2="22" y2="44" />
                </g>

                {/* 4. Tailor Trousers */}
                <g
                  transform="translate(140, 20) scale(0.74)"
                  fill="#FBF9F5"
                  fillOpacity="0.65"
                  stroke="#141413"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M8 4 L34 4 L38 46 L25 46 L21 20 L17 46 L4 46 Z" />
                  <line x1="8" y1="10" x2="34" y2="10" />
                </g>
              </pattern>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="url(#diagonal-tailor-garments)"
            />
          </svg>
        </div>

        {/* Focused center halo so the garment pattern stays distinctly visible around the canvas */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(251, 249, 245, 0.82) 0%, rgba(251, 249, 245, 0.45) 34%, rgba(251, 249, 245, 0) 68%)',
          }}
          aria-hidden="true"
        />

        {/* Top Spacer */}
        <div className="relative z-10 text-center">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FBF9F5]/90 border border-[#141413]/25 text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-[#141413]/80 font-semibold">
            TAILOR&apos;S DESK · FIT ENGINE
          </span>
        </div>

        {!showModeFork ? (
          /* STAGE 1: SPLASH HERO */
          <div className="relative z-10 my-auto py-8 text-center space-y-5">
            <div className="space-y-1.5">
              {/* Bold Serif DRAPE with crisp right baseline underscore */}
              <h1 className="font-serif-editorial text-6xl sm:text-[68px] font-bold tracking-tight text-[#141413] leading-none inline-flex items-baseline justify-center">
                <span>DRAPE</span>
                <span
                  className="inline-block w-6 h-[3px] bg-[#141413] ml-1 mb-1"
                  aria-hidden="true"
                />
              </h1>

              {/* Playful staggered hand-drawn style subtitle "Fit, in Minutes" in warm yellow with crisp ink outline */}
              <div className="pt-1 flex flex-col items-center leading-tight select-none">
                <span
                  className="font-serif-editorial italic font-bold text-2xl sm:text-[26px] text-[#F5C542] -ml-14 -rotate-3"
                  style={{
                    WebkitTextStroke: '1.25px #141413',
                    textShadow: '1.5px 1.5px 0px #141413',
                  }}
                >
                  Fit,
                </span>
                <span
                  className="font-serif-editorial italic font-bold text-2xl sm:text-[26px] text-[#F5C542] ml-6 -mt-1 -rotate-1"
                  style={{
                    WebkitTextStroke: '1.25px #141413',
                    textShadow: '1.5px 1.5px 0px #141413',
                  }}
                >
                  in Minutes
                </span>
              </div>
            </div>

            {/* Crisp 1-line 3-step micro-strip: 1. Passport → 2. Chart → 3. Fit */}
            <div
              data-testid="splash-three-step-strip"
              className="mx-auto inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full border-[1.5px] border-[#141413] bg-[#FBF9F5] shadow-[2px_2px_0px_#141413] text-[11px] font-mono-tabular font-semibold text-[#141413] whitespace-nowrap"
            >
              <span>1. Passport</span>
              <span className="text-[#C84B31]" aria-hidden="true">
                →
              </span>
              <span>2. Chart</span>
              <span className="text-[#C84B31]" aria-hidden="true">
                →
              </span>
              <span>3. Fit</span>
            </div>

            {/* Compact Yellow Pill CTA: Get Started */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowModeFork(true)}
                data-testid="splash-get-started-cta"
                className="px-10 py-2.5 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] font-serif-editorial font-bold text-base tracking-tight shadow-[2.5px_2.5px_0px_#141413] hover:translate-y-[-1px] active:translate-y-[1px] transition-all cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        ) : (
          /* STAGE 2: SINGLE-FOCUS MODE SELECTOR CARD ON #FBF9F5 PAPER */
          <div
            className="relative z-10 my-auto py-4"
            data-testid="splash-mode-selector-card"
          >
            <div className="bg-[#FBF9F5] border-[1.5px] border-[#141413] rounded-3xl p-5 shadow-[5px_5px_0px_#141413] space-y-4">
              <div className="flex items-center justify-between border-b-[1.5px] border-[#141413]/20 pb-2.5">
                <button
                  type="button"
                  onClick={() => setShowModeFork(false)}
                  aria-label="Back to splash intro"
                  className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-[#141413]/75 hover:text-[#141413] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#C84B31] font-bold">
                  STEP 01 · CHOOSE SILHOUETTE
                </span>
              </div>

              <div className="text-center space-y-1">
                <h2 className="font-serif-editorial text-2xl font-bold text-[#141413]">
                  Select your Fit Mode
                </h2>
                <p className="text-xs text-[#141413]/75">
                  Each mode uses dedicated tailoring ease &amp; cut rules. You
                  can switch anytime on your Passport.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {/* Card 1: Men's / Unisex — T-Shirts & Shirts */}
                <button
                  type="button"
                  onClick={() => onSelectModeAndContinue('mens')}
                  data-testid="mode-card-mens"
                  className="group w-full p-4 rounded-2xl border-[1.5px] border-[#141413] bg-white hover:bg-[#F5C542] text-left flex items-center justify-between gap-3.5 shadow-[3px_3px_0px_#141413] hover:translate-y-[-1px] active:translate-y-[1px] transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] flex items-center justify-center shrink-0">
                      <svg
                        viewBox="0 0 48 48"
                        className="w-7 h-7 text-[#141413]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M16 8 C20 13, 28 13, 32 8 L43 14 L39 24 L33 20 L33 41 L15 41 L15 20 L9 24 L5 14 Z" />
                      </svg>
                    </div>
                    <div>
                      <span className="block font-serif-editorial text-lg font-bold text-[#141413]">
                        Men&apos;s / Unisex
                      </span>
                      <span className="block text-xs text-[#141413]/75 font-medium italic">
                        T-Shirts &amp; Shirts
                      </span>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full border-[1.5px] border-[#141413] bg-[#FBF9F5] group-hover:bg-[#141413] group-hover:text-[#FBF9F5] flex items-center justify-center shrink-0 transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>

                {/* Card 2: Women's — Tops, Straight & A-Line Kurtis */}
                <button
                  type="button"
                  onClick={() => onSelectModeAndContinue('womens')}
                  data-testid="mode-card-womens"
                  className="group w-full p-4 rounded-2xl border-[1.5px] border-[#141413] bg-white hover:bg-[#F5C542] text-left flex items-center justify-between gap-3.5 shadow-[3px_3px_0px_#141413] hover:translate-y-[-1px] active:translate-y-[1px] transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl border-[1.5px] border-[#141413] bg-[#FBF9F5] flex items-center justify-center shrink-0">
                      <KurtiTunicIcon
                        className="w-7 h-7 text-[#141413]"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div>
                      <span className="block font-serif-editorial text-lg font-bold text-[#141413]">
                        Women&apos;s
                      </span>
                      <span className="block text-xs text-[#141413]/75 font-medium italic">
                        Tops, Straight &amp; A-Line Kurtis
                      </span>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full border-[1.5px] border-[#141413] bg-[#FBF9F5] group-hover:bg-[#141413] group-hover:text-[#FBF9F5] flex items-center justify-center shrink-0 transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Subtle Skip Link */}
        <div className="relative z-10 text-center">
          <button
            type="button"
            onClick={onSkipWithSample}
            data-testid="splash-skip-sample-link"
            className="inline-block rounded-full bg-[#FBF9F5]/90 px-3 py-1 text-xs font-semibold text-[#141413]/85 hover:text-[#141413] underline underline-offset-4 transition-colors cursor-pointer"
          >
            Skip &amp; explore with sample body
          </button>
        </div>
      </div>
    </div>
  );
};

