import React, { memo } from 'react';
import { getRow, getCol, formatCoord } from '../engine/sudokuEngine.js';

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const SudokuCell = memo(function SudokuCell({
  index,
  value,
  isGiven,
  notes,
  isSelected,
  isPeer,
  isSameDigit,
  highlightedDigit,
  mistakeDigit,
  mistakeSeq,
  pulseDelayMs,
  pulseSeq,
  onSelect,
}) {
  const row = getRow(index);
  const col = getCol(index);

  // Thin borders (#6b7280 muted) vs crisp 3x3 subgrid dividers (#9ca3af)
  const rightBorder =
    col === 8
      ? ''
      : col === 2 || col === 5
        ? 'border-r-2 border-r-[#9ca3af]/85'
        : 'border-r border-r-[#6b7280]/40';

  const bottomBorder =
    row === 8
      ? ''
      : row === 2 || row === 5
        ? 'border-b-2 border-b-[#9ca3af]/85'
        : 'border-b border-b-[#6b7280]/40';

  // Subtle highlight tints (transparent enough that SVG under-layer remains crystal clear!)
  let highlightBg = 'bg-transparent';
  if (isPeer) {
    highlightBg = 'bg-[#e5e7eb]/[0.045]';
  }
  if (isSameDigit) {
    highlightBg = 'bg-[#6085a8]/25';
  }
  if (isSelected) {
    highlightBg = 'bg-[#6085a8]/32';
  }

  const showMistake = mistakeDigit !== null;

  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      data-cell-index={index}
      data-coord={formatCoord(index)}
      aria-label={`Cell ${formatCoord(index)}${value ? `, value ${value}` : ', empty'}${isGiven ? ', given' : ''}`}
      aria-selected={isSelected}
      className={`relative z-[3] flex aspect-square w-full select-none items-center justify-center p-0 transition-colors duration-100 focus:outline-none ${rightBorder} ${bottomBorder} ${highlightBg} ${
        isSelected
          ? 'z-[5] ring-2 ring-inset ring-[#6085a8]'
          : 'hover:bg-[#e5e7eb]/[0.06]'
      }`}
    >
      {/* Subtle sage completion wave */}
      {pulseDelayMs !== null && (
        <span
          key={`pulse-${pulseSeq}`}
          style={{ animationDelay: `${pulseDelayMs}ms` }}
          className="animate-unit-wave pointer-events-none absolute inset-0 z-[2]"
        />
      )}

      {/* Calm terracotta mistake flash */}
      {showMistake && (
        <span
          key={`mistake-${mistakeSeq}`}
          className="animate-mistake-flash pointer-events-none absolute inset-0 z-[6] flex items-center justify-center text-xl font-bold text-[#c46d64] sm:text-2xl md:text-[1.65rem]"
        >
          {mistakeDigit}
        </span>
      )}

      {/* Main Digit: Soft off-white (#e5e7eb) for Givens, Muted steel-blue (#6085a8) for Player */}
      {!showMistake && value !== 0 && (
        <span
          key={`val-${value}-${isGiven ? 'g' : 'p'}`}
          className={`relative z-[4] leading-none tabular-nums ${
            isGiven
              ? 'text-xl font-bold text-[#e5e7eb] sm:text-2xl md:text-[1.65rem]'
              : 'animate-digit-pop text-xl font-semibold text-[#6085a8] sm:text-2xl md:text-[1.65rem]'
          }`}
        >
          {value}
        </span>
      )}

      {/* 3x3 Pencil Marks micro-grid */}
      {!showMistake && value === 0 && notes.length > 0 && (
        <div className="relative z-[4] grid h-full w-full grid-cols-3 grid-rows-3 p-[2px] sm:p-[3px]">
          {NOTE_DIGITS.map((d) => {
            const active = notes.includes(d);
            const isMatching = active && highlightedDigit === d;
            return (
              <span
                key={d}
                className={`flex items-center justify-center font-mono text-[9px] leading-none sm:text-[10px] md:text-[11px] ${
                  isMatching
                    ? 'rounded-[2px] bg-[#5c9ead]/28 font-bold text-[#e5e7eb]'
                    : active
                      ? 'font-medium text-[#9ca3af]'
                      : 'text-transparent'
                }`}
              >
                {active ? d : ''}
              </span>
            );
          })}
        </div>
      )}
    </button>
  );
});
