/**
 * SUDO-VERSE 9x9 — Co-Op Mode Progression, Unit Bonus & Percentage-Based Star Calculator
 *
 * - Clearing Level N unlocks Level N + 1 (persisted in localStorage).
 * - Room stage availability is gated by Math.min(p1.unlockedLevel, p2.unlockedLevel)
 *   (or all 20 levels when unified #dev / #tester mode is active).
 * - Custom Match unlocks once Level 10 is cleared (roomUnlockedLevel >= 11) or in #dev / #tester mode.
 * - Star Rating (1★–3★) uses Solo Mode's exact percentage-based thresholds (75% / 40% / 15%)
 *   computed from remaining hearts percentage and remaining time percentage.
 */

import { getRow, getCol, getBox, getRowIndices, getColIndices, getBoxIndices } from './sudokuEngine.js';
import { SOLO_STAR_THRESHOLDS } from './scoring.js';

export const COOP_TOTAL_LEVELS = 20;
export const COOP_CUSTOM_UNLOCK_LEVEL = 11; // Level 10 cleared -> Lv 11 unlocked
export const COOP_UNIT_BONUS_SECONDS = 5;
export const COOP_PEEKS_PER_PLAYER = 2;
export const COOP_TEAM_PEEKS_MAX = 4;

const COOP_PROGRESS_KEY = 'sudoverse_coop_progress_v1';

export function loadCoopProgress() {
  try {
    const raw = window.localStorage.getItem(COOP_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCoopLevelResult(levelId, { stars, timeRemainingSec, maxHearts }) {
  try {
    const all = loadCoopProgress();
    const prev = all[levelId] || {};
    all[levelId] = {
      ...prev,
      cleared: true,
      bestStars: Math.max(prev.bestStars || 0, Math.max(1, Math.min(3, Number(stars) || 1))),
      bestTimeRemainingSec: Math.max(prev.bestTimeRemainingSec || 0, Math.round(timeRemainingSec || 0)),
      lastMaxHearts: maxHearts || prev.lastMaxHearts || 7,
      updatedTs: Math.floor(Date.now() / 1000),
    };
    window.localStorage.setItem(COOP_PROGRESS_KEY, JSON.stringify(all));
    return all;
  } catch {
    return loadCoopProgress();
  }
}

export function isCoopLevelUnlocked(levelId, progress = {}, isPrivileged = false) {
  if (isPrivileged) return true;
  if (levelId <= 1) return true;
  return Boolean(progress[levelId - 1]?.cleared);
}

/**
 * Returns the player's highest unlocked CO-OP level (1..20).
 * Clearing Level N unlocks Level N + 1. If #dev / #tester mode is active, returns 20.
 */
export function getHighestUnlockedCoopLevel(progress = {}, isPrivileged = false) {
  if (isPrivileged) return COOP_TOTAL_LEVELS;
  let unlocked = 1;
  while (unlocked < COOP_TOTAL_LEVELS && progress?.[unlocked]?.cleared) {
    unlocked += 1;
  }
  return unlocked;
}

/**
 * Computes the room's unlocked stage cap from all connected players:
 * Math.min(p1.unlockedLevel, p2.unlockedLevel), or 20 if #dev / #tester is active.
 */
export function computeRoomUnlockedLevel(players = [], localPrivileged = false) {
  if (localPrivileged) return COOP_TOTAL_LEVELS;
  const validPlayers = Array.isArray(players) ? players.filter(Boolean) : [];
  if (validPlayers.length === 0) return 1;
  if (validPlayers.some((p) => Boolean(p.isTester || p.coopState?.isTester))) {
    return COOP_TOTAL_LEVELS;
  }
  let minLevel = COOP_TOTAL_LEVELS;
  for (const p of validPlayers) {
    const lvl = Number(p.unlockedLevel ?? p.coopState?.unlockedLevel ?? 1);
    const clamped = Math.max(1, Math.min(COOP_TOTAL_LEVELS, Math.floor(lvl) || 1));
    if (clamped < minLevel) minLevel = clamped;
  }
  return minLevel;
}

export function isCoopCustomMatchUnlocked(roomUnlockedLevel = 1, isPrivileged = false) {
  if (isPrivileged) return true;
  return Number(roomUnlockedLevel) >= COOP_CUSTOM_UNLOCK_LEVEL;
}

/**
 * Returns newly completed unit keys ('R0'..'R8', 'C0'..'C8', 'B0'..'B8')
 * that are 100% accurately solved at `index` and not yet in `alreadyClaimedSet`.
 */
export function findNewlyCompletedUnits(grid, solution, index, alreadyClaimedSet) {
  const newly = [];
  const r = getRow(index);
  const c = getCol(index);
  const b = getBox(index);

  const checkUnit = (key, indices) => {
    if (alreadyClaimedSet.has(key)) return;
    if (indices.every((i) => grid[i] !== 0 && grid[i] === solution[i])) {
      newly.push(key);
    }
  };

  checkUnit(`R${r}`, getRowIndices(r));
  checkUnit(`C${c}`, getColIndices(c));
  checkUnit(`B${b}`, getBoxIndices(b));
  return newly;
}

/**
 * Percentage-Based 1★–3★ Calculator matching Solo Mode's exact thresholds
 * (SOLO_STAR_THRESHOLDS: >= 75% -> 3★, >= 40% -> 2★, >= 15% -> 1★),
 * computed from remaining hearts percentage (65% weight) and remaining time
 * percentage relative to the level's timer budget (35% weight).
 */
export function calculateCoopStars({
  maxHearts = 7,
  remainingHearts = 5,
  remainingSeconds = 180,
  timerSec = 480,
}) {
  const safeMax = [5, 7, 10].includes(Number(maxHearts)) ? Number(maxHearts) : 7;
  const clampedHearts = Math.max(1, Math.min(safeMax, Number(remainingHearts) || 1));
  const safeTimer = Math.max(60, Number(timerSec) || 480);
  const clampedRemSec = Math.max(0, Number(remainingSeconds) || 0);

  const heartsPct = clampedHearts / safeMax;
  const timePct = Math.min(1, clampedRemSec / safeTimer);
  const combinedPct = 0.65 * heartsPct + 0.35 * timePct;

  if (combinedPct >= SOLO_STAR_THRESHOLDS.three) return 3;
  if (combinedPct >= SOLO_STAR_THRESHOLDS.two) return 2;
  return 1;
}
