import React, { useMemo } from 'react';
import { getRow, getCol } from '../engine/sudokuEngine.js';
import { normalizeVariants } from '../engine/variantEngine.js';

/**
 * Pure SVG Variant Overlay (`viewBox="0 0 900 900"`).
 * Uses theme-adaptive CSS variables so every variant has crisp contrast
 * in both Warm Cream Light Mode and Cozy Midnight Dark Mode.
 *
 * Line endpoint policy:
 * Intermediate waypoints pass through cell centers (c * 100 + 50, r * 100 + 50),
 * while the final segment terminates ~24 SVG units short of the final cell center
 * so converging lines never collide directly over the center digit.
 */

const LINE_END_TRIM = 24;
const BETWEEN_CIRCLE_R = 25;
const BETWEEN_START_OFFSET = 14;
const BETWEEN_END_OFFSET = 18;

const cx = (idx) => getCol(idx) * 100 + 50;
const cy = (idx) => getRow(idx) * 100 + 50;

/**
 * Returns a point moved `distance` units from `from` toward `to`.
 */
function offsetPointAlong(from, to, distance) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const step = Math.min(distance, len * 0.48);
  return {
    x: from.x + (dx / len) * step,
    y: from.y + (dy / len) * step,
  };
}

/**
 * Builds an SVG path string where intermediate waypoints pass through cell centers
 * and the start/end segments are trimmed cleanly by `trimStart` / `trimEnd` units.
 */
