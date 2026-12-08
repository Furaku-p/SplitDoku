/**
 * SUDO-VERSE 9x9 — Mode 3: SABOTAGE Engine & 13 Power-Up Roster
 * Categories:
 *   - 'time' (4 Sabotages: 30s each + 5s Post-Sabotage Immunity Shield)
 *   - 'step' (3 Sabotages: expire after N Pen digits — correct or incorrect; notes don't count)
 *   - 'self' (6 Self & Tactical Power-Ups)
 */

import { getPeerIndices } from './sudokuEngine.js';

export const SUPPLY_DROP_SECONDS = 90;
export const MAX_BACKPACK_SLOTS = 2;
export const TIME_SABOTAGE_SECONDS = 30;
export const POST_SABOTAGE_IMMUNITY_SECONDS = 5;
export const AEGIS_IMMUNITY_SECONDS = 15;
export const CHRONO_FREEZE_SECONDS = 20;

export const SABOTAGE_POWERUPS = [
  // Category A — 4 Time-Based Sabotages (30s + 5s Post-Sabotage Immunity)
  {
    id: 'ink_fog',
    name: 'Ink Fog',
    category: 'time',
    durationSec: 30,
    stepsRequired: 0,
    accent: '#5b4b8a',
    shortRule: '30s · Hides 2 random 3×3 boxes',
    description:
      'Covers 2 random 3×3 boxes on your opponent’s board with dark ink fog hiding numbers and notes visually. Cells remain selectable and editable (wrong entries still cost hearts).',
  },
  {
    id: 'phantom_mask',
    name: 'Phantom Mask',
    category: 'time',
    durationSec: 30,
    stepsRequired: 0,
    accent: '#7b5296',
    shortRule: '30s · Masks 8 filled cells as ?',
    description:
      'Visually masks 8 filled cells on your opponent’s board as "?" for 30 seconds. Underlying digits remain intact.',
  },
  {
    id: 'rule_blackout',
    name: 'Rule Blackout',
    category: 'time',
    durationSec: 30,
    stepsRequired: 0,
    accent: '#c78520',
    shortRule: '30s · Hides variant clues / dims givens',
    description:
      'Temporarily hides variant constraint overlays (Thermos, Arrows, Killer cages, Kropki, XV, Sandwich, etc.) or dims given cell styling on Classic boards for 30 seconds.',
  },
  {
    id: 'earthquake_shake',
    name: 'Earthquake Shake',
    category: 'time',
    durationSec: 30,
    stepsRequired: 0,
    accent: '#d64550',
    shortRule: '30s · Continuous seismic board tremor',
    description:
      'Triggers a strong, continuous high-amplitude seismic tremor across your opponent’s board for 30 seconds to disrupt focus.',
  },

  // Category B — 3 Step-Based Sabotages (Expire after N Pen entries)
  {
    id: 'board_flip',
    name: 'Board Flip 180°',
    category: 'step',
    durationSec: 0,
    stepsRequired: 5,
    accent: '#e06d3b',
    shortRule: '5 Pen Steps · Upside-down board',
    description:
      'Rotates your opponent’s grid display 180 degrees upside-down until they commit 5 Pen entries (correct or incorrect; pencil notes do not count).',
  },
  {
    id: 'mirror_lock',
    name: 'Mirror Lock',
    category: 'step',
    durationSec: 0,
    stepsRequired: 4,
    accent: '#c85b53',
    shortRule: '4 Pen Steps · Locks Undo, Erase & Notes',
    description:
      'Locks and disables your opponent’s Undo, Erase, and Notes (Pencil) toggle buttons until they commit 4 Pen entries.',
  },
  {
    id: 'numpad_scramble',
    name: 'Numpad Scramble',
    category: 'step',
    durationSec: 0,
    stepsRequired: 4,
    accent: '#b57424',
    shortRule: '4 Pen Steps · Shuffles 1–9 pad & keys',
    description:
      'Randomly shuffles digits 1–9 on your opponent’s numpad AND remaps physical keyboard keys 1–9 to match the scrambled button positions until 4 Pen entries are committed.',
  },

  // Category C — 6 Self & Tactical Power-Ups
  {
    id: 'insight_reveal',
    name: 'Insight Reveal',
    category: 'self',
    durationSec: 0,
    stepsRequired: 0,
    accent: '#2f8572',
    shortRule: 'Instant · Fills 1 verified cell',
    description:
      'Immediately fills 1 empty cell on your board with its verified correct solution digit.',
  },
  {
    id: 'candidate_scan',
    name: 'Candidate Scan',
    category: 'self',
    durationSec: 0,
    stepsRequired: 0,
    accent: '#2b6cb0',
    shortRule: 'Instant · Auto-fills all valid notes',
    description:
      'Automatically populates valid pencil-mark candidates across every empty cell on your current board.',
  },
  {
    id: 'aegis_shield',
    name: 'Aegis Shield',
    category: 'self',
    durationSec: 15,
    stepsRequired: 0,
    accent: '#2f8572',
    shortRule: 'Cleanse + 15s Immunity Shield',
    description:
      'Immediately cleanses any active Time or Step sabotage on your board and grants a 15-second Sabotage Immunity Shield.',
  },
  {
    id: 'heart_mend',
    name: 'Heart Mend',
    category: 'self',
    durationSec: 0,
    stepsRequired: 0,
    accent: '#d64550',
    shortRule: 'Instant · Restores +1 Heart',
    description:
      'Restores +1 Heart immediately (up to the match maximum of 5 Hearts).',
  },
  {
    id: 'chrono_freeze',
    name: 'Chrono Freeze',
    category: 'self',
    durationSec: 20,
    stepsRequired: 0,
    accent: '#388096',
    shortRule: 'Cycle · -20s your drop, freeze opp 20s',
    description:
      'One-time effect on the current 90s supply drop cycle: advances your own drop timer by 20s (clamped at 00:00) and freezes your opponent’s drop timer for 20s.',
  },
  {
    id: 'backpack_pilfer',
    name: 'Backpack Pilfer',
    category: 'self',
    durationSec: 0,
    stepsRequired: 0,
    accent: '#e06d3b',
    shortRule: 'Steal 1 opponent Power-Up',
    description:
      'Randomly steals 1 Power-Up from your opponent’s Backpack into your slot. If their Backpack is empty, notifies you and does NOT consume Backpack Pilfer.',
  },
];

