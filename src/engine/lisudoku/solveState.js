/**
 * Faithful JS port of lisudoku_solver-main's SolveState, Puzzle, and CandidateSet.
 * Uses 10-bit bitmasks (bits 1..9) for fast zero-allocation candidate operations.
 */

export const GRID_SIZE = 9;
export const CELL_COUNT = 81;
export const FULL_MASK = 0b1111111110; // Bits 1..9
export const EVEN_MASK = (1 << 2) | (1 << 4) | (1 << 6) | (1 << 8);
export const ODD_MASK = (1 << 1) | (1 << 3) | (1 << 5) | (1 << 7) | (1 << 9);

export function popcount(mask) {
  let c = 0;
  let m = mask;
  while (m) {
    m &= m - 1;
    c++;
  }
  return c;
}

export function lowestDigit(mask) {
  if (mask === 0) return 0;
  const bit = mask & -mask;
  return Math.clz32(bit) ^ 31;
}

export function highestDigit(mask) {
  if (mask === 0) return 0;
  return 31 - Math.clz32(mask);
}

export function maskToDigits(mask) {
  const out = [];
  let m = mask;
  while (m) {
    const bit = m & -m;
    m ^= bit;
    out.push(Math.clz32(bit) ^ 31);
  }
  return out;
}

export function rangeMask(minVal, maxVal) {
  let m = 0;
  const lo = Math.max(1, minVal);
  const hi = Math.min(GRID_SIZE, maxVal);
  for (let d = lo; d <= hi; d++) m |= 1 << d;
  return m;
}

export function posToIndex(pos) {
  return typeof pos === 'number' ? pos : pos.row * GRID_SIZE + pos.col;
}

/**
 * Builds immutable Puzzle metadata matching lisudoku_solver-main's Puzzle struct.
 */
