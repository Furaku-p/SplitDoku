/**
 * Independent Verification Script for all SUDO-VERSE Starter Boards
 * Validates every board across all 13 folders (solution legality, givens match,
 * all variant constraints, and unique solvability).
 */

import { DEFAULT_LEVELS } from '../src/data/defaultLevels.js';
import { VARIANT_FOLDERS } from '../src/data/variantCatalog.js';
import { isValidCompleteSolution } from '../src/engine/sudokuEngine.js';
import { validateVariantsAgainstSolution, solveWithVariants } from '../src/engine/variantEngine.js';

function parseGrid(grid) {
  if (Array.isArray(grid)) return grid.map(Number);
  if (typeof grid === 'string') return grid.split('').map(Number);
  return [];
}

let totalBoards = 0;
let failures = 0;
const t0 = performance.now();

for (const folder of VARIANT_FOLDERS) {
  const boards = DEFAULT_LEVELS[folder.id];
  if (!Array.isArray(boards) || boards.length < 3 || boards.length > 10) {
    console.error(`[FAIL] Folder "${folder.id}" must have 3–10 boards (found ${boards?.length ?? 0})`);
    failures++;
    continue;
  }

  for (const board of boards) {
    totalBoards++;
    const givens = parseGrid(board.givens);
    const solution = parseGrid(board.solution);

    if (!isValidCompleteSolution(solution)) {
      console.error(`[FAIL] ${folder.id}/${board.id}: invalid complete solution`);
      failures++;
      continue;
    }

    let mismatch = false;
    for (let i = 0; i < 81; i++) {
      if (givens[i] !== 0 && givens[i] !== solution[i]) {
        mismatch = true;
        break;
      }
    }
    if (mismatch) {
      console.error(`[FAIL] ${folder.id}/${board.id}: givens do not match solution`);
      failures++;
      continue;
    }

    const vCheck = validateVariantsAgainstSolution(solution, board.variants);
    if (!vCheck.valid) {
      console.error(`[FAIL] ${folder.id}/${board.id}: variant rule violation: ${vCheck.errors.join('; ')}`);
      failures++;
      continue;
    }

    const solved = solveWithVariants(givens, board.variants, 2, 120000);
    if (solved.aborted || solved.count !== 1) {
      console.error(
        `[FAIL] ${folder.id}/${board.id}: expected 1 unique solution, got count=${solved.count} aborted=${solved.aborted}`
      );
      failures++;
      continue;
    }
  }
}

const ms = (performance.now() - t0).toFixed(1);
if (failures > 0) {
  console.error(`\nVerification FAILED: ${failures} errors across ${totalBoards} boards (${ms}ms).`);
  process.exit(1);
}

console.log(
  `[PASS] All ${totalBoards} boards across ${VARIANT_FOLDERS.length} folders verified (unique solution + all variant constraints valid) in ${ms}ms.`
);
