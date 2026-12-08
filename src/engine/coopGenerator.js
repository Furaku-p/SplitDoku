/**
 * SUDO-VERSE 9x9 — Shared CO-OP Puzzle Generator & Verifier
 * Powers BOTH:
 *  1) scripts/generateCoopLevels.mjs (20 pre-verified Campaign levels)
 *  2) Runtime CO-OP Custom Match Builder (Normal/Mirror + 1–3 chosen variants)
 *
 * Rules enforced:
 *  - Piercing Line Variants (Thermo, Arrow, Palindrome, Between, Whispers) ALWAYS
 *    span across Board 1 and Board 2 with distinct segments on each board.
 *  - Split Killer Cages ALWAYS split across Board 1 and Board 2.
 *  - Single-Cell / Paired Cross-Board Clues (XV, Kropki, Even/Odd) use strict two-sided
 *    presentation: exact Solo visual on the clue-holder's board (`role: 'owner'`) and a
 *    symbol-free glowing purple-rainbow ring (`role: 'mystery'`) on the partner's board
 *    at the exact same coordinate, balanced 50/50 across P1 and P2.
 *  - Normal boards carve down to 24–27 givens (early/classic) or 19–23 givens (mid/late).
 *  - Mirror boards generate 1 single solved board (~20–22 givens) duplicated and
 *    partitioned into disjoint asymmetric given subsets (10/10, 12/8, or 14/6).
 */

import {
  getRow,
  getCol,
  toIndex,
  getRowIndices,
  getColIndices,
  isValidCompleteSolution,
  computeSandwichSum,
} from './sudokuEngine.js';
import {
  createEmptyVariants,
  solveWithVariants,
  validateVariantsAgainstSolution,
} from './variantEngine.js';

export const COOP_ALL_VARIANTS = [
  { id: 'classic', label: 'Classic' },
  { id: 'thermo', label: 'Thermo' },
  { id: 'palindrome', label: 'Palindrome' },
  { id: 'between', label: 'Between' },
  { id: 'whispers', label: 'Whispers' },
  { id: 'killer', label: 'Killer' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'zipper', label: 'Zipper' },
  { id: 'kropki', label: 'Kropki' },
  { id: 'xv', label: 'XV' },
  { id: 'sandwich', label: 'Sandwich' },
  { id: 'evenodd', label: 'Even/Odd' },
];

export function createRng(seed) {
  let a = (Number(seed) || Date.now()) >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function generateSolvedGridSeeded(rng) {
  const baseRow = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  const grid = new Array(81).fill(0);
  const shifts = [0, 3, 6, 1, 4, 7, 2, 5, 8];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      grid[r * 9 + c] = baseRow[(c + shifts[r]) % 9];
    }
  }
  const rowBands = shuffle([0, 1, 2], rng);
  const colBands = shuffle([0, 1, 2], rng);
  const rowOrder = rowBands.flatMap((b) => shuffle([0, 1, 2], rng).map((i) => b * 3 + i));
  const colOrder = colBands.flatMap((b) => shuffle([0, 1, 2], rng).map((i) => b * 3 + i));
  const digitMap = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

  const out = new Array(81).fill(0);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const oldVal = grid[rowOrder[r] * 9 + colOrder[c]];
      out[r * 9 + c] = digitMap[oldVal - 1];
    }
  }
  return out;
}

function getOrthoNeighbors(idx) {
  const r = getRow(idx);
  const c = getCol(idx);
  const out = [];
  if (r > 0) out.push(toIndex(r - 1, c));
  if (r < 8) out.push(toIndex(r + 1, c));
  if (c > 0) out.push(toIndex(r, c - 1));
  if (c < 8) out.push(toIndex(r, c + 1));
  return out;
}

function getKingNeighbors(idx) {
  const r = getRow(idx);
  const c = getCol(idx);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) out.push(toIndex(nr, nc));
    }
  }
  return out;
}

function carveUniqueOnce(solution, localVariants, targetClues, rng, maxNodes = 20000) {
  const puzzle = solution.slice();
  const order = shuffle(Array.from({ length: 81 }, (_, i) => i), rng);
  let clues = 81;
  for (const idx of order) {
    if (clues <= targetClues) break;
    const saved = puzzle[idx];
    puzzle[idx] = 0;
    const res = solveWithVariants(puzzle, localVariants, 2, maxNodes);
    if (!res.aborted && res.count === 1) {
      clues--;
    } else {
      puzzle[idx] = saved;
    }
  }
  return puzzle;
}

