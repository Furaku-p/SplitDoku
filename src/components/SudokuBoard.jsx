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
 * Physical Tactile 9×9 Puzzle Board
 * Supports both Warm Cream Light Mode and Cozy Midnight Dark Mode,
 * A–I / 1–9 coordinates, outer Sandwich clues, and dual-layer SVG variants.
 */
export function SudokuBoard({
  values,
  givens,
  notes,
  variants,
  selectedIndex,
  anchorIndex = null,
  showCoords = true,
  mistakeFlash = null,
  boardShakeSeq = 0,
  unitPulse = null,
  onSelectCell,
  draftLine = null,
  draftCage = null,
  onClickSandwichRow = null,
  onClickSandwichCol = null,
  sabotageFx = null,
  crossClues = null,
}) {
  const [isShaking, setIsShaking] = useState(false);

  useEffect(() => {
    if (!boardShakeSeq) return undefined;
    setIsShaking(false);
    const raf = window.requestAnimationFrame(() => setIsShaking(true));
    const timer = window.setTimeout(() => setIsShaking(false), 320);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [boardShakeSeq]);

  const ruleBlackout = Boolean(sabotageFx?.ruleBlackout);
  const earthquakeShake = Boolean(sabotageFx?.earthquakeShake);
  const boardFlip = Boolean(sabotageFx?.boardFlip);
  const fogBoxSet = useMemo(
    () => new Set(Array.isArray(sabotageFx?.inkFogBoxes) ? sabotageFx.inkFogBoxes : []),
    [sabotageFx?.inkFogBoxes]
  );
  const phantomSet = useMemo(
    () => new Set(Array.isArray(sabotageFx?.phantomCells) ? sabotageFx.phantomCells : []),
    [sabotageFx?.phantomCells]
  );

  const v = useMemo(() => normalizeVariants(variants), [variants]);
  const hasAnyVariant = useMemo(
    () =>
      v.thermos.length > 0 ||
      v.palindromes.length > 0 ||
      v.betweens.length > 0 ||
      v.whispers.length > 0 ||
      v.cages.length > 0 ||
      v.arrows.length > 0 ||
      v.zippers.length > 0 ||
      v.kropki.length > 0 ||
      v.xv.length > 0 ||
      Object.keys(v.sandwich.rows).length > 0 ||
      Object.keys(v.sandwich.cols).length > 0 ||
      v.parity.even.length > 0 ||
      v.parity.odd.length > 0,
    [v]
  );
  const dimClassicGivens = ruleBlackout && !hasAnyVariant;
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
    const labelMap = { ROW: 'Row', COL: 'Column', BOX: 'Box' };
    return `${unitPulse.labels.map((l) => labelMap[l] || l).join(' + ')} Clear!`;
  }, [unitPulse]);

  const leftColWidth =
    hasSandwichRows && showCoords
      ? 'grid-cols-[44px_1fr] sm:grid-cols-[48px_1fr]'
      : hasSandwichRows
        ? 'grid-cols-[26px_1fr] sm:grid-cols-[30px_1fr]'
        : showCoords
          ? 'grid-cols-[18px_1fr] sm:grid-cols-[22px_1fr]'
          : 'grid-cols-[1fr]';

  return (
    <div className="relative mx-auto w-full max-w-[560px] select-none">
      {clearBannerText && (
        <div
          key={`banner-${unitPulse.seq}`}
          className="animate-clear-banner pointer-events-none absolute -top-3.5 left-1/2 z-30 whitespace-nowrap rounded-full border border-[var(--accent-teal)] bg-[var(--accent-teal)] px-3.5 py-1 text-xs font-bold tracking-wide text-white shadow-md"
        >
          {clearBannerText}
        </div>
      )}

      <div
        style={{ boxShadow: 'var(--shadow-board)' }}
        className={`game-card rounded-2xl p-2.5 transition-transform duration-300 sm:p-4 ${
          earthquakeShake
            ? 'animate-sabotage-earthquake'
            : isShaking
              ? 'animate-board-shake'
              : ''
        }`}
      >
        <div
          className={`grid gap-x-1.5 gap-y-1 transition-transform duration-300 ${leftColWidth} ${
            boardFlip ? 'rotate-180' : ''
          }`}
        >
          {showLeftGutter && showTopGutter && <div aria-hidden="true" />}

          {/* Top Gutter: 1–9 Coordinates + Sandwich Col Clues */}
          {showTopGutter && (
            <div className="grid grid-cols-9 items-end gap-0.5">
              {COL_LABELS.map((label, colIdx) => {
                const clue = v.sandwich.cols[colIdx];
                const hasClue = clue !== undefined && clue !== null && clue !== '';
                return (
                  <div key={label} className="flex flex-col items-center justify-end gap-0.5 pb-0.5">
                    {showCoords && (
                      <span
                        className={`font-tabular text-[10px] font-bold leading-none sm:text-[11px] ${
                          colIdx === selectedCol
                            ? 'text-[var(--accent-coral)]'
                            : 'text-[var(--ink-muted)]'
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
                          style={
                            hasClue
                              ? {
                                  backgroundColor: 'var(--v-sandwich-bg)',
                                  borderColor: 'var(--v-sandwich-border)',
                                  color: 'var(--v-sandwich-text)',
                                }
                              : undefined
                          }
                          className={`font-tabular min-w-[22px] rounded-md border px-1 py-0.5 text-[10px] font-bold leading-none transition-colors ${
                            hasClue
                              ? ''
                              : 'border-dashed border-[var(--border-card-lip)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:border-[var(--accent-coral)]'
                          }`}
                        >
                          {hasClue ? clue : '+'}
                        </button>
                      ) : hasClue ? (
                        <span
                          style={{
                            backgroundColor: 'var(--v-sandwich-bg)',
                            borderColor: 'var(--v-sandwich-border)',
                            color: 'var(--v-sandwich-text)',
                          }}
                          className={`font-tabular min-w-[22px] rounded-md border px-1 py-0.5 text-center text-[10px] font-bold leading-none sm:text-[11px] ${
                            ruleBlackout ? 'opacity-0' : ''
                          }`}
                        >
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

          {/* Left Gutter: A–I Coordinates + Sandwich Row Clues */}
          {showLeftGutter && (
            <div className="grid grid-rows-9 items-center">
              {ROW_LABELS.map((label, rowIdx) => {
                const clue = v.sandwich.rows[rowIdx];
                const hasClue = clue !== undefined && clue !== null && clue !== '';
                return (
                  <div key={label} className="flex items-center justify-end gap-1 pr-0.5">
                    {showCoords && (
                      <span
                        className={`font-tabular text-[10px] font-bold leading-none sm:text-[11px] ${
                          rowIdx === selectedRow
                            ? 'text-[var(--accent-coral)]'
                            : 'text-[var(--ink-muted)]'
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
                          style={
                            hasClue
                              ? {
                                  backgroundColor: 'var(--v-sandwich-bg)',
                                  borderColor: 'var(--v-sandwich-border)',
                                  color: 'var(--v-sandwich-text)',
                                }
                              : undefined
                          }
                          className={`font-tabular min-w-[22px] rounded-md border px-1 py-0.5 text-[10px] font-bold leading-none transition-colors ${
                            hasClue
                              ? ''
                              : 'border-dashed border-[var(--border-card-lip)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:border-[var(--accent-coral)]'
                          }`}
                        >
                          {hasClue ? clue : '+'}
                        </button>
                      ) : hasClue ? (
                        <span
                          style={{
                            backgroundColor: 'var(--v-sandwich-bg)',
                            borderColor: 'var(--v-sandwich-border)',
                            color: 'var(--v-sandwich-text)',
                          }}
                          className={`font-tabular min-w-[22px] rounded-md border px-1 py-0.5 text-center text-[10px] font-bold leading-none sm:text-[11px] ${
                            ruleBlackout ? 'opacity-0' : ''
                          }`}
                        >
                          {clue}
                        </span>
                      ) : (
                        <span className="w-[22px]" />
                      ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Crisp Framed 9×9 Board */}
          <div className="relative aspect-square w-full overflow-hidden rounded-xl border-2 border-[var(--border-subgrid)] bg-[var(--bg-board)]">
            {!ruleBlackout && (
              <VariantOverlay
                variants={v}
                crossClues={crossClues}
                layer="under"
                draftLine={draftLine}
                draftCage={draftCage}
              />
            )}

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
                const isFogged = fogBoxSet.has(b);
                const isPhantomMasked = !isFogged && val !== 0 && phantomSet.has(idx);
                const isPeer =
                  selectedIndex >= 0 &&
                  !isSelected &&
                  (r === selectedRow || c === selectedCol || b === selectedBox);
                const isSameDigit =
                  !isFogged &&
                  !isPhantomMasked &&
                  selectedDigit !== 0 &&
                  val === selectedDigit &&
                  !isSelected;

                const isMistakeHere = mistakeFlash && mistakeFlash.index === idx;
                const waveStep = unitPulse?.waveMap?.[idx];
                const pulseDelayMs = waveStep !== undefined ? waveStep * 36 : null;

                return (
                  <SudokuCell
                    key={idx}
                    index={idx}
                    value={val}
                    isGiven={givens[idx]}
                    notes={notes[idx] || []}
                    isSelected={isSelected}
                    isAnchor={anchorIndex === idx}
                    isPeer={isPeer}
                    isSameDigit={isSameDigit}
                    highlightedDigit={selectedDigit}
                    mistakeDigit={isMistakeHere ? mistakeFlash.digit : null}
                    mistakeSeq={isMistakeHere ? mistakeFlash.seq : 0}
                    pulseDelayMs={pulseDelayMs}
                    pulseSeq={unitPulse?.seq ?? 0}
                    isFogged={isFogged}
                    isPhantomMasked={isPhantomMasked}
                    dimGiven={dimClassicGivens}
                    onSelect={onSelectCell}
                  />
                );
              })}
            </div>

            {!ruleBlackout && <VariantOverlay variants={v} crossClues={crossClues} layer="over" />}
          </div>
        </div>
      </div>
    </div>
  );
}
