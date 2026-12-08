import React from 'react';
import { SABOTAGE_POWERUPS } from '../engine/sabotageEngine.js';
import { IconClose, IconZap, PowerUpIcon } from './Icons.jsx';

const SECTIONS = [
  {
    key: 'time',
    title: 'Time-Based Sabotages (30s + 5s Post-Sabotage Shield)',
    badge: 'Category A · 4 Power-Ups',
    accent: 'text-[var(--accent-rose)]',
  },
  {
    key: 'step',
    title: 'Step-Based Sabotages (Expire After N Pen Digits)',
    badge: 'Category B · 3 Power-Ups',
    accent: 'text-[var(--accent-coral)]',
  },
  {
    key: 'self',
    title: 'Self & Tactical Power-Ups',
    badge: 'Category C · 6 Power-Ups',
    accent: 'text-[var(--accent-teal)]',
  },
];

/**
 * Power-Up Codex Modal (? Help Button in Sabotage HUD)
 * Explains all 13 Power-Ups, icons, categories, durations/steps, and mechanics.
 */
export function SabotageCodexModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sabotage Power-Up Codex"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]">
              <IconZap className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)]">
                Sabotage Power-Up Codex
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                2-slot Backpack · 1 random Power-Up every 90s (held if full) · 13 Power-Ups total
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Codex"
            className="rounded-xl p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable 13 Power-Ups Roster */}
        <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
          {SECTIONS.map((sec) => {
            const items = SABOTAGE_POWERUPS.filter((p) => p.category === sec.key);
            return (
              <section key={sec.key}>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                  <h3 className={`text-xs font-black uppercase tracking-wider ${sec.accent}`}>
                    {sec.title}
                  </h3>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                    {sec.badge}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3"
                    >
                      <span
                        style={{ color: item.accent }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]"
                      >
                        <PowerUpIcon type={item.id} size={22} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-black text-[var(--ink-primary)]">
                            {item.name}
                          </span>
                          <span className="font-tabular rounded-full bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-secondary)]">
                            {item.durationSec > 0
                              ? `${item.durationSec}s`
                              : item.stepsRequired > 0
                                ? `${item.stepsRequired} Pen Steps`
                                : 'Instant'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-primary-3d rounded-2xl px-5 py-2.5 text-xs font-extrabold"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
