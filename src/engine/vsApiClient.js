/**
 * SUDO-VERSE 9x9 — Versus API Client & Local Bot Sparring Simulator
 * - Online Mode (gameedukasi.com): communicates with ./api.php via POST JSON short-polling.
 * - Offline / file:// Mode: cleanly detects unavailability and offers Local Bot Sparring
 *   implementing identical Create & Play and Race rules with zero network requests.
 */

import { generateRandomVersusCustomBoard } from './endlessGenerator.js';
import {
  SUPPLY_DROP_SECONDS,
  MAX_BACKPACK_SLOTS,
  POWERUP_MAP,
  drawRandomPowerUp,
  isOffensiveSabotage,
} from './sabotageEngine.js';

export const VS_POLL_INTERVAL_MS = 1500;
export const CREATE_PLAY_BUILD_SECONDS = 240;

const SABOTAGE_ALLOWED_POOLS = [
  'classic', 'hybrid', 'thermo', 'palindrome', 'between', 'whispers',
  'killer', 'arrow', 'zipper', 'kropki', 'xv', 'sandwich', 'evenodd',
];

function createEmptySabotageState() {
  return {
    backpack: [],
    incomingSabotage: null,
    incomingChrono: null,
    pilferNotice: null,
    activeSabotage: null,
    shieldUntilTs: 0,
  };
}

/**
 * Exact authoritative winner evaluation matching public/api.php decideWinner().
 */
export function evaluateMatchWinner(mode, p1, p2) {
  if (!p1 || !p2) return null;

  const p1Fin = Boolean(p1.isFinished);
  const p2Fin = Boolean(p2.isFinished);
  const p1Elim = Boolean(p1.isEliminated);
  const p2Elim = Boolean(p2.isEliminated);

  if (mode === 'create_play') {
    // 1. Finishing while opponent is eliminated wins immediately
    if (p1Fin && p2Elim) {
      return { winnerSlot: 1, winReason: 'opponent_eliminated' };
    }
    if (p2Fin && p1Elim) {
      return { winnerSlot: 2, winReason: 'opponent_eliminated' };
    }

    // 2. Both eliminated -> higher filled count, then max streak, else draw
    if (p1Elim && p2Elim) {
      if (p1.filledCount !== p2.filledCount) {
        return {
          winnerSlot: p1.filledCount > p2.filledCount ? 1 : 2,
          winReason: 'higher_progress',
        };
      }
      if (p1.maxStreak !== p2.maxStreak) {
        return {
          winnerSlot: p1.maxStreak > p2.maxStreak ? 1 : 2,
          winReason: 'higher_streak',
        };
      }
      return { winnerSlot: 0, winReason: 'both_eliminated_draw' };
    }

    // 3. Both finished -> 1st: most hearts_left, 2nd: fastest finish_time_ms, 3rd: highest max_streak
    if (p1Fin && p2Fin) {
      if (p1.heartsLeft !== p2.heartsLeft) {
        return {
          winnerSlot: p1.heartsLeft > p2.heartsLeft ? 1 : 2,
          winReason: 'more_hearts',
        };
      }
      const t1 = p1.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
      const t2 = p2.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
      if (t1 !== t2) {
        return {
          winnerSlot: t1 < t2 ? 1 : 2,
          winReason: 'faster_time',
        };
      }
      if (p1.maxStreak !== p2.maxStreak) {
        return {
          winnerSlot: p1.maxStreak > p2.maxStreak ? 1 : 2,
          winReason: 'higher_streak',
        };
      }
      return { winnerSlot: 0, winReason: 'draw' };
    }

    return null;
  }

  // Mode B: race
  if (p1Fin && p2Fin) {
    const t1 = p1.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
    const t2 = p2.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
    if (t1 !== t2) {
      return {
        winnerSlot: t1 < t2 ? 1 : 2,
        winReason: 'first_to_finish',
      };
    }
    if (p1.heartsLeft !== p2.heartsLeft) {
      return {
        winnerSlot: p1.heartsLeft > p2.heartsLeft ? 1 : 2,
        winReason: 'more_hearts',
      };
    }
    if (p1.maxStreak !== p2.maxStreak) {
      return {
        winnerSlot: p1.maxStreak > p2.maxStreak ? 1 : 2,
        winReason: 'higher_streak',
      };
    }
    return { winnerSlot: 0, winReason: 'draw' };
  }

  if (p1Fin) {
    return { winnerSlot: 1, winReason: 'first_to_finish' };
  }
  if (p2Fin) {
    return { winnerSlot: 2, winReason: 'first_to_finish' };
  }

  if (p1Elim && p2Elim) {
    const prog1 = (p1.currentBoardIdx || 0) * 81 + (p1.filledCount || 0);
    const prog2 = (p2.currentBoardIdx || 0) * 81 + (p2.filledCount || 0);
    if (prog1 !== prog2) {
      return {
        winnerSlot: prog1 > prog2 ? 1 : 2,
        winReason: 'higher_progress',
      };
    }
    if (p1.maxStreak !== p2.maxStreak) {
      return {
        winnerSlot: p1.maxStreak > p2.maxStreak ? 1 : 2,
        winReason: 'higher_streak',
      };
    }
    return { winnerSlot: 0, winReason: 'both_eliminated_draw' };
  }

  return null;
}

