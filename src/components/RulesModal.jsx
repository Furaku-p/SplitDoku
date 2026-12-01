import React, { useState, useEffect } from 'react';
import { IconClose, VariantSymbol, IconSparkles } from './Icons.jsx';

const GUIDE_ENTRIES = [
  {
    id: 'classic',
    name: 'Classic 9×9',
    shortName: 'Classic',
    officialRule:
      'Fill every row (A–I), column (1–9), and 3×3 sub-box with each digit from 1 to 9 exactly once. No digit may repeat within the same row, column, or 3×3 box.',
    repeatPolicy: 'No repeats inside any row, column, or 3×3 box.',
    deductionSteps: [
      'Scan a digit (e.g., 7) across rows and columns to crosshatch which single cell in a 3×3 box can hold it.',
      'Use Notes (N) to mark candidate digits; valid placements automatically clear matching peer notes.',
    ],
    proTip:
      'Look for "Naked Singles" (cells with only 1 possible digit) and "Hidden Singles" (a digit that only fits one spot in a box or line).',
  },
  {
    id: 'thermo',
    name: 'Thermo Sudoku',
    shortName: 'Thermo',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Along every thermometer line, digits must strictly increase starting from the circular bulb toward the tip.',
    repeatPolicy:
      'Digits along a single thermo can never repeat (because they strictly increase). Separate thermos may share digits if Sudoku rules allow.',
    deductionSteps: [
      'Example: Bulb = 2 → next = 4 → next = 7 → tip = 9 (2 < 4 < 7 < 9).',
      'On a 5-cell thermo, the bulb can only be 1–5 and the tip can only be 5–9.',
    ],
    proTip:
      'Always count the thermo length first! A long 7-cell thermo immediately locks every cell to at most 3 candidate digits.',
  },
  {
    id: 'palindrome',
    name: 'Palindrome',
    shortName: 'Palindrome',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Digits along each lavender palindrome line read identically forwards and backwards from end to end.',
    repeatPolicy:
      'Mirrored positions MUST contain the exact same digit (so repeats are required across the line whenever Sudoku row/col/box rules allow).',
    deductionSteps: [
      'Example: [3 — 8 — 2 — 8 — 3]. Cell 1 equals Cell 5 (both 3), and Cell 2 equals Cell 4 (both 8).',
      'The middle cell (2) on an odd-length palindrome has no mirror and is free.',
    ],
    proTip:
      'Whenever you eliminate a candidate from one end of a palindrome, immediately eliminate it from its mirrored twin too!',
  },
  {
    id: 'between',
    name: 'Between Line',
    shortName: 'Between',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Every interior digit along a line connecting two hollow amber circles must lie strictly between the two endpoint digits.',
    repeatPolicy:
      'Interior digits MAY repeat along the line if they do not share a row, column, or 3×3 box.',
    deductionSteps: [
      'Example: Endpoints 2 and 8 → interior cells [5, 6] satisfy 2 < 5 < 8 and 2 < 6 < 8.',
      'Neither 1 nor 9 can ever appear in the interior of a Between Line.',
    ],
    proTip:
      'If a Between Line has 4+ interior cells in the same row/col/box, its endpoints are forced near the extremes (like 1 & 9 or 2 & 8).',
  },
  {
    id: 'whispers',
    name: 'German Whispers',
    shortName: 'Whispers',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Any two adjacent cells along a sage green whisper line must differ by at least 5 (|a − b| ≥ 5).',
    repeatPolicy:
      'Digits MAY repeat along the line (for example, 2 — 8 — 2) as long as they do not share a row, column, or 3×3 box.',
    deductionSteps: [
      'Example: [2 — 8 — 3 — 9]: |2 − 8| = 6 (≥ 5), |8 − 3| = 5 (≥ 5), |3 − 9| = 6 (≥ 5).',
      'Digits strictly alternate between Low {1, 2, 3, 4} and High {6, 7, 8, 9}.',
    ],
    proTip:
      'The digit 5 can NEVER sit on a German Whispers line! Also, 4 can only sit next to 9, and 6 can only sit next to 1.',
  },
  {
    id: 'killer',
    name: 'Killer Sudoku',
    shortName: 'Killer',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Digits inside each dashed amber cage must add up to the small corner total, and digits CANNOT repeat inside the same cage.',
    repeatPolicy:
      'Strictly NO repeated digits inside any Killer cage — even if the cage spans multiple boxes.',
    deductionSteps: [
      'Example: A 2-cell cage summing to 7 with [3, 4]: 3 + 4 = 7 with no repeats.',
      'A 2-cell cage of 17 can only be {8, 9}; a 2-cell cage of 3 can only be {1, 2}.',
    ],
    proTip:
      'Use the "Rule of 45": every complete row, column, and 3×3 box sums to 45. Subtract known cages inside a box to find the leftover cell!',
  },
  {
    id: 'arrow',
    name: 'Arrow Sudoku',
    shortName: 'Arrow',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Digits along an arrow shaft must sum to the single digit placed inside the arrow’s circular bulb.',
    repeatPolicy:
      'Digits MAY repeat along an arrow shaft (e.g., bulb 6 with shaft 2 + 2 + 2) if standard Sudoku row/col/box rules allow.',
    deductionSteps: [
      'Example: Bulb = 9 with 2-cell shaft [3, 6] → 3 + 6 = 9.',
      'A 3-cell shaft inside one 3×3 box must sum to at least 1 + 2 + 3 = 6, so the bulb is at least 6.',
    ],
    proTip:
      'Long shafts (3–4 cells) force very small digits (1, 2, 3) on the shaft and large digits (7, 8, 9) in the bulb.',
  },
  {
    id: 'zipper',
    name: 'Zipper Line',
    shortName: 'Zipper',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Along each coral zipper line (always odd length), every pair of cells equidistant from the center diamond must sum to the digit in the center cell.',
    repeatPolicy:
      'Digits MAY repeat across the line if standard Sudoku row/col/box rules allow.',
    deductionSteps: [
      'Example: [2 — 5 — 8 — 3 — 6] with center diamond 8 → inner pair 5 + 3 = 8, outer pair 2 + 6 = 8.',
      'Every digit paired around the center must be strictly smaller than the center digit.',
    ],
    proTip:
      'On a 5-cell zipper inside one box, the center cell needs two distinct pairs summing to it — forcing the center to be at least 5 (usually 7–9).',
  },
  {
    id: 'kropki',
    name: 'Kropki Dots',
    shortName: 'Kropki',
    officialRule:
      'Standard 9×9 Sudoku rules apply. A White dot between two cells means their digits are consecutive (difference of 1). A Black dot means one digit is double the other (1:2 ratio).',
    repeatPolicy:
      'Partial Kropki: not all possible dots are necessarily shown — absence of a dot does NOT forbid consecutive or 1:2 pairs.',
    deductionSteps: [
      'White dot example: 4 ○ 5 (|4 − 5| = 1).',
      'Black dot example: 3 ● 6 (6 = 2 × 3). Valid black pairs are only (1,2), (2,4), (3,6), and (4,8).',
    ],
    proTip:
      'Digits 5, 7, and 9 can NEVER touch a Black dot! A chain of 3 cells joined by two Black dots must be {1, 2, 4} or {2, 4, 8}.',
  },
  {
    id: 'xv',
    name: 'XV Sudoku',
    shortName: 'XV',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Two adjacent cells separated by an X must sum to 10. Two adjacent cells separated by a V must sum to 5.',
    repeatPolicy:
      'Partial XV: not all X or V pairs are necessarily marked. Adjacent cells without a letter may still sum to 5 or 10.',
    deductionSteps: [
      'X example: 3 [X] 7 (3 + 7 = 10). Valid X pairs: (1,9), (2,8), (3,7), (4,6).',
      'V example: 2 [V] 3 (2 + 3 = 5). Valid V pairs: (1,4), (2,3).',
    ],
    proTip:
      'The digit 5 can NEVER appear on an X or a V (since 5+5=10 repeats in a row/col, and 5+0 isn’t allowed)! V pairs only use {1, 2, 3, 4}.',
  },
  {
    id: 'sandwich',
    name: 'Sandwich Sudoku',
    shortName: 'Sandwich',
    officialRule:
      'Standard 9×9 Sudoku rules apply. A number outside a row or column equals the sum of all digits strictly sandwiched between the 1 and the 9 in that line.',
    repeatPolicy:
      'Every row/column has exactly one 1 and one 9; the total sum of all digits 2..8 is always 35.',
    deductionSteps: [
      'Example: Clue 6 with [1, 4, 2, 9] → digits between 1 and 9 are 4 and 2 (4 + 2 = 6).',
      'A clue of 0 means 1 and 9 sit directly adjacent; a clue of 35 means 1 and 9 sit at opposite ends.',
    ],
    proTip:
      'Small clues (0, 2, 3, 4) tightly pin 1 and 9 close together. Clue 35 immediately locks {1, 9} into columns 1 and 9 (or rows A and I)!',
  },
  {
    id: 'evenodd',
    name: 'Even / Odd',
    shortName: 'Even/Odd',
    officialRule:
      'Standard 9×9 Sudoku rules apply. Shaded sage squares must contain an EVEN digit (2, 4, 6, 8), and shaded lavender circles must contain an ODD digit (1, 3, 5, 7, 9).',
    repeatPolicy:
      'Every row, column, and 3×3 box contains exactly 4 even digits and 5 odd digits.',
    deductionSteps: [
      'Example: Square holds 6 (even) and Circle holds 7 (odd).',
      'Once 4 squares appear in a single house, every other cell in that house MUST be odd!',
    ],
    proTip:
      'Count parity per box and line! Finding all 4 even cells in a row instantly turns all remaining empty cells into odd-only candidates.',
  },
];