function carveBestUniqueBoard(solution, localVariants, targetClues, rng, attempts = 5, maxNodes = 22000) {
  let best = null;
  let bestCount = 82;
  for (let a = 0; a < attempts; a++) {
    const candidate = carveUniqueOnce(solution, localVariants, targetClues, rng, maxNodes);
    const cnt = candidate.filter((v) => v !== 0).length;
    if (cnt < bestCount) {
      best = candidate;
      bestCount = cnt;
      if (cnt <= targetClues) break;
    }
  }
  return best;
}

function createEmptyCross() {
  return {
    xv: [],         // Normal: { cell, type?, role: 'owner'|'mystery' } | Mirror: { a, b, type?, role }
    kropki: [],     // Normal: { cell, type?, role: 'owner'|'mystery' } | Mirror: { a, b, type?, role }
    evenodd: [],    // { cell, parity?: 'even'|'odd', role: 'owner'|'mystery' }
    thermos: [],    // { id, role: 'start'|'end', path: number[] }
    arrows: [],     // { id, role: 'bulb'|'shaft', path: number[] }
    palindromes: [],// { id, role: 'start'|'end', path: number[] }
    betweens: [],   // { id, role: 'start'|'end', path: number[] }
    whispers: [],   // { id, role: 'start'|'end', path: number[] }
    cages: [],      // { id, role: 'p1'|'p2', cells: number[], sum: number }
  };
}

