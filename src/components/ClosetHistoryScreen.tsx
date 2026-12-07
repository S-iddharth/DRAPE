import React, { useState } from 'react';
import {
  DrapeHistoryItem,
  FitPassport,
  MeasurementUnit,
  WomenBodyProfile,
} from '../types/fit';
import { recalculateHistoryItemForPassport } from '../engine/historyStorage';
import { KurtiTunicIcon } from './KurtiTunicIcon';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';

interface ClosetHistoryScreenProps {
  history: DrapeHistoryItem[];
  passport: FitPassport;
  womenProfile: WomenBodyProfile;
  unit: MeasurementUnit;
  onSelectHistoryItem: (item: DrapeHistoryItem) => void;
  onRenameHistoryItem: (id: string, nextTitle: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onStartNewCheck: () => void;
}

export const ClosetHistoryScreen: React.FC<ClosetHistoryScreenProps> = ({
  history,
  passport,
  womenProfile,
  unit,
  onSelectHistoryItem,
  onRenameHistoryItem,
  onDeleteHistoryItem,
  onStartNewCheck,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState<string>('');

  const handleStartRename = (
    e: React.MouseEvent,
    item: DrapeHistoryItem
  ) => {
    e.stopPropagation();
    setEditingId(item.id);
    setDraftTitle(item.title);
  };

  const handleCommitRename = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (draftTitle.trim()) {
      onRenameHistoryItem(id, draftTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div
      className="w-full max-w-md mx-auto px-4 pt-4 pb-24"
      data-testid="closet-history-screen"
    >
      {/* CRAFTED WOODEN ALMIRAH / WARDROBE CABINET HOUSING THE RULED HISTORY SHELVES */}
      <div
        className="relative animate-tailor-page-open"
        data-testid="wooden-almirah-cabinet"
      >
        {/* 1. SCULPTED WOODEN ALMIRAH CROWN CORNICE (Top Molding) */}
        <div
          className="mx-1 h-4 rounded-t-2xl border-t-[2px] border-x-[2px] border-[#141413] relative overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, #7A4B2A 0%, #5C351B 55%, #432511 100%)',
          }}
          aria-hidden="true"
        >
          <div className="absolute inset-x-3 top-1.5 h-[1.5px] bg-[#A36B43]/55 rounded-full" />
        </div>

        {/* 2. MAIN WOODEN ALMIRAH BODY (Teak Wood Outer Frame + Brass Hinges + Inner History Compartments) */}
        <div
          className="relative rounded-b-2xl rounded-t-sm border-[2px] border-[#141413] p-3 sm:p-3.5 shadow-[6px_6px_0px_#141413]"
          style={{
            background:
              'linear-gradient(90deg, #4D2B15 0%, #683E21 6%, #5A341B 50%, #683E21 94%, #4D2B15 100%)',
          }}
        >
          {/* Subtle vertical wood grain texture overlay on the wooden almirah frame */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20 rounded-2xl"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(20, 12, 6, 0.35) 0px, rgba(20, 12, 6, 0.35) 1px, transparent 1px, transparent 7px)',
            }}
            aria-hidden="true"
          />

          {/* Left & Right Antique Brass Barrel Hinges Mounted on Almirah Frame */}
          <div
            className="absolute left-0.5 top-16 w-2 h-7 rounded-sm border border-[#141413] bg-gradient-to-r from-[#D4A034] via-[#F5C542] to-[#9E711B] shadow-2xs z-20"
            aria-hidden="true"
          />
          <div
            className="absolute left-0.5 bottom-20 w-2 h-7 rounded-sm border border-[#141413] bg-gradient-to-r from-[#D4A034] via-[#F5C542] to-[#9E711B] shadow-2xs z-20"
            aria-hidden="true"
          />
          <div
            className="absolute right-0.5 top-16 w-2 h-7 rounded-sm border border-[#141413] bg-gradient-to-r from-[#9E711B] via-[#F5C542] to-[#D4A034] shadow-2xs z-20"
            aria-hidden="true"
          />
          <div
            className="absolute right-0.5 bottom-20 w-2 h-7 rounded-sm border border-[#141413] bg-gradient-to-r from-[#9E711B] via-[#F5C542] to-[#D4A034] shadow-2xs z-20"
            aria-hidden="true"
          />

          {/* Top Brass Nameplate Mounted on Almirah Header Rail */}
          <div className="relative z-10 mb-2.5 flex items-center justify-between px-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[#141413] bg-gradient-to-b from-[#F7D56E] to-[#D9A432] text-[#141413] shadow-[1.5px_1.5px_0px_#141413]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#432511]" />
              <span className="text-[9.5px] font-mono-tabular font-bold uppercase tracking-[0.2em]">
                TEAK ALMIRAH · CLOSET
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#432511]" />
            </div>

            <button
              type="button"
              onClick={onStartNewCheck}
              data-testid="almirah-add-cloth-btn"
              className="px-2.5 py-0.5 rounded-full bg-[#F5C542] text-[#141413] border border-[#141413] text-[10.5px] font-bold inline-flex items-center gap-1 shadow-[1.5px_1.5px_0px_#141413] hover:translate-y-[-0.5px] transition-all cursor-pointer"
            >
              <Plus className="w-3 h-3" strokeWidth={2.5} />
              <span>Add Cloth</span>
            </button>
          </div>

          {/* INNER CEDAR-LINED ALMIRAH COMPARTMENT + RULED HISTORY LEDGER (Frame 4) */}
          <div className="relative z-10 rounded-xl border-[2px] border-[#141413] bg-[#FBF9F5] overflow-hidden shadow-inner">
            {/* UPPER ALMIRAH HANGING BAY WITH BRASS WARDROBE ROD & HANGING GARMENTS */}
            <div
              className="relative h-20 border-b-[2px] border-[#141413] overflow-hidden flex flex-col justify-between"
              style={{
                background:
                  'linear-gradient(180deg, #DFCFB8 0%, #EDE2D0 55%, #E2D3BD 100%)',
              }}
              aria-hidden="true"
            >
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent 0px, transparent 36px, rgba(92, 53, 27, 0.35) 36px, rgba(92, 53, 27, 0.35) 37.5px)',
                }}
              />

              {/* Left & Right Brass Rod Wall Sockets */}
              <div className="relative z-10 mt-3.5 flex items-center">
                <div className="w-2.5 h-4 bg-[#8A5A2B] border-r border-y border-[#141413] rounded-r-xs" />
                <div
                  className="flex-1 h-2 border-y border-[#141413]"
                  style={{
                    background:
                      'linear-gradient(180deg, #FCE488 0%, #D49B2A 55%, #7C5410 100%)',
                  }}
                />
                <div className="w-2.5 h-4 bg-[#8A5A2B] border-l border-y border-[#141413] rounded-l-xs" />
              </div>

              {/* Mini Wooden Hangers & Garment Shoulders Suspended from Brass Rod */}
              <div className="relative z-10 flex items-end justify-center gap-3 px-6 -mt-2 pb-1">
                {(history.length > 0
                  ? history.slice(0, 5)
                  : [{ id: 'empty', garmentType: 'tshirt' as const }]
                ).map((hItem, idx) => {
                  const swatchTints = [
                    '#2F4234',
                    '#1C1C1B',
                    '#6E4730',
                    '#3B526B',
                    '#7C3F2C',
                  ];
                  const clothColor =
                    history.length === 0
                      ? 'transparent'
                      : swatchTints[idx % swatchTints.length];
                  return (
                    <div
                      key={hItem.id}
                      className="flex flex-col items-center"
                    >
                      <svg
                        viewBox="0 0 44 34"
                        className="w-11 h-8 overflow-visible"
                      >
                        <path
                          d="M22 0 C22 -4, 26 -4, 25 -1 C24 1, 22 2, 22 4"
                          fill="none"
                          stroke="#141413"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M6 13 L22 4 L38 13 Z"
                          fill="#8D552E"
                          stroke="#141413"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                        {history.length > 0 && (
                          <path
                            d="M4 13 L15 8 C19 11, 25 11, 29 8 L40 13 L42 33 L2 33 Z"
                            fill={clothColor}
                            stroke="#141413"
                            strokeWidth="1.4"
                          />
                        )}
                      </svg>
                    </div>
                  );
                })}
              </div>

              {/* Wooden Shelf Divider Lip Between Hanging Bay & Ruled History Ledger */}
              <div
                className="h-2 w-full border-t border-[#141413]"
                style={{
                  background:
                    'linear-gradient(180deg, #7A4B2A 0%, #522E16 100%)',
                }}
              />
            </div>

            {/* FRAME 4 RULED HISTORY HEADER BAR */}
            <div className="px-5 pt-3.5 pb-2.5 border-b-[1.5px] border-[#141413] bg-[#FBF9F5] flex items-baseline justify-between">
              <div className="flex items-center gap-2">
                <h1 className="font-serif-editorial text-xl sm:text-2xl font-bold tracking-tight text-[#141413] uppercase">
                  HISTORY
                </h1>
                <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-[#7A4B2A] font-bold">
                  · ALMIRAH SHELVES
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular font-semibold text-[#141413]/70">
                {history.length} / 20 saved
              </span>
            </div>

            {/* EMPTY STATE VS RULED ALMIRAH SHELF ROWS (Frame 4) */}
            {history.length === 0 ? (
              <div
                className="py-11 px-5 text-center space-y-4 bg-[#FBF9F5]"
                data-testid="closet-empty-state"
              >
                <div className="w-16 h-16 mx-auto rounded-full bg-[#EDE4D5] border-[1.5px] border-[#141413] flex items-center justify-center shadow-[2px_2px_0px_#5C351B]">
                  <svg
                    className="w-8 h-8 text-[#5C351B]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 7a2 2 0 1 0-2-2" />
                    <path d="M12 7v2L3.5 15.2A1.5 1.5 0 0 0 4.4 18h15.2a1.5 1.5 0 0 0 .9-2.8L12 9" />
                  </svg>
                </div>

                <div className="space-y-1">
                  <h2 className="font-serif-editorial text-lg font-bold text-[#141413]">
                    Your Almirah shelves are empty
                  </h2>
                  <p className="text-xs text-[#141413]/70 max-w-xs mx-auto leading-relaxed">
                    Every size chart you check is automatically folded onto a
                    ruled shelf here so you can re-verify against your Fit
                    Passport anytime.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onStartNewCheck}
                  data-testid="empty-closet-cta"
                  className="px-7 py-2.5 rounded-full bg-[#F5C542] text-[#141413] border-[1.5px] border-[#141413] font-serif-editorial font-bold text-xs tracking-wide shadow-[2.5px_2.5px_0px_#141413] hover:translate-y-[-1px] transition-all cursor-pointer"
                >
                  Check Your First Garment
                </button>
              </div>
            ) : (
              <div
                className="divide-y-[1.5px] divide-[#141413] bg-[#FBF9F5]"
                data-testid="closet-history-list"
              >
                {history.map((item, index) => {
                  const { freshRecommendedSize } =
                    recalculateHistoryItemForPassport(
                      item,
                      passport,
                      unit,
                      womenProfile
                    );
                  const formattedDate = formatShortDate(item.timestamp);
                  const isEditing = editingId === item.id;
                  const isWomenItem = item.fitMode === 'womens';
                  const displayedStyle = isWomenItem
                    ? item.womenFitStyle ?? 'regular'
                    : item.fitStyle;

                  return (
                    <div
                      key={item.id}
                      data-testid={`history-row-${item.id}`}
                      className="relative px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3.5 hover:bg-[#F4EFE4] transition-colors group"
                    >
                      <div
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#6E4427]/35 pointer-events-none"
                        aria-hidden="true"
                      />

                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-full bg-[#DDD7CA] border-[1.5px] border-[#141413]/40 flex items-center justify-center shrink-0">
                            {renderHistoryGarmentIcon(item)}
                          </div>

                          <form
                            onSubmit={(e) => handleCommitRename(e, item.id)}
                            className="flex-1 flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              aria-label="Edit garment title"
                              autoFocus
                              className="w-full border-[1.5px] border-[#141413] rounded-lg px-2.5 py-1 text-xs font-bold text-[#141413] bg-white"
                            />
                            <button
                              type="submit"
                              aria-label="Save garment title"
                              className="p-1.5 rounded-lg bg-[#F5C542] border border-[#141413] text-[#141413] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel rename"
                              onClick={() => setEditingId(null)}
                              className="p-1.5 rounded-lg bg-white border border-[#141413] text-[#141413] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        </div>
                      ) : (
                        <>
                          {/* Left Circular Garment Thumbnail + Center Title & Verdict Pill */}
                          <button
                            type="button"
                            onClick={() => onSelectHistoryItem(item)}
                            className="flex-1 flex items-center gap-3.5 min-w-0 text-left cursor-pointer"
                          >
                            <div
                              data-testid={`history-icon-${item.id}`}
                              className="relative w-12 h-12 rounded-full bg-[#DDD7CA] border-[1.5px] border-[#141413]/45 flex items-center justify-center shrink-0 group-hover:bg-[#F5C542] group-hover:border-[#141413] transition-colors shadow-2xs"
                            >
                              {renderHistoryGarmentIcon(item)}
                              <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#5C351B] text-[#FBF9F5] border border-[#141413] text-[8px] font-mono-tabular font-bold flex items-center justify-center">
                                {index + 1}
                              </span>
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <span className="block font-serif-editorial text-sm font-bold text-[#141413] uppercase tracking-wide truncate">
                                {item.title}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F5C542]/70 border border-[#141413] text-[10px] font-mono-tabular font-bold text-[#141413] capitalize">
                                  Size {freshRecommendedSize} · {displayedStyle}
                                </span>
                                <span className="text-[11px] font-mono-tabular text-[#141413]/65">
                                  {isWomenItem ? "Women's · " : ''}
                                  {formattedDate}
                                </span>
                              </div>
                            </div>
                          </button>

                          {/* Right Subtle Rename & Delete Controls */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleStartRename(e, item)}
                              aria-label={`Rename ${item.title}`}
                              className="p-2 rounded-lg text-[#141413]/65 hover:text-[#141413] hover:bg-black/5 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHistoryItem(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="p-2 rounded-lg text-[#141413]/65 hover:text-[#C84B31] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Wooden Almirah Lock Rail & Brass Keyhole Escutcheon */}
          <div
            className="relative z-10 mt-2.5 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="px-3 py-0.5 rounded-full border border-[#141413] bg-gradient-to-b from-[#F5C542] to-[#B78428] flex items-center gap-1.5 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#141413]" />
              <span className="text-[8px] font-mono-tabular font-bold uppercase tracking-[0.2em] text-[#141413]">
                ALMIRAH LOCK · ON-DEVICE
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#141413]" />
            </div>
          </div>
        </div>

        {/* 3. WOODEN ALMIRAH CARVED FEET AT BOTTOM CORNERS */}
        <div
          className="flex items-center justify-between px-6 -mt-0.5"
          aria-hidden="true"
        >
          <div className="w-8 h-2.5 rounded-b-lg bg-[#432511] border-x-[2px] border-b-[2px] border-[#141413]" />
          <div className="w-8 h-2.5 rounded-b-lg bg-[#432511] border-x-[2px] border-b-[2px] border-[#141413]" />
        </div>
      </div>
    </div>
  );
};

function renderHistoryGarmentIcon(item: DrapeHistoryItem) {
  if (item.fitMode === 'womens') {
    return (
      <KurtiTunicIcon className="w-5 h-5 text-[#141413]" strokeWidth={1.5} />
    );
  }

  if (item.garmentType === 'shirt') {
    return (
      <svg
        className="w-5 h-5 text-[#141413]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 3L12 7L16 3L21 6L22 16L18 17L17 9V21H7V9L6 17L2 16L3 6L8 3Z" />
        <line x1="12" y1="7" x2="12" y2="21" />
      </svg>
    );
  }
  return (
    <svg
      className="w-5 h-5 text-[#141413]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 4C9.5 6 14.5 6 16 4L21 7L19 12L16 10V20H8V10L5 12L3 7L8 4Z" />
    </svg>
  );
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}
