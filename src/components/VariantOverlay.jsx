import React, { useMemo } from 'react';
import { getRow, getCol } from '../engine/sudokuEngine.js';
import { normalizeVariants } from '../engine/variantEngine.js';

/**
 * Pure SVG Variant Overlay (`viewBox="0 0 900 900"`).
 * Cell (r, c) center is (c * 100 + 50, r * 100 + 50).
 *
 * Supports two clean visual layers:
 * - `layer="under"`: Parity shapes, Thermos, Palindromes, Between Lines, Whispers, Zippers, Arrows (behind digits)
 * - `layer="over"`: Killer Cages + sum badges, Kropki Dots, XV labels (above cell borders)
 */

const cx = (idx) => getCol(idx) * 100 + 50;
const cy = (idx) => getRow(idx) * 100 + 50;

function pointsString(line) {
  return line.map((idx) => `${cx(idx)},${cy(idx)}`).join(' ');
}

/**
 * Shortens start/end of a polyline so lines meet circle perimeters cleanly (Arrows & Between Lines).
 */
function buildTrimmedPath(line, trimStart = 0, trimEnd = 0) {
  if (line.length < 2) return '';
  const pts = line.map((idx) => ({ x: cx(idx), y: cy(idx) }));

  if (trimStart > 0) {
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const len = Math.hypot(dx, dy) || 1;
    pts[0] = {
      x: pts[0].x + (dx / len) * Math.min(trimStart, len * 0.48),
      y: pts[0].y + (dy / len) * Math.min(trimStart, len * 0.48),
    };
  }

  if (trimEnd > 0) {
    const n = pts.length - 1;
    const dx = pts[n].x - pts[n - 1].x;
    const dy = pts[n].y - pts[n - 1].y;
    const len = Math.hypot(dx, dy) || 1;
    pts[n] = {
      x: pts[n].x - (dx / len) * Math.min(trimEnd, len * 0.48),
      y: pts[n].y - (dy / len) * Math.min(trimEnd, len * 0.48),
    };
  }

  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

function buildArrowHead(line) {
  if (line.length < 2) return '';
  const n = line.length - 1;
  const x1 = cx(line[n - 1]);
  const y1 = cy(line[n - 1]);
  const x2 = cx(line[n]);
  const y2 = cy(line[n]);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const tipX = x2 - ux * 12;
  const tipY = y2 - uy * 12;
  const wingLen = 20;
  const spread = 0.55; // radians ~31deg

  const cos = Math.cos(spread);
  const sin = Math.sin(spread);
  const lx = tipX - wingLen * (ux * cos - uy * sin);
  const ly = tipY - wingLen * (ux * sin + uy * cos);
  const rx = tipX - wingLen * (ux * cos + uy * sin);
  const ry = tipY - wingLen * (-ux * sin + uy * cos);

  return `M ${lx.toFixed(1)} ${ly.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${rx.toFixed(1)} ${ry.toFixed(1)}`;
}

/**
 * Generates clean inset dashed border segments for a Killer Cage.
 */
function buildKillerCageSegments(cells) {
  const cellSet = new Set(cells);
  const inset = 8;
  const segments = [];

  for (const idx of cells) {
    const r = getRow(idx);
    const c = getCol(idx);
    const x0 = c * 100;
    const y0 = r * 100;

    const hasTop = r > 0 && cellSet.has((r - 1) * 9 + c);
    const hasBottom = r < 8 && cellSet.has((r + 1) * 9 + c);
    const hasLeft = c > 0 && cellSet.has(r * 9 + (c - 1));
    const hasRight = c < 8 && cellSet.has(r * 9 + (c + 1));

    if (!hasTop) {
      segments.push([
        hasLeft ? x0 : x0 + inset,
        y0 + inset,
        hasRight ? x0 + 100 : x0 + 100 - inset,
        y0 + inset,
      ]);
    }
    if (!hasBottom) {
      segments.push([
        hasLeft ? x0 : x0 + inset,
        y0 + 100 - inset,
        hasRight ? x0 + 100 : x0 + 100 - inset,
        y0 + 100 - inset,
      ]);
    }
    if (!hasLeft) {
      segments.push([
        x0 + inset,
        hasTop ? y0 : y0 + inset,
        x0 + inset,
        hasBottom ? y0 + 100 : y0 + 100 - inset,
      ]);
    }
    if (!hasRight) {
      segments.push([
        x0 + 100 - inset,
        hasTop ? y0 : y0 + inset,
        x0 + 100 - inset,
        hasBottom ? y0 + 100 : y0 + 100 - inset,
      ]);
    }
  }

  return segments;
}

export function VariantOverlay({ variants, layer = 'under', draftLine = null, draftCage = null }) {
  const v = useMemo(() => normalizeVariants(variants), [variants]);

  if (layer === 'under') {
    return (
      <div
        data-layer="variant-overlay-under"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        <svg viewBox="0 0 900 900" preserveAspectRatio="none" className="h-full w-full">
          {/* Even / Odd Parity Markers */}
          {v.parity.even.map((idx) => (
            <rect
              key={`even-${idx}`}
              x={cx(idx) - 32}
              y={cy(idx) - 32}
              width="64"
              height="64"
              rx="10"
              fill="#5f9e7e"
              fillOpacity="0.18"
              stroke="#5f9e7e"
              strokeOpacity="0.48"
              strokeWidth="2.5"
            />
          ))}
          {v.parity.odd.map((idx) => (
            <circle
              key={`odd-${idx}`}
              cx={cx(idx)}
              cy={cy(idx)}
              r="33"
              fill="#8e7cc3"
              fillOpacity="0.18"
              stroke="#8e7cc3"
              strokeOpacity="0.48"
              strokeWidth="2.5"
            />
          ))}

          {/* Thermometers */}
          {v.thermos.map((line, i) => (
            <g key={`thermo-${i}`}>
              <polyline
                points={pointsString(line)}
                fill="none"
                stroke="#5c9ead"
                strokeOpacity="0.34"
                strokeWidth="18"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={cx(line[0])}
                cy={cy(line[0])}
                r="33"
                fill="#5c9ead"
                fillOpacity="0.28"
                stroke="#5c9ead"
                strokeOpacity="0.58"
                strokeWidth="3"
              />
            </g>
          ))}

          {/* Palindrome Lines */}
          {v.palindromes.map((line, i) => (
            <polyline
              key={`pal-${i}`}
              points={pointsString(line)}
              fill="none"
              stroke="#8e7cc3"
              strokeOpacity="0.38"
              strokeWidth="13"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* German Whispers */}
          {v.whispers.map((line, i) => (
            <polyline
              key={`whisp-${i}`}
              points={pointsString(line)}
              fill="none"
              stroke="#5f9e7e"
              strokeOpacity="0.42"
              strokeWidth="13"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Between Lines */}
          {v.betweens.map((line, i) => {
            if (line.length < 3) return null;
            const first = line[0];
            const last = line[line.length - 1];
            return (
              <g key={`between-${i}`}>
                <path
                  d={buildTrimmedPath(line, 33, 33)}
                  fill="none"
                  stroke="#c99352"
                  strokeOpacity="0.5"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={cx(first)}
                  cy={cy(first)}
                  r="33"
                  fill="#c99352"
                  fillOpacity="0.1"
                  stroke="#c99352"
                  strokeOpacity="0.72"
                  strokeWidth="4.5"
                />
                <circle
                  cx={cx(last)}
                  cy={cy(last)}
                  r="33"
                  fill="#c99352"
                  fillOpacity="0.1"
                  stroke="#c99352"
                  strokeOpacity="0.72"
                  strokeWidth="4.5"
                />
              </g>
            );
          })}

          {/* Zipper Lines */}
          {v.zippers.map((line, i) => {
            if (line.length < 3) return null;
            const midIdx = line[Math.floor(line.length / 2)];
            const mx = cx(midIdx);
            const my = cy(midIdx);
            return (
              <g key={`zipper-${i}`}>
                <polyline
                  points={pointsString(line)}
                  fill="none"
                  stroke="#c46d64"
                  strokeOpacity="0.42"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polygon
                  points={`${mx},${my - 28} ${mx + 28},${my} ${mx},${my + 28} ${mx - 28},${my}`}
                  fill="#c46d64"
                  fillOpacity="0.22"
                  stroke="#c46d64"
                  strokeOpacity="0.65"
                  strokeWidth="3"
                />
              </g>
            );
          })}

          {/* Arrow Sudoku */}
          {v.arrows.map((line, i) => {
            if (line.length < 2) return null;
            return (
              <g key={`arrow-${i}`}>
                <circle
                  cx={cx(line[0])}
                  cy={cy(line[0])}
                  r="33"
                  fill="#5c9ead"
                  fillOpacity="0.1"
                  stroke="#5c9ead"
                  strokeOpacity="0.72"
                  strokeWidth="4.5"
                />
                <path
                  d={buildTrimmedPath(line, 33, 12)}
                  fill="none"
                  stroke="#5c9ead"
                  strokeOpacity="0.66"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={buildArrowHead(line)}
                  fill="none"
                  stroke="#5c9ead"
                  strokeOpacity="0.78"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          {/* Studio Draft Line Preview */}
          {draftLine && draftLine.length > 0 && (
            <g>
              {draftLine.length > 1 && (
                <polyline
                  points={pointsString(draftLine)}
                  fill="none"
                  stroke="#e5e7eb"
                  strokeOpacity="0.6"
                  strokeWidth="10"
                  strokeDasharray="10 8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {draftLine.map((idx, pos) => (
                <circle
                  key={`draft-${idx}-${pos}`}
                  cx={cx(idx)}
                  cy={cy(idx)}
                  r={pos === 0 ? 18 : 11}
                  fill="#e5e7eb"
                  fillOpacity="0.35"
                  stroke="#e5e7eb"
                  strokeWidth="3"
                />
              ))}
            </g>
          )}

          {/* Studio Draft Killer Cage Preview */}
          {draftCage &&
            draftCage.map((idx) => (
              <rect
                key={`dcage-${idx}`}
                x={getCol(idx) * 100 + 8}
                y={getRow(idx) * 100 + 8}
                width="84"
                height="84"
                rx="6"
                fill="#c99352"
                fillOpacity="0.2"
                stroke="#c99352"
                strokeWidth="3"
                strokeDasharray="6 4"
              />
            ))}
        </svg>
      </div>
    );
  }

  // layer === 'over' (Killer Cages, Kropki Dots, XV Labels)
  return (
    <div
      data-layer="variant-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[7] overflow-hidden"
    >
      <svg viewBox="0 0 900 900" preserveAspectRatio="none" className="h-full w-full">
        {/* Killer Cages */}
        {v.cages.map((cage, i) => {
          if (!cage.cells?.length) return null;
          const sorted = cage.cells.slice().sort((a, b) => a - b);
          const anchor = sorted[0];
          const anchorX = getCol(anchor) * 100 + 6;
          const anchorY = getRow(anchor) * 100 + 5;
          const segs = buildKillerCageSegments(sorted);

          return (
            <g key={`cage-${i}`}>
              {segs.map(([x1, y1, x2, y2], sIdx) => (
                <line
                  key={sIdx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#c99352"
                  strokeOpacity="0.72"
                  strokeWidth="2.4"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
              ))}
              <rect
                x={anchorX}
                y={anchorY}
                width={String(cage.sum).length > 1 ? 30 : 21}
                height="20"
                rx="4"
                fill="#13161c"
                fillOpacity="0.92"
              />
              <text
                x={anchorX + (String(cage.sum).length > 1 ? 15 : 10.5)}
                y={anchorY + 11}
                fill="#c99352"
                fontSize="16"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {cage.sum}
              </text>
            </g>
          );
        })}

        {/* Kropki Dots */}
        {v.kropki.map((dot, i) => {
          const mx = (cx(dot.a) + cx(dot.b)) / 2;
          const my = (cy(dot.a) + cy(dot.b)) / 2;
          const isWhite = dot.type === 'white';
          return (
            <circle
              key={`kropki-${i}`}
              cx={mx}
              cy={my}
              r="10.5"
              fill={isWhite ? '#e5e7eb' : '#13161c'}
              stroke={isWhite ? '#13161c' : '#e5e7eb'}
              strokeWidth="2.6"
            />
          );
        })}

        {/* XV Markers */}
        {v.xv.map((pair, i) => {
          const mx = (cx(pair.a) + cx(pair.b)) / 2;
          const my = (cy(pair.a) + cy(pair.b)) / 2;
          const isX = pair.type === 'X';
          return (
            <g key={`xv-${i}`}>
              <circle
                cx={mx}
                cy={my}
                r="13"
                fill="#13161c"
                stroke="#2d3340"
                strokeWidth="1.5"
              />
              <text
                x={mx}
                y={my + 0.5}
                fill={isX ? '#c99352' : '#e5e7eb'}
                fontSize="18"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {pair.type}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