function compactObj(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v) && v.length > 0) out[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) {
      const sub = compactObj(v);
      if (Object.keys(sub).length > 0) out[k] = sub;
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* SINGLE-CELL / PAIRED TWO-SIDED CLUES (Original Solo on Owner + Rainbow Cue)*/
/* -------------------------------------------------------------------------- */

function addTwoSidedXV(sol1, sol2, isMirror, cross1, cross2, usedSingle, rng, maxCount = 8) {
  if (!isMirror) {
    const candidates = [];
    for (let i = 0; i < 81; i++) {
      if (usedSingle.has(i)) continue;
      const s = sol1[i] + sol2[i];
      if (s === 10) candidates.push({ cell: i, type: 'X' });
      else if (s === 5) candidates.push({ cell: i, type: 'V' });
    }
    const picked = shuffle(candidates, rng).slice(0, maxCount);
    picked.forEach((item, idx) => {
      usedSingle.add(item.cell);
      if (idx % 2 === 0) {
        cross1.xv.push({ cell: item.cell, type: item.type, role: 'owner' });
        cross2.xv.push({ cell: item.cell, role: 'mystery' });
      } else {
        cross2.xv.push({ cell: item.cell, type: item.type, role: 'owner' });
        cross1.xv.push({ cell: item.cell, role: 'mystery' });
      }
    });
    return;
  }

  // Mirror (sol1 === sol2): use orthogonal pairs on shared solution so BOTH X & V work cleanly
  const pairs = [];
  for (let i = 0; i < 81; i++) {
    for (const j of getOrthoNeighbors(i)) {
      if (j <= i) continue;
      const s = sol1[i] + sol1[j];
      if (s === 10) pairs.push({ a: i, b: j, type: 'X' });
      else if (s === 5) pairs.push({ a: i, b: j, type: 'V' });
    }
  }
  const picked = shuffle(pairs, rng).slice(0, maxCount);
  picked.forEach((item, idx) => {
    if (idx % 2 === 0) {
      cross1.xv.push({ a: item.a, b: item.b, type: item.type, role: 'owner' });
      cross2.xv.push({ a: item.a, b: item.b, role: 'mystery' });
    } else {
      cross2.xv.push({ a: item.a, b: item.b, type: item.type, role: 'owner' });
      cross1.xv.push({ a: item.a, b: item.b, role: 'mystery' });
    }
  });
}

function addTwoSidedKropki(sol1, sol2, isMirror, cross1, cross2, usedSingle, rng, maxCount = 8) {
  if (!isMirror) {
    const candidates = [];
    for (let i = 0; i < 81; i++) {
      if (usedSingle.has(i)) continue;
      const a = sol1[i];
      const b = sol2[i];
      if (a === 2 * b || b === 2 * a) {
        candidates.push({ cell: i, type: 'black' });
      } else if (Math.abs(a - b) === 1) {
        candidates.push({ cell: i, type: 'white' });
      }
    }
    const picked = shuffle(candidates, rng).slice(0, maxCount);
    picked.forEach((item, idx) => {
      usedSingle.add(item.cell);
      if (idx % 2 === 0) {
        cross1.kropki.push({ cell: item.cell, type: item.type, role: 'owner' });
        cross2.kropki.push({ cell: item.cell, role: 'mystery' });
      } else {
        cross2.kropki.push({ cell: item.cell, type: item.type, role: 'owner' });
        cross1.kropki.push({ cell: item.cell, role: 'mystery' });
      }
    });
    return;
  }

  // Mirror (sol1 === sol2): orthogonal pairs on shared solution so both white & black Kropki work cleanly
  const pairs = [];
  for (let i = 0; i < 81; i++) {
    for (const j of getOrthoNeighbors(i)) {
      if (j <= i) continue;
      const a = sol1[i];
      const b = sol1[j];
      if (a === 2 * b || b === 2 * a) {
        pairs.push({ a: i, b: j, type: 'black' });
      } else if (Math.abs(a - b) === 1) {
        pairs.push({ a: i, b: j, type: 'white' });
      }
    }
  }
  const picked = shuffle(pairs, rng).slice(0, maxCount);
  picked.forEach((item, idx) => {
    if (idx % 2 === 0) {
      cross1.kropki.push({ a: item.a, b: item.b, type: item.type, role: 'owner' });
      cross2.kropki.push({ a: item.a, b: item.b, role: 'mystery' });
    } else {
      cross2.kropki.push({ a: item.a, b: item.b, type: item.type, role: 'owner' });
      cross1.kropki.push({ a: item.a, b: item.b, role: 'mystery' });
    }
  });
}

function addTwoSidedEvenOdd(sol1, sol2, cross1, cross2, usedSingle, rng, maxCount = 10) {
  // Pick cells where BOTH boards have identical parity (automatically all 81 cells on Mirror, ~40 on Normal)
  const evens = [];
  const odds = [];
  for (let i = 0; i < 81; i++) {
    if (usedSingle.has(i)) continue;
    if (sol1[i] % 2 === sol2[i] % 2) {
      if (sol1[i] % 2 === 0) evens.push({ cell: i, parity: 'even' });
      else odds.push({ cell: i, parity: 'odd' });
    }
  }
  const half = Math.floor(maxCount / 2);
  const picked = shuffle(
    [...shuffle(evens, rng).slice(0, half), ...shuffle(odds, rng).slice(0, maxCount - half)],
    rng
  );
  picked.forEach((item, idx) => {
    usedSingle.add(item.cell);
    if (idx % 2 === 0) {
      cross1.evenodd.push({ cell: item.cell, parity: item.parity, role: 'owner' });
      cross2.evenodd.push({ cell: item.cell, role: 'mystery' });
    } else {
      cross2.evenodd.push({ cell: item.cell, parity: item.parity, role: 'owner' });
      cross1.evenodd.push({ cell: item.cell, role: 'mystery' });
    }
  });
}

/* -------------------------------------------------------------------------- */
/* PIERCING CROSS-BOARD LINE & SPLIT CAGE EXTRACTORS (Both Normal & Mirror)   */
/* -------------------------------------------------------------------------- */

function addCrossThermos(sol1, sol2, cross1, cross2, used1, used2, rng, count = 3) {
  let num = 1;
  const starts = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
    (i) => sol1[i] <= 3 && !used1.has(i)
  );
  for (const s0 of starts) {
    if (num > count) break;
    if (used1.has(s0)) continue;
    const n1s = shuffle(getKingNeighbors(s0), rng).filter(
      (n) => !used1.has(n) && sol1[n] > sol1[s0] && sol1[n] <= 5
    );
    if (!n1s.length) continue;
    const s1 = n1s[0];
    const p2Entries = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
      (i) => !used2.has(i) && i !== s0 && i !== s1 && sol2[i] > sol1[s1] && sol2[i] <= 8
    );
    let found = null;
    for (const e0 of p2Entries) {
      const e1s = shuffle(getKingNeighbors(e0), rng).filter(
        (n) => !used2.has(n) && n !== s0 && n !== s1 && sol2[n] > sol2[e0]
      );
      if (e1s.length) {
        found = { p1: [s0, s1], p2: [e0, e1s[0]] };
        break;
      }
    }
    if (found) {
      const id = `T${num++}`;
      cross1.thermos.push({ id, role: 'start', path: found.p1 });
      cross2.thermos.push({ id, role: 'end', path: found.p2 });
      found.p1.forEach((c) => used1.add(c));
      found.p2.forEach((c) => used2.add(c));
    }
  }
}