export function buildPuzzle(constraints) {
  const thermos = (constraints.thermos || []).map((t) => t.map(posToIndex));
  const palindromes = (constraints.palindromes || []).map((p) => p.map(posToIndex));
  const killerCages = (constraints.killerCages || []).map((k) => ({
    sum: k.sum ?? null,
    cells: k.cells.map(posToIndex),
  }));
  const arrows = (constraints.arrows || []).map((a) => ({
    circleCells: a.circleCells.map(posToIndex),
    arrowCells: a.arrowCells.map(posToIndex),
  }));
  const kropkiDots = (constraints.kropkiDots || []).map((d) => ({
    dotType: d.dotType, // 'Consecutive' | 'Double' | 'Negative'
    cell1: posToIndex(d.cell1),
    cell2: posToIndex(d.cell2),
  }));
  const oddCells = (constraints.oddCells || []).map(posToIndex);
  const evenCells = (constraints.evenCells || []).map(posToIndex);

  const parityMask = new Int32Array(CELL_COUNT).fill(FULL_MASK);
  for (const idx of evenCells) parityMask[idx] &= EVEN_MASK;
  for (const idx of oddCells) parityMask[idx] &= ODD_MASK;

  // Build region areas: 0..8 Rows, 9..17 Cols, 18..26 Boxes, 27.. Killer cages
  const areas = [];
  const areaLabels = [];

  for (let r = 0; r < 9; r++) {
    const cells = [];
    for (let c = 0; c < 9; c++) cells.push(r * 9 + c);
    areas.push(cells);
    areaLabels.push(`Row(${r})`);
  }
  for (let c = 0; c < 9; c++) {
    const cells = [];
    for (let r = 0; r < 9; r++) cells.push(r * 9 + c);
    areas.push(cells);
    areaLabels.push(`Col(${c})`);
  }
  for (let b = 0; b < 9; b++) {
    const sr = Math.floor(b / 3) * 3;
    const sc = (b % 3) * 3;
    const cells = [];
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) cells.push((sr + dr) * 9 + (sc + dc));
    }
    areas.push(cells);
    areaLabels.push(`Box(${b})`);
  }
  for (let k = 0; k < killerCages.length; k++) {
    areas.push(killerCages[k].cells.slice());
    areaLabels.push(`KillerCage(${k})`);
  }

  const houseAreaCount = 27;
  const totalRegionAreas = areas.length;

  const cellAreaIds = Array.from({ length: CELL_COUNT }, () => []);
  const areaMembership = areas.map((cells) => {
    const set = new Uint8Array(CELL_COUNT);
    for (const idx of cells) set[idx] = 1;
    return set;
  });

  for (let a = 0; a < totalRegionAreas; a++) {
    for (const idx of areas[a]) {
      cellAreaIds[idx].push(a);
    }
  }

  // Precompute deduplicated peers per cell (including Killer cage peers)
  const cellPeers = Array.from({ length: CELL_COUNT }, (_, idx) => {
    const seen = new Uint8Array(CELL_COUNT);
    seen[idx] = 1;
    const peers = [];
    for (const a of cellAreaIds[idx]) {
      for (const peer of areas[a]) {
        if (!seen[peer]) {
          seen[peer] = 1;
          peers.push(peer);
        }
      }
    }
    return peers;
  });

  // Lookup tables by cell for special constraints
  const thermosByCell = Array.from({ length: CELL_COUNT }, () => []);
  thermos.forEach((t, ti) => {
    for (const idx of t) thermosByCell[idx].push(ti);
  });

  const killerCagesByCell = Array.from({ length: CELL_COUNT }, () => []);
  killerCages.forEach((k, ki) => {
    for (const idx of k.cells) killerCagesByCell[idx].push(ki);
  });

  const kropkiDotsByCell = Array.from({ length: CELL_COUNT }, () => []);
  kropkiDots.forEach((d, di) => {
    kropkiDotsByCell[d.cell1].push(di);
    kropkiDotsByCell[d.cell2].push(di);
  });

  const peerMatrix = Array.from({ length: CELL_COUNT }, (_, idx) => {
    const row = new Uint8Array(CELL_COUNT);
    for (const p of cellPeers[idx]) row[p] = 1;
    return row;
  });

  return {
    gridSize: GRID_SIZE,
    thermos,
    palindromes,
    killerCages,
    arrows,
    kropkiDots,
    oddCells,
    evenCells,
    parityMask,
    areas,
    areaLabels,
    areaMembership,
    houseAreaCount,
    totalRegionAreas,
    cellAreaIds,
    cellPeers,
    peerMatrix,
    thermosByCell,
    killerCagesByCell,
    kropkiDotsByCell,
  };
}

/**
 * Mutable SolveState mirroring lisudoku_solver-main's SolveState.
 */
export class SolveState {
  constructor(puzzle, initialGrid) {
    this.puzzle = puzzle;
    this.grid = new Uint8Array(CELL_COUNT);
    this.candidates = new Int32Array(CELL_COUNT);
    this.candidatesActive = false;
    this.regionAreaValues = new Int32Array(puzzle.totalRegionAreas);
    this.emptyCount = 0;
    this.performanceMode = false;

    for (let i = 0; i < CELL_COUNT; i++) {
      const v = initialGrid[i] || 0;
      this.grid[i] = v;
      if (v === 0) {
        this.emptyCount++;
      } else if (v >= 1 && v <= 9) {
        const bit = 1 << v;
        const areas = puzzle.cellAreaIds[i];
        for (let a = 0; a < areas.length; a++) {
          this.regionAreaValues[areas[a]] |= bit;
        }
      }
    }
  }

  static fromConstraints(constraints, gridOverride = null) {
    const puzzle = buildPuzzle(constraints);
    const grid = new Uint8Array(CELL_COUNT);
    if (gridOverride) {
      for (let i = 0; i < CELL_COUNT; i++) grid[i] = gridOverride[i] || 0;
    } else if (Array.isArray(constraints.fixedNumbers)) {
      for (const fn of constraints.fixedNumbers) {
        grid[posToIndex(fn.position)] = fn.value;
      }
    }
    return new SolveState(puzzle, grid);
  }

