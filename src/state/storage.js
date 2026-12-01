/**
 * Full LocalStorage Persistence Manager for SUDO-VERSE
 * Safely wraps all storage operations so direct file:// execution never fails.
 */

import { DEFAULT_LEVELS } from '../data/defaultLevels.js';
import { VARIANT_FOLDERS } from '../data/variantCatalog.js';

const KEYS = {
  OPTIONS: 'sudoverse_options_v2',
  LEVELS: 'sudoverse_levels_v2',
  SAVES: 'sudoverse_saves_v2',
  LAST_SESSION: 'sudoverse_last_session_v2',
  DEV_MODE: 'sudoverse_dev_mode_v2',
};

export function isDevUrlHash(hashValue) {
  const h = typeof hashValue === 'string' ? hashValue : (typeof window !== 'undefined' ? window.location.hash : '');
  return h === '#dev' || h.endsWith('#dev');
}

export function loadDevMode() {
  try {
    if (isDevUrlHash()) {
      window.sessionStorage.setItem(KEYS.DEV_MODE, 'true');
      return true;
    }
    return window.sessionStorage.getItem(KEYS.DEV_MODE) === 'true';
  } catch {
    return isDevUrlHash();
  }
}

export function saveDevMode(unlocked) {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(KEYS.DEV_MODE, 'true');
    } else {
      window.sessionStorage.removeItem(KEYS.DEV_MODE);
      if (isDevUrlHash()) {
        window.location.hash = '';
      }
    }
  } catch {
    // Ignore storage/hash errors in restricted contexts
  }
}

export const DEFAULT_OPTIONS = {
  theme: 'light',    // 'light' (Warm Cream Default) | 'dark' (Cozy Midnight)
  masterSound: true,
  clickSfx: true,
  casualMode: false, // false = 3 Strikes, true = Casual Unlimited
  showCoords: true,  // A–I / 1–9 labels
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export function parseGridValues(grid) {
  if (Array.isArray(grid)) {
    const out = grid.slice(0, 81).map((n) => Number(n) || 0);
    while (out.length < 81) out.push(0);
    return out;
  }
  if (typeof grid === 'string') {
    const out = grid
      .trim()
      .split('')
      .slice(0, 81)
      .map((ch) => {
        const n = Number(ch);
        return n >= 1 && n <= 9 ? n : 0;
      });
    while (out.length < 81) out.push(0);
    return out;
  }
  return new Array(81).fill(0);
}

export function serializeGridValues(arr) {
  return parseGridValues(arr).join('');
}

export function loadOptions() {
  const stored = safeRead(KEYS.OPTIONS, null);
  return { ...DEFAULT_OPTIONS, ...(stored || {}) };
}

export function saveOptions(options) {
  safeWrite(KEYS.OPTIONS, options);
}

export function cloneDefaultLevels() {
  return JSON.parse(JSON.stringify(DEFAULT_LEVELS));
}

export function loadLevels() {
  const stored = safeRead(KEYS.LEVELS, null);
  const base = cloneDefaultLevels();
  if (!stored || typeof stored !== 'object') return base;
  const merged = {};
  for (const folder of VARIANT_FOLDERS) {
    merged[folder.id] =
      Array.isArray(stored[folder.id]) && stored[folder.id].length > 0
        ? stored[folder.id]
        : base[folder.id];
  }
  return merged;
}

export function saveLevels(levels) {
  safeWrite(KEYS.LEVELS, levels);
}

export function loadAllSaves() {
  const stored = safeRead(KEYS.SAVES, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function saveBoardState(boardId, boardSave) {
  const all = loadAllSaves();
  all[boardId] = { ...boardSave, updatedAt: Date.now() };
  safeWrite(KEYS.SAVES, all);
  return all;
}

export function clearBoardSave(boardId) {
  const all = loadAllSaves();
  delete all[boardId];
  safeWrite(KEYS.SAVES, all);
  return all;
}

export function loadLastSession() {
  return safeRead(KEYS.LAST_SESSION, null);
}

export function saveLastSession(folderId, boardId) {
  safeWrite(KEYS.LAST_SESSION, { folderId, boardId, updatedAt: Date.now() });
}

export function resetAllProgressStorage() {
  safeWrite(KEYS.SAVES, {});
  safeWrite(KEYS.LAST_SESSION, null);
}

export function getBoardCompletionStats(board, save) {
  const givens = parseGridValues(board.givens);
  const totalEmpty = givens.filter((v) => v === 0).length;

  if (!save) {
    return {
      status: 'not_started',
      percent: 0,
      elapsedSeconds: 0,
      strikes: 0,
    };
  }

  if (save.status === 'completed') {
    return {
      status: 'completed',
      percent: 100,
      elapsedSeconds: save.elapsedSeconds || 0,
      strikes: save.strikes || 0,
    };
  }

  const grid = parseGridValues(save.grid);
  let playerFilled = 0;
  for (let i = 0; i < 81; i++) {
    if (givens[i] === 0 && grid[i] !== 0) playerFilled++;
  }
  const hasNotes = Array.isArray(save.notes) && save.notes.some((n) => Array.isArray(n) && n.length > 0);
  const started = playerFilled > 0 || hasNotes || (save.elapsedSeconds || 0) > 0 || (save.strikes || 0) > 0;
  const percent = totalEmpty > 0 ? Math.min(99, Math.round((playerFilled / totalEmpty) * 100)) : 0;

  return {
    status: started ? 'in_progress' : 'not_started',
    percent,
    elapsedSeconds: save.elapsedSeconds || 0,
    strikes: save.strikes || 0,
  };
}

export function formatDuration(totalSeconds = 0) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function generateDefaultLevelsExportCode(levels) {
  return `/**
 * SUDO-VERSE Level Packs (Exported from Board Studio)
 * Paste this file into src/data/defaultLevels.js and run "npm run build".
 */

export const DEFAULT_LEVELS = ${JSON.stringify(levels, null, 2)};
`;
}
