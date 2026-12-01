/**
 * Core Classic 9x9 Sudoku Helpers & Fast Bitmask Solver
 */

export const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const COL_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const FULL_MASK = 0b1111111110; // Bits 1..9

export const getRow = (index) => Math.floor(index / 9);
export const getCol = (index) => index % 9;
export const getBox = (index) => Math.floor(index / 27) * 3 + Math.floor((index % 9) / 3);
export const toIndex = (row, col) => row * 9 + col;
export const formatCoord = (index) => `${ROW_LABELS[getRow(index)]}${COL_LABELS[getCol(index)]}`;

export function areOrthogonallyAdjacent(a, b) {
  const dr = Math.abs(getRow(a) - getRow(b));
  const dc = Math.abs(getCol(a) - getCol(b));
  return dr + dc === 1;
}

export function areKingAdjacent(a, b) {
  if (a === b) return false;
  const dr = Math.abs(getRow(a) - getRow(b));
  const dc = Math.abs(getCol(a) - getCol(b));
  return dr <= 1 && dc <= 1;
}

export function getRowIndices(row) {
  const start = row * 9;
  const out = [];
  for (let c = 0; c < 9; c++) out.push(start + c);
  return out;
}

export function getColIndices(col) {
  const out = [];
  for (let r = 0; r < 9; r++) out.push(r * 9 + col);
  return out;
}

export function getBoxIndices(box) {
  const startRow = Math.floor(box / 3) * 3;
  const startCol = (box % 3) * 3;
  const out = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      out.push((startRow + dr) * 9 + (startCol + dc));
    }
  }
  return out;
}

const PEERS_TABLE = Array.from({ length: 81 }, (_, idx) => {
  const r = getRow(idx);
  const c = getCol(idx);
  const b = getBox(idx);
  const set = new Set([...getRowIndices(r), ...getColIndices(c), ...getBoxIndices(b)]);
  set.delete(idx);
  return Array.from(set);
});

export function getPeerIndices(index) {
  return PEERS_TABLE[index];
}

export function popcount(mask) {
  let count = 0;
  let m = mask;
  while (m) {
    m &= m - 1;
    count++;
  }
  return count;
}

export function shuffleWithRng(array, rng = Math.random) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Validates that a complete 81-cell array is a legal 9x9 Sudoku solution.
 */
export function isValidCompleteSolution(grid) {
  if (!Array.isArray(grid) || grid.length !== 81) return false;
  for (let i = 0; i < 9; i++) {
    let rMask = 0;
    let cMask = 0;
    let bMask = 0;
    const rIdx = getRowIndices(i);
    const cIdx = getColIndices(i);
    const bIdx = getBoxIndices(i);
    for (let k = 0; k < 9; k++) {
      const rv = grid[rIdx[k]];
      const cv = grid[cIdx[k]];
      const bv = grid[bIdx[k]];
      if (rv < 1 || rv > 9 || cv < 1 || cv > 9 || bv < 1 || bv > 9) return false;
      rMask |= 1 << rv;
      cMask |= 1 << cv;
      bMask |= 1 << bv;
    }
    if (rMask !== FULL_MASK || cMask !== FULL_MASK || bMask !== FULL_MASK) return false;
  }
  return true;
}

/**
 * Generates a valid randomized 9x9 Sudoku solution grid (accepts custom PRNG for determinism).
 */
export function generateSolvedGrid(rng = Math.random) {
  const grid = new Array(81).fill(0);
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);

  for (let box = 0; box < 9; box += 4) {
    const digits = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    const indices = getBoxIndices(box);
    for (let k = 0; k < 9; k++) {
      const idx = indices[k];
      const d = digits[k];
      const bit = 1 << d;
      grid[idx] = d;
      rowMask[getRow(idx)] |= bit;
      colMask[getCol(idx)] |= bit;
      boxMask[box] |= bit;
    }
  }

  const empties = [];
  for (let i = 0; i < 81; i++) {
    if (grid[i] === 0) empties.push(i);
  }

  function fill(pos) {
    if (pos === empties.length) return true;

    let bestPos = pos;
    let bestMask = 0;
    let bestCount = 10;

    for (let k = pos; k < empties.length; k++) {
      const idx = empties[k];
      const avail = FULL_MASK & ~(rowMask[getRow(idx)] | colMask[getCol(idx)] | boxMask[getBox(idx)]);
      if (avail === 0) return false;
      const cnt = popcount(avail);
      if (cnt < bestCount) {
        bestCount = cnt;
        bestMask = avail;
        bestPos = k;
        if (cnt === 1) break;
      }
    }

    const idx = empties[bestPos];
    empties[bestPos] = empties[pos];
    empties[pos] = idx;

    const r = getRow(idx);
    const c = getCol(idx);
    const b = getBox(idx);

    const candidates = [];
    for (let d = 1; d <= 9; d++) {
      if (bestMask & (1 << d)) candidates.push(d);
    }
    const ordered = shuffleWithRng(candidates, rng);

    for (let k = 0; k < ordered.length; k++) {
      const d = ordered[k];
      const bit = 1 << d;
      grid[idx] = d;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;

      if (fill(pos + 1)) return true;

      grid[idx] = 0;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
    }

    empties[pos] = empties[bestPos];
    empties[bestPos] = idx;
    return false;
  }

  fill(0);
  return grid;
}

