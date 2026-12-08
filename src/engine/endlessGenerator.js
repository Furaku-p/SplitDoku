/**
 * Runtime Endless / Free Play Randomizer for all 13 SUDO-VERSE Variant Folders.
 * Generates fresh, mathematically verified, uniquely solvable 9×9 variant puzzles on the fly.
 */

import {
  getRow,
  getCol,
  toIndex,
  getRowIndices,
  getColIndices,
  generateSolvedGrid,
  shuffleWithRng,
  computeSandwichSum,
} from './sudokuEngine.js';
import { createEmptyVariants, solveWithVariants } from './variantEngine.js';
import { VARIANT_MAP } from '../data/variantCatalog.js';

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

function extractThermos(solution, count = 4, usedCells = new Set()) {
  const thermos = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i)).filter(
    (i) => solution[i] <= 4 && !usedCells.has(i)
  );
  for (const start of starts) {
    if (thermos.length >= count) break;
    if (usedCells.has(start)) continue;
    const targetLen = 4 + Math.floor(Math.random() * 2);
    const path = [start];
    const local = new Set([start]);
    while (path.length < targetLen) {
      const cur = path[path.length - 1];
      const nexts = shuffleWithRng(getKingNeighbors(cur)).filter(
        (n) => !usedCells.has(n) && !local.has(n) && solution[n] > solution[cur]
      );
      if (!nexts.length) break;
      path.push(nexts[0]);
      local.add(nexts[0]);
    }
    if (path.length >= 4) {
      thermos.push(path);
      path.forEach((c) => usedCells.add(c));
    }
  }
  return thermos;
}

function extractPalindromes(solution, count = 3, usedCells = new Set()) {
  const palindromes = [];
  const centers = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i));
  for (const center of centers) {
    if (palindromes.length >= count) break;
    if (usedCells.has(center)) continue;
    const nbs = shuffleWithRng(getKingNeighbors(center)).filter((n) => !usedCells.has(n));
    let found = null;
    for (let i = 0; i < nbs.length && !found; i++) {
      for (let j = i + 1; j < nbs.length && !found; j++) {
        if (solution[nbs[i]] === solution[nbs[j]]) {
          found = [nbs[i], center, nbs[j]];
        }
      }
    }
    if (found) {
      palindromes.push(found);
      found.forEach((c) => usedCells.add(c));
    }
  }
  return palindromes;
}

