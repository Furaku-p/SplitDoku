import React, { useMemo } from 'react';
import { getRow, getCol } from '../engine/sudokuEngine.js';
import { normalizeVariants } from '../engine/variantEngine.js';

/**
 * Pure SVG Variant Overlay (`viewBox="0 0 900 900"`).
 * Uses theme-adaptive CSS variables so every variant has crisp contrast
 * in both Warm Cream Light Mode and Cozy Midnight Dark Mode.
 *
 * Universal Line Endpoint Policy (Solo, Versus & Co-Op):
 * - Bulb / circle anchors (Thermo bulb, Arrow circle, Between endpoints) stay centered at (cx, cy).
 * - Non-bulb line starts (Palindrome, Whispers, Zipper) and ALL non-circle line end tips
 *   stop 26 SVG units (26% of cell width) short of the cell center along their segment
 *   with rounded caps so separate lines sharing a cell never collide or merge visually.
 * - Cross-Board lines render continuous thick lines with glowing directional portal bridges
 *   at exit/entry cell edges, and Cross-Board XV / Kropki render bold centered background glyphs.
 */

const LINE_TIP_OFFSET = 26; // 26% of 100-unit cell
const BETWEEN_CIRCLE_R = 28;
const ARROW_CIRCLE_R = 33;
const PORTAL_TAIL_LEN = 44;

const cx = (idx) => getCol(idx) * 100 + 50;
const cy = (idx) => getRow(idx) * 100 + 50;

/**
 * Returns a point moved `distance` units from `from` toward `to`.
 */
function offsetPointAlong(from, to, distance) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const step = Math.min(distance, len * 0.46);
  return {
    x: from.x + (dx / len) * step,
    y: from.y + (dy / len) * step,
  };
}

/**
 * Builds an SVG path where intermediate waypoints pass through cell centers
 * and start/end segments are offset cleanly away from cell centers by `trimStart` / `trimEnd`.
 */
