import React, { memo } from 'react';
import { getRow, getCol, formatCoord } from '../engine/sudokuEngine.js';

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const SudokuCell = memo(function SudokuCell({
  index,
  value,
  isGiven,
  notes,
  isSelected,
  isAnchor = false,
  isPeer,
  isSameDigit,
  highlightedDigit,
  mistakeDigit,
  mistakeSeq,
  pulseDelayMs,
  pulseSeq,
  isFogged = false,
  isPhantomMasked = false,
  dimGiven = false,
  onSelect,
}) {
  const row = getRow(index);
  const col = getCol(index);

  // Thin warm borders (#d6d1c4 light / #363c4c dark) vs crisp 3x3 subgrid dividers (#4a4e5a light / #959cad dark)
  const rightBorder =
    col === 8
      ? ''
      : col === 2 || col === 5
        ? 'border-r-2 border-r-[var(--border-subgrid)]'
        : 'border-r border-r-[var(--border-cell)]';

  const bottomBorder =
    row === 8
      ? ''
      : row === 2 || row === 5
        ? 'border-b-2 border-b-[var(--border-subgrid)]'
        : 'border-b border-b-[var(--border-cell)]';

  // Soft translucent highlight fills so SVG under-layer remains crystal clear
  let cellStyle = undefined;
  if (isSelected) {
    cellStyle = { backgroundColor: 'color-mix(in srgb, var(--bg-selected) 88%, transparent)' };
  } else if (isSameDigit) {
    cellStyle = { backgroundColor: 'color-mix(in srgb, var(--bg-same) 84%, transparent)' };
  } else if (isPeer) {
    cellStyle = { backgroundColor: 'color-mix(in srgb, var(--bg-peer) 76%, transparent)' };
  }

  const showMistake = mistakeDigit !== null;

  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      style={cellStyle}
      data-cell-index={index}
      data-coord={formatCoord(index)}
      aria-label={`Cell ${formatCoord(index)}${value ? `, value ${value}` : ', empty'}${isGiven ? ', given' : ''}`}
      aria-selected={isSelected}
      className={`relative z-[3] flex aspect-square w-full select-none items-center justify-center p-0 transition-colors duration-75 focus:outline-none ${rightBorder} ${bottomBorder} ${
        isSelected
          ? 'z-[5] ring-2 ring-inset ring-[var(--accent-coral)]'
          : isAnchor
            ? 'z-[4] ring-2 ring-inset ring-[#c99352]'
            : 'hover:bg-[var(--bg-peer)]/55'
      }`}
    >
      {/* Joyful sage-teal celebration wave */}
      {pulseDelayMs !== null && (
        <span
          key={`pulse-${pulseSeq}`}
          style={{ animationDelay: `${pulseDelayMs}ms` }}
          className="animate-unit-wave pointer-events-none absolute inset-0 z-[2]"
        />
      )}

      {/* Soft rose mistake flash */}
      {showMistake && (
        <span
          key={`mistake-${mistakeSeq}`}
          className="animate-mistake-flash font-tabular pointer-events-none absolute inset-0 z-[6] flex items-center justify-center text-xl font-bold text-[var(--accent-rose)] sm:text-2xl md:text-[1.75rem]"
        >
          {mistakeDigit}
        </span>
      )}

      {/* Main Digit: Deep Charcoal Givens vs Rich Cobalt Player Digits */}
      {!showMistake && !isFogged && value !== 0 && (
        <span
          key={`val-${isPhantomMasked ? 'q' : value}-${isGiven ? 'g' : 'p'}`}
          className={`font-tabular relative z-[4] leading-none ${
            isPhantomMasked
              ? 'text-xl font-black text-[var(--accent-plum)] sm:text-2xl md:text-[1.75rem]'
              : isGiven
                ? dimGiven
                  ? 'text-xl font-normal text-[var(--ink-muted)] opacity-55 sm:text-2xl md:text-[1.75rem]'
                  : 'text-xl font-bold text-[var(--ink-primary)] sm:text-2xl md:text-[1.75rem]'
                : 'animate-digit-pop text-xl font-bold text-[var(--ink-player)] sm:text-2xl md:text-[1.75rem]'
          }`}
        >
          {isPhantomMasked ? '?' : value}
        </span>
      )}

      {/* 3x3 Pencil Marks */}
      {!showMistake && !isFogged && value === 0 && notes.length > 0 && (
        <div className="relative z-[4] grid h-full w-full grid-cols-3 grid-rows-3 p-[2px] sm:p-[3px]">
          {NOTE_DIGITS.map((d) => {
            const active = notes.includes(d);
            const isMatching = active && highlightedDigit === d;
            return (
              <span
                key={d}
                className={`font-tabular flex items-center justify-center text-[9px] leading-none sm:text-[10px] md:text-[11px] ${
                  isMatching
                    ? 'rounded-[3px] bg-[var(--accent-coral)]/22 font-bold text-[var(--ink-primary)]'
                    : active
                      ? 'font-semibold text-[var(--ink-note)]'
                      : 'text-transparent'
                }`}
              >
                {active ? d : ''}
              </span>
            );
          })}
        </div>
      )}

      {/* Mode 3 Sabotage: Ink Fog visual cover (cells remain fully clickable & editable) */}
      {isFogged && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] bg-[#141124]/92 backdrop-blur-[2px]"
        />
      )}
    </button>
  );
});