function extractBetweens(solution, count = 3, usedCells = new Set()) {
  const betweens = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i)).filter(
    (i) => (solution[i] <= 2 || solution[i] >= 8) && !usedCells.has(i)
  );
  for (const start of starts) {
    if (betweens.length >= count) break;
    if (usedCells.has(start)) continue;
    const sVal = solution[start];
    const wantHigh = sVal <= 2;
    let found = null;
    const visited = new Set([start]);

    function dfs(path) {
      if (found) return;
      const cur = path[path.length - 1];
      const nbs = shuffleWithRng(getKingNeighbors(cur));
      if (path.length === 3) {
        for (const n of nbs) {
          if (usedCells.has(n) || visited.has(n)) continue;
          const eVal = solution[n];
          const lo = Math.min(sVal, eVal);
          const hi = Math.max(sVal, eVal);
          if (hi - lo < 4) continue;
          if (wantHigh ? eVal >= 7 : eVal <= 3) {
            if (path.slice(1).every((idx) => solution[idx] > lo && solution[idx] < hi)) {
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
        if (wantHigh && v <= sVal) continue;
        if (!wantHigh && v >= sVal) continue;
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

function extractWhispers(solution, count = 4, usedCells = new Set()) {
  const whispers = [];
  const starts = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i)).filter(
    (i) => solution[i] !== 5 && !usedCells.has(i)
  );
  for (const start of starts) {
    if (whispers.length >= count) break;
    if (usedCells.has(start)) continue;
    const path = [start];
    const local = new Set([start]);
    while (path.length < 5) {
      const cur = path[path.length - 1];
      const nexts = shuffleWithRng(getKingNeighbors(cur)).filter(
        (n) => !usedCells.has(n) && !local.has(n) && Math.abs(solution[n] - solution[cur]) >= 5
      );
      if (!nexts.length) break;
      path.push(nexts[0]);
      local.add(nexts[0]);
    }
    if (path.length >= 4) {
      whispers.push(path);
      path.forEach((c) => usedCells.add(c));
    }
  }
  return whispers;
}

function extractKillerCages(solution, maxCages = 16) {
  const cages = [];
  const used = new Set();
  const order = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i));
  for (const start of order) {
    if (cages.length >= maxCages) break;
    if (used.has(start)) continue;
    const targetSize = 2 + Math.floor(Math.random() * 2);
    const cells = [start];
    const digits = new Set([solution[start]]);
    used.add(start);
    while (cells.length < targetSize) {
      const frontier = [];
      for (const c of cells) {
        for (const nb of getOrthoNeighbors(c)) {
          if (!used.has(nb) && !digits.has(solution[nb])) frontier.push(nb);
        }
      }
      if (!frontier.length) break;
      const pick = frontier[Math.floor(Math.random() * frontier.length)];
      cells.push(pick);
      digits.add(solution[pick]);
      used.add(pick);
    }
    if (cells.length >= 2) {
      const sum = cells.reduce((acc, idx) => acc + solution[idx], 0);
      cages.push({ cells: cells.sort((a, b) => a - b), sum });
    } else {
      used.delete(start);
    }
  }
  return cages;
}

function extractArrows(solution, count = 4, usedCells = new Set()) {
  const arrows = [];
  const bulbs = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i)).filter(
    (i) => solution[i] >= 5 && !usedCells.has(i)
  );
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
      for (const n of shuffleWithRng(getKingNeighbors(cur))) {
        if (usedCells.has(n) || visited.has(n)) continue;
        if (sum + solution[n] <= target) {
          visited.add(n);
          dfs([...path, n], sum + solution[n]);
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

function extractZippers(solution, count = 3, usedCells = new Set()) {
  const zippers = [];
  const centers = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i)).filter(
    (i) => solution[i] >= 6 && !usedCells.has(i)
  );
  for (const center of centers) {
    if (zippers.length >= count) break;
    if (usedCells.has(center)) continue;
    const nbs = shuffleWithRng(getKingNeighbors(center)).filter((n) => !usedCells.has(n));
    let found = null;
    for (let i = 0; i < nbs.length && !found; i++) {
      for (let j = i + 1; j < nbs.length && !found; j++) {
        if (solution[nbs[i]] + solution[nbs[j]] === solution[center]) {
          found = [nbs[i], center, nbs[j]];
        }
      }
    }
    if (found) {
      zippers.push(found);
      found.forEach((c) => usedCells.add(c));
    }
  }
  return zippers;
}

function extractKropki(solution, maxDots = 12) {
  const candidates = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const a = toIndex(r, c);
      if (c < 8) {
        const b = toIndex(r, c + 1);
        if (solution[a] === 2 * solution[b] || solution[b] === 2 * solution[a]) {
          candidates.push({ a, b, type: 'black' });
        } else if (Math.abs(solution[a] - solution[b]) === 1) {
          candidates.push({ a, b, type: 'white' });
        }
      }
      if (r < 8) {
        const b = toIndex(r + 1, c);
        if (solution[a] === 2 * solution[b] || solution[b] === 2 * solution[a]) {
          candidates.push({ a, b, type: 'black' });
        } else if (Math.abs(solution[a] - solution[b]) === 1) {
          candidates.push({ a, b, type: 'white' });
        }
      }
    }
  }
  const blacks = shuffleWithRng(candidates.filter((d) => d.type === 'black'));
  const whites = shuffleWithRng(candidates.filter((d) => d.type === 'white'));
  const half = Math.ceil(maxDots / 2);
  return [...blacks.slice(0, half), ...whites.slice(0, maxDots - half)];
}

function extractXV(solution, maxPairs = 12) {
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
  const xs = shuffleWithRng(candidates.filter((d) => d.type === 'X'));
  const vs = shuffleWithRng(candidates.filter((d) => d.type === 'V'));
  const half = Math.ceil(maxPairs / 2);
  return [...xs.slice(0, half), ...vs.slice(0, maxPairs - half)];
}

function extractSandwich(solution, count = 6) {
  const rows = {};
  const cols = {};
  for (const r of shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, count)) {
    rows[r] = computeSandwichSum(getRowIndices(r).map((i) => solution[i]));
  }
  for (const c of shuffleWithRng([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, count)) {
    cols[c] = computeSandwichSum(getColIndices(c).map((i) => solution[i]));
  }
  return { rows, cols };
}

function extractParity(solution, count = 11) {
  const even = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i).filter((i) => solution[i] % 2 === 0)
  )
    .slice(0, count)
    .sort((a, b) => a - b);
  const odd = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i).filter((i) => solution[i] % 2 === 1)
  )
    .slice(0, count)
    .sort((a, b) => a - b);
  return { even, odd };
}

/**
 * Generates an instant randomized, uniquely solvable 9×9 Endless puzzle
 * for any of the 13 variant folders.
 */