export function formatWinReason(winReason) {
  switch (winReason) {
    case 'opponent_eliminated':
      return 'Completed board while opponent ran out of hearts';
    case 'more_hearts':
      return 'Won on 1st tie-breaker: Most Hearts Remaining';
    case 'faster_time':
      return 'Hearts tied — Won on 2nd tie-breaker: Fastest Time';
    case 'higher_streak':
      return 'Won on tie-breaker: Highest Max Streak';
    case 'first_to_finish':
      return 'First player to clear all Race boards';
    case 'higher_progress':
      return 'Both players eliminated — Won by higher board progress';
    case 'both_eliminated_draw':
      return 'Both players eliminated at equal progress — Draw';
    case 'draw':
      return 'Exact tie on hearts, time, and streak — Draw';
    default:
      return 'Match Complete';
  }
}

export function formatMsTime(ms) {
  if (ms == null || !Number.isFinite(ms)) return '--:--';
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(mins)}:${pad(secs)}.${tenths}`;
}

export function normalizeConfigForMode(mode, raw = {}) {
  if (mode === 'create_play') {
    return {
      boardCount: 1,
      maxHearts: 5,
      variantPool: 'all',
      buildSeconds: CREATE_PLAY_BUILD_SECONDS,
    };
  }
  if (mode === 'sabotage') {
    const boardCount = Math.max(1, Math.min(3, Math.round(Number(raw.boardCount) || 2)));
    const variantPool = SABOTAGE_ALLOWED_POOLS.includes(raw.variantPool)
      ? raw.variantPool
      : 'classic';
    return { boardCount, maxHearts: 5, variantPool };
  }
  const boardCount = Math.max(1, Math.min(5, Math.round(Number(raw.boardCount) || 3)));
  const maxHearts = [3, 5, 10].includes(Number(raw.maxHearts)) ? Number(raw.maxHearts) : 5;
  const variantPool = ['classic', 'single', 'hybrid'].includes(raw.variantPool)
    ? raw.variantPool
    : 'classic';
  return { boardCount, maxHearts, variantPool };
}

/**
 * Checks whether ./api.php is reachable and executing PHP JSON responses.
 * Immediately returns false on file:// protocol with zero network requests.
 */
export async function checkOnlineApiAvailability() {
  if (typeof window === 'undefined') return false;
  if (window.location.protocol === 'file:') return false;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 2500) : null;
  try {
    const res = await fetch('./api.php?ping=1', {
      method: 'GET',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) return false;
    const text = await res.text();
    if (!text || text.trim().startsWith('<?php')) return false;
    const data = JSON.parse(text);
    return Boolean(data && data.ok === true && data.online === true);
  } catch {
    return false;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

async function postApi(action, payload = {}) {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    throw new Error('Online server unavailable in local file:// mode. Host on gameedukasi.com or Play as Guest.');
  }
  const res = await fetch('./api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ action, ...payload }),
  });
  const text = await res.text();
  if (text.trim().startsWith('<?php')) {
    throw new Error('PHP backend is not active on this host. Host on gameedukasi.com for online accounts, or Play as Guest.');
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Unexpected response from server.');
  }
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Server error (${res.status})`);
  }
  return data;
}

/* -------------------------------------------------------------------------- */
/* ACCOUNT AUTH & LEADERBOARD API METHODS                                     */
/* -------------------------------------------------------------------------- */

