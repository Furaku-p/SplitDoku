/**
 * Faithful JS port of lisudoku_solver-main's LogicalSolver and its core deduction techniques:
 *   Phase 1 (CandidateValidity):
 *     - PalindromeValue, ThermoCandidateUpdate, PalindromeCandidateUpdate,
 *       KillerCandidateUpdate, ArrowCandidateUpdate, KropkiChainCandidateUpdate
 *   Phase 2 (Grid):
 *     - NakedSingle, HiddenSingle
 *   Phase 3 (CandidateElimination):
 *     - LockedCandidatePair/Triple, NakedPair/Triple, HiddenPair/Triple,
 *       Killer45, XWing, XYWing
 */

import {
  CELL_COUNT,
  GRID_SIZE,
  SolveState,
  popcount,
  lowestDigit,
  highestDigit,
  maskToDigits,
  rangeMask,
} from './solveState.js';
import { checkPartiallySolved, kropkiCheckValues } from './checker.js';

/**
 * Exact sum-combination feasibility helper (port of sum_candidates.rs).
 * Returns array of valid candidate bitmasks for `cells` summing to `targetSum`
 * while respecting peer conflicts between cells.
 */
function findValidSumCandidates(state, cells, targetSum) {
  const n = cells.length;
  if (n === 0 || n > 9) return null;
  const validMasks = new Int32Array(n);
  const chosen = new Uint8Array(n);
  const peerMatrix = state.puzzle.peerMatrix;

  // Precompute suffix min/max bounds for fast pruning
  const minCand = new Uint8Array(n);
  const maxCand = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = state.candidates[cells[i]];
    if (c === 0) return validMasks;
    minCand[i] = lowestDigit(c);
    maxCand[i] = highestDigit(c);
  }
  const suffixMin = new Int32Array(n + 1);
  const suffixMax = new Int32Array(n + 1);
  for (let i = n - 1; i >= 0; i--) {
    suffixMin[i] = suffixMin[i + 1] + minCand[i];
    suffixMax[i] = suffixMax[i + 1] + maxCand[i];
  }

  function dfs(pos, sumSoFar) {
    if (pos === n) {
      if (sumSoFar === targetSum) {
        for (let i = 0; i < n; i++) validMasks[i] |= 1 << chosen[i];
      }
      return;
    }
    const remainingMin = sumSoFar + suffixMin[pos];
    const remainingMax = sumSoFar + suffixMax[pos];
    if (targetSum < remainingMin || targetSum > remainingMax) return;

    const idx = cells[pos];
    let mask = state.candidates[idx];
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const d = Math.clz32(bit) ^ 31;

      let conflict = false;
      for (let prev = 0; prev < pos; prev++) {
        if (chosen[prev] === d && peerMatrix[idx][cells[prev]]) {
          conflict = true;
          break;
        }
      }
      if (conflict) continue;

      chosen[pos] = d;
      dfs(pos + 1, sumSoFar + d);
    }
  }

  dfs(0, 0);
  return validMasks;
}

/**
 * Exact Arrow combination pruning (port of arrow_candidate_update.rs).
 */