function buildTrimmedPath(line, trimStart = 0, trimEnd = LINE_END_TRIM) {
  if (!line || line.length < 2) return '';
  const pts = line.map((idx) => ({ x: cx(idx), y: cy(idx) }));

  if (pts.length === 2) {
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const len = Math.hypot(dx, dy) || 1;
    const maxTrim = Math.max(0, len - 8);
    const totalTrim = trimStart + trimEnd;
    const scale = totalTrim > maxTrim && totalTrim > 0 ? maxTrim / totalTrim : 1;
    const s = trimStart * scale;
    const e = trimEnd * scale;
    const ux = dx / len;
    const uy = dy / len;
    const p0 = { x: pts[0].x + ux * s, y: pts[0].y + uy * s };
    const p1 = { x: pts[1].x - ux * e, y: pts[1].y - uy * e };
    return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  if (trimStart > 0) {
    pts[0] = offsetPointAlong(pts[0], pts[1], trimStart);
  }
  if (trimEnd > 0) {
    const n = pts.length - 1;
    pts[n] = offsetPointAlong(pts[n], pts[n - 1], trimEnd);
  }

  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

function buildArrowHead(line, tipOffset = LINE_END_TRIM) {
  if (!line || line.length < 2) return '';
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
  const actualOffset = Math.min(tipOffset, len * 0.45);
  const tipX = x2 - ux * actualOffset;
  const tipY = y2 - uy * actualOffset;
  const wingLen = 19;
  const spread = 0.56;

  const cos = Math.cos(spread);
  const sin = Math.sin(spread);
  const lx = tipX - wingLen * (ux * cos - uy * sin);
  const ly = tipY - wingLen * (ux * sin + uy * cos);
  const rx = tipX - wingLen * (ux * cos + uy * sin);
  const ry = tipY - wingLen * (-ux * sin + uy * cos);

  return `M ${lx.toFixed(1)} ${ly.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${rx.toFixed(1)} ${ry.toFixed(1)}`;
}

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
      segments.push([hasLeft ? x0 : x0 + inset, y0 + inset, hasRight ? x0 + 100 : x0 + 100 - inset, y0 + inset]);
    }
    if (!hasBottom) {
      segments.push([hasLeft ? x0 : x0 + inset, y0 + 100 - inset, hasRight ? x0 + 100 : x0 + 100 - inset, y0 + 100 - inset]);
    }
    if (!hasLeft) {
      segments.push([x0 + inset, hasTop ? y0 : y0 + inset, x0 + inset, hasBottom ? y0 + 100 : y0 + 100 - inset]);
    }
    if (!hasRight) {
      segments.push([x0 + 100 - inset, hasTop ? y0 : y0 + inset, x0 + 100 - inset, hasBottom ? y0 + 100 : y0 + 100 - inset]);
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
              rx="12"
              fill="var(--v-even)"
              fillOpacity="0.2"
              stroke="var(--v-even)"
              strokeOpacity="0.55"
              strokeWidth="2.8"
            />
          ))}
          {v.parity.odd.map((idx) => (
            <circle
              key={`odd-${idx}`}
              cx={cx(idx)}
              cy={cy(idx)}
              r="33"
              fill="var(--v-odd)"
              fillOpacity="0.2"
              stroke="var(--v-odd)"
              strokeOpacity="0.55"
              strokeWidth="2.8"
            />
          ))}

          {/* Thermometers (tip stops ~24 units short of final cell center) */}
          {v.thermos.map((line, i) => (
            <g key={`thermo-${i}`}>
              <path
                d={buildTrimmedPath(line, 0, LINE_END_TRIM)}
                fill="none"
                stroke="var(--v-thermo)"
                strokeOpacity="0.34"
                strokeWidth="19"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={cx(line[0])}
                cy={cy(line[0])}
                r="33"
                fill="var(--v-thermo)"
                fillOpacity="0.28"
                stroke="var(--v-thermo)"
                strokeOpacity="0.65"
                strokeWidth="3"
              />
            </g>
          ))}

          {/* Palindrome Lines (trimmed ~24 units short of final cell center) */}
          {v.palindromes.map((line, i) => (
            <path
              key={`pal-${i}`}
              d={buildTrimmedPath(line, 0, LINE_END_TRIM)}
              fill="none"
              stroke="var(--v-palindrome)"
              strokeOpacity="0.38"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* German Whispers (trimmed ~24 units short of final cell center) */}
          {v.whispers.map((line, i) => (
            <path
              key={`whisp-${i}`}
              d={buildTrimmedPath(line, 0, LINE_END_TRIM)}
              fill="none"
              stroke="var(--v-whispers)"
              strokeOpacity="0.4"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Between Lines (offset endpoint circles + trimmed connecting line) */}
          {v.betweens.map((line, i) => {
            if (line.length < 3) return null;
            const n = line.length - 1;
            const pStart = offsetPointAlong(
              { x: cx(line[0]), y: cy(line[0]) },
              { x: cx(line[1]), y: cy(line[1]) },
              BETWEEN_START_OFFSET
            );
            const pEnd = offsetPointAlong(
              { x: cx(line[n]), y: cy(line[n]) },
              { x: cx(line[n - 1]), y: cy(line[n - 1]) },
              BETWEEN_END_OFFSET
            );
            return (
              <g key={`between-${i}`}>
                <path
                  d={buildTrimmedPath(
                    line,
                    BETWEEN_START_OFFSET + BETWEEN_CIRCLE_R,
                    BETWEEN_END_OFFSET + BETWEEN_CIRCLE_R
                  )}
                  fill="none"
                  stroke="var(--v-between)"
                  strokeOpacity="0.55"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={pStart.x}
                  cy={pStart.y}
                  r={BETWEEN_CIRCLE_R}
                  fill="var(--v-between)"
                  fillOpacity="0.14"
                  stroke="var(--v-between)"
                  strokeOpacity="0.78"
                  strokeWidth="4.5"
                />
                <circle
                  cx={pEnd.x}
                  cy={pEnd.y}
                  r={BETWEEN_CIRCLE_R}
                  fill="var(--v-between)"
                  fillOpacity="0.14"
                  stroke="var(--v-between)"
                  strokeOpacity="0.78"
                  strokeWidth="4.5"
                />
              </g>
            );
          })}

          {/* Zipper Lines (trimmed ~24 units short of final cell center) */}
          {v.zippers.map((line, i) => {
            if (line.length < 3) return null;
            const midIdx = line[Math.floor(line.length / 2)];
            const mx = cx(midIdx);
            const my = cy(midIdx);
            return (
              <g key={`zipper-${i}`}>
                <path
                  d={buildTrimmedPath(line, 0, LINE_END_TRIM)}
                  fill="none"
                  stroke="var(--v-zipper)"
                  strokeOpacity="0.42"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polygon
                  points={`${mx},${my - 28} ${mx + 28},${my} ${mx},${my + 28} ${mx - 28},${my}`}
                  fill="var(--v-zipper)"
                  fillOpacity="0.22"
                  stroke="var(--v-zipper)"
                  strokeOpacity="0.7"
                  strokeWidth="3"
                />
              </g>
            );
          })}

          {/* Arrow Sudoku (shaft & arrowhead stop ~24 units short of final cell center) */}
          {v.arrows.map((line, i) => {
            if (line.length < 2) return null;
            return (
              <g key={`arrow-${i}`}>
                <circle
                  cx={cx(line[0])}
                  cy={cy(line[0])}
                  r="33"
                  fill="var(--v-arrow)"
                  fillOpacity="0.12"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.75"
                  strokeWidth="4.5"
                />
                <path
                  d={buildTrimmedPath(line, 33, LINE_END_TRIM)}
                  fill="none"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.68"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={buildArrowHead(line, LINE_END_TRIM)}
                  fill="none"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.82"
                  strokeWidth="6.5"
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
                <path
                  d={buildTrimmedPath(draftLine, 0, LINE_END_TRIM)}
                  fill="none"
                  stroke="var(--accent-coral)"
                  strokeOpacity="0.65"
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
                  fill="var(--accent-coral)"
                  fillOpacity="0.3"
                  stroke="var(--accent-coral)"
                  strokeWidth="3"
                />
              ))}
            </g>
          )}

          {/* Studio Draft Cage Preview */}
          {draftCage &&
            draftCage.map((idx) => (
              <rect
                key={`dcage-${idx}`}
                x={getCol(idx) * 100 + 8}
                y={getRow(idx) * 100 + 8}
                width="84"
                height="84"
                rx="8"
                fill="var(--v-killer)"
                fillOpacity="0.2"
                stroke="var(--v-killer)"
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
                  stroke="var(--v-killer)"
                  strokeOpacity="0.82"
                  strokeWidth="2.6"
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
                fill="var(--bg-board)"
                fillOpacity="0.94"
              />
              <text
                x={anchorX + (String(cage.sum).length > 1 ? 15 : 10.5)}
                y={anchorY + 11}
                fill="var(--v-killer)"
                fontSize="16"
                fontWeight="800"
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
              r="11"
              fill={isWhite ? 'var(--v-kropki-w-fill)' : 'var(--v-kropki-b-fill)'}
              stroke={isWhite ? 'var(--v-kropki-w-stroke)' : 'var(--v-kropki-b-stroke)'}
              strokeWidth="2.8"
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
                r="13.5"
                fill="var(--v-xv-bg)"
                stroke="var(--v-xv-border)"
                strokeWidth="1.8"
              />
              <text
                x={mx}
                y={my + 0.5}
                fill={isX ? 'var(--v-xv-x)' : 'var(--v-xv-v)'}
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
