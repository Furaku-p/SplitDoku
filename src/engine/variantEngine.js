/**
 * Variant-Aware Sudoku Validator & Backtracking Solver
 * Supports all 11 Sudoku variants simultaneously (including Hybrid Master boards).
 */

import {
  FULL_MASK,
  getRow,
  getCol,
  getBox,
  getRowIndices,
  getColIndices,
  popcount,
  isValidCompleteSolution,
  computeSandwichSum,
} from './sudokuEngine.js';
import { runTieredLisudokuSolver } from './lisudokuAdapter.js';

const EVEN_MASK = (1 << 2) | (1 << 4) | (1 << 6) | (1 << 8);
const ODD_MASK = (1 << 1) | (1 << 3) | (1 << 5) | (1 << 7) | (1 << 9);

export function createEmptyVariants() {
  return {
    thermos: [],
    palindromes: [],
    betweens: [],
    whispers: [],
    cages: [],
    arrows: [],
    zippers: [],
    kropki: [],
    xv: [],
    sandwich: { rows: {}, cols: {} },
    parity: { even: [], odd: [] },
  };
}

export function normalizeVariants(raw) {
  const base = createEmptyVariants();
  if (!raw || typeof raw !== 'object') return base;
  return {
    thermos: Array.isArray(raw.thermos) ? raw.thermos : [],
    palindromes: Array.isArray(raw.palindromes) ? raw.palindromes : [],
    betweens: Array.isArray(raw.betweens) ? raw.betweens : [],
    whispers: Array.isArray(raw.whispers) ? raw.whispers : [],
    cages: Array.isArray(raw.cages) ? raw.cages : [],
    arrows: Array.isArray(raw.arrows) ? raw.arrows : [],
    zippers: Array.isArray(raw.zippers) ? raw.zippers : [],
    kropki: Array.isArray(raw.kropki) ? raw.kropki : [],
    xv: Array.isArray(raw.xv) ? raw.xv : [],
    sandwich: {
      rows: raw.sandwich?.rows ? { ...raw.sandwich.rows } : {},
      cols: raw.sandwich?.cols ? { ...raw.sandwich.cols } : {},
    },
    parity: {
      even: Array.isArray(raw.parity?.even) ? raw.parity.even : [],
      odd: Array.isArray(raw.parity?.odd) ? raw.parity.odd : [],
    },
  };
}

export function detectActiveVariantTags(rawVariants) {
  const v = normalizeVariants(rawVariants);
  const tags = [];
  if (v.thermos.length) tags.push('thermo');
  if (v.palindromes.length) tags.push('palindrome');
  if (v.betweens.length) tags.push('between');
  if (v.whispers.length) tags.push('whispers');
  if (v.cages.length) tags.push('killer');
  if (v.arrows.length) tags.push('arrow');
  if (v.zippers.length) tags.push('zipper');
  if (v.kropki.length) tags.push('kropki');
  if (v.xv.length) tags.push('xv');
  if (Object.keys(v.sandwich.rows).length || Object.keys(v.sandwich.cols).length) {
    tags.push('sandwich');
  }
  if (v.parity.even.length || v.parity.odd.length) tags.push('evenodd');
  return tags.length ? tags : ['classic'];
}

/**
 * Verifies every attached variant constraint against a complete 9x9 solution.
 */
