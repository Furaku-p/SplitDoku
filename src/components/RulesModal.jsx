import React from 'react';
import { VARIANT_MAP } from '../data/variantCatalog.js';
import { IconClose, VariantSymbol } from './Icons.jsx';

function VariantMiniDiagram({ variantId }) {
  const cellStroke = '#3f4758';
  const textFill = '#e5e7eb';

  return (
    <svg
      viewBox="0 0 240 84"
      className="h-20 w-full rounded-xl border border-[#2d3340] bg-[#13161c]"
      aria-hidden="true"
    >
      {variantId === 'thermo' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <line x1="54" y1="42" x2="186" y2="42" stroke="#5c9ead" strokeOpacity="0.45" strokeWidth="10" strokeLinecap="round" />
          <circle cx="54" cy="42" r="15" fill="#5c9ead" fillOpacity="0.3" stroke="#5c9ead" strokeWidth="2" />
          {['2', '4', '7', '9'].map((d, i) => (
            <text key={d} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'palindrome' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={10 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <line x1="32" y1="42" x2="208" y2="42" stroke="#8e7cc3" strokeOpacity="0.5" strokeWidth="8" strokeLinecap="round" />
          {['3', '8', '2', '8', '3'].map((d, i) => (
            <text key={i} x={32 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'between' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <line x1="69" y1="42" x2="171" y2="42" stroke="#c99352" strokeOpacity="0.6" strokeWidth="5" />
          <circle cx="54" cy="42" r="15" fill="none" stroke="#c99352" strokeWidth="2.5" />
          <circle cx="186" cy="42" r="15" fill="none" stroke="#c99352" strokeWidth="2.5" />
          {['2', '5', '6', '8'].map((d, i) => (
            <text key={i} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'whispers' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <line x1="54" y1="42" x2="186" y2="42" stroke="#5f9e7e" strokeOpacity="0.52" strokeWidth="8" strokeLinecap="round" />
          {['2', '8', '3', '9'].map((d, i) => (
            <text key={i} x={54 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'killer' && (
        <g>
          <rect x="64" y="18" width="56" height="48" fill="#1b1f27" stroke={cellStroke} />
          <rect x="120" y="18" width="56" height="48" fill="#1b1f27" stroke={cellStroke} />
          <rect x="69" y="23" width="102" height="38" fill="none" stroke="#c99352" strokeWidth="1.8" strokeDasharray="4 3" />
          <rect x="68" y="21" width="18" height="12" rx="2" fill="#13161c" />
          <text x="77" y="30" textAnchor="middle" fill="#c99352" fontSize="9.5" fontWeight="700" fontFamily="monospace">17</text>
          <text x="92" y="49" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">8</text>
          <text x="148" y="49" textAnchor="middle" fill={textFill} fontSize="16" fontWeight="700">9</text>
        </g>
      )}

      {variantId === 'arrow' && (
        <g>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={54 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <circle cx="76" cy="42" r="15" fill="none" stroke="#5c9ead" strokeWidth="2.5" />
          <line x1="91" y1="42" x2="168" y2="42" stroke="#5c9ead" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M161 35L170 42L161 49" fill="none" stroke="#5c9ead" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {['9', '3', '6'].map((d, i) => (
            <text key={i} x={76 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'zipper' && (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={10 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          <line x1="32" y1="42" x2="208" y2="42" stroke="#c46d64" strokeOpacity="0.5" strokeWidth="7" strokeLinecap="round" />
          <polygon points="120,27 135,42 120,57 105,42" fill="#c46d64" fillOpacity="0.25" stroke="#c46d64" strokeWidth="2" />
          {['2', '5', '8', '3', '6'].map((d, i) => (
            <text key={i} x={32 + i * 44} y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">{d}</text>
          ))}
        </g>
      )}

      {variantId === 'kropki' && (
        <g>
          <rect x="24" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <rect x="68" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <circle cx="68" cy="42" r="6" fill="#e5e7eb" stroke="#13161c" strokeWidth="1.5" />
          <text x="46" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">4</text>
          <text x="90" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">5</text>

          <rect x="128" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <rect x="172" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <circle cx="172" cy="42" r="6" fill="#13161c" stroke="#e5e7eb" strokeWidth="1.8" />
          <text x="150" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="194" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>
        </g>
      )}

      {variantId === 'xv' && (
        <g>
          <rect x="24" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <rect x="68" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <circle cx="68" cy="42" r="8" fill="#13161c" stroke="#2d3340" />
          <text x="68" y="46" textAnchor="middle" fill="#c99352" fontSize="11" fontWeight="800">X</text>
          <text x="46" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
          <text x="90" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>

          <rect x="128" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <rect x="172" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <circle cx="172" cy="42" r="8" fill="#13161c" stroke="#2d3340" />
          <text x="172" y="46" textAnchor="middle" fill="#e5e7eb" fontSize="11" fontWeight="800">V</text>
          <text x="150" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">2</text>
          <text x="194" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">3</text>
        </g>
      )}

      {variantId === 'sandwich' && (
        <g>
          <rect x="12" y="28" width="26" height="26" rx="6" fill="#c46d64" fillOpacity="0.2" stroke="#c46d64" />
          <text x="25" y="45" textAnchor="middle" fill="#c46d64" fontSize="12" fontWeight="700" fontFamily="monospace">11</text>
          {['1', '4', '7', '9'].map((d, i) => (
            <g key={i}>
              <rect x={48 + i * 44} y={20} width="44" height="44" fill={i === 1 || i === 2 ? '#242934' : '#1b1f27'} stroke={cellStroke} />
              <text x={70 + i * 44} y="47" textAnchor="middle" fill={i === 0 || i === 3 ? '#c46d64' : textFill} fontSize="15" fontWeight="700">{d}</text>
            </g>
          ))}
        </g>
      )}

      {variantId === 'evenodd' && (
        <g>
          <rect x="64" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <rect x="72" y="28" width="28" height="28" rx="5" fill="#5f9e7e" fillOpacity="0.24" stroke="#5f9e7e" strokeWidth="1.6" />
          <text x="86" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">6</text>

          <rect x="132" y="20" width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          <circle cx="154" cy="42" r="15" fill="#8e7cc3" fillOpacity="0.24" stroke="#8e7cc3" strokeWidth="1.6" />
          <text x="154" y="47" textAnchor="middle" fill={textFill} fontSize="15" fontWeight="700">7</text>
        </g>
      )}

      {(variantId === 'classic' || variantId === 'hybrid') && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={32 + i * 44} y={20} width="44" height="44" fill="#1b1f27" stroke={cellStroke} />
          ))}
          {variantId === 'hybrid' && (
            <>
              <line x1="54" y1="42" x2="142" y2="42" stroke="#5c9ead" strokeOpacity="0.38" strokeWidth="9" strokeLinecap="round" />
              <circle cx="54" cy="42" r="14" fill="#5c9ead" fillOpacity="0.25" stroke="#5c9ead" strokeWidth="2" />
              <circle cx="164" cy="42" r="6" fill="#e5e7eb" stroke="#13161c" strokeWidth="1.5" />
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2d3340] pb-3.5">
          <h2 id="rules-modal-title" className="text-base font-bold tracking-wide text-[#e5e7eb]">
            Variant Rules Guide
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9ca3af] transition-colors hover:bg-[#242934] hover:text-[#e5e7eb]"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-5">
          {list.map((v) => (
            <div key={v.id} className="rounded-xl border border-[#2d3340] bg-[#161a21] p-4">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg border"
                  style={{ borderColor: `${v.color}48`, backgroundColor: `${v.color}18` }}
                >
                  <VariantSymbol variantId={v.id} size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#e5e7eb]">{v.name}</h3>
                  <p className="text-xs text-[#9ca3af]">{v.tagline}</p>
                </div>
              </div>

              <div className="mt-3">
                <VariantMiniDiagram variantId={v.id} />
                <p className="mt-1.5 text-center font-mono text-[11px] text-[#9ca3af]">
                  {v.diagramNote}
                </p>
              </div>

              <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#d1d5db]">
                {v.rules.map((rule, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: v.color }} />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#373f51] bg-[#242934] px-4 py-2 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
