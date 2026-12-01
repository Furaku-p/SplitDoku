import React, { useMemo, useState, useEffect } from 'react';
import {
  ROW_LABELS,
  COL_LABELS,
  getRow,
  getCol,
  getBox,
} from '../engine/sudokuEngine.js';
import { normalizeVariants } from '../engine/variantEngine.js';
import { SudokuCell } from './SudokuCell.jsx';
import { VariantOverlay } from './VariantOverlay.jsx';

/**
 * Modular 9×9 Editorial Dark Sudoku Board
 * - Optional A–I / 1–9 coordinates
 * - Outer margin slots for Sandwich row/col clues
 * - Dual-layer SVG VariantOverlay (`viewBox="0 0 900 900"`)
 */
export function SudokuBoard({
  values,
  givens,
  notes,
  variants,
  selectedIndex,
  showCoords = true,
  mistakeFlash = null,
  boardShakeSeq = 0,
  unitPulse = null,
  onSelectCell,
  draftLine = null,
  draftCage = null,
  onClickSandwichRow = null,
  onClickSandwichCol = null,
}) {
  const [isShaking, setIsShaking] = useState(false);

  useEffect(() => {
    if (!boardShakeSeq) return undefined;
    setIsShaking(false);
    const raf = window.requestAnimationFrame(() => setIsShaking(true));
    const timer = window.setTimeout(() => setIsShaking(false), 360);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [boardShakeSeq]);

  const v = useMemo(() => normalizeVariants(variants), [variants]);
  const hasSandwichRows = Object.keys(v.sandwich.rows).length > 0 || Boolean(onClickSandwichRow);
  const hasSandwichCols = Object.keys(v.sandwich.cols).length > 0 || Boolean(onClickSandwichCol);
  const showLeftGutter = showCoords || hasSandwichRows;
  const showTopGutter = showCoords || hasSandwichCols;

  const selectedRow = selectedIndex >= 0 ? getRow(selectedIndex) : -1;
  const selectedCol = selectedIndex >= 0 ? getCol(selectedIndex) : -1;
  const selectedBox = selectedIndex >= 0 ? getBox(selectedIndex) : -1;
  const selectedDigit = selectedIndex >= 0 ? values[selectedIndex] : 0;

  const clearBannerText = useMemo(() => {
    if (!unitPulse?.labels?.length) return null;
    return `${unitPulse.labels.join(' + ')} COMPLETE`;
  }, [unitPulse]);

  const leftColWidth = hasSandwichRows && showCoords
    ? 'grid-cols-[42px_1fr] sm:grid-cols-[48px_1fr]'
    : hasSandwichRows
      ? 'grid-cols-[26px_1fr] sm:grid-cols-[30px_1fr]'
      : showCoords
        ? 'grid-cols-[18px_1fr] sm:grid-cols-[22px_1fr]'
        : 'grid-cols-[1fr]';

  return (
    <div className="relative mx-auto w-full max-w-[540px] select-none">
      {clearBannerText && (
        <div
          key={`banner-${unitPulse.seq}`}
          className="animate-clear-banner pointer-events-none absolute -top-3 left-1/2 z-30 whitespace-nowrap rounded-full border border-[#5f9e7e]/60 bg-[#1b1f27] px-3 py-1 font-mono text-[11px] font-semibold tracking-widest text-[#5f9e7e] shadow-lg"
        >
          {clearBannerText}
        </div>
      )}

      <div
        className={`rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-2.5 shadow-xl sm:p-3.5 ${
          isShaking ? 'animate-board-shake' : ''
        }`}
      >
        <div className={`grid gap-x-1.5 gap-y-1 ${leftColWidth}`}>
          {/* Top-left corner spacer */}
          {showLeftGutter && showTopGutter && <div aria-hidden="true" />}

          {/* Top gutter: 1–9 coordinates + Sandwich Column Clues */}
          {showTopGutter && (
            <div className="grid grid-cols-9 items-end gap-0.5">
              {COL_LABELS.map((label, colIdx) => {
                const clue = v.sandwich.cols[colIdx];
                const hasClue = clue !== undefined && clue !== null && clue !== '';
                return (
                  <div key={label} className="flex flex-col items-center justify-end gap-0.5 pb-0.5">
                    {showCoords && (
                      <span
                        className={`font-mono text-[10px] font-semibold leading-none sm:text-[11px] ${
                          colIdx === selectedCol ? 'text-[#e5e7eb]' : 'text-[#6b7280]'
                        }`}
                      >
                        {label}
                      </span>
                    )}
                    {hasSandwichCols &&
                      (onClickSandwichCol ? (
                        <button
                          type="button"
                          onClick={() => onClickSandwichCol(colIdx)}
                          title={`Set Sandwich clue for column ${label}`}
                          className={`min-w-[20px] rounded px-1 py-0.5 font-mono text-[10px] font-bold leading-none transition-colors ${
                            hasClue
                              ? 'border border-[#c46d64]/60 bg-[#c46d64]/20 text-[#e5e7eb]'
                              : 'border border-dashed border-[#3d4556] bg-[#13161c] text-[#6b7280] hover:border-[#c46d64]'
                          }`}
                        >
                          {hasClue ? clue : '+'}
                        </button>
                      ) : hasClue ? (
                        <span className="min-w-[20px] rounded border border-[#c46d64]/45 bg-[#c46d64]/16 px-1 py-0.5 text-center font-mono text-[10px] font-bold leading-none text-[#e5e7eb] sm:text-[11px]">
                          {clue}
                        </span>
                      ) : (
                        <span className="h-[18px]" />
                      ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Left gutter: A–I coordinates + Sandwich Row Clues */}
          {showLeftGutter && (
            <div className="grid grid-rows-9 items-center">
              {ROW_LABELS.map((label, rowIdx) => {
                const clue = v.sandwich.rows[rowIdx];
                const hasClue = clue !== undefined && clue !== null && clue !== '';
                return (
                  <div key={label} className="flex items-center justify-end gap-1 pr-0.5">
                    {showCoords && (
                      <span
                        className={`font-mono text-[10px] font-semibold leading-none sm:text-[11px] ${
                          rowIdx === selectedRow ? 'text-[#e5e7eb]' : 'text-[#6b7280]'
                        }`}
                      >
                        {label}
                      </span>
                    )}
                    {hasSandwichRows &&
                      (onClickSandwichRow ? (
                        <button
                          type="button"
                          onClick={() => onClickSandwichRow(rowIdx)}
                          title={`Set Sandwich clue for row ${label}`}
                          className={`min-w-[20px] rounded px-1 py-0.5 font-mono text-[10px] font-bold leading-none transition-colors ${
                            hasClue
                              ? 'border border-[#c46d64]/60 bg-[#c46d64]/20 text-[#e5e7eb]'
                              : 'border border-dashed border-[#3d4556] bg-[#13161c] text-[#6b7280] hover:border-[#c46d64]'
                          }`}
                        >
                          {hasClue ? clue : '+'}
                        </button>
                      ) : hasClue ? (
                        <span className="min-w-[20px] rounded border border-[#c46d64]/45 bg-[#c46d64]/16 px-1 py-0.5 text-center font-mono text-[10px] font-bold leading-none text-[#e5e7eb] sm:text-[11px]">
                          {clue}
                        </span>
                      ) : (
                        <span className="w-[20px]" />
                      ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* 9×9 Grid Container with Under & Over SVG Variant Overlays */}
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border-2 border-[#9ca3af]/85 bg-[#161a21]">
            {/* Subtle 3×3 checkerboard backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 grid grid-cols-3 grid-rows-3"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((box) => (
                <div
                  key={box}
                  className={box % 2 === 1 ? 'bg-[#1b1f27]' : 'bg-[#151820]'}
                />
              ))}
            </div>

            {/* Under-digit SVG Variants (Parity, Thermo, Palindrome, Between, Whispers, Zipper, Arrow) */}
            <VariantOverlay
              variants={v}
              layer="under"
              draftLine={draftLine}
              draftCage={draftCage}
            />

            {/* 81 Interactive Sudoku Cells */}
            <div
              role="grid"
              aria-label="9 by 9 Sudoku board"
              className="relative z-[3] grid h-full w-full grid-cols-9 grid-rows-9"
            >
              {values.map((val, idx) => {
                const r = getRow(idx);
                const c = getCol(idx);
                const b = getBox(idx);
                const isSelected = idx === selectedIndex;
                const isPeer =
                  selectedIndex >= 0 &&
                  !isSelected &&
                  (r === selectedRow || c === selectedCol || b === selectedBox);
                const isSameDigit =
                  selectedDigit !== 0 && val === selectedDigit && !isSelected;

                const isMistakeHere = mistakeFlash && mistakeFlash.index === idx;
                const waveStep = unitPulse?.waveMap?.[idx];
                const pulseDelayMs = waveStep !== undefined ? waveStep * 38 : null;

                return (
                  <SudokuCell
                    key={idx}
                    index={idx}
                    value={val}
                    isGiven={givens[idx]}
                    notes={notes[idx] || []}
                    isSelected={isSelected}
                    isPeer={isPeer}
                    isSameDigit={isSameDigit}
                    highlightedDigit={selectedDigit}
                    mistakeDigit={isMistakeHere ? mistakeFlash.digit : null}
                    mistakeSeq={isMistakeHere ? mistakeFlash.seq : 0}
                    pulseDelayMs={pulseDelayMs}
                    pulseSeq={unitPulse?.seq ?? 0}
                    onSelect={onSelectCell}
                  />
                );
              })}
            </div>

            {/* Over-border SVG Variants (Killer Cages, Kropki Dots, XV Labels) */}
            <VariantOverlay variants={v} layer="over" />
          </div>
        </div>
      </div>
    </div>
  );
}
