/**
 * Deterministic Starter Level Generator for SUDO-VERSE
 * Produces 13 folders × 3 boards = 39 mathematically verified, uniquely solvable boards
 * and writes src/data/defaultLevels.js.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getRow,
  getCol,
  toIndex,
  getRowIndices,
  getColIndices,
  generateSolvedGrid,
  shuffleWithRng,
  computeSandwichSum,
} from '../src/engine/sudokuEngine.js';
import {
  createEmptyVariants,
  validateVariantsAgainstSolution,
  solveWithVariants,
} from '../src/engine/variantEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

// --- Variant Extractors (derive genuine, non-cluttered constraints from a valid solution) ---

function extractThermos(solution, rng, count = 5, usedCells = new Set()) {
  const thermos = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng)
    .filter((i) => solution[i] <= 4 && !usedCells.has(i));

  for (const start of starts) {
    if (thermos.length >= count) break;
    if (usedCells.has(start)) continue;

    // Greedy randomized strictly-increasing path of length 4..6
    const targetLen = 4 + Math.floor(rng() * 3);
    const path = [start];
    const localUsed = new Set([start]);

    while (path.length < targetLen) {
      const cur = path[path.length - 1];
      const curVal = solution[cur];
      const nexts = shuffleWithRng(getKingNeighbors(cur), rng).filter(
        (n) => !usedCells.has(n) && !localUsed.has(n) && solution[n] > curVal && solution[n] - curVal <= 3
      );
      if (!nexts.length) {
        const fallback = shuffleWithRng(getKingNeighbors(cur), rng).filter(
          (n) => !usedCells.has(n) && !localUsed.has(n) && solution[n] > curVal
        );
        if (!fallback.length) break;
        path.push(fallback[0]);
        localUsed.add(fallback[0]);
      } else {
        path.push(nexts[0]);
        localUsed.add(nexts[0]);
      }
    }

    if (path.length >= 4) {
      thermos.push(path);
      path.forEach((c) => usedCells.add(c));
    }
  }
  return thermos;
}

function extractPalindromes(solution, rng, count = 4, usedCells = new Set()) {
  const palindromes = [];
  const centers = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng);

  for (const center of centers) {
    if (palindromes.length >= count) break;
    if (usedCells.has(center)) continue;

    // Grow symmetrically outward from center (length 3 or 5)
    const pairs = [];
    const nbs = shuffleWithRng(getKingNeighbors(center), rng).filter((n) => !usedCells.has(n));
    for (let i = 0; i < nbs.length; i++) {
      for (let j = i + 1; j < nbs.length; j++) {
        if (solution[nbs[i]] === solution[nbs[j]]) {
          pairs.push([nbs[i], nbs[j]]);
        }
      }
    }
    if (!pairs.length) continue;

    const [left1, right1] = pairs[0];
    let path = [left1, center, right1];
    const localUsed = new Set(path);

    // Try extending to length 5
    const leftNbs = shuffleWithRng(getKingNeighbors(left1), rng).filter(
      (n) => !usedCells.has(n) && !localUsed.has(n)
    );
    const rightNbs = shuffleWithRng(getKingNeighbors(right1), rng).filter(
      (n) => !usedCells.has(n) && !localUsed.has(n)
    );
    outer: for (const l2 of leftNbs) {
      for (const r2 of rightNbs) {
        if (l2 !== r2 && solution[l2] === solution[r2]) {
          path = [l2, left1, center, right1, r2];
          break outer;
        }
      }
    }

    palindromes.push(path);
    path.forEach((c) => usedCells.add(c));
  }
  return palindromes;
}

function extractBetweens(solution, rng, count = 4, usedCells = new Set()) {
  const betweens = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng)
    .filter((i) => (solution[i] <= 2 || solution[i] >= 8) && !usedCells.has(i));

  for (const start of starts) {
    if (betweens.length >= count) break;
    if (usedCells.has(start)) continue;

    const sVal = solution[start];
    const wantHighEnd = sVal <= 2;
    const midCount = 2 + Math.floor(rng() * 2); // 2 or 3 interior cells

    // DFS short path of length midCount + 2 ending on opposite extreme
    let found = null;
    const visited = new Set([start]);
    function dfs(path) {
      if (found) return;
      const cur = path[path.length - 1];
      const nbs = shuffleWithRng(getKingNeighbors(cur), rng);
      if (path.length === midCount + 1) {
        for (const n of nbs) {
          if (usedCells.has(n) || visited.has(n)) continue;
          const eVal = solution[n];
          const lo = Math.min(sVal, eVal);
          const hi = Math.max(sVal, eVal);
          if (hi - lo < 4) continue;
          if (wantHighEnd ? eVal >= 7 : eVal <= 3) {
            const ok = path.slice(1).every((idx) => solution[idx] > lo && solution[idx] < hi);
            if (ok) {
              found = [...path, n];
              return;
            }
          }
        }
        return;
      }
      for (const n of nbs) {
        if (usedCells.has(n) || visited.has(n)) continue;
        const v = solution[n];
        if (v === 1 || v === 9) continue;
        if (wantHighEnd && v <= sVal) continue;
        if (!wantHighEnd && v >= sVal) continue;
        visited.add(n);
        dfs([...path, n]);
        visited.delete(n);
        if (found) return;
      }
    }

    dfs([start]);
    if (found) {
      betweens.push(found);
      found.forEach((c) => usedCells.add(c));
    }
  }
  return betweens;
}

function extractWhispers(solution, rng, count = 4, usedCells = new Set()) {
  const whispers = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng)
    .filter((i) => solution[i] !== 5 && !usedCells.has(i));

  for (const start of starts) {
    if (whispers.length >= count) break;
    if (usedCells.has(start)) continue;

    const targetLen = 4 + Math.floor(rng() * 3);
    const path = [start];
    const localUsed = new Set([start]);

    while (path.length < targetLen) {
      const cur = path[path.length - 1];
      const curVal = solution[cur];
      const nexts = shuffleWithRng(getKingNeighbors(cur), rng).filter(
        (n) => !usedCells.has(n) && !localUsed.has(n) && Math.abs(solution[n] - curVal) >= 5
      );
      if (!nexts.length) break;
      path.push(nexts[0]);
      localUsed.add(nexts[0]);
    }

    if (path.length >= 4) {
      whispers.push(path);
      path.forEach((c) => usedCells.add(c));
    }
  }
  return whispers;
}

function extractKillerCages(solution, rng, fullCoverage = true, maxCages = 28) {
  const cages = [];
  const used = new Set();
  const order = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng);

  for (const start of order) {
    if (!fullCoverage && cages.length >= maxCages) break;
    if (used.has(start)) continue;

    const targetSize = 2 + Math.floor(rng() * 3); // 2..4 cells
    const cells = [start];
    const digits = new Set([solution[start]]);
    used.add(start);

    while (cells.length < targetSize) {
      const frontier = [];
      for (const c of cells) {
        for (const nb of getOrthoNeighbors(c)) {
          if (!used.has(nb) && !digits.has(solution[nb])) {
            frontier.push(nb);
          }
        }
      }
      if (!frontier.length) break;
      const pick = frontier[Math.floor(rng() * frontier.length)];
      cells.push(pick);
      digits.add(solution[pick]);
      used.add(pick);
    }

    if (cells.length === 1 && !fullCoverage) {
      used.delete(start);
      continue;
    }

    const sum = cells.reduce((acc, idx) => acc + solution[idx], 0);
    cages.push({ cells: cells.sort((a, b) => a - b), sum });
  }
  return cages;
}

function extractArrows(solution, rng, count = 5, usedCells = new Set()) {
  const arrows = [];
  const bulbs = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng)
    .filter((i) => solution[i] >= 5 && !usedCells.has(i));

  for (const bulb of bulbs) {
    if (arrows.length >= count) break;
    if (usedCells.has(bulb)) continue;

    const target = solution[bulb];
    let found = null;
    const visited = new Set([bulb]);

    function dfs(path, sum) {
      if (found) return;
      if (path.length >= 3 && sum === target) {
        found = path.slice();
        return;
      }
      if (path.length >= 4 || sum >= target) return;
      const cur = path[path.length - 1];
      const nbs = shuffleWithRng(getKingNeighbors(cur), rng);
      for (const n of nbs) {
        if (usedCells.has(n) || visited.has(n)) continue;
        const v = solution[n];
        if (sum + v <= target) {
          visited.add(n);
          dfs([...path, n], sum + v);
          visited.delete(n);
          if (found) return;
        }
      }
    }

    dfs([bulb], 0);
    if (found) {
      arrows.push(found);
      found.forEach((c) => usedCells.add(c));
    }
  }
  return arrows;
}

function extractZippers(solution, rng, count = 4, usedCells = new Set()) {
  const zippers = [];
  const centers = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng)
    .filter((i) => solution[i] >= 6 && !usedCells.has(i));

  for (const center of centers) {
    if (zippers.length >= count) break;
    if (usedCells.has(center)) continue;

    const cVal = solution[center];
    const nbs = shuffleWithRng(getKingNeighbors(center), rng).filter((n) => !usedCells.has(n));

    let bestPath = null;
    for (let i = 0; i < nbs.length && !bestPath; i++) {
      for (let j = i + 1; j < nbs.length && !bestPath; j++) {
        if (solution[nbs[i]] + solution[nbs[j]] === cVal) {
          const left1 = nbs[i];
          const right1 = nbs[j];
          bestPath = [left1, center, right1];
          const local = new Set(bestPath);

          // Try extending to 5 cells
          const lNbs = shuffleWithRng(getKingNeighbors(left1), rng).filter(
            (n) => !usedCells.has(n) && !local.has(n)
          );
          const rNbs = shuffleWithRng(getKingNeighbors(right1), rng).filter(
            (n) => !usedCells.has(n) && !local.has(n)
          );
          outer: for (const l2 of lNbs) {
            for (const r2 of rNbs) {
              if (l2 !== r2 && solution[l2] + solution[r2] === cVal) {
                bestPath = [l2, left1, center, right1, r2];
                break outer;
              }
            }
          }
        }
      }
    }

    if (bestPath) {
      zippers.push(bestPath);
      bestPath.forEach((c) => usedCells.add(c));
    }
  }
  return zippers;
}

function extractKropki(solution, rng, maxDots = 14) {
  const candidates = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const a = toIndex(r, c);
      if (c < 8) {
        const b = toIndex(r, c + 1);
        const va = solution[a];
        const vb = solution[b];
        if (va === 2 * vb || vb === 2 * va) candidates.push({ a, b, type: 'black' });
        else if (Math.abs(va - vb) === 1) candidates.push({ a, b, type: 'white' });
      }
      if (r < 8) {
        const b = toIndex(r + 1, c);
        const va = solution[a];
        const vb = solution[b];
        if (va === 2 * vb || vb === 2 * va) candidates.push({ a, b, type: 'black' });
        else if (Math.abs(va - vb) === 1) candidates.push({ a, b, type: 'white' });
      }
    }
  }
  const blacks = shuffleWithRng(candidates.filter((d) => d.type === 'black'), rng);
  const whites = shuffleWithRng(candidates.filter((d) => d.type === 'white'), rng);
  const picked = [];
  const half = Math.ceil(maxDots / 2);
  picked.push(...blacks.slice(0, half));
  picked.push(...whites.slice(0, maxDots - picked.length));
  return picked;
}

function extractXV(solution, rng, maxPairs = 14) {
  const candidates = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const a = toIndex(r, c);
      if (c < 8) {
        const b = toIndex(r, c + 1);
        const s = solution[a] + solution[b];
        if (s === 10) candidates.push({ a, b, type: 'X' });
        else if (s === 5) candidates.push({ a, b, type: 'V' });
      }
      if (r < 8) {
        const b = toIndex(r + 1, c);
        const s = solution[a] + solution[b];
        if (s === 10) candidates.push({ a, b, type: 'X' });
        else if (s === 5) candidates.push({ a, b, type: 'V' });
      }
    }
  }
  const xs = shuffleWithRng(candidates.filter((d) => d.type === 'X'), rng);
  const vs = shuffleWithRng(candidates.filter((d) => d.type === 'V'), rng);
  const picked = [];
  const half = Math.ceil(maxPairs / 2);
  picked.push(...xs.slice(0, half));
  picked.push(...vs.slice(0, maxPairs - picked.length));
  return picked;
}

function extractSandwich(solution, rng, rowCount = 7, colCount = 7) {
  const rows = {};
  const cols = {};
  const rOrder = shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, rowCount);
  const cOrder = shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, colCount);
  for (const r of rOrder) {
    rows[r] = computeSandwichSum(getRowIndices(r).map((i) => solution[i]));
  }
  for (const c of cOrder) {
    cols[c] = computeSandwichSum(getColIndices(c).map((i) => solution[i]));
  }
  return { rows, cols };
}

function extractParity(solution, rng, evenCount = 12, oddCount = 12) {
  const evens = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i).filter((i) => solution[i] % 2 === 0),
    rng
  ).slice(0, evenCount);
  const odds = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i).filter((i) => solution[i] % 2 === 1),
    rng
  ).slice(0, oddCount);
  return { even: evens.sort((a, b) => a - b), odd: odds.sort((a, b) => a - b) };
}

/**
 * Carves givens down to targetClues while preserving strict unique solvability
 * under the variant-aware backtracking solver.
 */