function GuideMiniDiagram({ variantId }) {
  const cellFill = 'var(--bg-board)';
  const cellStroke = 'var(--border-cell)';
  const textFill = 'var(--ink-primary)';

  return (
    <svg
      viewBox="0 0 260 92"
      className="h-24 w-full rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]"
      aria-hidden="true"
    >
      {variantId === 'classic' && (
        <g>
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <g key={`${r}-${c}`}>
                <rect x={85 + c * 30} y={7 + r * 26} width="30" height="26" fill={cellFill} stroke={cellStroke} />
                <text x={100 + c * 30} y={24 + r * 26} textAnchor="middle" fill={textFill} fontSize="12" fontWeight="700">
                  {[4, 8, 6, 7, 9, 5, 1, 2, 3][r * 3 + c]}
                </text>
              </g>
            ))
          )}
          <rect x="85" y="7" width="90" height="78" fill="none" stroke="var(--border-subgrid)" strokeWidth="2" />
        </g>
      )}

      {variantId === 'thermo' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={42 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="64" y1="46" x2="185" y2="46" stroke="var(--v-thermo)" strokeOpacity="0.4" strokeWidth="10" strokeLinecap="round" />
          <circle cx="64" cy="46" r="15" fill="var(--v-thermo)" fillOpacity="0.3" stroke="var(--v-thermo)" strokeWidth="2" />
          {['2', '4', '7', '9'].map((d, i) => (
            <text key={d} x={64 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'palindrome' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={20 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="42" y1="46" x2="207" y2="46" stroke="var(--v-palindrome)" strokeOpacity="0.45" strokeWidth="8" strokeLinecap="round" />
          {['3', '8', '2', '8', '3'].map((d, i) => (
            <text key={i} x={42 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'between' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={42 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="82" y1="46" x2="177" y2="46" stroke="var(--v-between)" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" />
          <circle cx="70" cy="46" r="12" fill="none" stroke="var(--v-between)" strokeWidth="2.5" />
          <circle cx="189" cy="46" r="12" fill="none" stroke="var(--v-between)" strokeWidth="2.5" />
          {['2', '5', '6', '8'].map((d, i) => (
            <text key={i} x={64 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'whispers' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={42 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="64" y1="46" x2="185" y2="46" stroke="var(--v-whispers)" strokeOpacity="0.48" strokeWidth="8" strokeLinecap="round" />
          {['2', '8', '3', '9'].map((d, i) => (
            <text key={i} x={64 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
          <text x="86" y="17" textAnchor="middle" fill="var(--v-whispers)" fontSize="9.5" fontWeight="700">+6</text>
          <text x="130" y="17" textAnchor="middle" fill="var(--v-whispers)" fontSize="9.5" fontWeight="700">−5</text>
          <text x="174" y="17" textAnchor="middle" fill="var(--v-whispers)" fontSize="9.5" fontWeight="700">+6</text>
        </g>
      )}

      {variantId === 'killer' && (
        <g>
          <rect x="74" y="22" width="56" height="48" fill={cellFill} stroke={cellStroke} />
          <rect x="130" y="22" width="56" height="48" fill={cellFill} stroke={cellStroke} />
          <rect x="79" y="27" width="102" height="38" fill="none" stroke="var(--v-killer)" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="78" y="24" width="16" height="13" rx="3" fill={cellFill} />
          <text x="86" y="33.5" textAnchor="middle" fill="var(--v-killer)" fontSize="9.5" fontWeight="800" fontFamily="monospace">7</text>
          <text x="102" y="53" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">3</text>
          <text x="158" y="53" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">4</text>
        </g>
      )}

      {variantId === 'arrow' && (
        <g>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={64 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <circle cx="86" cy="46" r="15" fill="none" stroke="var(--v-arrow)" strokeWidth="2.5" />
          <line x1="101" y1="46" x2="164" y2="46" stroke="var(--v-arrow)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M158 40L166 46L158 52" fill="none" stroke="var(--v-arrow)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {['9', '3', '6'].map((d, i) => (
            <text key={i} x={86 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'zipper' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={20 + i * 44} y={24} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="42" y1="46" x2="207" y2="46" stroke="var(--v-zipper)" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
          <polygon points="130,31 145,46 130,61 115,46" fill="var(--v-zipper)" fillOpacity="0.24" stroke="var(--v-zipper)" strokeWidth="2" />
          {['2', '5', '8', '3', '6'].map((d, i) => (
            <text key={i} x={42 + i * 44} y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'kropki' && (
        <g>
          <rect x="34" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="78" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="78" cy="46" r="6" fill="var(--v-kropki-w-fill)" stroke="var(--v-kropki-w-stroke)" strokeWidth="1.8" />
          <text x="56" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">4</text>
          <text x="100" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">5</text>

          <rect x="138" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="182" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="182" cy="46" r="6" fill="var(--v-kropki-b-fill)" stroke="var(--v-kropki-b-stroke)" strokeWidth="1.8" />
          <text x="160" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="204" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>
        </g>
      )}

      {variantId === 'xv' && (
        <g>
          <rect x="34" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="78" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="78" cy="46" r="8" fill="var(--v-xv-bg)" stroke="var(--v-xv-border)" />
          <text x="78" y="50" textAnchor="middle" fill="var(--v-xv-x)" fontSize="11" fontWeight="800">X</text>
          <text x="56" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="100" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>

          <rect x="138" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="182" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="182" cy="46" r="8" fill="var(--v-xv-bg)" stroke="var(--v-xv-border)" />
          <text x="182" y="50" textAnchor="middle" fill="var(--v-xv-v)" fontSize="11" fontWeight="800">V</text>
          <text x="160" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">2</text>
          <text x="204" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
        </g>
      )}

      {variantId === 'sandwich' && (
        <g>
          <rect x="20" y="32" width="26" height="26" rx="6" fill="var(--v-sandwich-bg)" stroke="var(--v-sandwich-border)" />
          <text x="33" y="49" textAnchor="middle" fill="var(--v-sandwich-text)" fontSize="12" fontWeight="800" fontFamily="monospace">6</text>
          {['1', '4', '2', '9'].map((d, i) => (
            <g key={i}>
              <rect x={56 + i * 44} y={24} width="44" height="44" fill={i === 1 || i === 2 ? 'var(--bg-selected)' : cellFill} stroke={cellStroke} />
              <text x={78 + i * 44} y="51" textAnchor="middle" fill={i === 0 || i === 3 ? 'var(--accent-rose)' : textFill} fontSize="15" fontWeight="700">{d}</text>
            </g>
          ))}
        </g>
      )}

      {variantId === 'evenodd' && (
        <g>
          <rect x="74" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="82" y="32" width="28" height="28" rx="6" fill="var(--v-even)" fillOpacity="0.22" stroke="var(--v-even)" strokeWidth="1.8" />
          <text x="96" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>

          <rect x="142" y="24" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="164" cy="46" r="15" fill="var(--v-odd)" fillOpacity="0.22" stroke="var(--v-odd)" strokeWidth="1.8" />
          <text x="164" y="51" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>
        </g>
      )}
    </svg>
  );
}

export function RulesModal({ isOpen, variantIds = ['classic'], onClose }) {
  const resolveInitialId = (ids) => {
    const first = (ids || []).find((id) => GUIDE_ENTRIES.some((e) => e.id === id));
    return first || 'classic';
  };

  const [activeId, setActiveId] = useState(() => resolveInitialId(variantIds));

  useEffect(() => {
    if (isOpen) {
      setActiveId(resolveInitialId(variantIds));
    }
  }, [isOpen, variantIds]);

  if (!isOpen) return null;

  const entry = GUIDE_ENTRIES.find((e) => e.id === activeId) || GUIDE_ENTRIES[0];
  const boardActiveSet = new Set(variantIds || []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3">
          <div>
            <h2 id="rules-modal-title" className="text-xl font-black text-[var(--ink-primary)]">
              How to Play
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Complete guide for Classic 9×9 and all 11 variants
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Variant Tab Bar */}
        <div
          role="tablist"
          aria-label="Sudoku Variants"
          className="flex flex-wrap gap-1.5 border-y border-[var(--border-card)] py-3"
        >
          {GUIDE_ENTRIES.map((item) => {
            const isSelected = item.id === activeId;
            const isOnBoard = boardActiveSet.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveId(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all ${
                  isSelected
                    ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)] text-white'
                    : isOnBoard
                      ? 'border-[var(--accent-teal)]/60 bg-[var(--accent-teal)]/12 text-[var(--accent-teal)]'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <VariantSymbol variantId={item.id} size={13} />
                <span>{item.shortName}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Active Variant Guide */}
        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-subtle)]">
              <VariantSymbol variantId={entry.id} size={24} />
            </span>
            <div>
              <h3 className="text-base font-black text-[var(--ink-primary)]">{entry.name}</h3>
              <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                {entry.repeatPolicy}
              </p>
            </div>
          </div>

          {/* 1. Official Rule Explanation */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/55 p-4">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              Official Rule
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
              {entry.officialRule}
            </p>
          </div>

          {/* 2. Visual Mini-Board Example + Step-by-Step Deduction Notes */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
            <div className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              Visual Example & Deduction
            </div>
            <GuideMiniDiagram variantId={entry.id} />
            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
              {entry.deductionSteps.map((step, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-coral)]" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Pro Tip */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal)]/10 p-3.5">
            <IconSparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-teal)]" />
            <div className="text-xs leading-relaxed text-[var(--ink-primary)]">
              <span className="font-extrabold text-[var(--accent-teal)]">Pro Tip: </span>
              {entry.proTip}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 flex justify-end border-t border-[var(--border-card)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-primary-3d rounded-2xl px-6 py-2.5 text-xs font-extrabold"
          >
            Got It!
          </button>
        </div>
      </div>
    </div>
  );
}