function addCrossArrows(sol1, sol2, cross1, cross2, used1, used2, rng, count = 3) {
  let num = 1;
  const bulbs = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
    (i) => sol1[i] >= 6 && !used1.has(i)
  );
  for (const bulb of bulbs) {
    if (num > count) break;
    if (used1.has(bulb)) continue;
    const target = sol1[bulb];
    const p1Shafts = shuffle(getKingNeighbors(bulb), rng).filter(
      (n) => !used1.has(n) && sol1[n] < target - 1
    );
    let found = null;
    for (const s1 of p1Shafts) {
      const rem = target - sol1[s1];
      if (rem < 2) continue;
      const candidates = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
        (i) => !used2.has(i) && i !== bulb && i !== s1 && sol2[i] < rem
      );
      for (const e0 of candidates) {
        const need = rem - sol2[e0];
        const e1s = shuffle(getKingNeighbors(e0), rng).filter(
          (n) => !used2.has(n) && n !== bulb && n !== s1 && sol2[n] === need
        );
        if (e1s.length) {
          found = { p1: [bulb, s1], p2: [e0, e1s[0]] };
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      const id = `A${num++}`;
      cross1.arrows.push({ id, role: 'bulb', path: found.p1 });
      cross2.arrows.push({ id, role: 'shaft', path: found.p2 });
      found.p1.forEach((c) => used1.add(c));
      found.p2.forEach((c) => used2.add(c));
    }
  }
}