function carveUniquePuzzle(solution, variants, targetClues, rng) {
  const puzzle = solution.slice();
  const order = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i), rng);
  let clues = 81;

  for (const idx of order) {
    if (clues <= targetClues) break;
    const saved = puzzle[idx];
    puzzle[idx] = 0;

    const res = solveWithVariants(puzzle, variants, 2, 45000);
    if (!res.aborted && res.count === 1) {
      clues--;
    } else {
      puzzle[idx] = saved;
    }
  }
  return puzzle;
}

const FOLDER_SPECS = [
  {
    folderId: 'classic',
    boards: [
      { title: 'Quiet Opening', difficulty: 'Easy', estTime: '~3 min', clues: 40 },
      { title: 'Crosshatch Study', difficulty: 'Medium', estTime: '~5 min', clues: 32 },
      { title: 'Minimalist Grid', difficulty: 'Hard', estTime: '~8 min', clues: 25 },
    ],
    buildVariants: () => ({ variants: createEmptyVariants(), tags: ['classic'] }),
  },
  {
    folderId: 'thermo',
    boards: [
      { title: 'Rising Mercury', difficulty: 'Easy', estTime: '~4 min', clues: 34 },
      { title: 'Thermal Drift', difficulty: 'Medium', estTime: '~6 min', clues: 26 },
      { title: 'Boiling Point', difficulty: 'Hard', estTime: '~9 min', clues: 20 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.thermos = extractThermos(sol, rng, tier === 0 ? 4 : tier === 1 ? 5 : 6);
      return { variants: v, tags: ['thermo'] };
    },
  },
  {
    folderId: 'palindrome',
    boards: [
      { title: 'Mirror Paths', difficulty: 'Easy', estTime: '~4 min', clues: 34 },
      { title: 'Echo Symmetry', difficulty: 'Medium', estTime: '~6 min', clues: 27 },
      { title: 'Twin Reflections', difficulty: 'Hard', estTime: '~8 min', clues: 22 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.palindromes = extractPalindromes(sol, rng, tier === 0 ? 3 : 4);
      return { variants: v, tags: ['palindrome'] };
    },
  },
  {
    folderId: 'between',
    boards: [
      { title: 'Narrow Corridor', difficulty: 'Easy', estTime: '~4 min', clues: 34 },
      { title: 'Suspended Bridges', difficulty: 'Medium', estTime: '~6 min', clues: 27 },
      { title: 'Tightrope Tension', difficulty: 'Hard', estTime: '~9 min', clues: 22 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.betweens = extractBetweens(sol, rng, tier === 0 ? 3 : 4);
      return { variants: v, tags: ['between'] };
    },
  },
  {
    folderId: 'whispers',
    boards: [
      { title: 'Forest Trail', difficulty: 'Easy', estTime: '~4 min', clues: 33 },
      { title: 'High-Low Cadence', difficulty: 'Medium', estTime: '~6 min', clues: 25 },
      { title: 'Silent Canopy', difficulty: 'Hard', estTime: '~9 min', clues: 19 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.whispers = extractWhispers(sol, rng, tier === 0 ? 3 : tier === 1 ? 4 : 5);
      return { variants: v, tags: ['whispers'] };
    },
  },
  {
    folderId: 'killer',
    boards: [
      { title: 'Pocket Sums', difficulty: 'Easy', estTime: '~5 min', clues: 26 },
      { title: 'Arithmetic Vault', difficulty: 'Medium', estTime: '~7 min', clues: 18 },
      { title: 'Zero-Given Lockbox', difficulty: 'Hard', estTime: '~11 min', clues: 10 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.cages = extractKillerCages(sol, rng, tier === 2, tier === 0 ? 14 : 20);
      return { variants: v, tags: ['killer'] };
    },
  },
  {
    folderId: 'arrow',
    boards: [
      { title: 'Compass Sums', difficulty: 'Easy', estTime: '~4 min', clues: 33 },
      { title: 'Quiver of Lines', difficulty: 'Medium', estTime: '~6 min', clues: 25 },
      { title: 'True North', difficulty: 'Hard', estTime: '~9 min', clues: 20 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.arrows = extractArrows(sol, rng, tier === 0 ? 4 : tier === 1 ? 5 : 6);
      return { variants: v, tags: ['arrow'] };
    },
  },
  {
    folderId: 'zipper',
    boards: [
      { title: 'Balanced Seam', difficulty: 'Easy', estTime: '~4 min', clues: 33 },
      { title: 'Centerpiece Sums', difficulty: 'Medium', estTime: '~6 min', clues: 26 },
      { title: 'Interlocked Spine', difficulty: 'Hard', estTime: '~9 min', clues: 20 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.zippers = extractZippers(sol, rng, tier === 0 ? 3 : 4);
      return { variants: v, tags: ['zipper'] };
    },
  },
  {
    folderId: 'kropki',
    boards: [
      { title: 'Pearls & Obsidian', difficulty: 'Easy', estTime: '~4 min', clues: 32 },
      { title: 'Ratio & Rhythm', difficulty: 'Medium', estTime: '~6 min', clues: 25 },
      { title: 'Domino Weave', difficulty: 'Hard', estTime: '~9 min', clues: 19 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.kropki = extractKropki(sol, rng, tier === 0 ? 10 : tier === 1 ? 14 : 16);
      return { variants: v, tags: ['kropki'] };
    },
  },
  {
    folderId: 'xv',
    boards: [
      { title: 'Roman Five & Ten', difficulty: 'Easy', estTime: '~4 min', clues: 32 },
      { title: 'Sum Crossroads', difficulty: 'Medium', estTime: '~6 min', clues: 25 },
      { title: 'Decade Lattice', difficulty: 'Hard', estTime: '~9 min', clues: 19 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.xv = extractXV(sol, rng, tier === 0 ? 10 : tier === 1 ? 14 : 16);
      return { variants: v, tags: ['xv'] };
    },
  },
  {
    folderId: 'sandwich',
    boards: [
      { title: 'Crust & Filling', difficulty: 'Easy', estTime: '~5 min', clues: 32 },
      { title: 'Edge Arithmetic', difficulty: 'Medium', estTime: '~7 min', clues: 26 },
      { title: 'Chef’s Tasting', difficulty: 'Hard', estTime: '~10 min', clues: 21 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.sandwich = extractSandwich(sol, rng, tier === 0 ? 6 : 8, tier === 0 ? 6 : 8);
      return { variants: v, tags: ['sandwich'] };
    },
  },
  {
    folderId: 'evenodd',
    boards: [
      { title: 'Parity Mosaic', difficulty: 'Easy', estTime: '~4 min', clues: 33 },
      { title: 'Squares & Circles', difficulty: 'Medium', estTime: '~6 min', clues: 26 },
      { title: 'Binary Balance', difficulty: 'Hard', estTime: '~8 min', clues: 20 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      v.parity = extractParity(sol, rng, tier === 0 ? 10 : 14, tier === 0 ? 10 : 14);
      return { variants: v, tags: ['evenodd'] };
    },
  },
  {
    folderId: 'hybrid',
    boards: [
      { title: 'Thermo × Kropki', difficulty: 'Medium', estTime: '~7 min', clues: 25 },
      { title: 'Whispers × Killer × Parity', difficulty: 'Hard', estTime: '~9 min', clues: 20 },
      { title: 'Grandmaster Medley', difficulty: 'Expert', estTime: '~12 min', clues: 17 },
    ],
    buildVariants: (sol, rng, tier) => {
      const v = createEmptyVariants();
      const used = new Set();
      if (tier === 0) {
        v.thermos = extractThermos(sol, rng, 3, used);
        v.kropki = extractKropki(sol, rng, 8);
        return { variants: v, tags: ['thermo', 'kropki'] };
      }
      if (tier === 1) {
        v.whispers = extractWhispers(sol, rng, 3, used);
        v.cages = extractKillerCages(sol, rng, false, 7);
        v.parity = extractParity(sol, rng, 6, 6);
        return { variants: v, tags: ['whispers', 'killer', 'evenodd'] };
      }
      v.arrows = extractArrows(sol, rng, 3, used);
      v.xv = extractXV(sol, rng, 8);
      v.sandwich = extractSandwich(sol, rng, 5, 5);
      return { variants: v, tags: ['arrow', 'xv', 'sandwich'] };
    },
  },
];

const defaultLevels = {};
let seed = 20261201;

for (const spec of FOLDER_SPECS) {
  defaultLevels[spec.folderId] = [];
  for (let tier = 0; tier < spec.boards.length; tier++) {
    const meta = spec.boards[tier];
    const rng = createRng(seed++);
    const solution = generateSolvedGrid(rng);
    const { variants, tags } = spec.buildVariants(solution, rng, tier);

    const check = validateVariantsAgainstSolution(solution, variants);
    if (!check.valid) {
      throw new Error(`Invalid variants for ${spec.folderId} #${tier + 1}: ${check.errors.join('; ')}`);
    }

    const givens = carveUniquePuzzle(solution, variants, meta.clues, rng);

    // Strip empty variant keys for clean, compact JSON export
    const compactVariants = {};
    if (variants.thermos.length) compactVariants.thermos = variants.thermos;
    if (variants.palindromes.length) compactVariants.palindromes = variants.palindromes;
    if (variants.betweens.length) compactVariants.betweens = variants.betweens;
    if (variants.whispers.length) compactVariants.whispers = variants.whispers;
    if (variants.cages.length) compactVariants.cages = variants.cages;
    if (variants.arrows.length) compactVariants.arrows = variants.arrows;
    if (variants.zippers.length) compactVariants.zippers = variants.zippers;
    if (variants.kropki.length) compactVariants.kropki = variants.kropki;
    if (variants.xv.length) compactVariants.xv = variants.xv;
    if (Object.keys(variants.sandwich.rows).length || Object.keys(variants.sandwich.cols).length) {
      compactVariants.sandwich = variants.sandwich;
    }
    if (variants.parity.even.length || variants.parity.odd.length) {
      compactVariants.parity = variants.parity;
    }

    defaultLevels[spec.folderId].push({
      id: `${spec.folderId}-${tier + 1}`,
      title: meta.title,
      difficulty: meta.difficulty,
      estTime: meta.estTime,
      tags,
      givens: givens.join(''),
      solution: solution.join(''),
      variants: compactVariants,
    });
  }
}

const outPath = path.resolve(__dirname, '../src/data/defaultLevels.js');
const content = `/**
 * SUDO-VERSE Starter Level Packs (13 Variant Folders × 3 Verified Boards = 39 Boards)
 * You can edit boards visually in Board Studio and paste the exported code here.
 */

export const DEFAULT_LEVELS = ${JSON.stringify(defaultLevels, null, 2)};
`;

fs.writeFileSync(outPath, content, 'utf8');
console.log(`Generated 39 verified starter boards -> ${outPath}`);
