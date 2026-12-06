import React from 'react';
import {
  DrapeScreen,
  FitPassport,
  MeasurementUnit,
} from '../types/fit';

interface TailorHeaderProps {
  unit: MeasurementUnit;
  onToggleUnit: (unit: MeasurementUnit) => void;
  passport: FitPassport;
  isCalibrated: boolean;
  onNavigate: (screen: DrapeScreen) => void;
}

export const TailorHeader: React.FC<TailorHeaderProps> = ({
  unit,
  onToggleUnit,
  passport,
  isCalibrated,
  onNavigate,
}) => {
  const isTier2 = isCalibrated && passport.tier >= 2;
  const statusLabel = !isCalibrated
    ? 'Sample'
    : isTier2
    ? 'Tier 2 ✓'
    : 'Tier 1';

  return (
    <header
      className="sticky top-0 z-30 h-13 bg-[#FBF9F5]/95 backdrop-blur-xs border-b-[1.5px] border-[#141413] px-4"
      data-testid="tailor-global-header"
    >
      <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-3">
        {/* Left: DRAPE serif logo -> clicks to 'scan' */}
        <button
          type="button"
          onClick={() => onNavigate('scan')}
          aria-label="DRAPE Home - Scan Size Chart"
          className="font-serif-editorial text-2xl font-bold tracking-tight text-[#141413] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          DRAPE
        </button>

        {/* Right: compact CM | IN toggle + small status chip (Sample / Tier 1 / Tier 2 ✓) */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center border-[1.5px] border-[#141413] rounded-full bg-white p-0.5"
            role="group"
            aria-label="Measurement unit toggle"
          >
            <button
              type="button"
              onClick={() => onToggleUnit('cm')}
              className={`px-2.5 py-1 text-[11px] font-mono-tabular font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unit === 'cm'
                  ? 'bg-[#141413] text-[#FBF9F5]'
                  : 'text-[#141413]/70 hover:text-[#141413]'
              }`}
            >
              CM
            </button>
            <button
              type="button"
              onClick={() => onToggleUnit('in')}
              className={`px-2.5 py-1 text-[11px] font-mono-tabular font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unit === 'in'
                  ? 'bg-[#141413] text-[#FBF9F5]'
                  : 'text-[#141413]/70 hover:text-[#141413]'
              }`}
            >
              IN
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('passport')}
            data-testid="header-passport-status-chip"
            className={`px-3 py-1 text-xs font-mono-tabular font-semibold border-[1.5px] border-[#141413] rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isTier2
                ? 'bg-[#ECFDF3] text-[#166534]'
                : 'bg-[#FEF3C7] text-[#141413]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isTier2 ? 'bg-[#166534]' : 'bg-[#D97706]'
              }`}
              aria-hidden="true"
            />
            <span>{statusLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

interface TailorBottomNavProps {
  currentScreen: DrapeScreen;
  hasActiveVerdict: boolean;
  isTier2Calibrated: boolean;
  historyCount: number;
  onNavigate: (screen: DrapeScreen) => void;
}

export const TailorBottomNav: React.FC<TailorBottomNavProps> = ({
  currentScreen,
  hasActiveVerdict,
  isTier2Calibrated,
  historyCount,
  onNavigate,
}) => {
  const isCheckActive =
    currentScreen === 'scan' || currentScreen === 'verdict';
  const isPassportActive = currentScreen === 'passport';
  const isClosetActive = currentScreen === 'history';

  return (
    <nav
      aria-label="Primary Tailor Desk Navigation"
      data-testid="tailor-bottom-nav"
      className="fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#FBF9F5]/95 backdrop-blur-xs border-t-[1.5px] border-[#141413]"
    >
      <div className="max-w-md mx-auto h-full grid grid-cols-3 divide-x-[1.5px] divide-[#141413]">
        {/* Tab a: Home icon ("Check") -> 'scan' (or 'verdict' if an active chart is loaded) */}
        <button
          type="button"
          onClick={() =>
            onNavigate(hasActiveVerdict ? 'verdict' : 'scan')
          }
          data-testid="nav-tab-check"
          aria-label="Check"
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
            isCheckActive
              ? 'bg-[#F5C542]/25 text-[#141413] font-bold'
              : 'text-[#141413]/70 hover:text-[#141413] hover:bg-black/5 font-medium'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill={isCheckActive ? '#141413' : 'none'}
              stroke="#141413"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z" />
            </svg>
          </div>
          <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">
            Check
          </span>
        </button>

        {/* Tab b: Passport booklet with globe emblem icon ("Passport") -> 'passport' */}
        <button
          type="button"
          onClick={() => onNavigate('passport')}
          data-testid="nav-tab-passport"
          aria-label="Passport"
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
            isPassportActive
              ? 'bg-[#F5C542]/25 text-[#141413] font-bold'
              : 'text-[#141413]/70 hover:text-[#141413] hover:bg-black/5 font-medium'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#141413"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 4a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V4z" />
              <circle cx="12.5" cy="10" r="3.5" />
              <path d="M9 10h7" />
              <path d="M12.5 6.5a5.5 5.5 0 0 1 0 7" />
              <line x1="9.5" y1="16.5" x2="15.5" y2="16.5" />
            </svg>
            <span
              data-testid="nav-passport-status-dot"
              className={`absolute -top-0.5 -right-2 w-2 h-2 rounded-full border border-[#141413] ${
                isTier2Calibrated ? 'bg-[#166534]' : 'bg-[#F59E0B]'
              }`}
              title={
                isTier2Calibrated
                  ? 'Tier 2 Calibrated'
                  : 'Tier 1 / Sample Profile'
              }
            />
          </div>
          <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">
            Passport
          </span>
        </button>

        {/* Tab c: Hanger icon ("Closet") -> 'history' (with subtle item count badge) */}
        <button
          type="button"
          onClick={() => onNavigate('history')}
          data-testid="nav-tab-closet"
          aria-label="Closet"
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
            isClosetActive
              ? 'bg-[#F5C542]/25 text-[#141413] font-bold'
              : 'text-[#141413]/70 hover:text-[#141413] hover:bg-black/5 font-medium'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#141413"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 7a2 2 0 1 0-2-2" />
              <path d="M12 7v2L3.5 15.2A1.5 1.5 0 0 0 4.4 18h15.2a1.5 1.5 0 0 0 .9-2.8L12 9" />
            </svg>
            {historyCount > 0 && (
              <span
                data-testid="nav-closet-count-badge"
                className="
                  absolute -top-1.5 -right-3.5 min-w-[16px] h-[16px] px-1
                  rounded-full bg-[#F5C542] border border-[#141413]
                  text-[9px] font-mono-tabular font-bold text-[#141413]
                  flex items-center justify-center leading-none
                "
              >
                {historyCount}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">
            Closet
          </span>
        </button>
      </div>
    </nav>
  );
};
