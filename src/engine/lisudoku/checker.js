/**
 * Faithful JS port of lisudoku_solver-main's checker.rs.
 * Checks full or partial Sudoku grid validity across region areas and special constraints.
 */

import { CELL_COUNT, FULL_MASK, GRID_SIZE, popcount, SolveState } from './solveState.js';

export function kropkiCheckValues(dotType, v1, v2) {
  if (v1 === 0 || v2 === 0) return true;
  if (dotType === 'Consecutive') {
    return v1 + 1 === v2 || v2 + 1 === v1;
  }
  if (dotType === 'Double') {
    return v1 * 2 === v2 || v2 * 2 === v1;
  }
  if (dotType === 'Negative') {
    return v1 + 1 !== v2 && v2 + 1 !== v1 && v1 * 2 !== v2 && v2 * 2 !== v1;
  }
  return true;
}

function fail(stateType, area, values = []) {
  return {
    solved: false,
    invalidStateReason: { stateType, area, values },
  };
}

function ok() {
  return { solved: true, invalidStateReason: null };
}

function checkRegionAreaValid(state, areaId) {
  const puzzle = state.puzzle;
  const cells = puzzle.areas[areaId];
  const areaLabel = puzzle.areaLabels[areaId];
  let placedMask = 0;
  let unionMask = 0;
  const emptyCands = [];

  for (let i = 0; i < cells.length; i++) {
    const idx = cells[i];
    const v = state.grid[idx];
    if (v === 0) {
      const cMask = state.computeCellCandidates(idx);
      unionMask |= cMask;
      emptyCands.push(cMask);
    } else {
      const bit = 1 << v;
      if (placedMask & bit) {
        return fail('AreaValueConflict', areaLabel, [v]);
      }
      placedMask |= bit;
    }
  }

  unionMask |= placedMask;
  if (popcount(unionMask) < cells.length) {
    return fail('AreaCandidates', areaLabel);
  }

  // House Hall's-condition check (port of checker.rs lines 153-195)
  if (cells.length === GRID_SIZE && emptyCands.length > 0) {
    const valueCellMasks = [];
    for (let d = 1; d <= GRID_SIZE; d++) {
      const bit = 1 << d;
      if (placedMask & bit) continue;
      let cellBits = 0;
      for (let i = 0; i < emptyCands.length; i++) {
        if (emptyCands[i] & bit) cellBits |= 1 << i;
      }
      if (cellBits === 0) {
        return fail('AreaCandidates', areaLabel, [d]);
      }
      valueCellMasks.push({ d, cellBits, count: popcount(cellBits) });
    }

    valueCellMasks.sort((a, b) => a.count - b.count);
    let usedCells = 0;
    for (let i = 0; i < valueCellMasks.length; i++) {
      usedCells |= valueCellMasks[i].cellBits;
      if (i + 1 > popcount(usedCells)) {
        return fail('AreaCandidates', areaLabel);
      }
    }
  }

  return ok();
}

