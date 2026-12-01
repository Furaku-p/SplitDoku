import React, { useState } from 'react';
import { IconClose, IconSettings, IconTrash } from './Icons.jsx';

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#2d3340] bg-[#13161c] px-4 py-3">
      <div>
        <div className="text-sm font-semibold text-[#e5e7eb]">{label}</div>
        {description && <div className="mt-0.5 text-xs text-[#9ca3af]">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? 'border-[#5f9e7e] bg-[#5f9e7e]/35'
            : 'border-[#3d4556] bg-[#242934]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full transition-transform ${
            checked ? 'translate-x-5 bg-[#e5e7eb]' : 'translate-x-1 bg-[#9ca3af]'
          }`}
        />
      </button>
    </div>
  );
}

export function OptionsModal({ isOpen, options, onUpdateOptions, onResetProgress, onClose }) {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="options-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter w-full max-w-md rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2d3340] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#242934] text-[#9ca3af]">
              <IconSettings className="h-4 w-4" />
            </span>
            <h2 id="options-modal-title" className="text-base font-bold tracking-wide text-[#e5e7eb]">
              Options
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9ca3af] transition-colors hover:bg-[#242934] hover:text-[#e5e7eb]"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <ToggleRow
            label="Master Sound"
            description="Soft synthesized Web Audio cues for placements & clears"
            checked={options.masterSound}
            onChange={(val) => onUpdateOptions({ masterSound: val })}
          />
          <ToggleRow
            label="Subtle Click SFX"
            description="Gentle tactile clicks when selecting cells or toggling notes"
            checked={options.clickSfx}
            onChange={(val) => onUpdateOptions({ clickSfx: val })}
          />
          <ToggleRow
            label="Casual Unlimited Strikes"
            description={
              options.casualMode
                ? 'Active: Unlimited mistakes (no strikeout limit)'
                : 'Off: Classic 3-Strike challenge limit'
            }
            checked={options.casualMode}
            onChange={(val) => onUpdateOptions({ casualMode: val })}
          />
          <ToggleRow
            label="Show Coordinates (A–I / 1–9)"
            description="Display row and column headers around the 9×9 grid"
            checked={options.showCoords}
            onChange={(val) => onUpdateOptions({ showCoords: val })}
          />
        </div>

        {/* Danger Zone: Reset All Progress */}
        <div className="mt-5 border-t border-[#2d3340] pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c46d64]/40 bg-[#c46d64]/10 px-4 py-2.5 text-xs font-semibold tracking-wide text-[#c46d64] transition-colors hover:bg-[#c46d64]/20"
            >
              <IconTrash className="h-3.5 w-3.5" />
              Reset All Progress
            </button>
          ) : (
            <div className="rounded-xl border border-[#c46d64]/50 bg-[#c46d64]/12 p-3">
              <p className="text-xs text-[#e5e7eb]">
                Clear all saved boards, timers, and completion badges? (Custom boards in Studio are kept.)
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="flex-1 rounded-lg bg-[#c46d64] px-3 py-1.5 text-xs font-bold text-[#13161c] hover:opacity-90"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-lg border border-[#373f51] bg-[#242934] px-3 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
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
