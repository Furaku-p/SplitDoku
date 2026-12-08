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
  VS_PLAYER_NAME: 'sudoverse_vs_player_name_v1',
  AUTH_SESSION: 'sudoverse_auth_session_v1',
  ENDLESS_BEST: 'sudoverse_endless_best_v1',
  LOCAL_VS_WINS: 'sudoverse_local_vs_wins_v1',
};

export function loadAuthSession() {
  try {
    const raw = window.localStorage.getItem(KEYS.AUTH_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.isGuest) {
      if (parsed.isTester) {
        const uname =
          typeof parsed.user?.username === 'string' && parsed.user.username.trim()
            ? parsed.user.username.trim().slice(0, 24)
            : `Tester_${Math.floor(1000 + Math.random() * 9000)}`;
        return {
          isGuest: true,
          isTester: true,
          authToken: null,
          user: {
            id: 0,
            username: uname,
            totalStars: 0,
            levelsCleared: 0,
            bestEndlessScore: 0,
            vsWins: 0,
            createdTs: parsed.user?.createdTs || Math.floor(Date.now() / 1000),
            lastLoginTs: parsed.user?.lastLoginTs || Math.floor(Date.now() / 1000),
          },
        };
      }
      return { isGuest: true, isTester: false, authToken: null, user: null };
    }
    if (parsed.authToken && parsed.user && parsed.user.username) {
      return {
        isGuest: false,
        isTester: Boolean(parsed.isTester),
        authToken: String(parsed.authToken),
        user: parsed.user,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function createTesterGuestSession(customName = '') {
  const clean = String(customName || '').trim().slice(0, 24);
  const username = clean || `Tester_${Math.floor(1000 + Math.random() * 9000)}`;
  const nowTs = Math.floor(Date.now() / 1000);
  return {
    isGuest: true,
    isTester: true,
    authToken: null,
    user: {
      id: 0,
      username,
      totalStars: 0,
      levelsCleared: 0,
      bestEndlessScore: 0,
      vsWins: 0,
      createdTs: nowTs,
      lastLoginTs: nowTs,
    },
  };
}

export function saveAuthSession(session) {
  try {
    if (!session) {
      window.localStorage.removeItem(KEYS.AUTH_SESSION);
      return;
    }
    window.localStorage.setItem(KEYS.AUTH_SESSION, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthSession() {
  try {
    window.localStorage.removeItem(KEYS.AUTH_SESSION);
  } catch {
    // Ignore storage errors
  }
}

export function loadBestEndlessScore() {
  try {
    const raw = window.localStorage.getItem(KEYS.ENDLESS_BEST);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function saveBestEndlessScore(score) {
  try {
    const next = Math.max(loadBestEndlessScore(), Math.floor(Number(score) || 0));
    window.localStorage.setItem(KEYS.ENDLESS_BEST, String(next));
    return next;
  } catch {
    return Math.floor(Number(score) || 0);
  }
}

export function loadLocalVsWins() {
  try {
    const raw = window.localStorage.getItem(KEYS.LOCAL_VS_WINS);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function incrementLocalVsWins() {
  try {
    const next = loadLocalVsWins() + 1;
    window.localStorage.setItem(KEYS.LOCAL_VS_WINS, String(next));
    return next;
  } catch {
    return 1;
  }
}

export function loadVsPlayerName() {
  try {
    const val = window.localStorage.getItem(KEYS.VS_PLAYER_NAME);
    return val && val.trim() ? val.trim().slice(0, 24) : '';
  } catch {
    return '';
  }
}

export function saveVsPlayerName(name) {
  try {
    const clean = String(name || '').trim().slice(0, 24);
    if (clean) {
      window.localStorage.setItem(KEYS.VS_PLAYER_NAME, clean);
    } else {
      window.localStorage.removeItem(KEYS.VS_PLAYER_NAME);
    }
  } catch {
    // Ignore storage errors
  }
}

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
  theme: 'light',   // 'light' (Warm Cream Default) | 'dark' (Cozy Midnight)
  masterSound: true,
  clickSfx: true,
  showCoords: true, // A–I / 1–9 labels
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

/**
 * Resets a Solo board back to initial givens while incrementing tryCount (+1)
 * and preserving permanent records (hasClearedOnce, highScore, bestStars).
 */
export function resetBoardForRetry(boardId, givensArray) {
  const all = loadAllSaves();
  const prev = all[boardId] || {};
  const nextTryCount = (prev.tryCount || 1) + 1;
  all[boardId] = {
    grid: parseGridValues(givensArray),
    notes: Array.from({ length: 81 }, () => []),
    undoStack: [],
    elapsedSeconds: 0,
    strikes: 0,
    streak: 0,
    maxStreak: 0,
    correctPlacements: 0,
    totalAttempts: 0,
    status: 'not_started',
    tryCount: nextTryCount,
    hasClearedOnce: Boolean(prev.hasClearedOnce),
    highScore: prev.highScore || 0,
    bestStars: prev.bestStars || 0,
    lastScoreBreakdown: null,
    updatedAt: Date.now(),
  };
  safeWrite(KEYS.SAVES, all);
  return { allSaves: all, nextSave: all[boardId] };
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
      tryCount: 1,
      highScore: 0,
      bestStars: 0,
      hasClearedOnce: false,
    };
  }

  const tryCount = save.tryCount || 1;
  const highScore = save.highScore || 0;
  const bestStars = save.bestStars || 0;
  const hasClearedOnce = Boolean(save.hasClearedOnce || save.status === 'completed');

  if (save.status === 'completed') {
    return {
      status: 'completed',
      percent: 100,
      elapsedSeconds: save.elapsedSeconds || 0,
      strikes: save.strikes || 0,
      tryCount,
      highScore,
      bestStars,
      hasClearedOnce: true,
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
    tryCount,
    highScore,
    bestStars,
    hasClearedOnce,
  };
}

export function getPackStarStats(boards = [], saves = {}) {
  const list = Array.isArray(boards) ? boards : [];
  let earnedStars = 0;
  let completedCount = 0;
  let inProgressCount = 0;
  for (const b of list) {
    const st = getBoardCompletionStats(b, saves[b.id]);
    earnedStars += Math.max(0, Math.min(3, Number(st.bestStars) || 0));
    if (st.status === 'completed') completedCount++;
    else if (st.status === 'in_progress') inProgressCount++;
  }
  return {
    earnedStars,
    maxStars: list.length * 3,
    completedCount,
    inProgressCount,
    totalBoards: list.length,
  };
}

export function collectSyncableSoloScores(levels = {}, saves = {}) {
  const out = [];
  for (const folder of VARIANT_FOLDERS) {
    const list = levels[folder.id] || [];
    for (const b of list) {
      const save = saves[b.id];
      if (!save) continue;
      const stats = getBoardCompletionStats(b, save);
      if (stats.status === 'completed' || stats.hasClearedOnce) {
        const heartsLeft = Math.max(1, 5 - (stats.strikes || 0));
        out.push({
          variantId: folder.id,
          levelId: b.id,
          stars: Math.max(0, Math.min(3, stats.bestStars || 0)),
          bestTimeMs: Math.max(1000, Math.round((stats.elapsedSeconds || 60) * 1000)),
          heartsLeft,
        });
      }
    }
  }
  return out;
}

export const DURATION_TIERS = ['Short', 'Medium', 'Long', 'Very Long'];

/**
 * Normalizes duration values into one of the 4 standardized tiers:
 * 'Short' | 'Medium' | 'Long' | 'Very Long'
 * Automatically maps legacy numeric strings like '~3 min' or '~12 min' cleanly.
 */
export function normalizeDurationTier(raw) {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (DURATION_TIERS.includes(trimmed)) return trimmed;
    const match = trimmed.match(/(\d+)/);
    if (match) {
      const mins = Number(match[1]);
      if (mins <= 3) return 'Short';
      if (mins <= 6) return 'Medium';
      if (mins <= 10) return 'Long';
      return 'Very Long';
    }
  }
  return 'Medium';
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
