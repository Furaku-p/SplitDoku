import React from 'react';
import { VARIANT_MAP } from '../data/variantCatalog.js';
import { IconClose, VariantSymbol } from './Icons.jsx';

function VariantMiniDiagram({ variantId }) {
  const cellFill = 'var(--bg-board)';
  const cellStroke = 'var(--border-cell)';
  const textFill = 'var(--ink-primary)';

  return (
    <svg
      viewBox="0 0 240 84"
      className="h-20 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]"
      aria-hidden="true"
    >
      {variantId === 'thermo' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="54" y1="42" x2="186" y2="42" stroke="var(--v-thermo)" strokeOpacity="0.4" strokeWidth="10" strokeLinecap="round" />
          <circle cx="54" cy="42" r="15" fill="var(--v-thermo)" fillOpacity="0.3" stroke="var(--v-thermo)" strokeWidth="2" />
          {['2', '4', '7', '9'].map((d, i) => (
            <text key={d} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'palindrome' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={10 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="32" y1="42" x2="208" y2="42" stroke="var(--v-palindrome)" strokeOpacity="0.45" strokeWidth="8" strokeLinecap="round" />
          {['3', '8', '2', '8', '3'].map((d, i) => (
            <text key={i} x={32 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'between' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="69" y1="42" x2="171" y2="42" stroke="var(--v-between)" strokeOpacity="0.6" strokeWidth="5" />
          <circle cx="54" cy="42" r="15" fill="none" stroke="var(--v-between)" strokeWidth="2.5" />
          <circle cx="186" cy="42" r="15" fill="none" stroke="var(--v-between)" strokeWidth="2.5" />
          {['2', '5', '6', '8'].map((d, i) => (
            <text key={i} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'whispers' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="54" y1="42" x2="186" y2="42" stroke="var(--v-whispers)" strokeOpacity="0.48" strokeWidth="8" strokeLinecap="round" />
          {['2', '8', '3', '9'].map((d, i) => (
            <text key={i} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'killer' && (
        <g>
          <rect x="64" y="18" width="56" height="48" fill={cellFill} stroke={cellStroke} />
          <rect x="120" y="18" width="56" height="48" fill={cellFill} stroke={cellStroke} />
          <rect x="69" y="23" width="102" height="38" fill="none" stroke="var(--v-killer)" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="68" y="20" width="19" height="13" rx="3" fill={cellFill} />
          <text x="77.5" y="29.5" textAnchor="middle" fill="var(--v-killer)" fontSize="9.5" fontWeight="800" fontFamily="monospace">17</text>
          <text x="92" y="49" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">8</text>
          <text x="148" y="49" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">9</text>
        </g>
      )}

      {variantId === 'arrow' && (
        <g>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={54 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <circle cx="76" cy="42" r="15" fill="none" stroke="var(--v-arrow)" strokeWidth="2.5" />
          <line x1="91" y1="42" x2="168" y2="42" stroke="var(--v-arrow)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M161 35L170 42L161 49" fill="none" stroke="var(--v-arrow)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {['9', '3', '6'].map((d, i) => (
            <text key={i} x={76 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'zipper' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={10 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          <line x1="32" y1="42" x2="208" y2="42" stroke="var(--v-zipper)" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
          <polygon points="120,27 135,42 120,57 105,42" fill="var(--v-zipper)" fillOpacity="0.24" stroke="var(--v-zipper)" strokeWidth="2" />
          {['2', '5', '8', '3', '6'].map((d, i) => (
            <text key={i} x={32 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'kropki' && (
        <g>
          <rect x="24" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="68" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="68" cy="42" r="6" fill="var(--v-kropki-w-fill)" stroke="var(--v-kropki-w-stroke)" strokeWidth="1.8" />
          <text x="46" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">4</text>
          <text x="90" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">5</text>

          <rect x="128" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="172" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="172" cy="42" r="6" fill="var(--v-kropki-b-fill)" stroke="var(--v-kropki-b-stroke)" strokeWidth="1.8" />
          <text x="150" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="194" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>
        </g>
      )}

      {variantId === 'xv' && (
        <g>
          <rect x="24" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="68" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="68" cy="42" r="8" fill="var(--v-xv-bg)" stroke="var(--v-xv-border)" />
          <text x="68" y="46" textAnchor="middle" fill="var(--v-xv-x)" fontSize="11" fontWeight="800">X</text>
          <text x="46" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="90" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>

          <rect x="128" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="172" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="172" cy="42" r="8" fill="var(--v-xv-bg)" stroke="var(--v-xv-border)" />
          <text x="172" y="46" textAnchor="middle" fill="var(--v-xv-v)" fontSize="11" fontWeight="800">V</text>
          <text x="150" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">2</text>
          <text x="194" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
        </g>
      )}

      {variantId === 'sandwich' && (
        <g>
          <rect x="12" y="28" width="26" height="26" rx="6" fill="var(--v-sandwich-bg)" stroke="var(--v-sandwich-border)" />
          <text x="25" y="45" textAnchor="middle" fill="var(--v-sandwich-text)" fontSize="12" fontWeight="800" fontFamily="monospace">11</text>
          {['1', '4', '7', '9'].map((d, i) => (
            <g key={i}>
              <rect x={48 + i * 44} y={20} width="44" height="44" fill={i === 1 || i === 2 ? 'var(--bg-selected)' : cellFill} stroke={cellStroke} />
              <text x={70 + i * 44} y="47" textAnchor="middle" fill={i === 0 || i === 3 ? 'var(--accent-rose)' : textFill} fontSize="15" fontWeight="700">{d}</text>
            </g>
          ))}
        </g>
      )}

      {variantId === 'evenodd' && (
        <g>
          <rect x="64" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <rect x="72" y="28" width="28" height="28" rx="6" fill="var(--v-even)" fillOpacity="0.22" stroke="var(--v-even)" strokeWidth="1.8" />
          <text x="86" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>

          <rect x="132" y="20" width="44" height="44" fill={cellFill} stroke={cellStroke} />
          <circle cx="154" cy="42" r="15" fill="var(--v-odd)" fillOpacity="0.22" stroke="var(--v-odd)" strokeWidth="1.8" />
          <text x="154" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>
        </g>
      )}

      {(variantId === 'classic' || variantId === 'hybrid') && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill={cellFill} stroke={cellStroke} />
          ))}
          {variantId === 'hybrid' && (
            <>
              <line x1="54" y1="42" x2="142" y2="42" stroke="var(--v-thermo)" strokeOpacity="0.38" strokeWidth="9" strokeLinecap="round" />
              <circle cx="54" cy="42" r="14" fill="var(--v-thermo)" fillOpacity="0.24" stroke="var(--v-thermo)" strokeWidth="2" />
              <circle cx="164" cy="42" r="6" fill="var(--v-kropki-w-fill)" stroke="var(--v-kropki-w-stroke)" strokeWidth="1.6" />
            </>
          )}
          {['2', '5', '8', '7'].map((d, i) => (
            <text key={i} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}
    </svg>
  );
}

export function RulesModal({ isOpen, variantIds = ['classic'], onClose }) {
  if (!isOpen) return null;

  const list = (variantIds?.length ? variantIds : ['classic'])
    .map((id) => VARIANT_MAP[id])
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <h2 id="rules-modal-title" className="text-xl font-black text-[var(--ink-primary)]">
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {list.map((v) => (
            <div key={v.id} className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/60 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-card)] shadow-xs">
                  <VariantSymbol variantId={v.id} size={20} />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">{v.name}</h3>
                  <p className="text-xs text-[var(--ink-secondary)]">{v.tagline}</p>
                </div>
              </div>

              <div className="mt-3">
                <VariantMiniDiagram variantId={v.id} />
                <p className="font-tabular mt-1.5 text-center text-[11px] font-medium text-[var(--ink-secondary)]">
                  {v.diagramNote}
                </p>
              </div>

              <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
                {v.rules.map((rule, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-coral)]" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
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
