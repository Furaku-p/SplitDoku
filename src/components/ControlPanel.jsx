import React from 'react';
import { MAX_HEARTS } from '../engine/scoring.js';
import { formatDuration } from '../state/storage.js';
import {
  IconClock,
  IconHeart,
  IconInfinity,
  IconUndo,
  IconErase,
  IconPencil,
  IconRestart,
  IconCheck,
  IconSparkles,
  IconLock,
} from './Icons.jsx';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Tactile Indie Game Controller Pad
 * - Solo Mode: Timer, 5 Hearts (♥ ♥ ♥ ♥ ♥), Try #N pill, live Combo Streak badge,
 *   chunky 3×3 Number Pad (1–9), and Notes (N) / Undo (Z) / Erase / Reset keys.
 * - Endless Mode: Timer, Free Play badge (no hearts/game over), Next Random Board trigger.
 * - Sabotage Mode: Supports Mirror Lock (disables Undo/Erase/Notes) & Numpad Scramble (shuffles 1–9).
 */
export function ControlPanel({
  isEndless = false,
  maxHearts = MAX_HEARTS,
  statusPillText = null,
  hideReset = false,
  lockTools = false,
  digitOrder = null,
  elapsedSeconds,
  strikes,
  streak,
  tryCount = 1,
  notesMode,
  canUndo,
  isPlaying,
  remainingCounts,
  selectedValue,
  onInputDigit,
  onToggleNotes,
  onUndo,
  onErase,
  onRequestReset,
  onNextRandomBoard,
}) {
  const livesLeft = Math.max(0, maxHearts - strikes);
  const padDigits =
    Array.isArray(digitOrder) && digitOrder.length === 9 ? digitOrder : DIGITS;
  const isScrambled = Array.isArray(digitOrder) && digitOrder.length === 9;

  return (
    <aside
      aria-label="Game Controller Pad"
      className="mx-auto flex w-full max-w-[560px] flex-col gap-3 md:mx-0 md:w-[260px] md:max-w-none lg:w-[290px]"
    >
      {/* Top HUD Pills: Timer, Try #N (or custom badge), and Combo Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Timer Pill */}
        <div className="game-card inline-flex items-center gap-1.5 rounded-2xl px-3 py-2">
          <IconClock className="h-4 w-4 text-[var(--ink-muted)]" />
          <span className="font-tabular text-sm font-extrabold text-[var(--ink-primary)]">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>

        {/* Status Pill: Custom Versus label, Free Play, or Try #N */}
        {statusPillText ? (
          <div className="game-card inline-flex items-center gap-1.5 rounded-2xl px-3 py-2">
            <span className="font-tabular text-xs font-extrabold text-[var(--accent-coral)]">
              {statusPillText}
            </span>
          </div>
        ) : isEndless ? (
          <div className="game-card inline-flex items-center gap-1.5 rounded-2xl px-3 py-2">
            <IconInfinity className="h-4 w-4 text-[var(--accent-teal)]" />
            <span className="text-xs font-extrabold text-[var(--accent-teal)]">Free Play</span>
          </div>
        ) : (
          <div className="game-card inline-flex items-center gap-1.5 rounded-2xl px-3 py-2">
            <span className="font-tabular text-xs font-extrabold text-[var(--ink-secondary)]">
              Try #{tryCount}
            </span>
          </div>
        )}

        {/* Live Combo Streak Badge (when active >= 2) */}
        {streak >= 2 && (
          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal)] px-3 py-1.5 font-tabular text-xs font-extrabold text-white shadow-xs">
            <IconSparkles className="h-3.5 w-3.5" />
            <span>×{streak}</span>
          </div>
        )}
      </div>

      {/* Hearts Row (Solo & Versus Modes) */}
      {!isEndless && (
        <div className="game-card flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            Hearts
          </span>
          <div
            className={`flex items-center ${maxHearts > 5 ? 'gap-0.5' : 'gap-1.5'}`}
            aria-label={`${livesLeft} of ${maxHearts} hearts remaining`}
          >
            {Array.from({ length: maxHearts }, (_, i) => {
              const alive = i < livesLeft;
              return (
                <IconHeart
                  key={i}
                  filled={alive}
                  className={`${maxHearts > 5 ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]'} transition-all ${
                    alive ? 'text-[var(--accent-rose)]' : 'text-[var(--border-card-lip)]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Chunky 3×3 Tactile Number Buttons (1–9, scrambled during Numpad Scramble) */}
      <div className="grid grid-cols-9 gap-1 sm:gap-1.5 md:grid-cols-3 md:gap-2 lg:gap-2.5">
        {padDigits.map((digit, posIdx) => {
          const rem = remainingCounts[digit] ?? 0;
          const done = rem === 0;
          const isMatching = selectedValue === digit;

          return (
            <button
              key={`slot-${posIdx}-d-${digit}`}
              type="button"
              onClick={() => onInputDigit(digit)}
              disabled={(done && !notesMode) || !isPlaying}
              aria-label={`Place digit ${digit}, ${rem} remaining`}
              className={`relative flex flex-col items-center justify-center rounded-xl py-2.5 sm:rounded-2xl md:py-3.5 lg:py-4 ${
                done
                  ? 'border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] opacity-60'
                  : notesMode
                    ? 'btn-soft-3d border-[var(--accent-coral)]/70 text-[var(--ink-primary)]'
                    : isScrambled
                      ? 'btn-soft-3d border-[var(--accent-amber)]/75 text-[var(--ink-primary)]'
                      : isMatching
                        ? 'btn-soft-3d border-[var(--ink-player)] bg-[var(--bg-same)] text-[var(--ink-player)]'
                        : 'btn-soft-3d text-[var(--ink-primary)]'
              } disabled:cursor-default`}
            >
              {isScrambled && (
                <span className="font-tabular absolute right-1.5 top-1 text-[8px] font-bold text-[var(--accent-amber)]">
                  [{posIdx + 1}]
                </span>
              )}
              <span className="font-tabular text-lg font-black leading-none sm:text-xl md:text-2xl">
                {digit}
              </span>
              <span
                className={`font-tabular mt-1 flex items-center justify-center text-[10px] font-bold leading-none ${
                  done ? 'text-[var(--accent-teal)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {done ? <IconCheck className="h-3 w-3" /> : rem}
              </span>
            </button>
          );
        })}
      </div>

      {/* Action Buttons: Notes (N), Undo (Z), Erase, (optional Reset) */}
      <div className={`grid gap-2 lg:gap-2.5 ${hideReset ? 'grid-cols-3' : 'grid-cols-4 md:grid-cols-2'}`}>
        <button
          type="button"
          onClick={onToggleNotes}
          disabled={lockTools || !isPlaying}
          aria-pressed={notesMode}
          className={`flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-40 ${
            notesMode && !lockTools ? 'btn-primary-3d' : 'btn-soft-3d'
          }`}
        >
          {lockTools ? (
            <IconLock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-rose)]" />
          ) : (
            <IconPencil className="h-4 w-4 shrink-0" />
          )}
          <span>Notes</span>
          <span
            className={`hidden font-tabular text-[10px] lg:inline ${
              notesMode && !lockTools ? 'text-white/80' : 'text-[var(--ink-muted)]'
            }`}
          >
            (N)
          </span>
        </button>

        <button
          type="button"
          onClick={onUndo}
          disabled={lockTools || !canUndo || !isPlaying}
          className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {lockTools ? (
            <IconLock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-rose)]" />
          ) : (
            <IconUndo className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
          )}
          <span>Undo</span>
          <span className="hidden font-tabular text-[10px] text-[var(--ink-muted)] lg:inline">
            (Z)
          </span>
        </button>

        <button
          type="button"
          onClick={onErase}
          disabled={lockTools || !isPlaying}
          className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {lockTools ? (
            <IconLock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-rose)]" />
          ) : (
            <IconErase className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
          )}
          <span>Erase</span>
        </button>

        {!hideReset && (
          <button
            type="button"
            onClick={onRequestReset}
            className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold text-[var(--ink-secondary)] hover:text-[var(--accent-rose)]"
          >
            <IconRestart className="h-4 w-4 shrink-0" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Endless Mode Quick Action: Next Random Board */}
      {isEndless && onNextRandomBoard && (
        <button
          type="button"
          onClick={onNextRandomBoard}
          className="btn-teal-3d flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold"
        >
          <IconSparkles className="h-4 w-4" />
          <span>Next Random Board</span>
        </button>
      )}
    </aside>
  );
}