export const POWERUP_MAP = Object.fromEntries(SABOTAGE_POWERUPS.map((p) => [p.id, p]));

export const POWERUP_IDS = SABOTAGE_POWERUPS.map((p) => p.id);

export function drawRandomPowerUp() {
  return POWERUP_IDS[Math.floor(Math.random() * POWERUP_IDS.length)];
}

export function isOffensiveSabotage(type) {
  const def = POWERUP_MAP[type];
  return Boolean(def && (def.category === 'time' || def.category === 'step'));
}

export function pickInkFogBoxes() {
  const boxes = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = boxes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }
  return [boxes[0], boxes[1]];
}

export function pickPhantomMaskCells(gridValues, maxCount = 8) {
  const filled = [];
  for (let i = 0; i < gridValues.length; i++) {
    if (gridValues[i] >= 1 && gridValues[i] <= 9) {
      filled.push(i);
    }
  }
  for (let i = filled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [filled[i], filled[j]] = [filled[j], filled[i]];
  }
  return filled.slice(0, Math.min(maxCount, filled.length));
}

export function generateNumpadPermutation() {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let attempt = 0; attempt < 10; attempt++) {
    const arr = digits.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.some((d, idx) => d !== idx + 1)) {
      return arr;
    }
  }
  return [9, 8, 7, 6, 5, 4, 3, 2, 1];
}

/**
 * Computes valid Sudoku pencil-mark candidates for every empty cell on the board.
 */
export function computeBoardCandidates(gridValues) {
  return Array.from({ length: 81 }, (_, idx) => {
    if (gridValues[idx] !== 0) return [];
    const used = new Set();
    for (const peer of getPeerIndices(idx)) {
      const v = gridValues[peer];
      if (v >= 1 && v <= 9) used.add(v);
    }
    const candidates = [];
    for (let d = 1; d <= 9; d++) {
      if (!used.has(d)) candidates.push(d);
    }
    return candidates;
  });
}