export async function registerAccount({ username, password, initialScores = [], bestEndlessScore = 0 }) {
  return postApi('register', { username, password, initialScores, bestEndlessScore });
}

export async function loginAccount({ username, password, syncScores = [], bestEndlessScore = 0 }) {
  return postApi('login', { username, password, syncScores, bestEndlessScore });
}

export async function fetchUserProfile({ authToken }) {
  return postApi('get_profile', { authToken });
}

export async function submitSoloScore({ authToken, isTester = false, variantId, levelId, stars, bestTimeMs, heartsLeft }) {
  return postApi('submit_score', {
    authToken,
    isTester,
    variantId,
    levelId,
    stars,
    bestTimeMs,
    heartsLeft,
  });
}

export async function submitEndlessScore({ authToken, isTester = false, endlessScore }) {
  return postApi('submit_score', { authToken, isTester, endlessScore });
}

export async function submitVersusWin({ authToken, isTester = false }) {
  return postApi('submit_score', { authToken, isTester, vsWin: true });
}

export async function fetchLevelLeaderboard({ levelId, authToken }) {
  return postApi('get_level_leaderboard', { levelId, authToken });
}

export async function fetchGlobalLeaderboard({ category = 'stars', authToken }) {
  return postApi('get_global_leaderboard', { category, authToken });
}

export function createOnlineVsClient() {
  return {
    isOfflineBot: false,
    createRoom: ({ mode, playerName, config }) =>
      postApi('create_room', { mode, playerName, config }),
    joinRoom: ({ roomCode, playerName }) =>
      postApi('join_room', { roomCode, playerName }),
    updateConfig: ({ roomCode, playerToken, config }) =>
      postApi('update_config', { roomCode, playerToken, config }),
    toggleReady: ({ roomCode, playerToken }) =>
      postApi('toggle_ready', { roomCode, playerToken }),
    startMatch: ({ roomCode, playerToken, boards }) =>
      postApi('start_match', { roomCode, playerToken, boards }),
    submitCustomBoard: ({ roomCode, playerToken, board }) =>
      postApi('submit_custom_board', { roomCode, playerToken, board }),
    syncProgress: ({ roomCode, playerToken, progress, sabotageSync, sabotageAction }) =>
      postApi('sync_progress', {
        roomCode,
        playerToken,
        ...(progress || {}),
        ...(sabotageSync ? { sabotageSync } : {}),
        ...(sabotageAction ? { sabotageAction } : {}),
      }),
  };
}

function countGivens(givensStr) {
  if (typeof givensStr !== 'string') return 30;
  let c = 0;
  for (let i = 0; i < givensStr.length; i++) {
    if (givensStr[i] >= '1' && givensStr[i] <= '9') c++;
  }
  return c;
}

/**
 * Full Local Bot Sparring simulator implementing the exact same client interface
 * so players can test both Create & Play and Race offline via file:// or local preview.
 */