function addCrossPalindromes(sol1, sol2, cross1, cross2, used1, used2, rng, count = 3) {
  let num = 1;
  const starts = shuffle(Array.from({ length: 81 }, (_, i) => i), rng);
  for (const a0 of starts) {
    if (num > count) break;
    if (used1.has(a0)) continue;
    const n1s = shuffle(getKingNeighbors(a0), rng).filter((n) => !used1.has(n));
    let found = null;
    for (const a1 of n1s) {
      const b0s = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
        (i) => !used2.has(i) && i !== a0 && i !== a1 && sol2[i] === sol1[a1]
      );
      for (const b0 of b0s) {
        const b1s = shuffle(getKingNeighbors(b0), rng).filter(
          (n) => !used2.has(n) && n !== a0 && n !== a1 && sol2[n] === sol1[a0]
        );
        if (b1s.length) {
          found = { p1: [a0, a1], p2: [b0, b1s[0]] };
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      const id = `P${num++}`;
      cross1.palindromes.push({ id, role: 'start', path: found.p1 });
      cross2.palindromes.push({ id, role: 'end', path: found.p2 });
      found.p1.forEach((c) => used1.add(c));
      found.p2.forEach((c) => used2.add(c));
    }
  }
}

function addCrossBetweens(sol1, sol2, cross1, cross2, used1, used2, rng, count = 3) {
  let num = 1;
  const starts = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
    (i) => (sol1[i] <= 2 || sol1[i] >= 8) && !used1.has(i)
  );
  for (const end1 of starts) {
    if (num > count) break;
    if (used1.has(end1)) continue;
    const v1 = sol1[end1];
    const wantHigh = v1 <= 2;
    const mids1 = shuffle(getKingNeighbors(end1), rng).filter(
      (n) => !used1.has(n) && (wantHigh ? sol1[n] > v1 && sol1[n] < 7 : sol1[n] < v1 && sol1[n] > 3)
    );
    let found = null;
    for (const m1 of mids1) {
      const ends2 = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
        (i) => !used2.has(i) && i !== end1 && i !== m1 && (wantHigh ? sol2[i] >= 8 : sol2[i] <= 2)
      );
      for (const end2 of ends2) {
        const lo = Math.min(v1, sol2[end2]);
        const hi = Math.max(v1, sol2[end2]);
        if (!(sol1[m1] > lo && sol1[m1] < hi)) continue;
        const mids2 = shuffle(getKingNeighbors(end2), rng).filter(
          (n) => !used2.has(n) && n !== end1 && n !== m1 && sol2[n] > lo && sol2[n] < hi
        );
        if (mids2.length) {
          found = { p1: [end1, m1], p2: [mids2[0], end2] };
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      const id = `B${num++}`;
      cross1.betweens.push({ id, role: 'start', path: found.p1 });
      cross2.betweens.push({ id, role: 'end', path: found.p2 });
      found.p1.forEach((c) => used1.add(c));
      found.p2.forEach((c) => used2.add(c));
    }
  }
}

function addCrossWhispers(sol1, sol2, cross1, cross2, used1, used2, rng, count = 3) {
  let num = 1;
  const starts = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
    (i) => sol1[i] !== 5 && !used1.has(i)
  );
  for (const a0 of starts) {
    if (num > count) break;
    if (used1.has(a0)) continue;
    const a1s = shuffle(getKingNeighbors(a0), rng).filter(
      (n) => !used1.has(n) && Math.abs(sol1[n] - sol1[a0]) >= 5
    );
    let found = null;
    for (const a1 of a1s) {
      const b0s = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
        (i) => !used2.has(i) && i !== a0 && i !== a1 && Math.abs(sol2[i] - sol1[a1]) >= 5
      );
      for (const b0 of b0s) {
        const b1s = shuffle(getKingNeighbors(b0), rng).filter(
          (n) => !used2.has(n) && n !== a0 && n !== a1 && Math.abs(sol2[n] - sol2[b0]) >= 5
        );
        if (b1s.length) {
          found = { p1: [a0, a1], p2: [b0, b1s[0]] };
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      const id = `W${num++}`;
      cross1.whispers.push({ id, role: 'start', path: found.p1 });
      cross2.whispers.push({ id, role: 'end', path: found.p2 });
      found.p1.forEach((c) => used1.add(c));
      found.p2.forEach((c) => used2.add(c));
    }
  }
}

function addCrossKillerCages(sol1, sol2, cross1, cross2, rng, count = 4) {
  const used1 = new Set();
  const used2 = new Set();
  let num = 1;
  const starts1 = shuffle(Array.from({ length: 81 }, (_, i) => i), rng);
  for (const s1 of starts1) {
    if (num > count) break;
    if (used1.has(s1)) continue;
    const n1s = shuffle(getOrthoNeighbors(s1), rng).filter(
      (n) => !used1.has(n) && sol1[n] !== sol1[s1]
    );
    if (!n1s.length) continue;
    const c1 = [s1, n1s[0]].sort((a, b) => a - b);

    const starts2 = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
      (i) => !used2.has(i) && !c1.includes(i)
    );
    let c2 = null;
    for (const s2 of starts2) {
      const n2s = shuffle(getOrthoNeighbors(s2), rng).filter(
        (n) => !used2.has(n) && !c1.includes(n) && sol2[n] !== sol2[s2]
      );
      if (n2s.length) {
        c2 = [s2, n2s[0]].sort((a, b) => a - b);
        break;
      }
    }
    if (c2) {
      const total = c1.reduce((acc, idx) => acc + sol1[idx], 0) + c2.reduce((acc, idx) => acc + sol2[idx], 0);
      const id = `K${num++}`;
      cross1.cages.push({ id, role: 'p1', cells: c1, sum: total });
      cross2.cages.push({ id, role: 'p2', cells: c2, sum: total });
      c1.forEach((c) => used1.add(c));
      c2.forEach((c) => used2.add(c));
    }
  }
}

/* --- Local Per-Board Variants (Zipper, Sandwich) --- */

function addLocalZippers(sol, v, used, rng, count = 3) {
  const centers = shuffle(Array.from({ length: 81 }, (_, i) => i), rng).filter(
    (i) => sol[i] >= 6 && !used.has(i)
  );
  for (const center of centers) {
    if (v.zippers.length >= count) break;
    if (used.has(center)) continue;
    const nbs = shuffle(getKingNeighbors(center), rng).filter((n) => !used.has(n));
    let found = null;
    for (let i = 0; i < nbs.length && !found; i++) {
      for (let j = i + 1; j < nbs.length && !found; j++) {
        if (sol[nbs[i]] + sol[nbs[j]] === sol[center]) {
          found = [nbs[i], center, nbs[j]];
        }
      }
    }
    if (found) {
      v.zippers.push(found);
      found.forEach((c) => used.add(c));
    }
  }
}