export function validateVariantsAgainstSolution(solution, rawVariants) {
  const errors = [];
  if (!isValidCompleteSolution(solution)) {
    errors.push('Solution grid is not a valid complete 9×9 Sudoku.');
    return { valid: false, errors };
  }

  const v = normalizeVariants(rawVariants);

  v.thermos.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 2) {
      errors.push(`Thermo #${idx + 1} needs at least 2 cells.`);
      return;
    }
    for (let i = 0; i < line.length - 1; i++) {
      if (!(solution[line[i]] < solution[line[i + 1]])) {
        errors.push(`Thermo #${idx + 1} violates strict increase at step ${i + 1}.`);
        break;
      }
    }
  });

  v.palindromes.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 2) {
      errors.push(`Palindrome #${idx + 1} needs at least 2 cells.`);
      return;
    }
    for (let i = 0; i < Math.floor(line.length / 2); i++) {
      if (solution[line[i]] !== solution[line[line.length - 1 - i]]) {
        errors.push(`Palindrome #${idx + 1} is not symmetric.`);
        break;
      }
    }
  });

  v.betweens.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 3) {
      errors.push(`Between Line #${idx + 1} needs at least 3 cells.`);
      return;
    }
    const lo = Math.min(solution[line[0]], solution[line[line.length - 1]]);
    const hi = Math.max(solution[line[0]], solution[line[line.length - 1]]);
    for (let i = 1; i < line.length - 1; i++) {
      const val = solution[line[i]];
      if (!(val > lo && val < hi)) {
        errors.push(`Between Line #${idx + 1} interior digit ${val} is not strictly between ${lo} and ${hi}.`);
        break;
      }
    }
  });

  v.whispers.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 2) {
      errors.push(`Whisper #${idx + 1} needs at least 2 cells.`);
      return;
    }
    for (let i = 0; i < line.length - 1; i++) {
      if (Math.abs(solution[line[i]] - solution[line[i + 1]]) < 5) {
        errors.push(`Whisper #${idx + 1} has adjacent difference < 5.`);
        break;
      }
    }
  });

  v.cages.forEach((cage, idx) => {
    if (!cage || !Array.isArray(cage.cells) || cage.cells.length < 1) {
      errors.push(`Killer Cage #${idx + 1} is empty.`);
      return;
    }
    const seen = new Set();
    let sum = 0;
    for (const c of cage.cells) {
      const d = solution[c];
      if (seen.has(d)) {
        errors.push(`Killer Cage #${idx + 1} has duplicate digit ${d}.`);
        break;
      }
      seen.add(d);
      sum += d;
    }
    if (sum !== cage.sum) {
      errors.push(`Killer Cage #${idx + 1} sums to ${sum}, expected ${cage.sum}.`);
    }
  });

  v.arrows.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 2) {
      errors.push(`Arrow #${idx + 1} needs bulb + at least 1 shaft cell.`);
      return;
    }
    const bulb = solution[line[0]];
    let sum = 0;
    for (let i = 1; i < line.length; i++) sum += solution[line[i]];
    if (sum !== bulb) {
      errors.push(`Arrow #${idx + 1} shaft sums to ${sum}, expected bulb ${bulb}.`);
    }
  });

  v.zippers.forEach((line, idx) => {
    if (!Array.isArray(line) || line.length < 3 || line.length % 2 === 0) {
      errors.push(`Zipper #${idx + 1} must have an odd length ≥ 3.`);
      return;
    }
    const mid = Math.floor(line.length / 2);
    const centerVal = solution[line[mid]];
    for (let i = 0; i < mid; i++) {
      const s = solution[line[i]] + solution[line[line.length - 1 - i]];
      if (s !== centerVal) {
        errors.push(`Zipper #${idx + 1} pair sum ${s} !== center ${centerVal}.`);
        break;
      }
    }
  });

  v.kropki.forEach((dot, idx) => {
    const a = solution[dot.a];
    const b = solution[dot.b];
    if (dot.type === 'white' && Math.abs(a - b) !== 1) {
      errors.push(`Kropki white dot #${idx + 1} failed (${a}, ${b}).`);
    } else if (dot.type === 'black' && a !== 2 * b && b !== 2 * a) {
      errors.push(`Kropki black dot #${idx + 1} failed (${a}, ${b}).`);
    }
  });

  v.xv.forEach((pair, idx) => {
    const sum = solution[pair.a] + solution[pair.b];
    if (pair.type === 'X' && sum !== 10) {
      errors.push(`XV pair #${idx + 1} (X) sums to ${sum}.`);
    } else if (pair.type === 'V' && sum !== 5) {
      errors.push(`XV pair #${idx + 1} (V) sums to ${sum}.`);
    }
  });

  for (const [rKey, clue] of Object.entries(v.sandwich.rows)) {
    const r = Number(rKey);
    const actual = computeSandwichSum(getRowIndices(r).map((i) => solution[i]));
    if (actual !== Number(clue)) {
      errors.push(`Sandwich row ${r + 1} sum is ${actual}, expected ${clue}.`);
    }
  }
  for (const [cKey, clue] of Object.entries(v.sandwich.cols)) {
    const c = Number(cKey);
    const actual = computeSandwichSum(getColIndices(c).map((i) => solution[i]));
    if (actual !== Number(clue)) {
      errors.push(`Sandwich col ${c + 1} sum is ${actual}, expected ${clue}.`);
    }
  }

  for (const idx of v.parity.even) {
    if (solution[idx] % 2 !== 0) {
      errors.push(`Even parity cell ${idx} has odd digit ${solution[idx]}.`);
    }
  }
  for (const idx of v.parity.odd) {
    if (solution[idx] % 2 !== 1) {
      errors.push(`Odd parity cell ${idx} has even digit ${solution[idx]}.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Tiered Sudoku Solver & Uniqueness Validator:
 *   1. Validates initial grid & constraints via lisudoku `checker`.
 *   2. Routes supported variants (Classic, Thermo, Palindrome, Killer, Arrow, Kropki, Even/Odd)
 *      through lisudoku `LogicalSolver` first, falling back to lisudoku `BruteSolver` if stalled.
 *   3. Routes unsupported variants (Zipper, Between, Whispers, XV, Sandwich)
 *      to the variant-aware backtracking solver below.
 */
export function solveWithVariants(board, rawVariants, limit = 2, maxNodes = 120000) {
  const v = normalizeVariants(rawVariants);
  return runTieredLisudokuSolver(board, v, solveWithBacktrackingFallback, {
    limit,
    maxNodes,
  });
}

/**
 * Variant-aware MRV backtracking fallback solver (handles all 11 variants including
 * Zipper, Between, Whispers, XV, and Sandwich).
 */
export function solveWithBacktrackingFallback(board, rawVariants, limit = 2, maxNodes = 120000) {
  const v = normalizeVariants(rawVariants);
  const grid = board.slice();
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const staticMask = new Int32Array(81).fill(FULL_MASK);

  // Pre-apply static single-cell domain masks (Parity, Thermo positional bounds, Whispers no-5)
  for (const idx of v.parity.even) staticMask[idx] &= EVEN_MASK;
  for (const idx of v.parity.odd) staticMask[idx] &= ODD_MASK;

  for (const line of v.thermos) {
    const len = line.length;
    for (let i = 0; i < len; i++) {
      let m = 0;
      const minD = i + 1;
      const maxD = 9 - (len - 1 - i);
      for (let d = minD; d <= maxD; d++) m |= 1 << d;
      staticMask[line[i]] &= m;
    }
  }

  for (const line of v.whispers) {
    if (line.length >= 2) {
      for (const idx of line) staticMask[idx] &= ~(1 << 5);
    }
  }

  // Index constraints by cell for O(1) incremental checks on placement
  const cellChecks = Array.from({ length: 81 }, () => []);

  // Thermo neighbor links
  for (const line of v.thermos) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      cellChecks[a].push((g) => g[b] === 0 || g[a] < g[b]);
      cellChecks[b].push((g) => g[a] === 0 || g[a] < g[b]);
    }
  }

  // Palindrome symmetric pairs
  for (const line of v.palindromes) {
    const half = Math.floor(line.length / 2);
    for (let i = 0; i < half; i++) {
      const a = line[i];
      const b = line[line.length - 1 - i];
      cellChecks[a].push((g) => g[b] === 0 || g[a] === g[b]);
      cellChecks[b].push((g) => g[a] === 0 || g[a] === g[b]);
    }
  }

  // Between lines
  for (const line of v.betweens) {
    if (line.length < 3) continue;
    const endA = line[0];
    const endB = line[line.length - 1];
    const mids = line.slice(1, -1);
    const checkBetween = (g) => {
      const a = g[endA];
      const b = g[endB];
      if (a !== 0 && b !== 0) {
        const lo = a < b ? a : b;
        const hi = a < b ? b : a;
        if (hi - lo < 2) return false;
        for (let i = 0; i < mids.length; i++) {
          const mv = g[mids[i]];
          if (mv !== 0 && !(mv > lo && mv < hi)) return false;
        }
      } else if (a !== 0 || b !== 0) {
        const known = a !== 0 ? a : b;
        let hasLess = false;
        let hasGreater = false;
        for (let i = 0; i < mids.length; i++) {
          const mv = g[mids[i]];
          if (mv === 0) continue;
          if (mv === known) return false;
          if (mv < known) hasLess = true;
          if (mv > known) hasGreater = true;
        }
        if (hasLess && hasGreater) return false;
        if (hasLess && known <= 2) return false;
        if (hasGreater && known >= 8) return false;
      } else {
        for (let i = 0; i < mids.length; i++) {
          const mv = g[mids[i]];
          if (mv === 1 || mv === 9) return false;
        }
      }
      return true;
    };
    for (const idx of line) cellChecks[idx].push(checkBetween);
  }

  // German Whispers
  for (const line of v.whispers) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      cellChecks[a].push((g) => g[b] === 0 || Math.abs(g[a] - g[b]) >= 5);
      cellChecks[b].push((g) => g[a] === 0 || Math.abs(g[a] - g[b]) >= 5);
    }
  }

  // Killer cages
  for (const cage of v.cages) {
    const cells = cage.cells;
    const target = cage.sum;
    const checkCage = (g) => {
      let seenMask = 0;
      let sum = 0;
      let empty = 0;
      for (let i = 0; i < cells.length; i++) {
        const d = g[cells[i]];
        if (d === 0) {
          empty++;
        } else {
          const bit = 1 << d;
          if (seenMask & bit) return false;
          seenMask |= bit;
          sum += d;
        }
      }
      if (empty === 0) return sum === target;
      if (sum >= target) return false;
      // Tight distinct-digit min/max sum bounds
      let minRem = 0;
      let maxRem = 0;
      let needed = empty;
      for (let d = 1; d <= 9 && needed > 0; d++) {
        if (!(seenMask & (1 << d))) {
          minRem += d;
          needed--;
        }
      }
      needed = empty;
      for (let d = 9; d >= 1 && needed > 0; d--) {
        if (!(seenMask & (1 << d))) {
          maxRem += d;
          needed--;
        }
      }
      return sum + minRem <= target && sum + maxRem >= target;
    };
    for (const idx of cells) cellChecks[idx].push(checkCage);
  }

  // Arrows
  for (const line of v.arrows) {
    if (line.length < 2) continue;
    const bulbIdx = line[0];
    const shaft = line.slice(1);
    const checkArrow = (g) => {
      const bulb = g[bulbIdx];
      let sum = 0;
      let empty = 0;
      for (let i = 0; i < shaft.length; i++) {
        const d = g[shaft[i]];
        if (d === 0) empty++;
        else sum += d;
      }
      if (bulb !== 0) {
        if (empty === 0) return sum === bulb;
        return sum + empty <= bulb && sum + empty * 9 >= bulb;
      }
      return sum + empty <= 9;
    };
    for (const idx of line) cellChecks[idx].push(checkArrow);
  }

  // Zipper lines
  for (const line of v.zippers) {
    if (line.length < 3 || line.length % 2 === 0) continue;
    const midPos = Math.floor(line.length / 2);
    const centerIdx = line[midPos];
    const checkZipper = (g) => {
      const center = g[centerIdx];
      for (let i = 0; i < midPos; i++) {
        const a = g[line[i]];
        const b = g[line[line.length - 1 - i]];
        if (center !== 0) {
          if (a !== 0 && b !== 0) {
            if (a + b !== center) return false;
          } else if (a !== 0) {
            const need = center - a;
            if (need < 1 || need > 9) return false;
          } else if (b !== 0) {
            const need = center - b;
            if (need < 1 || need > 9) return false;
          }
        } else if (a !== 0 && b !== 0) {
          if (a + b > 9) return false;
        }
      }
      return true;
    };
    for (const idx of line) cellChecks[idx].push(checkZipper);
  }

  // Kropki dots
  for (const dot of v.kropki) {
    const checkDot =
      dot.type === 'white'
        ? (g) => g[dot.a] === 0 || g[dot.b] === 0 || Math.abs(g[dot.a] - g[dot.b]) === 1
        : (g) =>
            g[dot.a] === 0 ||
            g[dot.b] === 0 ||
            g[dot.a] === 2 * g[dot.b] ||
            g[dot.b] === 2 * g[dot.a];
    cellChecks[dot.a].push(checkDot);
    cellChecks[dot.b].push(checkDot);
  }

  // XV pairs
  for (const pair of v.xv) {
    const target = pair.type === 'X' ? 10 : 5;
    const checkXV = (g) => g[pair.a] === 0 || g[pair.b] === 0 || g[pair.a] + g[pair.b] === target;
    cellChecks[pair.a].push(checkXV);
    cellChecks[pair.b].push(checkXV);
  }

  // Sandwich clues
  const addSandwichCheck = (indices, clueVal) => {
    const target = Number(clueVal);
    const checkSandwich = (g) => {
      let pos1 = -1;
      let pos9 = -1;
      for (let i = 0; i < 9; i++) {
        const d = g[indices[i]];
        if (d === 1) pos1 = i;
        else if (d === 9) pos9 = i;
      }
      if (pos1 !== -1 && pos9 !== -1) {
        const start = Math.min(pos1, pos9) + 1;
        const end = Math.max(pos1, pos9);
        let sum = 0;
        let empty = 0;
        let used = (1 << 1) | (1 << 9);
        for (let i = start; i < end; i++) {
          const d = g[indices[i]];
          if (d === 0) empty++;
          else {
            sum += d;
            used |= 1 << d;
          }
        }
        if (empty === 0) return sum === target;
        if (sum > target) return false;
        let minRem = 0;
        let maxRem = 0;
        let need = empty;
        for (let d = 2; d <= 8 && need > 0; d++) {
          if (!(used & (1 << d))) {
            minRem += d;
            need--;
          }
        }
        need = empty;
        for (let d = 8; d >= 2 && need > 0; d--) {
          if (!(used & (1 << d))) {
            maxRem += d;
            need--;
          }
        }
        return sum + minRem <= target && sum + maxRem >= target;
      }
      return true;
    };
    for (const idx of indices) cellChecks[idx].push(checkSandwich);
  };

  for (const [rKey, clue] of Object.entries(v.sandwich.rows)) {
    addSandwichCheck(getRowIndices(Number(rKey)), clue);
  }
  for (const [cKey, clue] of Object.entries(v.sandwich.cols)) {
    addSandwichCheck(getColIndices(Number(cKey)), clue);
  }

  // Initialize givens and validate initial board
  const empties = [];
  for (let i = 0; i < 81; i++) {
    const d = grid[i];
    if (d === 0) {
      if (staticMask[i] === 0) return { count: 0, solution: null, aborted: false };
      empties.push(i);
    } else if (d >= 1 && d <= 9) {
      const bit = 1 << d;
      if (!(staticMask[i] & bit)) return { count: 0, solution: null, aborted: false };
      const r = getRow(i);
      const c = getCol(i);
      const b = getBox(i);
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return { count: 0, solution: null, aborted: false };
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    } else {
      return { count: 0, solution: null, aborted: false };
    }
  }

  // Verify initial givens against variant constraints
  for (let i = 0; i < 81; i++) {
    if (grid[i] !== 0) {
      const checks = cellChecks[i];
      for (let k = 0; k < checks.length; k++) {
        if (!checks[k](grid)) return { count: 0, solution: null, aborted: false };
      }
    }
  }

  let count = 0;
  let firstSolution = null;
  let nodes = 0;
  let aborted = false;

  function search(rem) {
    if (count >= limit || aborted) return;
    if (++nodes > maxNodes) {
      aborted = true;
      return;
    }
    if (rem === 0) {
      count++;
      if (!firstSolution) firstSolution = grid.slice();
      return;
    }

    // MRV prioritizing constrained cells with fewest candidates
    let bestPos = -1;
    let bestMask = 0;
    let bestScore = 1000;

    for (let k = 0; k < rem; k++) {
      const idx = empties[k];
      const avail =
        staticMask[idx] & ~(rowMask[getRow(idx)] | colMask[getCol(idx)] | boxMask[getBox(idx)]);
      if (avail === 0) return;
      const cnt = popcount(avail);
      // Slight tie-breaker favoring cells with variant constraints
      const score = cnt * 16 - Math.min(15, cellChecks[idx].length);
      if (score < bestScore) {
        bestScore = score;
        bestMask = avail;
        bestPos = k;
        if (cnt === 1) break;
      }
    }

    const last = rem - 1;
    const idx = empties[bestPos];
    empties[bestPos] = empties[last];
    empties[last] = idx;

    const r = getRow(idx);
    const c = getCol(idx);
    const b = getBox(idx);
    const checks = cellChecks[idx];

    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const d = Math.clz32(bit) ^ 31;

      grid[idx] = d;
      let ok = true;
      for (let k = 0; k < checks.length; k++) {
        if (!checks[k](grid)) {
          ok = false;
          break;
        }
      }

      if (ok) {
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;

        search(last);

        rowMask[r] ^= bit;
        colMask[c] ^= bit;
        boxMask[b] ^= bit;
      }

      grid[idx] = 0;
      if (count >= limit || aborted) break;
    }

    empties[last] = empties[bestPos];
    empties[bestPos] = idx;
  }

  search(empties.length);
  return { count, solution: firstSolution, aborted };
}
