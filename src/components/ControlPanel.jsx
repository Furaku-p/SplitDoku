import React from 'react';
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
} from './Icons.jsx';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Tactile Indie Game Controller Pad
 * - Top HUD pills: Timer, Hearts / Strikes (♥ ♥ ♥), and live Combo Badge
 * - Chunky 3×3 Number Buttons (1–9) on desktop / clean single-row on mobile
 * - Icon-labeled Notes (N), Undo (Z), Erase, and Restart keys
 */
export function ControlPanel({
  elapsedSeconds,
  strikes,
  streak,
  casualMode,
  notesMode,
  canUndo,
  isPlaying,
  remainingCounts,
  selectedValue,
  onInputDigit,
  onToggleNotes,
  onUndo,
  onErase,
  onRequestRestart,
}) {
  const livesLeft = Math.max(0, 3 - strikes);

  return (
    <aside
      aria-label="Game Controller Pad"
      className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 md:mx-0 md:w-[260px] md:max-w-none lg:w-[290px]"
    >
      {/* Top HUD Pills: Timer, Hearts, and Combo Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Timer Pill */}
        <div className="game-card inline-flex items-center gap-2 rounded-2xl px-3.5 py-2">
          <IconClock className="h-4 w-4 text-[var(--ink-muted)]" />
          <span className="font-tabular text-sm font-extrabold text-[var(--ink-primary)]">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>

        {/* Hearts / Casual Pill */}
        <div className="game-card inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2">
          {casualMode ? (
            <>
              <IconInfinity className="h-4 w-4 text-[var(--accent-teal)]" />
              <span className="font-tabular text-xs font-extrabold text-[var(--accent-teal)]">
                Casual
              </span>
            </>
          ) : (
            <div className="flex items-center gap-1" aria-label={`${livesLeft} of 3 hearts remaining`}>
              {[0, 1, 2].map((i) => {
                const alive = i < livesLeft;
                return (
                  <IconHeart
                    key={i}
                    filled={alive}
                    className={`h-4 w-4 transition-all ${
                      alive ? 'text-[var(--accent-rose)]' : 'text-[var(--border-card-lip)]'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Live Combo Streak Badge (when active >= 2) */}
        {streak >= 2 && (
          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal)] px-3 py-1.5 font-tabular text-xs font-extrabold text-white shadow-xs">
            <IconSparkles className="h-3.5 w-3.5" />
            <span>×{streak} Streak</span>
          </div>
        )}
      </div>

      {/* Chunky 3×3 Tactile Number Buttons (1–9) */}
      <div className="grid grid-cols-9 gap-1 sm:gap-1.5 md:grid-cols-3 md:gap-2 lg:gap-2.5">
        {DIGITS.map((digit) => {
          const rem = remainingCounts[digit] ?? 0;
          const done = rem === 0;
          const isMatching = selectedValue === digit;

          return (
            <button
              key={digit}
              type="button"
              onClick={() => onInputDigit(digit)}
              disabled={(done && !notesMode) || !isPlaying}
              aria-label={`Place digit ${digit}, ${rem} remaining`}
              className={`relative flex flex-col items-center justify-center rounded-xl py-2.5 sm:rounded-2xl md:py-3.5 lg:py-4 ${
                done
                  ? 'border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] opacity-60'
                  : notesMode
                    ? 'btn-soft-3d border-[var(--accent-coral)]/70 text-[var(--ink-primary)]'
                    : isMatching
                      ? 'btn-soft-3d border-[var(--ink-player)] bg-[var(--bg-same)] text-[var(--ink-player)]'
                      : 'btn-soft-3d text-[var(--ink-primary)]'
              } disabled:cursor-default`}
            >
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

      {/* Action Buttons: Notes (N), Undo (Z), Erase, Restart */}
      <div className="grid grid-cols-4 gap-2 md:grid-cols-2 lg:gap-2.5">
        <button
          type="button"
          onClick={onToggleNotes}
          aria-pressed={notesMode}
          className={`flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold ${
            notesMode ? 'btn-primary-3d' : 'btn-soft-3d'
          }`}
        >
          <IconPencil className="h-4 w-4 shrink-0" />
          <span>Notes</span>
          <span
            className={`hidden font-tabular text-[10px] lg:inline ${
              notesMode ? 'text-white/80' : 'text-[var(--ink-muted)]'
            }`}
          >
            (N)
          </span>
        </button>

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo || !isPlaying}
          className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconUndo className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
          <span>Undo</span>
          <span className="hidden font-tabular text-[10px] text-[var(--ink-muted)] lg:inline">
            (Z)
          </span>
        </button>

        <button
          type="button"
          onClick={onErase}
          disabled={!isPlaying}
          className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold disabled:opacity-40"
        >
          <IconErase className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
          <span>Erase</span>
        </button>

        <button
          type="button"
          onClick={onRequestRestart}
          className="btn-soft-3d flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-3 text-xs font-extrabold text-[var(--ink-secondary)] hover:text-[var(--accent-rose)]"
        >
          <IconRestart className="h-4 w-4 shrink-0" />
          <span>Restart</span>
        </button>
      </div>
    </aside>
  );
}