function addLocalSandwich(sol, v, rng, count = 5) {
  const rowsAll = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
  const colsAll = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
  for (const r of rowsAll.slice(0, count)) {
    v.sandwich.rows[r] = computeSandwichSum(getRowIndices(r).map((i) => sol[i]));
  }
  for (const c of colsAll.slice(0, count)) {
    v.sandwich.cols[c] = computeSandwichSum(getColIndices(c).map((i) => sol[i]));
  }
}

/**
 * Partition 1 Mirror base board (~20–22 givens) into disjoint P1 & P2 given subsets
 * using asymmetric splits (10/10, 12/8, or 14/6).
 */
function buildMirrorPartitionedGivens(solution, solverVariants, splitSpec, rng, attempts = 5) {
  const baseBoard = carveBestUniqueBoard(solution, solverVariants, 20, rng, attempts, 25000);
  const givenIndices = [];
  for (let i = 0; i < 81; i++) {
    if (baseBoard[i] !== 0) givenIndices.push(i);
  }
  const shuffledGivens = shuffle(givenIndices, rng);
  const total = shuffledGivens.length;

  let p1Target;
  if (total === 20) {
    p1Target = splitSpec[0];
  } else {
    const ratio = splitSpec[0] / (splitSpec[0] + splitSpec[1]);
    p1Target = Math.max(6, Math.min(total - 6, Math.round(total * ratio)));
  }

  const p1Givens = new Array(81).fill(0);
  const p2Givens = new Array(81).fill(0);
  shuffledGivens.forEach((cellIdx, pos) => {
    if (pos < p1Target) p1Givens[cellIdx] = solution[cellIdx];
    else p2Givens[cellIdx] = solution[cellIdx];
  });

  return { p1Givens, p2Givens, totalUnion: total };
}

/**
 * Generates and mathematically verifies a complete CO-OP level object (both Campaign & Custom Match).
 */