function buildTrimmedPath(line, trimStart = 0, trimEnd = LINE_TIP_OFFSET) {
  if (!line || line.length < 2) return '';
  const pts = line.map((idx) => ({ x: cx(idx), y: cy(idx) }));

  if (pts.length === 2) {
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const len = Math.hypot(dx, dy) || 1;
    const maxTrim = Math.max(0, len - 10);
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

function buildArrowHead(line, tipOffset = LINE_TIP_OFFSET) {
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

/**
 * Computes a directional chevron SVG path at `(tipX, tipY)` pointing along unit vector `(ux, uy)`.
 */
function buildChevronAt(tipX, tipY, ux, uy, wingLen = 13) {
  const spread = 0.62;
  const cos = Math.cos(spread);
  const sin = Math.sin(spread);
  const lx = tipX - wingLen * (ux * cos - uy * sin);
  const ly = tipY - wingLen * (ux * sin + uy * cos);
  const rx = tipX - wingLen * (ux * cos + uy * sin);
  const ry = tipY - wingLen * (-ux * sin + uy * cos);
  return `M ${lx.toFixed(1)} ${ly.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${rx.toFixed(1)} ${ry.toFixed(1)}`;
}

/**
 * Builds a Cross-Board continuous line path with a glowing directional portal tail
 * extending toward the cell edge at the exit (Board 1) or entry (Board 2) transition cell.
 */
function buildCrossLineGeometry(line, role, trimStart = 0, trimEnd = LINE_TIP_OFFSET) {
  if (!line || line.length < 2) return null;
  const pts = line.map((idx) => ({ x: cx(idx), y: cy(idx) }));
  const n = pts.length - 1;
  const isExit = role === 'start' || role === 'bulb';

  if (isExit) {
    // Board 1: start -> ... -> exit cell -> directional portal tail to cell edge
    if (trimStart > 0) {
      pts[0] = offsetPointAlong(pts[0], pts[1], trimStart);
    }
    const prev = pts[n - 1];
    const last = pts[n];
    const dx = last.x - prev.x;
    const dy = last.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const tailTip = {
      x: last.x + ux * PORTAL_TAIL_LEN,
      y: last.y + uy * PORTAL_TAIL_LEN,
    };
    const fullPts = [...pts, tailTip];
    return {
      pathD: fullPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
      portalPoint: tailTip,
      ux,
      uy,
    };
  }

  // Board 2: directional portal entry from cell edge -> entry cell -> ... -> trimmed end tip
  const first = pts[0];
  const second = pts[1];
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const entryEdge = {
    x: first.x - ux * PORTAL_TAIL_LEN,
    y: first.y - uy * PORTAL_TAIL_LEN,
  };
  if (trimEnd > 0) {
    pts[n] = offsetPointAlong(pts[n], pts[n - 1], trimEnd);
  }
  const fullPts = [entryEdge, ...pts];
  return {
    pathD: fullPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    portalPoint: entryEdge,
    ux,
    uy,
  };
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
      segments.push({ side: 'top', idx, x1: hasLeft ? x0 : x0 + inset, y1: y0 + inset, x2: hasRight ? x0 + 100 : x0 + 100 - inset, y2: y0 + inset });
    }
    if (!hasBottom) {
      segments.push({ side: 'bottom', idx, x1: hasLeft ? x0 : x0 + inset, y1: y0 + 100 - inset, x2: hasRight ? x0 + 100 : x0 + 100 - inset, y2: y0 + 100 - inset });
    }
    if (!hasLeft) {
      segments.push({ side: 'left', idx, x1: x0 + inset, y1: hasTop ? y0 : y0 + inset, x2: x0 + inset, y2: hasBottom ? y0 + 100 : y0 + 100 - inset });
    }
    if (!hasRight) {
      segments.push({ side: 'right', idx, x1: x0 + 100 - inset, y1: hasTop ? y0 : y0 + inset, x2: x0 + 100 - inset, y2: hasBottom ? y0 + 100 : y0 + 100 - inset });
    }
  }

  return segments;
}

/**
 * Picks 1 outer edge of a Split Twin Killer Cage to render as an open dashed bridge
 * (signifying continuation onto the partner's board).
 */
function buildSplitKillerCage(cells) {
  const allSegs = buildKillerCageSegments(cells);
  // Prefer right or bottom outer edge on the last cell so top-left sum label is never crowded
  const bridgeIdx = allSegs.findIndex((s) => s.side === 'right') !== -1
    ? allSegs.findIndex((s) => s.side === 'right')
    : allSegs.findIndex((s) => s.side === 'bottom') !== -1
      ? allSegs.findIndex((s) => s.side === 'bottom')
      : allSegs.length - 1;

  const bridgeSeg = bridgeIdx >= 0 ? allSegs[bridgeIdx] : null;
  const closedSegs = allSegs.filter((_, i) => i !== bridgeIdx);
  return { closedSegs, bridgeSeg };
}

export function VariantOverlay({
  variants,
  crossClues = null,
  layer = 'under',
  draftLine = null,
  draftCage = null,
}) {
  const v = useMemo(() => normalizeVariants(variants), [variants]);
  const xc = useMemo(
    () => ({
      xv: Array.isArray(crossClues?.xv) ? crossClues.xv : [],
      kropki: Array.isArray(crossClues?.kropki) ? crossClues.kropki : [],
      evenodd: Array.isArray(crossClues?.evenodd) ? crossClues.evenodd : [],
      thermos: Array.isArray(crossClues?.thermos) ? crossClues.thermos : [],
      arrows: Array.isArray(crossClues?.arrows) ? crossClues.arrows : [],
      palindromes: Array.isArray(crossClues?.palindromes) ? crossClues.palindromes : [],
      betweens: Array.isArray(crossClues?.betweens) ? crossClues.betweens : [],
      whispers: Array.isArray(crossClues?.whispers) ? crossClues.whispers : [],
      cages: Array.isArray(crossClues?.cages) ? crossClues.cages : [],
    }),
    [crossClues]
  );

  // Reusable symbol-free glowing purple-rainbow ring for partner mystery single-cell clues
  const renderMysteryCellRing = (cellIdx, key) => {
    const x = cx(cellIdx);
    const y = cy(cellIdx);
    return (
      <g key={key}>
        <circle cx={x} cy={y} r="41" fill="url(#coopRainbowRing)" fillOpacity="0.11" />
        <circle
          cx={x}
          cy={y}
          r="35"
          fill="none"
          stroke="url(#coopRainbowRing)"
          strokeOpacity="0.35"
          strokeWidth="6.5"
        />
        <circle
          cx={x}
          cy={y}
          r="35"
          fill="none"
          stroke="url(#coopRainbowRing)"
          strokeOpacity="0.92"
          strokeWidth="3.1"
        />
        <circle
          cx={x}
          cy={y}
          r="27"
          fill="none"
          stroke="url(#coopRainbowRing)"
          strokeOpacity="0.48"
          strokeWidth="1.8"
          strokeDasharray="5 5"
        />
      </g>
    );
  };

  // Reusable glowing directional portal ring + edge connector ⇄ + P1/P2 segment tag
  const renderLinePortalCue = (geom, isP1Exit) => {
    const px = Math.max(18, Math.min(882, geom.portalPoint.x));
    const py = Math.max(18, Math.min(882, geom.portalPoint.y));
    // Place tiny P1→ / →P2 tag cleanly perpendicular to the line direction
    const perpX = -geom.uy;
    const perpY = geom.ux;
    const tagX = Math.max(22, Math.min(878, px + perpX * 19));
    const tagY = Math.max(14, Math.min(886, py + perpY * 19));
    const tagLabel = isP1Exit ? 'P1→' : '→P2';
    return (
      <g>
        <circle cx={px} cy={py} r="15.5" fill="url(#coopRainbowRing)" fillOpacity="0.22" />
        <circle
          cx={px}
          cy={py}
          r="11"
          fill="var(--bg-board)"
          fillOpacity="0.97"
          stroke="url(#coopRainbowRing)"
          strokeWidth="2.5"
        />
        <text
          x={px}
          y={py + 0.5}
          fill="url(#coopRainbowRing)"
          fontSize="12.5"
          fontWeight="900"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          textAnchor="middle"
          dominantBaseline="central"
        >
          ⇄
        </text>
        <path
          d={buildChevronAt(px + geom.ux * 15, py + geom.uy * 15, geom.ux, geom.uy, 6.5)}
          fill="none"
          stroke="url(#coopRainbowRing)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x={tagX - 15}
          y={tagY - 7.5}
          width="30"
          height="15"
          rx="5"
          fill="var(--bg-board)"
          fillOpacity="0.95"
          stroke="url(#coopRainbowRing)"
          strokeOpacity="0.72"
          strokeWidth="1.4"
        />
        <text
          x={tagX}
          y={tagY + 0.5}
          fill="var(--ink-primary)"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {tagLabel}
        </text>
      </g>
    );
  };

  if (layer === 'under') {
    return (
      <div
        data-layer="variant-overlay-under"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        <svg viewBox="0 0 900 900" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="coopPortalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#d946ef" />
            </linearGradient>
            <linearGradient id="coopRainbowRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="35%" stopColor="#ec4899" />
              <stop offset="70%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>

          {/* ================= SINGLE-CELL TWO-SIDED CLUES (XV, KROPKI, EVEN/ODD) ================= */}
          {/* Owner gets exact Solo visual; Partner gets symbol-free glowing purple-rainbow ring */}

          {/* Cross-Board Single-Cell XV */}
          {xc.xv.map((item, i) => {
            if (item.cell == null) return null; // Border-pair XV renders on 'over' layer
            if (item.role === 'mystery') {
              return renderMysteryCellRing(item.cell, `cxv-mys-${i}`);
            }
            const x = cx(item.cell);
            const y = cy(item.cell);
            const isX = item.type === 'X';
            return (
              <g key={`cxv-own-${i}`}>
                <circle
                  cx={x}
                  cy={y}
                  r="36"
                  fill="var(--v-xv-bg)"
                  fillOpacity="0.65"
                  stroke="var(--v-xv-border)"
                  strokeOpacity="0.72"
                  strokeWidth="2.8"
                />
                <text
                  x={x}
                  y={y + 2}
                  fill={isX ? 'var(--v-xv-x)' : 'var(--v-xv-v)'}
                  fillOpacity="0.34"
                  stroke={isX ? 'var(--v-xv-x)' : 'var(--v-xv-v)'}
                  strokeOpacity="0.52"
                  strokeWidth="1.2"
                  fontSize="58"
                  fontWeight="900"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {item.type}
                </text>
              </g>
            );
          })}

          {/* Cross-Board Single-Cell Kropki */}
          {xc.kropki.map((item, i) => {
            if (item.cell == null) return null; // Border-pair Kropki renders on 'over' layer
            if (item.role === 'mystery') {
              return renderMysteryCellRing(item.cell, `ckropki-mys-${i}`);
            }
            const x = cx(item.cell);
            const y = cy(item.cell);
            const isWhite = item.type === 'white';
            return (
              <g key={`ckropki-own-${i}`}>
                {isWhite ? (
                  <circle
                    cx={x}
                    cy={y}
                    r="29"
                    fill="var(--v-kropki-w-fill)"
                    fillOpacity="0.5"
                    stroke="var(--v-kropki-w-stroke)"
                    strokeOpacity="0.58"
                    strokeWidth="6"
                  />
                ) : (
                  <circle
                    cx={x}
                    cy={y}
                    r="29"
                    fill="var(--v-kropki-b-fill)"
                    fillOpacity="0.22"
                    stroke="var(--v-kropki-b-stroke)"
                    strokeOpacity="0.65"
                    strokeWidth="5"
                  />
                )}
              </g>
            );
          })}

          {/* Cross-Board Single-Cell Even / Odd (Exact Solo square/circle on owner + Rainbow ring on partner) */}
          {xc.evenodd.map((item, i) => {
            if (item.cell == null) return null;
            if (item.role === 'mystery') {
              return renderMysteryCellRing(item.cell, `ceo-mys-${i}`);
            }
            const x = cx(item.cell);
            const y = cy(item.cell);
            if (item.parity === 'even') {
              return (
                <rect
                  key={`ceo-even-${i}`}
                  x={x - 32}
                  y={y - 32}
                  width="64"
                  height="64"
                  rx="12"
                  fill="var(--v-even)"
                  fillOpacity="0.2"
                  stroke="var(--v-even)"
                  strokeOpacity="0.55"
                  strokeWidth="2.8"
                />
              );
            }
            return (
              <circle
                key={`ceo-odd-${i}`}
                cx={x}
                cy={y}
                r="33"
                fill="var(--v-odd)"
                fillOpacity="0.2"
                stroke="var(--v-odd)"
                strokeOpacity="0.55"
                strokeWidth="2.8"
              />
            );
          })}

          {/* ================= PIERCING CROSS-BOARD LINE VARIANTS ================= */}
          {/* Exact Solo Mode line assets + glowing directional ⇄ portal bridge cue (P1→ / →P2) */}

          {/* Piercing Thermos */}
          {xc.thermos.map((item, i) => {
            const geom = buildCrossLineGeometry(item.path, item.role, 0, LINE_TIP_OFFSET);
            if (!geom) return null;
            const isStart = item.role === 'start';
            return (
              <g key={`cthermo-${i}`}>
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="var(--v-thermo)"
                  strokeOpacity="0.34"
                  strokeWidth="19"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {isStart && (
                  <circle
                    cx={cx(item.path[0])}
                    cy={cy(item.path[0])}
                    r="33"
                    fill="var(--v-thermo)"
                    fillOpacity="0.28"
                    stroke="var(--v-thermo)"
                    strokeOpacity="0.65"
                    strokeWidth="3"
                  />
                )}
                {renderLinePortalCue(geom, isStart)}
              </g>
            );
          })}

          {/* Piercing Palindromes */}
          {xc.palindromes.map((item, i) => {
            const isStart = item.role === 'start';
            const geom = buildCrossLineGeometry(
              item.path,
              item.role,
              isStart ? LINE_TIP_OFFSET : 0,
              LINE_TIP_OFFSET
            );
            if (!geom) return null;
            return (
              <g key={`cpal-${i}`}>
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="var(--v-palindrome)"
                  strokeOpacity="0.38"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {renderLinePortalCue(geom, isStart)}
              </g>
            );
          })}

          {/* Piercing German Whispers */}
          {xc.whispers.map((item, i) => {
            const isStart = item.role === 'start';
            const geom = buildCrossLineGeometry(
              item.path,
              item.role,
              isStart ? LINE_TIP_OFFSET : 0,
              LINE_TIP_OFFSET
            );
            if (!geom) return null;
            return (
              <g key={`cwhisp-${i}`}>
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="var(--v-whispers)"
                  strokeOpacity="0.4"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {renderLinePortalCue(geom, isStart)}
              </g>
            );
          })}

          {/* Piercing Between Lines */}
          {xc.betweens.map((item, i) => {
            const isStart = item.role === 'start';
            const geom = buildCrossLineGeometry(
              item.path,
              item.role,
              isStart ? BETWEEN_CIRCLE_R : 0,
              isStart ? 0 : BETWEEN_CIRCLE_R
            );
            if (!geom) return null;
            const endCell = isStart ? item.path[0] : item.path[item.path.length - 1];
            return (
              <g key={`cbetween-${i}`}>
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="var(--v-between)"
                  strokeOpacity="0.55"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={cx(endCell)}
                  cy={cy(endCell)}
                  r={BETWEEN_CIRCLE_R}
                  fill="var(--v-between)"
                  fillOpacity="0.14"
                  stroke="var(--v-between)"
                  strokeOpacity="0.78"
                  strokeWidth="4.5"
                />
                {renderLinePortalCue(geom, isStart)}
              </g>
            );
          })}

          {/* Piercing Arrows */}
          {xc.arrows.map((item, i) => {
            const isBulb = item.role === 'bulb';
            const geom = buildCrossLineGeometry(
              item.path,
              item.role,
              isBulb ? ARROW_CIRCLE_R : 0,
              LINE_TIP_OFFSET
            );
            if (!geom) return null;
            return (
              <g key={`carrow-${i}`}>
                {isBulb && (
                  <circle
                    cx={cx(item.path[0])}
                    cy={cy(item.path[0])}
                    r={ARROW_CIRCLE_R}
                    fill="var(--v-arrow)"
                    fillOpacity="0.12"
                    stroke="var(--v-arrow)"
                    strokeOpacity="0.75"
                    strokeWidth="4.5"
                  />
                )}
                <path
                  d={geom.pathD}
                  fill="none"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.68"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {!isBulb && (
                  <path
                    d={buildArrowHead(item.path, LINE_TIP_OFFSET)}
                    fill="none"
                    stroke="var(--v-arrow)"
                    strokeOpacity="0.82"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {renderLinePortalCue(geom, isBulb)}
              </g>
            );
          })}

          {/* ================= STANDARD LOCAL VARIANTS (Solo, Versus & Co-Op) ================= */}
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

          {/* Thermometers: centered bulb at start, tip offset 26% short of final cell center */}
          {v.thermos.map((line, i) => (
            <g key={`thermo-${i}`}>
              <path
                d={buildTrimmedPath(line, 0, LINE_TIP_OFFSET)}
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

          {/* Palindrome Lines: both non-bulb start & end offset 26% away from cell centers */}
          {v.palindromes.map((line, i) => (
            <path
              key={`pal-${i}`}
              d={buildTrimmedPath(line, LINE_TIP_OFFSET, LINE_TIP_OFFSET)}
              fill="none"
              stroke="var(--v-palindrome)"
              strokeOpacity="0.38"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* German Whispers: both non-bulb start & end offset 26% away from cell centers */}
          {v.whispers.map((line, i) => (
            <path
              key={`whisp-${i}`}
              d={buildTrimmedPath(line, LINE_TIP_OFFSET, LINE_TIP_OFFSET)}
              fill="none"
              stroke="var(--v-whispers)"
              strokeOpacity="0.4"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Between Lines: BOTH endpoint circles centered at (cx, cy), shaft stops cleanly at circle edge */}
          {v.betweens.map((line, i) => {
            if (line.length < 3) return null;
            const n = line.length - 1;
            return (
              <g key={`between-${i}`}>
                <path
                  d={buildTrimmedPath(line, BETWEEN_CIRCLE_R, BETWEEN_CIRCLE_R)}
                  fill="none"
                  stroke="var(--v-between)"
                  strokeOpacity="0.55"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={cx(line[0])}
                  cy={cy(line[0])}
                  r={BETWEEN_CIRCLE_R}
                  fill="var(--v-between)"
                  fillOpacity="0.14"
                  stroke="var(--v-between)"
                  strokeOpacity="0.78"
                  strokeWidth="4.5"
                />
                <circle
                  cx={cx(line[n])}
                  cy={cy(line[n])}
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

          {/* Zipper Lines: both non-bulb ends offset 26% away from cell centers */}
          {v.zippers.map((line, i) => {
            if (line.length < 3) return null;
            const midIdx = line[Math.floor(line.length / 2)];
            const mx = cx(midIdx);
            const my = cy(midIdx);
            return (
              <g key={`zipper-${i}`}>
                <path
                  d={buildTrimmedPath(line, LINE_TIP_OFFSET, LINE_TIP_OFFSET)}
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

          {/* Arrow Sudoku: centered circle at start, shaft & arrowhead stop 26% short of final cell center */}
          {v.arrows.map((line, i) => {
            if (line.length < 2) return null;
            return (
              <g key={`arrow-${i}`}>
                <circle
                  cx={cx(line[0])}
                  cy={cy(line[0])}
                  r={ARROW_CIRCLE_R}
                  fill="var(--v-arrow)"
                  fillOpacity="0.12"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.75"
                  strokeWidth="4.5"
                />
                <path
                  d={buildTrimmedPath(line, ARROW_CIRCLE_R, LINE_TIP_OFFSET)}
                  fill="none"
                  stroke="var(--v-arrow)"
                  strokeOpacity="0.68"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={buildArrowHead(line, LINE_TIP_OFFSET)}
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
                  d={buildTrimmedPath(draftLine, 0, LINE_TIP_OFFSET)}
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

  // layer === 'over' (Killer Cages, Split Twin Killer Cages, Local Kropki Dots, Local XV Markers)
  return (
    <div
      data-layer="variant-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[7] overflow-hidden"
    >
      <svg viewBox="0 0 900 900" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id="coopCageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" />
            <stop offset="35%" stopColor="#ec4899" />
            <stop offset="70%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>

        {/* Local Killer Cages */}
        {v.cages.map((cage, i) => {
          if (!cage.cells?.length) return null;
          const sorted = cage.cells.slice().sort((a, b) => a - b);
          const anchor = sorted[0];
          const anchorX = getCol(anchor) * 100 + 6;
          const anchorY = getRow(anchor) * 100 + 5;
          const segs = buildKillerCageSegments(sorted);

          return (
            <g key={`cage-${i}`}>
              {segs.map((seg, sIdx) => (
                <line
                  key={sIdx}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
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

        {/* Cross-Board Split Twin Killer Cages: exact Solo Killer styling + glowing portal cue on open bridge edge */}
        {xc.cages.map((cage, i) => {
          if (!cage.cells?.length) return null;
          const sorted = cage.cells.slice().sort((a, b) => a - b);
          const anchor = sorted[0];
          const anchorX = getCol(anchor) * 100 + 6;
          const anchorY = getRow(anchor) * 100 + 5;
          const { closedSegs, bridgeSeg } = buildSplitKillerCage(sorted);
          const sumStr = String(cage.sum);

          let bridgePortal = null;
          if (bridgeSeg) {
            const mx = (bridgeSeg.x1 + bridgeSeg.x2) / 2;
            const my = (bridgeSeg.y1 + bridgeSeg.y2) / 2;
            const ux = bridgeSeg.side === 'right' ? 1 : bridgeSeg.side === 'left' ? -1 : 0;
            const uy = bridgeSeg.side === 'bottom' ? 1 : bridgeSeg.side === 'top' ? -1 : 0;
            bridgePortal = { mx, my, ux, uy };
          }

          return (
            <g key={`ccage-${i}`}>
              {closedSegs.map((seg, sIdx) => (
                <line
                  key={sIdx}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke="var(--v-killer)"
                  strokeOpacity="0.82"
                  strokeWidth="2.6"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
              ))}

              {/* Subtle open bridge edge + compact glowing ⇄ portal cue indicating continuation */}
              {bridgeSeg && bridgePortal && (
                <g>
                  <line
                    x1={bridgeSeg.x1}
                    y1={bridgeSeg.y1}
                    x2={bridgeSeg.x2}
                    y2={bridgeSeg.y2}
                    stroke="var(--v-killer)"
                    strokeOpacity="0.32"
                    strokeWidth="2.2"
                    strokeDasharray="3 8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={bridgePortal.mx}
                    cy={bridgePortal.my}
                    r="12.5"
                    fill="url(#coopCageGrad)"
                    fillOpacity="0.18"
                  />
                  <circle
                    cx={bridgePortal.mx}
                    cy={bridgePortal.my}
                    r="9"
                    fill="var(--bg-board)"
                    fillOpacity="0.96"
                    stroke="url(#coopCageGrad)"
                    strokeWidth="2.2"
                  />
                  <text
                    x={bridgePortal.mx}
                    y={bridgePortal.my + 0.5}
                    fill="url(#coopCageGrad)"
                    fontSize="12"
                    fontWeight="900"
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    ⇄
                  </text>
                </g>
              )}

              {/* Exact standard Solo Killer sum label */}
              <rect
                x={anchorX}
                y={anchorY}
                width={sumStr.length > 1 ? 30 : 21}
                height="20"
                rx="4"
                fill="var(--bg-board)"
                fillOpacity="0.94"
              />
              <text
                x={anchorX + (sumStr.length > 1 ? 15 : 10.5)}
                y={anchorY + 11}
                fill="var(--v-killer)"
                fontSize="16"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {sumStr}
              </text>
            </g>
          );
        })}

        {/* Cross-Board Mirror Border-Pair Kropki (Owner: exact Solo dot; Partner: symbol-free purple-rainbow ring) */}
        {xc.kropki.map((dot, i) => {
          if (dot.a == null || dot.b == null) return null;
          const mx = (cx(dot.a) + cx(dot.b)) / 2;
          const my = (cy(dot.a) + cy(dot.b)) / 2;
          if (dot.role === 'mystery') {
            return (
              <g key={`ckropki-pair-mys-${i}`}>
                <circle cx={mx} cy={my} r="16" fill="url(#coopCageGrad)" fillOpacity="0.22" />
                <circle
                  cx={mx}
                  cy={my}
                  r="12"
                  fill="var(--bg-board)"
                  stroke="url(#coopCageGrad)"
                  strokeWidth="3.2"
                />
                <circle
                  cx={mx}
                  cy={my}
                  r="6.5"
                  fill="none"
                  stroke="url(#coopCageGrad)"
                  strokeOpacity="0.6"
                  strokeWidth="1.8"
                  strokeDasharray="3 3"
                />
              </g>
            );
          }
          const isWhite = dot.type === 'white';
          return (
            <circle
              key={`ckropki-pair-own-${i}`}
              cx={mx}
              cy={my}
              r="11"
              fill={isWhite ? 'var(--v-kropki-w-fill)' : 'var(--v-kropki-b-fill)'}
              stroke={isWhite ? 'var(--v-kropki-w-stroke)' : 'var(--v-kropki-b-stroke)'}
              strokeWidth="2.8"
            />
          );
        })}

        {/* Cross-Board Mirror Border-Pair XV (Owner: exact Solo X/V; Partner: symbol-free purple-rainbow ring) */}
        {xc.xv.map((pair, i) => {
          if (pair.a == null || pair.b == null) return null;
          const mx = (cx(pair.a) + cx(pair.b)) / 2;
          const my = (cy(pair.a) + cy(pair.b)) / 2;
          if (pair.role === 'mystery') {
            return (
              <g key={`cxv-pair-mys-${i}`}>
                <circle cx={mx} cy={my} r="16.5" fill="url(#coopCageGrad)" fillOpacity="0.22" />
                <circle
                  cx={mx}
                  cy={my}
                  r="12.5"
                  fill="var(--bg-board)"
                  stroke="url(#coopCageGrad)"
                  strokeWidth="3.2"
                />
                <circle
                  cx={mx}
                  cy={my}
                  r="7"
                  fill="none"
                  stroke="url(#coopCageGrad)"
                  strokeOpacity="0.6"
                  strokeWidth="1.8"
                  strokeDasharray="3 3"
                />
              </g>
            );
          }
          const isX = pair.type === 'X';
          return (
            <g key={`cxv-pair-own-${i}`}>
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

        {/* Local Kropki Dots */}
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

        {/* Local XV Markers */}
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
