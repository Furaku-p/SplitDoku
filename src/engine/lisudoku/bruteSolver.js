/**
 * Faithful JS port of lisudoku_solver-main's BruteSolver (brute_solver.rs).
 * Combines fast logical propagation (`LogicalSolver` in performanceMode) with
 * MRV backtracking to find solutions and prove strict uniqueness.
 */

import { CELL_COUNT, SolveState, popcount, maskToDigits } from './solveState.js';
import { checkAllSpecialValidity } from './checker.js';
import { LogicalSolver } from './logicalSolver.js';

export class BruteSolver {
  constructor(constraints, options = {}) {
    this.state = SolveState.fromConstraints(constraints);
    this.state.performanceMode = true;
    this.useLogic = options.useLogic !== false;
    this.solutionCountLimit = options.solutionCountLimit ?? 2;
    this.maxNodes = options.maxNodes ?? 120000;
    this.solution = null;
    this.solutionCount = 0;
    this.nodes = 0;
    this.aborted = false;
  }

  solve() {
    this._recursiveCheck();
    return {
      solutionCount: this.solutionCount,
      solution: this.solution,
      aborted: this.aborted,
    };
  }

  _recordSolution() {
    if (!this.solution) {
      this.solution = this.state.toGridArray();
    }
    this.solutionCount++;
  }

  _recursiveCheck() {
    if (this.solutionCount >= this.solutionCountLimit || this.aborted) return;
    if (++this.nodes > this.maxNodes) {
      this.aborted = true;
      return;
    }

    if (!this.state.anyEmptyCells()) {
      const check = checkAllSpecialValidity(this.state);
      if (check.solved) {
        this._recordSolution();
      }
      return;
    }

    let logicPlacedCells = null;
    if (this.useLogic) {
      this.state.candidatesActive = false;
      const logical = new LogicalSolver(this.state, { performanceMode: true });
      const res = logical.solve();

      logicPlacedCells = [];
      for (let i = 0; i < res.steps.length; i++) {
        if (res.steps[i].isGridStep) {
          logicPlacedCells.push(res.steps[i].cell);
        }
      }

      if (res.solutionType === 'None') {
        for (let i = logicPlacedCells.length - 1; i >= 0; i--) {
          this.state.clearValue(logicPlacedCells[i]);
        }
        return;
      }

      if (res.solutionType === 'Full') {
        this._recordSolution();
        for (let i = logicPlacedCells.length - 1; i >= 0; i--) {
          this.state.clearValue(logicPlacedCells[i]);
        }
        return;
      }
    }

    // MRV: pick empty cell with fewest remaining candidates (reusing logical candidates)
    let bestCell = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let i = 0; i < CELL_COUNT; i++) {
      if (this.state.grid[i] !== 0) continue;
      const mask = this.state.computeCellCandidates(i);
      const cnt = popcount(mask);
      if (cnt < bestCount) {
        bestCount = cnt;
        bestMask = mask;
        bestCell = i;
        if (cnt <= 1) break;
      }
    }

    if (bestCell !== -1 && bestCount > 0) {
      const values = maskToDigits(bestMask);
      for (let i = 0; i < values.length; i++) {
        this.state.setValue(bestCell, values[i]);
        this._recursiveCheck();
        this.state.clearValue(bestCell);

        if (this.solutionCount >= this.solutionCountLimit || this.aborted) {
          break;
        }
      }
    }

    if (logicPlacedCells && logicPlacedCells.length > 0) {
      for (let i = logicPlacedCells.length - 1; i >= 0; i--) {
        this.state.clearValue(logicPlacedCells[i]);
      }
    }
  }
}