function runArrowCandidateUpdate(state) {
  const arrows = state.puzzle.arrows;
  if (!arrows.length) return false;
  const peerMatrix = state.puzzle.peerMatrix;
  let changed = false;

  for (let ai = 0; ai < arrows.length; ai++) {
    const arrow = arrows[ai];
    const allCells = [...arrow.arrowCells, ...arrow.circleCells];
    let emptyCnt = 0;
    for (let i = 0; i < allCells.length; i++) {
      if (state.grid[allCells[i]] === 0) emptyCnt++;
    }
    if (emptyCnt === 0 || emptyCnt > 8) continue;

    const shaftLen = arrow.arrowCells.length;
    const totalLen = allCells.length;
    const validMasks = new Int32Array(totalLen);
    const chosen = new Uint8Array(totalLen);

    // Circle min/max
    let circleMin = 0;
    let circleMax = 0;
    for (let i = 0; i < arrow.circleCells.length; i++) {
      const cIdx = arrow.circleCells[i];
      const v = state.grid[cIdx];
      if (v !== 0) {
        circleMin = circleMin * 10 + v;
        circleMax = circleMax * 10 + v;
      } else {
        const cm = state.candidates[cIdx];
        if (cm === 0) return false;
        circleMin = circleMin * 10 + lowestDigit(cm);
        circleMax = circleMax * 10 + highestDigit(cm);
      }
    }

    function dfs(pos, shaftSum) {
      if (pos === totalLen) {
        for (let i = 0; i < totalLen; i++) validMasks[i] |= 1 << chosen[i];
        return;
      }

      const idx = allCells[pos];
      const fixed = state.grid[idx];
      let mask = fixed !== 0 ? 1 << fixed : state.candidates[idx];

      if (pos >= shaftLen) {
        // Placing bulb digit: must match exact decimal digit of shaftSum
        const power = Math.pow(10, totalLen - pos - 1);
        const expected = Math.floor(shaftSum / power) % 10;
        if (expected < 1 || expected > 9 || !(mask & (1 << expected))) return;
        for (let prev = 0; prev < pos; prev++) {
          if (chosen[prev] === expected && peerMatrix[idx][allCells[prev]]) return;
        }
        chosen[pos] = expected;
        dfs(pos + 1, shaftSum);
        return;
      }

      const leftShaft = shaftLen - pos - 1;
      while (mask) {
        const bit = mask & -mask;
        mask ^= bit;
        const d = Math.clz32(bit) ^ 31;

        const minSum = shaftSum + d + leftShaft;
        const maxSum = shaftSum + d + leftShaft * 9;
        if (Math.max(minSum, circleMin) > Math.min(maxSum, circleMax)) continue;

        let conflict = false;
        for (let prev = 0; prev < pos; prev++) {
          if (chosen[prev] === d && peerMatrix[idx][allCells[prev]]) {
            conflict = true;
            break;
          }
        }
        if (conflict) continue;

        chosen[pos] = d;
        dfs(pos + 1, shaftSum + d);
      }
    }

    dfs(0, 0);

    for (let i = 0; i < totalLen; i++) {
      const idx = allCells[i];
      if (state.grid[idx] !== 0) continue;
      const before = state.candidates[idx];
      const after = before & validMasks[i];
      if (after !== before) {
        state.candidates[idx] = after;
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Exact Thermo lower/upper bound propagation (port of thermo_candidate_update.rs).
 */
function runThermoCandidateUpdate(state) {
  const thermos = state.puzzle.thermos;
  if (!thermos.length) return false;
  let changed = false;

  for (let ti = 0; ti < thermos.length; ti++) {
    const cells = thermos[ti];
    const n = cells.length;
    const lower = new Uint8Array(n);
    const upper = new Uint8Array(n);

    // Forward lower bounds
    let curMin = 0;
    for (let i = 0; i < n; i++) {
      const idx = cells[i];
      const v = state.grid[idx];
      if (v !== 0) {
        curMin = v;
      } else {
        if (curMin < GRID_SIZE + 1) curMin++;
        const allowed = state.candidates[idx] & rangeMask(curMin, GRID_SIZE);
        const lo = allowed ? lowestDigit(allowed) : GRID_SIZE + 1;
        curMin = Math.max(curMin, lo);
      }
      lower[i] = curMin;
    }

    // Backward upper bounds
    let curMax = GRID_SIZE + 1;
    for (let i = n - 1; i >= 0; i--) {
      const idx = cells[i];
      const v = state.grid[idx];
      if (v !== 0) {
        curMax = v;
      } else {
        if (curMax > 0) curMax--;
        const allowed = state.candidates[idx] & rangeMask(1, curMax);
        const hi = allowed ? highestDigit(allowed) : 0;
        curMax = Math.min(curMax, hi);
      }
      upper[i] = curMax;
    }

    for (let i = 0; i < n; i++) {
      const idx = cells[i];
      if (state.grid[idx] !== 0) continue;
      const before = state.candidates[idx];
      const after = before & rangeMask(lower[i], upper[i]);
      if (after !== before) {
        state.candidates[idx] = after;
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Exact Palindrome value copy & candidate sync (port of palindrome_value.rs & palindrome_candidate_update.rs).
 */
function runPalindromeTechniques(state, steps) {
  const palindromes = state.puzzle.palindromes;
  if (!palindromes.length) return false;
  let changed = false;

  for (let pi = 0; pi < palindromes.length; pi++) {
    const cells = palindromes[pi];
    let l = 0;
    let r = cells.length - 1;
    while (l < r) {
      const cl = cells[l];
      const cr = cells[r];
      const vl = state.grid[cl];
      const vr = state.grid[cr];

      if (vl !== 0 && vr === 0) {
        state.setValue(cr, vl);
        steps.push({ techniqueKind: 'PalindromeValue', isGridStep: true, cell: cr, value: vl });
        changed = true;
      } else if (vr !== 0 && vl === 0) {
        state.setValue(cl, vr);
        steps.push({ techniqueKind: 'PalindromeValue', isGridStep: true, cell: cl, value: vr });
        changed = true;
      } else if (vl === 0 && vr === 0) {
        const shared = state.candidates[cl] & state.candidates[cr];
        if (shared !== state.candidates[cl]) {
          state.candidates[cl] = shared;
          changed = true;
        }
        if (shared !== state.candidates[cr]) {
          state.candidates[cr] = shared;
          changed = true;
        }
      }
      l++;
      r--;
    }
  }

  return changed;
}

/**
 * Exact Killer Cage candidate pruning (port of killer_candidate_update.rs).
 */
function runKillerCandidateUpdate(state) {
  const cages = state.puzzle.killerCages;
  if (!cages.length) return false;
  let changed = false;

  for (let ki = 0; ki < cages.length; ki++) {
    const cage = cages[ki];
    if (cage.sum === null) continue;
    const emptyCells = [];
    let fixedSum = 0;
    for (let i = 0; i < cage.cells.length; i++) {
      const idx = cage.cells[i];
      const v = state.grid[idx];
      if (v === 0) emptyCells.push(idx);
      else fixedSum += v;
    }
    if (emptyCells.length === 0) continue;
    const restSum = cage.sum - fixedSum;
    if (restSum < 0) {
      state.candidates[emptyCells[0]] = 0;
      return true;
    }

    const validMasks = findValidSumCandidates(state, emptyCells, restSum);
    if (!validMasks) continue;
    for (let i = 0; i < emptyCells.length; i++) {
      const idx = emptyCells[i];
      const before = state.candidates[idx];
      const after = before & validMasks[i];
      if (after !== before) {
        state.candidates[idx] = after;
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Exact Kropki dot pair & chain pruning (port of kropki_chain_candidate_update.rs).
 */
function runKropkiCandidateUpdate(state) {
  const dots = state.puzzle.kropkiDots;
  if (!dots.length) return false;
  let changed = false;

  for (let di = 0; di < dots.length; di++) {
    const dot = dots[di];
    const c1 = dot.cell1;
    const c2 = dot.cell2;
    const v1 = state.grid[c1];
    const v2 = state.grid[c2];
    const m1 = v1 !== 0 ? 1 << v1 : state.candidates[c1];
    const m2 = v2 !== 0 ? 1 << v2 : state.candidates[c2];

    let valid1 = 0;
    let valid2 = 0;
    let aMask = m1;
    while (aMask) {
      const b1 = aMask & -aMask;
      aMask ^= b1;
      const d1 = Math.clz32(b1) ^ 31;
      let bMask = m2;
      while (bMask) {
        const b2 = bMask & -bMask;
        bMask ^= b2;
        const d2 = Math.clz32(b2) ^ 31;
        if (d1 === d2 && state.puzzle.peerMatrix[c1][c2]) continue;
        if (kropkiCheckValues(dot.dotType, d1, d2)) {
          valid1 |= b1;
          valid2 |= b2;
        }
      }
    }

    if (v1 === 0 && (state.candidates[c1] & valid1) !== state.candidates[c1]) {
      state.candidates[c1] &= valid1;
      changed = true;
    }
    if (v2 === 0 && (state.candidates[c2] & valid2) !== state.candidates[c2]) {
      state.candidates[c2] &= valid2;
      changed = true;
    }
  }

  return changed;
}

/**
 * Grid phase: Naked Single & Hidden Single.
 */
function runGridTechniques(state, steps, performanceMode) {
  // 1. Naked Single
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.grid[i] !== 0) continue;
    const c = state.candidates[i];
    if (c !== 0 && (c & (c - 1)) === 0) {
      const val = lowestDigit(c);
      state.setValue(i, val);
      steps.push({ techniqueKind: 'NakedSingle', isGridStep: true, cell: i, value: val });
      if (performanceMode) return true;
      return true;
    }
  }

  // 2. Hidden Single across all 27 houses
  const puzzle = state.puzzle;
  for (let a = 0; a < puzzle.houseAreaCount; a++) {
    const cells = puzzle.areas[a];
    const placed = state.regionAreaValues[a];
    for (let d = 1; d <= GRID_SIZE; d++) {
      const bit = 1 << d;
      if (placed & bit) continue;
      let foundCell = -1;
      let count = 0;
      for (let k = 0; k < 9; k++) {
        const idx = cells[k];
        if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) {
          foundCell = idx;
          count++;
          if (count > 1) break;
        }
      }
      if (count === 1) {
        state.setValue(foundCell, d);
        steps.push({ techniqueKind: 'HiddenSingle', isGridStep: true, cell: foundCell, value: d });
        return true;
      }
    }
  }

  return false;
}

/**
 * Killer 45 rule (port of killer45.rs).
 */
function runKiller45(state) {
  const puzzle = state.puzzle;
  if (!puzzle.killerCages.length) return false;
  let changed = false;

  for (let a = 0; a < puzzle.houseAreaCount; a++) {
    const houseCells = puzzle.areas[a];
    const houseSet = puzzle.areaMembership[a];
    const remaining = new Uint8Array(CELL_COUNT);
    for (let i = 0; i < houseCells.length; i++) remaining[houseCells[i]] = 1;
    let sumLeft = 45;

    for (let ki = 0; ki < puzzle.killerCages.length; ki++) {
      const cage = puzzle.killerCages[ki];
      if (cage.sum === null) continue;
      let hasEmpty = false;
      let allEmptyInHouse = true;
      let outsideFixedSum = 0;

      for (let i = 0; i < cage.cells.length; i++) {
        const idx = cage.cells[i];
        const v = state.grid[idx];
        if (v === 0) {
          hasEmpty = true;
          if (!houseSet[idx]) {
            allEmptyInHouse = false;
            break;
          }
        } else if (!houseSet[idx]) {
          outsideFixedSum += v;
        }
      }

      if (hasEmpty && allEmptyInHouse) {
        sumLeft -= cage.sum - outsideFixedSum;
        for (let i = 0; i < cage.cells.length; i++) {
          remaining[cage.cells[i]] = 0;
        }
      }
    }

    const emptyCells = [];
    for (let i = 0; i < houseCells.length; i++) {
      const idx = houseCells[i];
      if (!remaining[idx]) continue;
      const v = state.grid[idx];
      if (v !== 0) sumLeft -= v;
      else emptyCells.push(idx);
    }

    if (emptyCells.length === 0 || emptyCells.length > 3 || sumLeft < 0) continue;

    const validMasks = findValidSumCandidates(state, emptyCells, sumLeft);
    if (!validMasks) continue;
    for (let i = 0; i < emptyCells.length; i++) {
      const idx = emptyCells[i];
      const before = state.candidates[idx];
      const after = before & validMasks[i];
      if (after !== before) {
        state.candidates[idx] = after;
        changed = true;
      }
    }
    if (changed) return true;
  }

  return false;
}

/**
 * Locked Candidate Pair / Triple (port of locked_candidate_set.rs).
 */
function runLockedCandidates(state, setSize) {
  const puzzle = state.puzzle;
  for (let a = 0; a < puzzle.houseAreaCount; a++) {
    const cells = puzzle.areas[a];
    for (let d = 1; d <= GRID_SIZE; d++) {
      const bit = 1 << d;
      if (state.regionAreaValues[a] & bit) continue;
      const matching = [];
      for (let k = 0; k < 9; k++) {
        const idx = cells[k];
        if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) matching.push(idx);
      }
      if (matching.length !== setSize) continue;

      // Find any other region area containing all matching cells
      const firstAreas = puzzle.cellAreaIds[matching[0]];
      for (let oi = 0; oi < firstAreas.length; oi++) {
        const otherArea = firstAreas[oi];
        if (otherArea === a) continue;
        const member = puzzle.areaMembership[otherArea];
        let allIn = true;
        for (let m = 1; m < matching.length; m++) {
          if (!member[matching[m]]) {
            allIn = false;
            break;
          }
        }
        if (!allIn) continue;

        let eliminated = false;
        const otherCells = puzzle.areas[otherArea];
        for (let k = 0; k < otherCells.length; k++) {
          const idx = otherCells[k];
          if (state.grid[idx] === 0 && (state.candidates[idx] & bit) && !matching.includes(idx)) {
            state.candidates[idx] &= ~bit;
            eliminated = true;
          }
        }
        if (eliminated) return true;
      }
    }
  }
  return false;
}

/**
 * Naked Pair / Triple (port of naked_set.rs).
 */
function runNakedSet(state, setSize) {
  const puzzle = state.puzzle;
  for (let a = 0; a < puzzle.totalRegionAreas; a++) {
    const cells = puzzle.areas[a];
    const empties = [];
    for (let k = 0; k < cells.length; k++) {
      const idx = cells[k];
      if (state.grid[idx] === 0) empties.push(idx);
    }
    const n = empties.length;
    if (n <= setSize) continue;

    if (setSize === 2) {
      for (let i = 0; i < n - 1; i++) {
        const ci = state.candidates[empties[i]];
        if (popcount(ci) > 2) continue;
        for (let j = i + 1; j < n; j++) {
          const union = ci | state.candidates[empties[j]];
          if (popcount(union) !== 2) continue;
          let eliminated = false;
          for (let k = 0; k < n; k++) {
            if (k === i || k === j) continue;
            const idx = empties[k];
            if (state.candidates[idx] & union) {
              state.candidates[idx] &= ~union;
              eliminated = true;
            }
          }
          if (eliminated) return true;
        }
      }
    } else if (setSize === 3) {
      for (let i = 0; i < n - 2; i++) {
        const ci = state.candidates[empties[i]];
        if (popcount(ci) > 3) continue;
        for (let j = i + 1; j < n - 1; j++) {
          const u2 = ci | state.candidates[empties[j]];
          if (popcount(u2) > 3) continue;
          for (let k = j + 1; k < n; k++) {
            const u3 = u2 | state.candidates[empties[k]];
            if (popcount(u3) !== 3) continue;
            let eliminated = false;
            for (let m = 0; m < n; m++) {
              if (m === i || m === j || m === k) continue;
              const idx = empties[m];
              if (state.candidates[idx] & u3) {
                state.candidates[idx] &= ~u3;
                eliminated = true;
              }
            }
            if (eliminated) return true;
          }
        }
      }
    }
  }
  return false;
}

/**
 * Hidden Pair / Triple (port of hidden_set.rs).
 */
function runHiddenSet(state, setSize) {
  const puzzle = state.puzzle;
  for (let a = 0; a < puzzle.houseAreaCount; a++) {
    const cells = puzzle.areas[a];
    const digitPosMask = new Int32Array(10);
    const activeDigits = [];

    for (let d = 1; d <= GRID_SIZE; d++) {
      const bit = 1 << d;
      if (state.regionAreaValues[a] & bit) continue;
      let posMask = 0;
      for (let k = 0; k < 9; k++) {
        const idx = cells[k];
        if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) {
          posMask |= 1 << k;
        }
      }
      const cnt = popcount(posMask);
      if (cnt >= 2 && cnt <= setSize) {
        digitPosMask[d] = posMask;
        activeDigits.push(d);
      }
    }

    const m = activeDigits.length;
    if (m < setSize) continue;

    if (setSize === 2) {
      for (let i = 0; i < m - 1; i++) {
        const d1 = activeDigits[i];
        for (let j = i + 1; j < m; j++) {
          const d2 = activeDigits[j];
          const posUnion = digitPosMask[d1] | digitPosMask[d2];
          if (popcount(posUnion) !== 2) continue;
          const keepMask = (1 << d1) | (1 << d2);
          let eliminated = false;
          for (let k = 0; k < 9; k++) {
            if (posUnion & (1 << k)) {
              const idx = cells[k];
              if ((state.candidates[idx] & ~keepMask) !== 0) {
                state.candidates[idx] &= keepMask;
                eliminated = true;
              }
            }
          }
          if (eliminated) return true;
        }
      }
    } else if (setSize === 3) {
      for (let i = 0; i < m - 2; i++) {
        const d1 = activeDigits[i];
        for (let j = i + 1; j < m - 1; j++) {
          const d2 = activeDigits[j];
          const u2 = digitPosMask[d1] | digitPosMask[d2];
          if (popcount(u2) > 3) continue;
          for (let k = j + 1; k < m; k++) {
            const d3 = activeDigits[k];
            const u3 = u2 | digitPosMask[d3];
            if (popcount(u3) !== 3) continue;
            const keepMask = (1 << d1) | (1 << d2) | (1 << d3);
            let eliminated = false;
            for (let p = 0; p < 9; p++) {
              if (u3 & (1 << p)) {
                const idx = cells[p];
                if ((state.candidates[idx] & ~keepMask) !== 0) {
                  state.candidates[idx] &= keepMask;
                  eliminated = true;
                }
              }
            }
            if (eliminated) return true;
          }
        }
      }
    }
  }
  return false;
}

/**
 * X-Wing (port of x_wing.rs).
 */
function runXWing(state) {
  for (let d = 1; d <= GRID_SIZE; d++) {
    const bit = 1 << d;

    // Row-based X-Wing
    const rowPairs = [];
    for (let r = 0; r < 9; r++) {
      let colMask = 0;
      for (let c = 0; c < 9; c++) {
        const idx = r * 9 + c;
        if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) colMask |= 1 << c;
      }
      if (popcount(colMask) === 2) rowPairs.push({ r, colMask });
    }
    for (let i = 0; i < rowPairs.length - 1; i++) {
      for (let j = i + 1; j < rowPairs.length; j++) {
        if (rowPairs[i].colMask !== rowPairs[j].colMask) continue;
        const r1 = rowPairs[i].r;
        const r2 = rowPairs[j].r;
        let eliminated = false;
        for (let c = 0; c < 9; c++) {
          if (!(rowPairs[i].colMask & (1 << c))) continue;
          for (let r = 0; r < 9; r++) {
            if (r === r1 || r === r2) continue;
            const idx = r * 9 + c;
            if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) {
              state.candidates[idx] &= ~bit;
              eliminated = true;
            }
          }
        }
        if (eliminated) return true;
      }
    }

    // Col-based X-Wing
    const colPairs = [];
    for (let c = 0; c < 9; c++) {
      let rowMask = 0;
      for (let r = 0; r < 9; r++) {
        const idx = r * 9 + c;
        if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) rowMask |= 1 << r;
      }
      if (popcount(rowMask) === 2) colPairs.push({ c, rowMask });
    }
    for (let i = 0; i < colPairs.length - 1; i++) {
      for (let j = i + 1; j < colPairs.length; j++) {
        if (colPairs[i].rowMask !== colPairs[j].rowMask) continue;
        const c1 = colPairs[i].c;
        const c2 = colPairs[j].c;
        let eliminated = false;
        for (let r = 0; r < 9; r++) {
          if (!(colPairs[i].rowMask & (1 << r))) continue;
          for (let c = 0; c < 9; c++) {
            if (c === c1 || c === c2) continue;
            const idx = r * 9 + c;
            if (state.grid[idx] === 0 && (state.candidates[idx] & bit)) {
              state.candidates[idx] &= ~bit;
              eliminated = true;
            }
          }
        }
        if (eliminated) return true;
      }
    }
  }
  return false;
}

/**
 * XY-Wing (port of xy_wing.rs).
 */
function runXYWing(state) {
  const peerMatrix = state.puzzle.peerMatrix;
  const bivalues = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.grid[i] === 0 && popcount(state.candidates[i]) === 2) {
      bivalues.push(i);
    }
  }
  if (bivalues.length < 3) return false;

  for (let p = 0; p < bivalues.length; p++) {
    const pivot = bivalues[p];
    const pMask = state.candidates[pivot];
    const [x, y] = maskToDigits(pMask);
    const xBit = 1 << x;
    const yBit = 1 << y;

    const xWings = [];
    const yWings = [];
    for (let w = 0; w < bivalues.length; w++) {
      const wing = bivalues[w];
      if (wing === pivot || !peerMatrix[pivot][wing]) continue;
      const wMask = state.candidates[wing];
      if (wMask === pMask) continue;
      if (wMask & xBit) xWings.push(wing);
      else if (wMask & yBit) yWings.push(wing);
    }

    for (let i = 0; i < xWings.length; i++) {
      const w1 = xWings[i];
      const zBit = state.candidates[w1] ^ xBit;
      for (let j = 0; j < yWings.length; j++) {
        const w2 = yWings[j];
        if ((state.candidates[w2] ^ yBit) !== zBit) continue;
        let eliminated = false;
        const peers = state.puzzle.cellPeers[w1];
        for (let k = 0; k < peers.length; k++) {
          const target = peers[k];
          if (target !== pivot && target !== w2 && peerMatrix[w2][target]) {
            if (state.grid[target] === 0 && (state.candidates[target] & zBit)) {
              state.candidates[target] &= ~zBit;
              eliminated = true;
            }
          }
        }
        if (eliminated) return true;
      }
    }
  }
  return false;
}

export class LogicalSolver {
  constructor(state, options = {}) {
    this.state = state;
    this.performanceMode = Boolean(options.performanceMode);
    this.state.performanceMode = this.performanceMode;
  }

  static fromConstraints(constraints, options = {}) {
    const state = SolveState.fromConstraints(constraints);
    return new LogicalSolver(state, options);
  }

  solve() {
    const steps = [];
    const techniquesUsed = new Set();
    let foundGridStep = false;

    if (!this.state.candidatesActive) {
      this.state.initializeCandidates();
    }

    // Initial check before starting logical loop
    const initialCheck = checkPartiallySolved(this.state);
    if (!initialCheck.solved) {
      return {
        solutionType: 'None',
        solution: null,
        steps,
        techniquesUsed: [],
        invalidStateReason: initialCheck.invalidStateReason,
      };
    }

    let guard = 0;
    const maxIterations = 2500;

    while (this.state.anyEmptyCells() && guard++ < maxIterations) {
      if (!this.performanceMode) {
        const check = checkPartiallySolved(this.state);
        if (!check.solved) {
          return {
            solutionType: 'None',
            solution: null,
            steps,
            techniquesUsed: Array.from(techniquesUsed),
            invalidStateReason: check.invalidStateReason,
          };
        }
      }

      // Phase 1: CandidateValidity (variant constraint propagation)
      let progressed = false;

      if (runPalindromeTechniques(this.state, steps)) {
        techniquesUsed.add('PalindromeCandidateUpdate');
        if (steps.length && steps[steps.length - 1].isGridStep) foundGridStep = true;
        progressed = true;
      }
      if (runThermoCandidateUpdate(this.state)) {
        techniquesUsed.add('ThermoCandidateUpdate');
        progressed = true;
      }
      if (runKillerCandidateUpdate(this.state)) {
        techniquesUsed.add('KillerCandidateUpdate');
        progressed = true;
      }
      if (runArrowCandidateUpdate(this.state)) {
        techniquesUsed.add('ArrowCandidateUpdate');
        progressed = true;
      }
      if (runKropkiCandidateUpdate(this.state)) {
        techniquesUsed.add('KropkiChainCandidateUpdate');
        progressed = true;
      }
      if (progressed) continue;

      // Phase 2: Grid deductions (NakedSingle, HiddenSingle)
      if (runGridTechniques(this.state, steps, this.performanceMode)) {
        techniquesUsed.add(steps[steps.length - 1].techniqueKind);
        foundGridStep = true;
        continue;
      }

      // Phase 3: CandidateElimination
      if (runKiller45(this.state)) {
        techniquesUsed.add('Killer45');
        continue;
      }

      if (this.performanceMode) {
        // Inside brute-force propagation, stop before heavier classic elimination techniques
        break;
      }

      if (runLockedCandidates(this.state, 2)) {
        techniquesUsed.add('LockedCandidatePair');
        continue;
      }
      if (runLockedCandidates(this.state, 3)) {
        techniquesUsed.add('LockedCandidateTriple');
        continue;
      }
      if (runNakedSet(this.state, 2)) {
        techniquesUsed.add('NakedPair');
        continue;
      }
      if (runHiddenSet(this.state, 2)) {
        techniquesUsed.add('HiddenPair');
        continue;
      }
      if (runNakedSet(this.state, 3)) {
        techniquesUsed.add('NakedTriple');
        continue;
      }
      if (runHiddenSet(this.state, 3)) {
        techniquesUsed.add('HiddenTriple');
        continue;
      }
      if (runXWing(this.state)) {
        techniquesUsed.add('XWing');
        continue;
      }
      if (runXYWing(this.state)) {
        techniquesUsed.add('XYWing');
        continue;
      }

      // No further logical deduction found
      break;
    }

    // Final validity check (matches logical_solver.rs lines 129-138)
    if (!this.performanceMode || (steps.length > 0 && foundGridStep)) {
      const finalCheck = checkPartiallySolved(this.state);
      if (!finalCheck.solved) {
        return {
          solutionType: 'None',
          solution: null,
          steps,
          techniquesUsed: Array.from(techniquesUsed),
          invalidStateReason: finalCheck.invalidStateReason,
        };
      }
    }

    const solutionType = this.state.anyEmptyCells() ? 'Partial' : 'Full';
    return {
      solutionType,
      solution: this.performanceMode ? null : this.state.toGridArray(),
      steps,
      techniquesUsed: Array.from(techniquesUsed),
      invalidStateReason: null,
    };
  }
}