export function generateEndlessBoard(folderId = 'classic') {
  const solution = generateSolvedGrid();
  const v = createEmptyVariants();
  let tags = [folderId];
  let targetClues = 32;

  switch (folderId) {
    case 'classic':
      targetClues = 34;
      break;
    case 'thermo':
      v.thermos = extractThermos(solution, 5);
      targetClues = 28;
      break;
    case 'palindrome':
      v.palindromes = extractPalindromes(solution, 4);
      targetClues = 30;
      break;
    case 'between':
      v.betweens = extractBetweens(solution, 3);
      targetClues = 30;
      break;
    case 'whispers':
      v.whispers = extractWhispers(solution, 4);
      targetClues = 28;
      break;
    case 'killer':
      v.cages = extractKillerCages(solution, 16);
      targetClues = 22;
      break;
    case 'arrow':
      v.arrows = extractArrows(solution, 4);
      targetClues = 28;
      break;
    case 'zipper':
      v.zippers = extractZippers(solution, 3);
      targetClues = 30;
      break;
    case 'kropki':
      v.kropki = extractKropki(solution, 12);
      targetClues = 28;
      break;
    case 'xv':
      v.xv = extractXV(solution, 12);
      targetClues = 28;
      break;
    case 'sandwich':
      v.sandwich = extractSandwich(solution, 6);
      targetClues = 30;
      break;
    case 'evenodd':
      v.parity = extractParity(solution, 11);
      targetClues = 29;
      break;
    case 'hybrid': {
      const used = new Set();
      const pick = Math.floor(Math.random() * 3);
      if (pick === 0) {
        v.thermos = extractThermos(solution, 3, used);
        v.kropki = extractKropki(solution, 8);
        tags = ['thermo', 'kropki'];
      } else if (pick === 1) {
        v.whispers = extractWhispers(solution, 3, used);
        v.cages = extractKillerCages(solution, 7);
        v.parity = extractParity(solution, 6);
        tags = ['whispers', 'killer', 'evenodd'];
      } else {
        v.arrows = extractArrows(solution, 3, used);
        v.xv = extractXV(solution, 8);
        v.sandwich = extractSandwich(solution, 5);
        tags = ['arrow', 'xv', 'sandwich'];
      }
      targetClues = 26;
      break;
    }
    default:
      tags = ['classic'];
      targetClues = 34;
  }

  // Carve clues cleanly while preserving unique solvability
  const puzzle = solution.slice();
  const order = shuffleWithRng(Array.from({ length: 81 }, (_, i) => i));
  let clues = 81;
  for (const idx of order) {
    if (clues <= targetClues) break;
    const saved = puzzle[idx];
    puzzle[idx] = 0;
    const res = solveWithVariants(puzzle, v, 2, 16000);
    if (!res.aborted && res.count === 1) {
      clues--;
    } else {
      puzzle[idx] = saved;
    }
  }

  const folderName = VARIANT_MAP[folderId]?.name || 'Classic 9×9';

  return {
    id: `endless-${folderId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: `${folderName} · Free Play`,
    difficulty: 'Endless',
    estTime: 'Free Play',
    tags,
    givens: puzzle.join(''),
    solution: solution.join(''),
    variants: v,
  };
}

const SINGLE_VARIANT_POOL = [
  'thermo',
  'palindrome',
  'between',
  'whispers',
  'killer',
  'arrow',
  'zipper',
  'kropki',
  'xv',
  'sandwich',
  'evenodd',
];

/**
 * Generates N (1–5) verified, uniquely solvable boards for Versus Race & Sabotage modes.
 * variantPool:
 *   - 'classic': All N boards are Classic 9×9
 *   - 'single': Picks 1 random non-classic variant and generates N boards of that variant
 *   - 'hybrid': Generates N Hybrid Mix boards (combining multiple variants)
 *   - specific variant id ('thermo', 'killer', 'arrow', ...): All N boards use that variant
 */
export function generateRaceBoards(boardCount = 3, variantPool = 'classic', modeLabel = 'Race') {
  const count = Math.max(1, Math.min(5, Math.round(Number(boardCount) || 3)));
  let folderId = 'classic';
  if (variantPool === 'single') {
    folderId = SINGLE_VARIANT_POOL[Math.floor(Math.random() * SINGLE_VARIANT_POOL.length)];
  } else if (variantPool === 'hybrid') {
    folderId = 'hybrid';
  } else if (SINGLE_VARIANT_POOL.includes(variantPool)) {
    folderId = variantPool;
  }

  const folderName = VARIANT_MAP[folderId]?.shortName || 'Classic';
  const boards = [];
  for (let i = 0; i < count; i++) {
    const b = generateEndlessBoard(folderId);
    boards.push({
      ...b,
      id: `${modeLabel.toLowerCase()}-${folderId}-${i + 1}-${Date.now().toString(36)}`,
      title: `${modeLabel} Board ${i + 1}/${count} · ${folderName}`,
      difficulty: modeLabel,
      estTime: 'Versus',
    });
  }
  return boards;
}

/**
 * Generates a fresh verified board with a random non-classic or classic variant,
 * used by Local Bot Sparring (Create & Play) or as an instant builder template.
 */
export function generateRandomVersusCustomBoard(preferredVariant = null) {
  const pool = ['classic', ...SINGLE_VARIANT_POOL];
  const pick =
    preferredVariant && VARIANT_MAP[preferredVariant]
      ? preferredVariant
      : pool[Math.floor(Math.random() * pool.length)];
  const b = generateEndlessBoard(pick);
  const label = VARIANT_MAP[pick]?.shortName || 'Classic';
  return {
    ...b,
    id: `custom-${pick}-${Date.now().toString(36)}`,
    title: `${label} Challenge`,
    difficulty: 'Custom',
    estTime: 'Versus',
  };
}