  clone() {
    const copy = new SolveState(this.puzzle, this.grid);
    copy.candidates.set(this.candidates);
    copy.candidatesActive = this.candidatesActive;
    copy.regionAreaValues.set(this.regionAreaValues);
    copy.emptyCount = this.emptyCount;
    copy.performanceMode = this.performanceMode;
    return copy;
  }

  anyEmptyCells() {
    return this.emptyCount > 0;
  }

  valueAt(idx) {
    return this.grid[idx];
  }

  setValue(idx, value) {
    const prev = this.grid[idx];
    if ((prev === 0) === (value === 0)) {
      throw new Error(`Invalid state transition at cell ${idx}: ${prev} -> ${value}`);
    }
    this.grid[idx] = value;

    const areas = this.puzzle.cellAreaIds[idx];
    if (value === 0) {
      const bit = 1 << prev;
      // Recompute area masks cleanly in case duplicates existed in invalid initial grids
      for (let a = 0; a < areas.length; a++) {
        const areaId = areas[a];
        let mask = 0;
        const cells = this.puzzle.areas[areaId];
        for (let k = 0; k < cells.length; k++) {
          const d = this.grid[cells[k]];
          if (d !== 0) mask |= 1 << d;
        }
        this.regionAreaValues[areaId] = mask;
      }
      this.emptyCount++;
    } else {
      const bit = 1 << value;
      for (let a = 0; a < areas.length; a++) {
        this.regionAreaValues[areas[a]] |= bit;
      }
      this.emptyCount--;
      if (this.candidatesActive) {
        this.candidates[idx] = 0;
        const peers = this.puzzle.cellPeers[idx];
        for (let p = 0; p < peers.length; p++) {
          this.candidates[peers[p]] &= ~bit;
        }
      }
    }
  }

  clearValue(idx) {
    this.setValue(idx, 0);
  }

  recomputeCellCandidates(idx) {
    if (this.grid[idx] !== 0) return 0;
    const puzzle = this.puzzle;
    let mask = puzzle.parityMask[idx];

    const areas = puzzle.cellAreaIds[idx];
    for (let a = 0; a < areas.length; a++) {
      mask &= ~this.regionAreaValues[areas[a]];
    }

    // ThermoConstraint::restrict_cell_special_candidates
    const cellThermos = puzzle.thermosByCell[idx];
    for (let t = 0; t < cellThermos.length; t++) {
      const cells = puzzle.thermos[cellThermos[t]];
      let after = false;
      let maxBefore = 0;
      let minAfter = GRID_SIZE + 1;
      for (let k = 0; k < cells.length; k++) {
        const c = cells[k];
        if (c === idx) {
          after = true;
          continue;
        }
        const v = this.grid[c];
        if (v === 0) continue;
        if (after) {
          minAfter = v;
          break;
        } else {
          maxBefore = v;
        }
      }
      mask &= rangeMask(maxBefore + 1, minAfter - 1);
    }

    // KillerConstraint::restrict_cell_special_candidates
    const cellCages = puzzle.killerCagesByCell[idx];
    for (let k = 0; k < cellCages.length; k++) {
      const cage = puzzle.killerCages[cellCages[k]];
      if (cage.sum !== null) {
        mask &= rangeMask(1, Math.min(cage.sum, GRID_SIZE));
      }
    }

    return mask;
  }

  computeCellCandidates(idx) {
    if (this.grid[idx] !== 0) return 0;
    if (this.candidatesActive) return this.candidates[idx];
    return this.recomputeCellCandidates(idx);
  }

  initializeCandidates() {
    for (let i = 0; i < CELL_COUNT; i++) {
      this.candidates[i] = this.grid[i] === 0 ? this.recomputeCellCandidates(i) : 0;
    }
    this.candidatesActive = true;
  }

  toGridArray() {
    return Array.from(this.grid);
  }
}