export function checkAllSpecialValidity(state) {
  const puzzle = state.puzzle;
  const grid = state.grid;

  // Even / Odd parity on placed cells
  for (let i = 0; i < puzzle.evenCells.length; i++) {
    const v = grid[puzzle.evenCells[i]];
    if (v !== 0 && v % 2 !== 0) {
      return fail('AreaConstraint', `Even(${puzzle.evenCells[i]})`, [v]);
    }
  }
  for (let i = 0; i < puzzle.oddCells.length; i++) {
    const v = grid[puzzle.oddCells[i]];
    if (v !== 0 && v % 2 !== 1) {
      return fail('AreaConstraint', `Odd(${puzzle.oddCells[i]})`, [v]);
    }
  }

  // ThermoConstraint::check_grid_special_validity
  for (let ti = 0; ti < puzzle.thermos.length; ti++) {
    const cells = puzzle.thermos[ti];
    let curMax = 0;
    for (let k = 0; k < cells.length; k++) {
      const v = grid[cells[k]];
      if (v === 0) continue;
      if (v <= curMax) {
        return fail('AreaConstraint', `Thermo(${ti})`, [curMax, v]);
      }
      curMax = v;
    }
  }

  // PalindromeConstraint::check_grid_special_validity
  for (let pi = 0; pi < puzzle.palindromes.length; pi++) {
    const cells = puzzle.palindromes[pi];
    let l = 0;
    let r = cells.length - 1;
    while (l < r) {
      const vl = grid[cells[l]];
      const vr = grid[cells[r]];
      if (vl !== 0 && vr !== 0 && vl !== vr) {
        return fail('AreaConstraint', `Palindrome(${pi})`, [vl, vr]);
      }
      l++;
      r--;
    }
  }

  // KillerConstraint::check_grid_special_validity
  for (let ki = 0; ki < puzzle.killerCages.length; ki++) {
    const cage = puzzle.killerCages[ki];
    if (cage.sum === null) continue;
    let sum = 0;
    let anyZero = false;
    for (let k = 0; k < cage.cells.length; k++) {
      const v = grid[cage.cells[k]];
      if (v === 0) anyZero = true;
      else sum += v;
    }
    if ((!anyZero && sum !== cage.sum) || sum > cage.sum) {
      return fail('AreaConstraint', `KillerCage(${ki})`, [sum, cage.sum]);
    }
  }

  // ArrowConstraint::check_grid_special_validity
  for (let ai = 0; ai < puzzle.arrows.length; ai++) {
    const arrow = puzzle.arrows[ai];
    let arrowSum = 0;
    let arrowFull = true;
    for (let k = 0; k < arrow.arrowCells.length; k++) {
      const v = grid[arrow.arrowCells[k]];
      if (v === 0) arrowFull = false;
      else arrowSum += v;
    }
    let circleNum = 0;
    let circleFull = true;
    for (let k = 0; k < arrow.circleCells.length; k++) {
      const v = grid[arrow.circleCells[k]];
      if (v === 0) circleFull = false;
      else circleNum = circleNum * 10 + v;
    }
    if (arrowFull && circleFull) {
      if (arrowSum !== circleNum) {
        return fail('AreaConstraint', `Arrow(${ai})`, [arrowSum, circleNum]);
      }
    } else if (circleFull && arrowSum > circleNum) {
      return fail('AreaConstraint', `Arrow(${ai})`, [arrowSum, circleNum]);
    }
  }

  // KropkiConstraint::check_grid_special_validity
  for (let di = 0; di < puzzle.kropkiDots.length; di++) {
    const dot = puzzle.kropkiDots[di];
    const v1 = grid[dot.cell1];
    const v2 = grid[dot.cell2];
    if (!kropkiCheckValues(dot.dotType, v1, v2)) {
      return fail('AreaConstraint', `KropkiDot(${di})`, [v1, v2]);
    }
  }

  return ok();
}

export function checkGridValid(state, checkFull = false) {
  if (checkFull) {
    for (let i = 0; i < CELL_COUNT; i++) {
      const v = state.grid[i];
      if (v === 0) return fail('CellEmpty', `Cell(${i})`);
      if (v < 1 || v > GRID_SIZE) return fail('CellInvalidValue', `Cell(${i})`, [v]);
    }
  }

  // Every empty cell must have at least one valid candidate
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.grid[i] === 0 && state.computeCellCandidates(i) === 0) {
      return fail('CellNoCandidates', `Cell(${i})`);
    }
  }

  // Validate all region areas (Rows, Cols, Boxes, Killer Cages)
  for (let a = 0; a < state.puzzle.totalRegionAreas; a++) {
    const check = checkRegionAreaValid(state, a);
    if (!check.solved) return check;
  }

  return checkAllSpecialValidity(state);
}

export function checkPartiallySolved(state) {
  return checkGridValid(state, false);
}

export function checkSolved(constraints, grid) {
  const state = SolveState.fromConstraints(constraints, grid);
  return checkGridValid(state, true);
}
