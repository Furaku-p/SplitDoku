import React, { useState } from 'react';
import { IconClose, IconTrash, IconSun, IconMoon } from './Icons.jsx';

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--bg-subtle)] px-4 py-3">
      <div>
        <div className="text-sm font-bold text-[var(--ink-primary)]">{label}</div>
        {description && (
          <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">{description}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]'
            : 'border-[var(--border-card-lip)] bg-[var(--bg-card)]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full shadow-xs transition-transform ${
            checked
              ? 'translate-x-5 bg-white'
              : 'translate-x-1 bg-[var(--ink-muted)]'
          }`}
        />
      </button>
    </div>
  );
}

export function OptionsModal({ isOpen, options, onUpdateOptions, onResetProgress, onClose }) {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const isDark = options.theme === 'dark';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="options-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <h2 id="options-modal-title" className="text-xl font-black text-[var(--ink-primary)]">
            Options
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {/* Light / Dark Theme Segmented Selector */}
        <div className="mb-3 rounded-2xl bg-[var(--bg-subtle)] p-3">
          <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Theme
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateOptions({ theme: 'light' })}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold transition-all ${
                !isDark
                  ? 'btn-primary-3d'
                  : 'border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <IconSun className="h-4 w-4" />
              <span>Warm Light</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateOptions({ theme: 'dark' })}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold transition-all ${
                isDark
                  ? 'btn-primary-3d'
                  : 'border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <IconMoon className="h-4 w-4" />
              <span>Cozy Dark</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <ToggleRow
            label="Master Sound"
            description="Soft acoustic chimes & feedback"
            checked={options.masterSound}
            onChange={(val) => onUpdateOptions({ masterSound: val })}
          />
          <ToggleRow
            label="Subtle Click SFX"
            description="Gentle taps when selecting cells or notes"
            checked={options.clickSfx}
            onChange={(val) => onUpdateOptions({ clickSfx: val })}
          />
          <ToggleRow
            label="Show Coordinates (A–I / 1–9)"
            description="Row and column labels around the grid"
            checked={options.showCoords}
            onChange={(val) => onUpdateOptions({ showCoords: val })}
          />
        </div>

        {/* Prominent Reset All Progress Section (preserves Board Studio custom boards) */}
        <div className="mt-5 border-t border-[var(--border-card)] pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="btn-soft-3d inline-flex w-full items-center justify-center gap-2 rounded-2xl border-[var(--accent-rose)]/45 px-4 py-3 text-xs font-extrabold text-[var(--accent-rose)]"
            >
              <IconTrash className="h-4 w-4" />
              <span>Reset All Progress</span>
            </button>
          ) : (
            <div className="rounded-2xl border border-[var(--accent-rose)]/55 bg-[var(--accent-rose)]/10 p-4 text-center">
              <p className="text-xs font-bold leading-relaxed text-[var(--ink-primary)]">
                Are you sure? This clears all scores, stars, tries, and saved board states.
              </p>
              <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Custom boards saved in Board Studio will be kept safely.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="flex-1 rounded-xl bg-[var(--accent-rose)] px-3 py-2 text-xs font-extrabold text-white"
                >
                  Yes, Reset All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="btn-soft-3d flex-1 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