/**
 * Counts classic solutions up to `limit` and returns `{ count, solution }`.
 */
export function solveClassic(board, limit = 2) {
  const grid = board.slice();
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties = [];

  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (v === 0) {
      empties.push(i);
    } else if (v >= 1 && v <= 9) {
      const bit = 1 << v;
      const r = getRow(i);
      const c = getCol(i);
      const b = getBox(i);
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return { count: 0, solution: null };
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    } else {
      return { count: 0, solution: null };
    }
  }

  let count = 0;
  let firstSolution = null;

  function search(rem) {
    if (count >= limit) return;
    if (rem === 0) {
      count++;
      if (!firstSolution) firstSolution = grid.slice();
      return;
    }

    let bestPos = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let k = 0; k < rem; k++) {
      const idx = empties[k];
      const avail = FULL_MASK & ~(rowMask[getRow(idx)] | colMask[getCol(idx)] | boxMask[getBox(idx)]);
      if (avail === 0) return;
      const cnt = popcount(avail);
      if (cnt < bestCount) {
        bestCount = cnt;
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

    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const d = Math.clz32(bit) ^ 31;

      grid[idx] = d;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;

      search(last);

      grid[idx] = 0;
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;

      if (count >= limit) break;
    }

    empties[last] = empties[bestPos];
    empties[bestPos] = idx;
  }

  search(empties.length);
  return { count, solution: firstSolution };
}

function isUnitComplete(values, indices) {
  let mask = 0;
  for (let i = 0; i < 9; i++) {
    const v = values[indices[i]];
    if (v < 1 || v > 9) return false;
    mask |= 1 << v;
  }
  return mask === FULL_MASK;
}

export function getCompletedUnitsAt(values, originIndex) {
  const originRow = getRow(originIndex);
  const originCol = getCol(originIndex);
  const originBox = getBox(originIndex);

  const completedTypes = [];
  const waveMap = {};

  const recordWave = (indices) => {
    for (const idx of indices) {
      const dist = Math.abs(getRow(idx) - originRow) + Math.abs(getCol(idx) - originCol);
      if (waveMap[idx] === undefined || dist < waveMap[idx]) {
        waveMap[idx] = dist;
      }
    }
  };

  if (isUnitComplete(values, getRowIndices(originRow))) {
    completedTypes.push('ROW');
    recordWave(getRowIndices(originRow));
  }
  if (isUnitComplete(values, getColIndices(originCol))) {
    completedTypes.push('COL');
    recordWave(getColIndices(originCol));
  }
  if (isUnitComplete(values, getBoxIndices(originBox))) {
    completedTypes.push('BOX');
    recordWave(getBoxIndices(originBox));
  }

  return { completedTypes, count: completedTypes.length, waveMap };
}

export function getRemainingDigitCounts(values) {
  const counts = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 };
  for (let i = 0; i < 81; i++) {
    const v = values[i];
    if (v >= 1 && v <= 9) {
      counts[v] = Math.max(0, counts[v] - 1);
    }
  }
  return counts;
}

export function isBoardSolved(values, solution) {
  for (let i = 0; i < 81; i++) {
    if (values[i] !== solution[i]) return false;
  }
  return true;
}

export function computeSandwichSum(lineValues) {
  const idx1 = lineValues.indexOf(1);
  const idx9 = lineValues.indexOf(9);
  if (idx1 === -1 || idx9 === -1) return null;
  const start = Math.min(idx1, idx9) + 1;
  const end = Math.max(idx1, idx9);
  let sum = 0;
  for (let i = start; i < end; i++) sum += lineValues[i];
  return sum;
}