export function createLocalBotVsClient({ botName = 'Bot Nova' } = {}) {
  let state = null;
  let botBuildReadyAt = 0;
  let botPlayStartMs = 0;
  let botLastTickMs = 0;
  let botStepAccumMs = 0;
  let botCurrentStreak = 0;
  let botMistakeCounter = 0;
  let botReadyAt = 0;

  // Mode 3: SABOTAGE Bot Nova AI timers & state
  let botDropRemainingMs = SUPPLY_DROP_SECONDS * 1000;
  let botDropReady = false;
  let botChronoFreezeMs = 0;
  let botNextUseMs = 0;
  let botSlowUntilMs = 0;
  let botSpeedBoostUntilMs = 0;

  function cloneResponse(includeToken = false, extra = {}) {
    const status = state.room.status;
    const isSab = state.room.mode === 'sabotage';
    const players = state.players.map((p) => {
      const exposeCustom = p.playerSlot === 1 || status === 'playing' || status === 'finished';
      return {
        playerSlot: p.playerSlot,
        playerName: p.playerName,
        isReady: p.isReady,
        boardSubmitted: p.boardSubmitted,
        customBoard:
          !isSab && exposeCustom && p.customBoard
            ? JSON.parse(JSON.stringify(p.customBoard))
            : null,
        sabotageState: isSab && p.sabotageState ? JSON.parse(JSON.stringify(p.sabotageState)) : null,
        currentBoardIdx: p.currentBoardIdx,
        filledCount: p.filledCount,
        heartsLeft: p.heartsLeft,
        maxStreak: p.maxStreak,
        finishTimeMs: p.finishTimeMs,
        isFinished: p.isFinished,
        isEliminated: p.isEliminated,
        lastSeenTs: Math.floor(Date.now() / 1000),
      };
    });

    const nowTs = Math.floor(Date.now() / 1000);
    const out = {
      ok: true,
      isLocalBot: true,
      serverTime: nowTs,
      playerSlot: 1,
      room: {
        ...state.room,
        updatedTs: nowTs,
        config: { ...state.room.config },
        boards:
          (status === 'playing' || status === 'finished') && state.room.boards
            ? JSON.parse(JSON.stringify(state.room.boards))
            : null,
      },
      players,
      ...extra,
    };
    if (includeToken) out.playerToken = state.playerToken;
    return out;
  }

  function advanceBotSabotage(dt, now, p1, bot) {
    if (state.room.mode !== 'sabotage') return;
    const nowSec = Math.floor(now / 1000);
    const botSab = bot.sabotageState;
    const p1Sab = p1.sabotageState;

    // 1. Supply Drop 90s cycle (respecting Chrono Freeze)
    if (botChronoFreezeMs > 0) {
      botChronoFreezeMs = Math.max(0, botChronoFreezeMs - dt);
    } else if (!botDropReady) {
      botDropRemainingMs = Math.max(0, botDropRemainingMs - dt);
      if (botDropRemainingMs === 0) {
        botDropReady = true;
      }
    }

    if (botDropReady && botSab.backpack.length < MAX_BACKPACK_SLOTS) {
      botSab.backpack.push(drawRandomPowerUp());
      botDropReady = false;
      botDropRemainingMs = SUPPLY_DROP_SECONDS * 1000;
      botNextUseMs = now + 5000 + Math.floor(Math.random() * 6000);
    }

    // 2. Expire active sabotage on Bot Nova if timed out
    if (botSab.activeSabotage && botSab.activeSabotage.endsAtMs && now >= botSab.activeSabotage.endsAtMs) {
      botSab.activeSabotage = null;
      botSab.shieldUntilTs = Math.max(botSab.shieldUntilTs || 0, nowSec + 5);
    }

    // 3. Realistic Bot Nova Power-Up usage
    if (botSab.backpack.length > 0 && now >= botNextUseMs) {
      let chosenIdx = -1;
      for (let i = 0; i < botSab.backpack.length; i++) {
        const pid = botSab.backpack[i];
        if (pid === 'heart_mend' && bot.heartsLeft >= (state.room.config.maxHearts || 5)) continue;
        if (pid === 'backpack_pilfer' && (!p1Sab.backpack || p1Sab.backpack.length === 0)) continue;
        chosenIdx = i;
        break;
      }

      if (chosenIdx !== -1) {
        const pid = botSab.backpack[chosenIdx];
        const def = POWERUP_MAP[pid];
        botSab.backpack.splice(chosenIdx, 1);

        if (isOffensiveSabotage(pid)) {
          p1Sab.incomingSabotage = {
            id: `bot-sab-${now}-${Math.random().toString(36).slice(2, 6)}`,
            type: pid,
            category: def.category,
            durationSec: def.durationSec || 30,
            stepsRequired: def.stepsRequired || 0,
            caster: bot.playerName,
            issuedTs: nowSec,
          };
        } else if (pid === 'chrono_freeze') {
          botDropRemainingMs = Math.max(0, botDropRemainingMs - 20000);
          p1Sab.incomingChrono = {
            id: `bot-chrono-${now}-${Math.random().toString(36).slice(2, 6)}`,
            freezeSec: 20,
            caster: bot.playerName,
            issuedTs: nowSec,
          };
        } else if (pid === 'backpack_pilfer' && p1Sab.backpack.length > 0) {
          const stealIdx = Math.floor(Math.random() * p1Sab.backpack.length);
          const stolen = p1Sab.backpack.splice(stealIdx, 1)[0];
          botSab.backpack.push(stolen);
          p1Sab.pilferNotice = {
            id: `bot-pilfer-${now}-${Math.random().toString(36).slice(2, 6)}`,
            stolenType: stolen,
            thief: bot.playerName,
            issuedTs: nowSec,
          };
        } else if (pid === 'insight_reveal') {
          bot.filledCount = Math.min(80, bot.filledCount + 1);
        } else if (pid === 'heart_mend') {
          bot.heartsLeft = Math.min(state.room.config.maxHearts || 5, bot.heartsLeft + 1);
        } else if (pid === 'aegis_shield') {
          botSab.activeSabotage = null;
          botSlowUntilMs = 0;
          botSab.shieldUntilTs = nowSec + 15;
        } else if (pid === 'candidate_scan') {
          botSpeedBoostUntilMs = now + 15000;
        }

        // Auto-insert held drop if a slot just opened
        if (botDropReady && botSab.backpack.length < MAX_BACKPACK_SLOTS) {
          botSab.backpack.push(drawRandomPowerUp());
          botDropReady = false;
          botDropRemainingMs = SUPPLY_DROP_SECONDS * 1000;
        }
      }
      botNextUseMs = now + 10000 + Math.floor(Math.random() * 8000);
    }
  }

  function advanceBot() {
    if (!state) return;
    const now = Date.now();
    const p1 = state.players[0];
    const bot = state.players[1];

    if (state.room.status === 'waiting') {
      if (!bot.isReady && now >= botReadyAt) {
        bot.isReady = true;
      }
      return;
    }

    if (state.room.status === 'building') {
      if (!bot.boardSubmitted && (now >= botBuildReadyAt || p1.boardSubmitted)) {
        bot.customBoard = generateRandomVersusCustomBoard();
        bot.boardSubmitted = true;
      }
      if (p1.boardSubmitted && bot.boardSubmitted) {
        state.room.status = 'playing';
        state.room.config.matchStartedAt = Math.floor(now / 1000);
        botPlayStartMs = now;
        botLastTickMs = now;
        botStepAccumMs = 0;
        botCurrentStreak = 0;
        botMistakeCounter = 0;
        bot.filledCount = countGivens(p1.customBoard?.givens);
        bot.heartsLeft = state.room.config.maxHearts || 5;
      }
      return;
    }

    if (state.room.status === 'playing') {
      if (bot.isFinished || bot.isEliminated) return;
      const dt = Math.max(0, now - botLastTickMs);
      botLastTickMs = now;

      advanceBotSabotage(dt, now, p1, bot);

      botStepAccumMs += dt;
      const baseStepMs = now < botSlowUntilMs ? 6500 : now < botSpeedBoostUntilMs ? 3100 : 4200;
      const totalBoards =
        state.room.mode === 'race' || state.room.mode === 'sabotage'
          ? Math.max(1, state.room.boards?.length || 1)
          : 1;

      while (botStepAccumMs >= baseStepMs && !bot.isFinished && !bot.isEliminated) {
        botStepAccumMs -= baseStepMs;
        botMistakeCounter++;

        const madeMistake = botMistakeCounter % 11 === 0 && Math.random() < 0.55;
        if (madeMistake) {
          botCurrentStreak = 0;
          bot.heartsLeft = Math.max(0, bot.heartsLeft - 1);
          if (bot.heartsLeft <= 0) {
            bot.isEliminated = true;
            break;
          }
          continue;
        }

        bot.filledCount = Math.min(81, bot.filledCount + 1);
        botCurrentStreak++;
        bot.maxStreak = Math.max(bot.maxStreak, botCurrentStreak);

        if (bot.filledCount >= 81) {
          if (
            (state.room.mode === 'race' || state.room.mode === 'sabotage') &&
            bot.currentBoardIdx + 1 < totalBoards
          ) {
            bot.currentBoardIdx += 1;
            const nextBoard = state.room.boards[bot.currentBoardIdx];
            bot.filledCount = countGivens(nextBoard?.givens);
          } else {
            bot.isFinished = true;
            bot.finishTimeMs = Math.max(1000, now - botPlayStartMs);
            break;
          }
        }
      }

      const verdict = evaluateMatchWinner(state.room.mode, p1, bot);
      if (verdict) {
        state.room.status = 'finished';
        state.room.winnerSlot = verdict.winnerSlot;
        state.room.winReason = verdict.winReason;
      }
    }
  }

  return {
    isOfflineBot: true,

    async createRoom({ mode, playerName, config }) {
      const normalizedMode =
        mode === 'race' ? 'race' : mode === 'sabotage' ? 'sabotage' : 'create_play';
      const normalizedCfg = normalizeConfigForMode(normalizedMode, config);
      const codeNum = Math.floor(1000 + Math.random() * 9000);
      const roomCode = `SV-${codeNum}`;
      const cleanName = String(playerName || '').trim().slice(0, 24) || 'Player 1';

      const nowTs = Math.floor(Date.now() / 1000);
      botReadyAt = Date.now();
      state = {
        playerToken: `local-bot-token-${Date.now()}`,
        room: {
          roomCode,
          mode: normalizedMode,
          status: 'waiting',
          config: normalizedCfg,
          boards: null,
          winnerSlot: null,
          winReason: null,
          createdTs: nowTs,
          updatedTs: nowTs,
        },
        players: [
          {
            playerSlot: 1,
            playerName: cleanName,
            isReady: false,
            boardSubmitted: false,
            customBoard: null,
            sabotageState: normalizedMode === 'sabotage' ? createEmptySabotageState() : null,
            currentBoardIdx: 0,
            filledCount: 0,
            heartsLeft: normalizedCfg.maxHearts,
            maxStreak: 0,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: false,
          },
          {
            playerSlot: 2,
            playerName: botName,
            isReady: true,
            boardSubmitted: false,
            customBoard: null,
            sabotageState: normalizedMode === 'sabotage' ? createEmptySabotageState() : null,
            currentBoardIdx: 0,
            filledCount: 0,
            heartsLeft: normalizedCfg.maxHearts,
            maxStreak: 0,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: false,
          },
        ],
      };

      return cloneResponse(true);
    },

    async joinRoom() {
      throw new Error('Online rooms require PHP/MySQL on gameedukasi.com. Use Local Bot Sparring to test offline.');
    },

    async updateConfig({ config }) {
      if (!state) throw new Error('No active local session.');
      const normalized = normalizeConfigForMode(state.room.mode, config);
      state.room.config = normalized;
      state.players[0].heartsLeft = normalized.maxHearts;
      state.players[1].heartsLeft = normalized.maxHearts;
      state.players[1].isReady = false;
      botReadyAt = Date.now() + 700;
      return cloneResponse();
    },

    async toggleReady() {
      if (!state) throw new Error('No active local session.');
      state.players[0].isReady = !state.players[0].isReady;
      advanceBot();
      return cloneResponse();
    },

    async startMatch({ boards }) {
      if (!state) throw new Error('No active local session.');
      advanceBot();
      if (!state.players[0].isReady || !state.players[1].isReady) {
        throw new Error('Both players must be Ready before starting.');
      }

      const now = Date.now();
      state.room.winnerSlot = null;
      state.room.winReason = null;

      if (state.room.mode === 'create_play') {
        state.room.status = 'building';
        state.room.config.buildStartedAt = Math.floor(now / 1000);
        state.room.config.buildSeconds = CREATE_PLAY_BUILD_SECONDS;
        botBuildReadyAt = now + 2600;
        for (const p of state.players) {
          p.boardSubmitted = false;
          p.customBoard = null;
          p.currentBoardIdx = 0;
          p.filledCount = 0;
          p.heartsLeft = 5;
          p.maxStreak = 0;
          p.finishTimeMs = null;
          p.isFinished = false;
          p.isEliminated = false;
        }
      } else {
        if (!Array.isArray(boards) || boards.length !== state.room.config.boardCount) {
          throw new Error('Invalid boards pack.');
        }
        state.room.boards = boards;
        state.room.status = 'playing';
        state.room.config.matchStartedAt = Math.floor(now / 1000);
        botPlayStartMs = now;
        botLastTickMs = now;
        botStepAccumMs = 0;
        botCurrentStreak = 0;
        botMistakeCounter = 0;
        botDropRemainingMs = SUPPLY_DROP_SECONDS * 1000;
        botDropReady = false;
        botChronoFreezeMs = 0;
        botNextUseMs = now + 8000;
        botSlowUntilMs = 0;
        botSpeedBoostUntilMs = 0;
        const firstGivens = countGivens(boards[0]?.givens);
        for (const p of state.players) {
          p.currentBoardIdx = 0;
          p.filledCount = firstGivens;
          p.heartsLeft = state.room.config.maxHearts;
          p.maxStreak = 0;
          p.finishTimeMs = null;
          p.isFinished = false;
          p.isEliminated = false;
          if (state.room.mode === 'sabotage') {
            p.sabotageState = createEmptySabotageState();
          }
        }
      }

      return cloneResponse();
    },

    async submitCustomBoard({ board }) {
      if (!state) throw new Error('No active local session.');
      if (state.room.status !== 'building') {
        throw new Error('Building phase is not active.');
      }
      state.players[0].customBoard = board;
      state.players[0].boardSubmitted = true;
      advanceBot();
      return cloneResponse();
    },

    async syncProgress({ progress, sabotageSync, sabotageAction }) {
      if (!state) throw new Error('No active local session.');
      const p1 = state.players[0];
      const bot = state.players[1];
      let pilferResult = null;
      const now = Date.now();
      const nowSec = Math.floor(now / 1000);

      if (state.room.status === 'playing') {
        if (state.room.mode === 'sabotage') {
          if (sabotageSync) {
            const pendingId = p1.sabotageState.pilferNotice?.id || '';
            const ackId = sabotageSync.ackPilferId || '';
            if (Array.isArray(sabotageSync.backpack) && (!pendingId || pendingId === ackId)) {
              p1.sabotageState.backpack = sabotageSync.backpack.slice(0, MAX_BACKPACK_SLOTS);
            }
            if ('activeSabotage' in sabotageSync) {
              p1.sabotageState.activeSabotage = sabotageSync.activeSabotage;
            }
            if (sabotageSync.shieldUntilTs != null) {
              p1.sabotageState.shieldUntilTs = sabotageSync.shieldUntilTs;
            }
          }

          if (sabotageAction) {
            const actId = sabotageAction.id || `act-${now}`;
            if (sabotageAction.kind === 'cast_sabotage') {
              if ((bot.sabotageState.shieldUntilTs || 0) <= nowSec) {
                botSlowUntilMs = now + 18000;
                bot.sabotageState.activeSabotage = {
                  id: actId,
                  type: sabotageAction.type,
                  category: sabotageAction.category,
                  endsAtMs: now + 20000,
                };
              }
            } else if (sabotageAction.kind === 'cast_chrono_freeze') {
              botChronoFreezeMs += 20000;
            } else if (sabotageAction.kind === 'cast_pilfer') {
              if (bot.sabotageState.backpack.length === 0) {
                pilferResult = { id: actId, success: false, reason: 'empty' };
              } else {
                const pickIdx = Math.floor(Math.random() * bot.sabotageState.backpack.length);
                const stolenType = bot.sabotageState.backpack.splice(pickIdx, 1)[0];
                pilferResult = { id: actId, success: true, stolenType };
                const repIdx = p1.sabotageState.backpack.indexOf('backpack_pilfer');
                if (repIdx !== -1) {
                  p1.sabotageState.backpack[repIdx] = stolenType;
                } else if (p1.sabotageState.backpack.length < MAX_BACKPACK_SLOTS) {
                  p1.sabotageState.backpack.push(stolenType);
                }
              }
            }
          }
        }

        if (progress && !p1.isFinished && !p1.isEliminated) {
          if (progress.currentBoardIdx != null) p1.currentBoardIdx = progress.currentBoardIdx;
          if (progress.filledCount != null) p1.filledCount = progress.filledCount;
          if (progress.heartsLeft != null) p1.heartsLeft = progress.heartsLeft;
          if (progress.maxStreak != null) p1.maxStreak = Math.max(p1.maxStreak, progress.maxStreak);
          if (progress.isFinished) {
            p1.isFinished = true;
            p1.finishTimeMs = Math.max(1, Number(progress.finishTimeMs) || 1000);
          } else if (progress.isEliminated || p1.heartsLeft <= 0) {
            p1.isEliminated = true;
            p1.heartsLeft = 0;
          }
        }
      }

      advanceBot();

      if (state.room.status === 'playing') {
        const verdict = evaluateMatchWinner(state.room.mode, state.players[0], state.players[1]);
        if (verdict) {
          state.room.status = 'finished';
          state.room.winnerSlot = verdict.winnerSlot;
          state.room.winReason = verdict.winReason;
        }
      }

      return cloneResponse(false, pilferResult ? { pilferResult } : {});
    },
  };
}
