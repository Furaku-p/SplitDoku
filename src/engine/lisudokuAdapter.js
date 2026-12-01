/**
 * Tiered Solver Adapter bridging SplitDoku variants <-> ported lisudoku_solver engine.
 *
 * Routing Pipeline:
 *   Step 1: Grid & Constraint Check (`checker`)
 *   Step 2: Supported constraints (Classic, Thermo, Palindrome, Killer, Arrow, Kropki, Even/Odd)
 *           -> `LogicalSolver` first, falling back to lisudoku `BruteSolver` if stalled
 *   Step 3: Unsupported constraints (Zipper, Between, Whispers, XV, Sandwich)
 *           -> caller's variant-aware `bruteFallback` backtracking solver
 */

import { SolveState } from './lisudoku/solveState.js';
import { checkPartiallySolved, checkSolved } from './lisudoku/checker.js';
import { LogicalSolver } from './lisudoku/logicalSolver.js';
import { BruteSolver } from './lisudoku/bruteSolver.js';

/**
 * Returns true if the board contains any variant constraint not natively
 * supported by lisudoku_solver-main.
 */
export function hasUnsupportedLisudokuConstraints(v) {
  if (!v) return false;
  if (v.zippers?.length > 0) return true;
  if (v.betweens?.length > 0) return true;
  if (v.whispers?.length > 0) return true;
  if (v.xv?.length > 0) return true;
  if (
    v.sandwich &&
    (Object.keys(v.sandwich.rows || {}).length > 0 ||
      Object.keys(v.sandwich.cols || {}).length > 0)
  ) {
    return true;
  }
  return false;
}

/**
 * Maps SplitDoku board givens + supported variants into lisudoku SudokuConstraints.
 */
export function toLisudokuConstraints(board, v) {
  const fixedNumbers = [];
  for (let i = 0; i < 81; i++) {
    const d = board[i];
    if (d >= 1 && d <= 9) {
      fixedNumbers.push({
        position: { row: Math.floor(i / 9), col: i % 9 },
        value: d,
      });
    }
  }

  const killerCages = (v.cages || []).map((cage) => ({
    sum: cage.sum,
    cells: cage.cells.slice(),
  }));

  const thermos = (v.thermos || []).map((line) => line.slice());
  const palindromes = (v.palindromes || []).map((line) => line.slice());

  // SplitDoku arrows: [bulbIndex, ...shaftIndices]
  const arrows = (v.arrows || [])
    .filter((line) => line.length >= 2)
    .map((line) => ({
      circleCells: [line[0]],
      arrowCells: line.slice(1),
    }));

  const kropkiDots = (v.kropki || []).map((dot) => ({
    dotType: dot.type === 'black' ? 'Double' : 'Consecutive',
    cell1: dot.a,
    cell2: dot.b,
  }));

  const evenCells = (v.parity?.even || []).slice();
  const oddCells = (v.parity?.odd || []).slice();

  return {
    gridSize: 9,
    fixedNumbers,
    killerCages,
    thermos,
    palindromes,
    arrows,
    kropkiDots,
    evenCells,
    oddCells,
  };
}

/**
 * Runs the tiered lisudoku_solver pipeline:
 *   1) Initial checker validation
 *   2) LogicalSolver first for supported constraints -> lisudoku BruteSolver on stall
 *   3) External bruteFallback for unsupported constraints (Zipper, Between, Whispers, XV, Sandwich)
 */
export function runTieredLisudokuSolver(
  board,
  normalizedVariants,
  bruteFallback,
  options = {}
) {
  const limit = options.limit ?? 2;
  const maxNodes = options.maxNodes ?? 120000;

  // Step 1: Initial grid & supported-constraint validity check via lisudoku checker
  const constraints = toLisudokuConstraints(board, normalizedVariants);
  const initialState = SolveState.fromConstraints(constraints);
  const initialCheck = checkPartiallySolved(initialState);
  if (!initialCheck.solved) {
    return {
      count: 0,
      solution: null,
      aborted: false,
      engine: 'lisudoku_checker',
      logicalSolved: false,
      techniquesUsed: [],
      invalidStateReason: initialCheck.invalidStateReason,
    };
  }

  // Step 3: Route unsupported constraints directly to variant-aware brute fallback
  if (hasUnsupportedLisudokuConstraints(normalizedVariants)) {
    const fb = bruteFallback(board, normalizedVariants, limit, maxNodes);
    return {
      ...fb,
      engine: 'variant_brute_fallback',
      logicalSolved: false,
      techniquesUsed: [],
    };
  }

  // Step 2a: Supported constraints -> run LogicalSolver first
  const logicalSolver = LogicalSolver.fromConstraints(constraints);
  const logicalRes = logicalSolver.solve();

  if (logicalRes.solutionType === 'None') {
    return {
      count: 0,
      solution: null,
      aborted: false,
      engine: 'lisudoku_logical',
      logicalSolved: false,
      techniquesUsed: logicalRes.techniquesUsed,
      invalidStateReason: logicalRes.invalidStateReason,
    };
  }

  if (logicalRes.solutionType === 'Full' && logicalRes.solution) {
    const fullCheck = checkSolved(constraints, logicalRes.solution);
    if (fullCheck.solved) {
      // Every deduction in LogicalSolver is forced/sound, guaranteeing uniqueness
      return {
        count: 1,
        solution: logicalRes.solution,
        aborted: false,
        engine: 'lisudoku_logical',
        logicalSolved: true,
        techniquesUsed: logicalRes.techniquesUsed,
      };
    }
  }

  // Step 2b: LogicalSolver stalled (Partial) -> fall back to lisudoku BruteSolver (withLogic)
  const bruteSolver = new BruteSolver(constraints, {
    useLogic: true,
    solutionCountLimit: limit,
    maxNodes,
  });
  const bruteRes = bruteSolver.solve();

  return {
    count: bruteRes.solutionCount,
    solution: bruteRes.solution,
    aborted: bruteRes.aborted,
    engine: 'lisudoku_brute',
    logicalSolved: false,
    techniquesUsed: logicalRes.techniquesUsed,
  };
}