export function generateCoopLevelData({
  id = 0,
  code = 'COOP-CUSTOM',
  phase = 2,
  title = 'Custom CO-OP',
  boardType = 'normal',
  variants = ['classic'],
  timerSec = 540,
  mirrorSplit = [12, 8],
  seed = Date.now(),
  fastMode = false,
  isCustom = false,
} = {}) {
  const isMirror = boardType === 'mirror';
  const cleanVariants = Array.isArray(variants) && variants.length > 0
    ? variants.slice(0, 3)
    : ['classic'];

  const rng = createRng(seed);
  const sol1 = generateSolvedGridSeeded(rng);
  let sol2 = isMirror ? sol1.slice() : generateSolvedGridSeeded(rng);
  if (!isMirror) {
    while (sol1.join('') === sol2.join('')) {
      sol2 = generateSolvedGridSeeded(rng);
    }
  }

  const v1 = createEmptyVariants();
  let v2 = createEmptyVariants();
  const cross1 = createEmptyCross();
  const cross2 = createEmptyCross();
  const usedLine1 = new Set();
  const usedLine2 = new Set();
  const usedSingle = new Set();

  for (const vid of cleanVariants) {
    switch (vid) {
      case 'xv':
        addTwoSidedXV(sol1, sol2, isMirror, cross1, cross2, usedSingle, rng, 8);
        break;
      case 'kropki':
        addTwoSidedKropki(sol1, sol2, isMirror, cross1, cross2, usedSingle, rng, 8);
        break;
      case 'evenodd':
        addTwoSidedEvenOdd(sol1, sol2, cross1, cross2, usedSingle, rng, 10);
        break;
      case 'thermo':
        addCrossThermos(sol1, sol2, cross1, cross2, usedLine1, usedLine2, rng, 3);
        break;
      case 'arrow':
        addCrossArrows(sol1, sol2, cross1, cross2, usedLine1, usedLine2, rng, 3);
        break;
      case 'palindrome':
        addCrossPalindromes(sol1, sol2, cross1, cross2, usedLine1, usedLine2, rng, 3);
        break;
      case 'between':
        addCrossBetweens(sol1, sol2, cross1, cross2, usedLine1, usedLine2, rng, 3);
        break;
      case 'whispers':
        addCrossWhispers(sol1, sol2, cross1, cross2, usedLine1, usedLine2, rng, 3);
        break;
      case 'killer':
        addCrossKillerCages(sol1, sol2, cross1, cross2, rng, 4);
        break;
      case 'zipper':
        addLocalZippers(sol1, v1, usedLine1, rng, 3);
        if (!isMirror) addLocalZippers(sol2, v2, usedLine2, rng, 3);
        break;
      case 'sandwich':
        addLocalSandwich(sol1, v1, rng, 5);
        if (!isMirror) addLocalSandwich(sol2, v2, rng, 5);
        break;
      default:
        break;
    }
  }

  if (isMirror) {
    v2 = JSON.parse(JSON.stringify(v1));
  }

  // Build combined solver constraints for Mirror uniqueness carving (so combined givens + clues are uniquely solvable)
  const mirrorSolverV = isMirror ? JSON.parse(JSON.stringify(v1)) : null;
  if (isMirror && mirrorSolverV) {
    for (const item of [...cross1.xv, ...cross2.xv]) {
      if (item.role === 'owner' && item.a != null && item.b != null) {
        mirrorSolverV.xv.push({ a: item.a, b: item.b, type: item.type });
      }
    }
    for (const item of [...cross1.kropki, ...cross2.kropki]) {
      if (item.role === 'owner' && item.a != null && item.b != null) {
        mirrorSolverV.kropki.push({ a: item.a, b: item.b, type: item.type });
      }
    }
    for (const item of [...cross1.evenodd, ...cross2.evenodd]) {
      if (item.role === 'owner') {
        if (item.parity === 'even') mirrorSolverV.parity.even.push(item.cell);
        else mirrorSolverV.parity.odd.push(item.cell);
      }
    }
  }

  let p1Givens;
  let p2Givens;
  const carveAttempts = fastMode ? 3 : 12;
  const maxNodes = fastMode ? 18000 : 30000;

  if (isMirror) {
    const split = buildMirrorPartitionedGivens(
      sol1,
      mirrorSolverV,
      mirrorSplit,
      rng,
      fastMode ? 3 : 6
    );
    p1Givens = split.p1Givens;
    p2Givens = split.p2Givens;
  } else {
    // Reduced starting givens on Normal boards: 24-27 early, 19-23 mid/late
    const isEarly = phase === 1 || (isCustom && cleanVariants.length === 1 && cleanVariants[0] === 'classic');
    const targetClues = isEarly ? 25 : phase === 2 ? 22 : phase === 3 ? 21 : 20;

    // Include single-cell parity hints that are locally valid on each board when carving
    const solverV1 = JSON.parse(JSON.stringify(v1));
    const solverV2 = JSON.parse(JSON.stringify(v2));
    for (const item of [...cross1.evenodd, ...cross2.evenodd]) {
      if (item.role === 'owner') {
        if (item.parity === 'even') {
          solverV1.parity.even.push(item.cell);
          solverV2.parity.even.push(item.cell);
        } else {
          solverV1.parity.odd.push(item.cell);
          solverV2.parity.odd.push(item.cell);
        }
      }
    }

    p1Givens = carveBestUniqueBoard(sol1, solverV1, targetClues, rng, carveAttempts, maxNodes);
    p2Givens = carveBestUniqueBoard(sol2, solverV2, targetClues, rng, carveAttempts, maxNodes);
  }

  // Strict Mathematical Verification
  if (!isValidCompleteSolution(sol1) || !isValidCompleteSolution(sol2)) {
    throw new Error(`CO-OP ${code}: invalid Sudoku solution`);
  }
  if (isMirror && sol1.join('') !== sol2.join('')) {
    throw new Error(`CO-OP ${code}: Mirror boards must share exact same solution`);
  }
  if (!isMirror && sol1.join('') === sol2.join('')) {
    throw new Error(`CO-OP ${code}: Normal boards must have distinct solutions`);
  }
  if (p1Givens.join('') === p2Givens.join('')) {
    throw new Error(`CO-OP ${code}: P1 and P2 givens must differ`);
  }
  const vc1 = validateVariantsAgainstSolution(sol1, v1);
  const vc2 = validateVariantsAgainstSolution(sol2, v2);
  if (!vc1.valid || !vc2.valid) {
    throw new Error(`CO-OP ${code}: local variant validation failed`);
  }

  // Verify two-sided single-cell / paired clues
  for (const item of [...cross1.xv, ...cross2.xv]) {
    if (item.role !== 'owner') continue;
    const sum = item.a != null ? sol1[item.a] + sol1[item.b] : sol1[item.cell] + sol2[item.cell];
    if ((item.type === 'X' && sum !== 10) || (item.type === 'V' && sum !== 5)) {
      throw new Error(`CO-OP ${code}: invalid XV clue`);
    }
  }
  for (const item of [...cross1.kropki, ...cross2.kropki]) {
    if (item.role !== 'owner') continue;
    const a = item.a != null ? sol1[item.a] : sol1[item.cell];
    const b = item.a != null ? sol1[item.b] : sol2[item.cell];
    if (item.type === 'white' && Math.abs(a - b) !== 1) throw new Error(`CO-OP ${code}: invalid Kropki white`);
    if (item.type === 'black' && a !== 2 * b && b !== 2 * a) throw new Error(`CO-OP ${code}: invalid Kropki black`);
  }
  for (const item of [...cross1.evenodd, ...cross2.evenodd]) {
    if (item.role !== 'owner') continue;
    const expectedRem = item.parity === 'even' ? 0 : 1;
    if (sol1[item.cell] % 2 !== expectedRem || sol2[item.cell] % 2 !== expectedRem) {
      throw new Error(`CO-OP ${code}: invalid Even/Odd clue`);
    }
  }

  // Verify piercing lines & split cages
  for (let i = 0; i < cross1.thermos.length; i++) {
    const vals = [...cross1.thermos[i].path.map((c) => sol1[c]), ...cross2.thermos[i].path.map((c) => sol2[c])];
    for (let k = 1; k < vals.length; k++) {
      if (vals[k] <= vals[k - 1]) throw new Error(`CO-OP ${code}: invalid piercing Thermo`);
    }
  }
  for (let i = 0; i < cross1.arrows.length; i++) {
    const bulb = sol1[cross1.arrows[i].path[0]];
    const shaftSum =
      cross1.arrows[i].path.slice(1).reduce((s, c) => s + sol1[c], 0) +
      cross2.arrows[i].path.reduce((s, c) => s + sol2[c], 0);
    if (bulb !== shaftSum) throw new Error(`CO-OP ${code}: invalid piercing Arrow`);
  }
  for (let i = 0; i < cross1.palindromes.length; i++) {
    const vals = [...cross1.palindromes[i].path.map((c) => sol1[c]), ...cross2.palindromes[i].path.map((c) => sol2[c])];
    for (let k = 0; k < vals.length / 2; k++) {
      if (vals[k] !== vals[vals.length - 1 - k]) throw new Error(`CO-OP ${code}: invalid piercing Palindrome`);
    }
  }
  for (let i = 0; i < cross1.betweens.length; i++) {
    const e1 = sol1[cross1.betweens[i].path[0]];
    const e2 = sol2[cross2.betweens[i].path[cross2.betweens[i].path.length - 1]];
    const lo = Math.min(e1, e2);
    const hi = Math.max(e1, e2);
    const mids = [
      ...cross1.betweens[i].path.slice(1).map((c) => sol1[c]),
      ...cross2.betweens[i].path.slice(0, -1).map((c) => sol2[c]),
    ];
    if (!mids.every((m) => m > lo && m < hi)) throw new Error(`CO-OP ${code}: invalid piercing Between`);
  }
  for (let i = 0; i < cross1.whispers.length; i++) {
    const vals = [...cross1.whispers[i].path.map((c) => sol1[c]), ...cross2.whispers[i].path.map((c) => sol2[c])];
    for (let k = 1; k < vals.length; k++) {
      if (Math.abs(vals[k] - vals[k - 1]) < 5) throw new Error(`CO-OP ${code}: invalid piercing Whispers`);
    }
  }
  for (let i = 0; i < cross1.cages.length; i++) {
    const sum =
      cross1.cages[i].cells.reduce((s, c) => s + sol1[c], 0) +
      cross2.cages[i].cells.reduce((s, c) => s + sol2[c], 0);
    if (sum !== cross1.cages[i].sum || sum !== cross2.cages[i].sum) {
      throw new Error(`CO-OP ${code}: invalid split Killer cage`);
    }
  }

  return {
    id,
    code,
    phase,
    title,
    boardType: isMirror ? 'mirror' : 'normal',
    variants: cleanVariants,
    timerSec,
    isCustom: Boolean(isCustom),
    p1: {
      givens: p1Givens.join(''),
      solution: sol1.join(''),
      variants: compactObj(v1),
      crossClues: compactObj(cross1),
    },
    p2: {
      givens: p2Givens.join(''),
      solution: sol2.join(''),
      variants: compactObj(v2),
      crossClues: compactObj(cross2),
    },
  };
}
