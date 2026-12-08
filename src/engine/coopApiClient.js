/**
 * SUDO-VERSE 9x9 — Co-Op Mode API Client & Offline Bot Partner ("Bot Echo")
 * Supports:
 *   - Online 2-Player Co-Op Rooms (SV-XXXX via ./api.php)
 *   - Offline/Local Co-Op Bot Partner that solves P2's real board steadily,
 *     earns +5s bonuses on unit clears, and responds to/triggers Peek Partner Board.
 */

import { COOP_LEVEL_MAP } from '../data/coopLevels.js';
import { parseGridValues, serializeGridValues } from '../state/storage.js';
import {
  COOP_UNIT_BONUS_SECONDS,
  COOP_PEEKS_PER_PLAYER,
  findNewlyCompletedUnits,
} from './coopEngine.js';

async function postCoopApi(action, payload = {}) {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    throw new Error('Online rooms require hosting on gameedukasi.com. Use Bot Partner offline.');
  }
  const res = await fetch('./api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ action, ...payload }),
  });
  const text = await res.text();
  if (text.trim().startsWith('<?php')) {
    throw new Error('PHP backend is not active on this host. Use Co-Op Bot Partner to play offline.');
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

export function createOnlineCoopClient() {
  return {
    isOfflineBot: false,
    createRoom: ({ playerName, config, unlockedLevel = 1, isTester = false }) =>
      postCoopApi('create_room', { mode: 'coop', playerName, config, unlockedLevel, isTester }),
    joinRoom: ({ roomCode, playerName, unlockedLevel = 1, isTester = false }) =>
      postCoopApi('join_room', { roomCode, playerName, unlockedLevel, isTester }),
    updateConfig: ({ roomCode, playerToken, config }) =>
      postCoopApi('update_config', { roomCode, playerToken, config }),
    toggleReady: ({ roomCode, playerToken }) =>
      postCoopApi('toggle_ready', { roomCode, playerToken }),
    startMatch: ({ roomCode, playerToken, customMatch }) =>
      postCoopApi('start_match', {
        roomCode,
        playerToken,
        ...(customMatch ? { customMatch } : {}),
      }),
    syncProgress: ({ roomCode, playerToken, progress, coopSync, coopAction, unlockedLevel, isTester }) =>
      postCoopApi('sync_progress', {
        roomCode,
        playerToken,
        ...(progress || {}),
        ...(coopSync ? { coopSync } : {}),
        ...(coopAction ? { coopAction } : {}),
        ...(unlockedLevel != null ? { unlockedLevel } : {}),
        ...(isTester != null ? { isTester } : {}),
      }),
  };
}

/**
 * Offline / Local Co-Op Bot Partner ("Bot Echo"):
 * Plays P2's actual 9x9 board for any of the 20 Co-Op levels, respects Cross-Board solutions,
 * grants +5s bonuses on completed rows/cols/boxes, pauses politely while you Peek its board,
 * and triggers 1-Move Auto-Cancel on any board move.
 */
export function createLocalCoopBotClient({ botName = 'Bot Echo' } = {}) {
  let state = null;
  let botReadyAt = 0;
  let botLastTickMs = 0;
  let botStepAccumMs = 0;
  let botGrid = new Array(81).fill(0);
  let botSolution = new Array(81).fill(0);
  let botRemainingIndices = [];
  let botClaimedUnits = new Set();
  let botPauseUntilMs = 0;
  let botNextSelfPeekMs = 0;
  let botMistakeSteps = 0;

  function computeCoopRoomState(nowSec) {
    const cfg = state.room.config;
    const p1c = state.players[0].coopState;
    const p2c = state.players[1].coopState;
    const maxHearts = Number(cfg.maxHearts) || 7;
    const timerSec = Number(cfg.timerSec) || 420;
    const sharedHearts = Math.max(0, maxHearts - p1c.strikesMade - p2c.strikesMade);
    const totalBonusSec = p1c.bonusSec + p2c.bonusSec;
    const elapsed = state.coopRoom.matchStartedTs > 0 ? Math.max(0, nowSec - state.coopRoom.matchStartedTs) : 0;
    const remainingSec = Math.max(0, timerSec + totalBonusSec - elapsed);
    const anyTester = Boolean(p1c.isTester || p2c.isTester);
    const roomUnlockedLevel = anyTester
      ? 20
      : Math.min(p1c.unlockedLevel || 1, p2c.unlockedLevel || 20);
    return {
      matchStartedTs: state.coopRoom.matchStartedTs,
      sharedHearts,
      maxHearts,
      totalBonusSec,
      remainingSec,
      teamMoves: p1c.moveCounter + p2c.moveCounter,
      activePeek: state.coopRoom.activePeek ? { ...state.coopRoom.activePeek } : null,
      roomUnlockedLevel,
      customMatch: state.coopRoom.customMatch || null,
    };
  }

  function cloneResponse(includeToken = false) {
    const nowSec = Math.floor(Date.now() / 1000);
    const coopRoomState = computeCoopRoomState(nowSec);
    const out = {
      ok: true,
      isLocalBot: true,
      serverTime: nowSec,
      playerSlot: 1,
      room: {
        ...state.room,
        updatedTs: nowSec,
        config: { ...state.room.config },
        coopRoomState,
      },
      players: state.players.map((p) => ({
        playerSlot: p.playerSlot,
        playerName: p.playerName,
        isReady: p.isReady,
        boardSubmitted: false,
        customBoard: null,
        sabotageState: null,
        coopState: { ...p.coopState },
        currentBoardIdx: 0,
        filledCount: p.filledCount,
        heartsLeft: coopRoomState.sharedHearts,
        maxStreak: p.maxStreak,
        finishTimeMs: p.finishTimeMs,
        isFinished: p.isFinished,
        isEliminated: p.isEliminated,
        lastSeenTs: nowSec,
      })),
    };
    if (includeToken) out.playerToken = state.playerToken;
    return out;
  }

  function advanceBot() {
    if (!state) return;
    const now = Date.now();
    const nowSec = Math.floor(now / 1000);
    const p1 = state.players[0];
    const bot = state.players[1];

    if (state.room.status === 'waiting') {
      if (!bot.isReady && now >= botReadyAt) {
        bot.isReady = true;
      }
      return;
    }

    if (state.room.status !== 'playing') return;

    const dt = Math.max(0, now - botLastTickMs);
    botLastTickMs = now;

    // Occasionally Bot Echo activates Peek on Player 1's board to showcase the partner warning banner
    if (
      !state.coopRoom.activePeek &&
      bot.coopState.peeksLeft > 0 &&
      !bot.isFinished &&
      now >= botNextSelfPeekMs
    ) {
      bot.coopState.peeksLeft -= 1;
      state.coopRoom.activePeek = {
        id: `bot-peek-${now}`,
        viewerSlot: 2,
        targetSlot: 1,
        viewerName: bot.playerName,
        startTeamMoves: p1.coopState.moveCounter + bot.coopState.moveCounter,
        startedTs: nowSec,
      };
      botPauseUntilMs = now + 5000;
      botNextSelfPeekMs = now + 180000;
    }

    // While paused (e.g. Player 1 is peeking Bot Echo's board for the first 5.5s), hold moves cleanly
    if (!bot.isFinished && now >= botPauseUntilMs) {
      botStepAccumMs += dt;
      const STEP_MS = 3800;

      while (botStepAccumMs >= STEP_MS && !bot.isFinished) {
        botStepAccumMs -= STEP_MS;
        botMistakeSteps++;

        const curShared = computeCoopRoomState(nowSec).sharedHearts;
        // Very occasional simulated partner slip only if team has > 3 hearts left
        if (botMistakeSteps % 24 === 0 && curShared > 3 && Math.random() < 0.35) {
          bot.coopState.strikesMade += 1;
          bot.coopState.moveCounter += 1;
          if (
            state.coopRoom.activePeek &&
            p1.coopState.moveCounter + bot.coopState.moveCounter >
              state.coopRoom.activePeek.startTeamMoves
          ) {
            state.coopRoom.activePeek = null;
          }
          continue;
        }

        if (botRemainingIndices.length > 0) {
          const idx = botRemainingIndices.shift();
          botGrid[idx] = botSolution[idx];
          bot.coopState.grid = serializeGridValues(botGrid);
          bot.coopState.moveCounter += 1;
          bot.filledCount = botGrid.filter((v) => v !== 0).length;

          // Award +5s for any newly completed Row, Column, or 3x3 Box on Bot Echo's board!
          const newly = findNewlyCompletedUnits(botGrid, botSolution, idx, botClaimedUnits);
          if (newly.length > 0) {
            newly.forEach((u) => botClaimedUnits.add(u));
            bot.coopState.bonusSec += newly.length * COOP_UNIT_BONUS_SECONDS;
          }

          // Auto-cancel activePeek on any board move
          if (
            state.coopRoom.activePeek &&
            p1.coopState.moveCounter + bot.coopState.moveCounter >
              state.coopRoom.activePeek.startTeamMoves
          ) {
            state.coopRoom.activePeek = null;
          }

          if (botRemainingIndices.length === 0) {
            bot.isFinished = true;
            bot.filledCount = 81;
          }
        }
      }
    }

    // Evaluate authoritative team win / loss conditions
    const crs = computeCoopRoomState(nowSec);
    if (p1.isFinished && bot.isFinished) {
      state.room.status = 'finished';
      state.room.winnerSlot = 1;
      state.room.winReason = 'bomb_defused';
    } else if (crs.sharedHearts <= 0) {
      state.room.status = 'finished';
      state.room.winnerSlot = 0;
      state.room.winReason = 'hearts_depleted';
    } else if (crs.remainingSec <= 0) {
      state.room.status = 'finished';
      state.room.winnerSlot = 0;
      state.room.winReason = 'timer_expired';
    }
  }

  return {
    isOfflineBot: true,

    async createRoom({ playerName, config, unlockedLevel = 1, isTester = false }) {
      const p1Unlocked = isTester ? 20 : Math.max(1, Math.min(20, Number(unlockedLevel) || 1));
      const requestedId = Number(config?.levelId) || 1;
      const safeId = Math.min(requestedId, p1Unlocked);
      const level = COOP_LEVEL_MAP[safeId] || COOP_LEVEL_MAP[1];
      const maxHearts = [5, 7, 10].includes(Number(config?.maxHearts)) ? Number(config.maxHearts) : 7;
      const roomCode = `SV-${Math.floor(1000 + Math.random() * 9000)}`;
      const cleanName = String(playerName || '').trim().slice(0, 24) || 'Player 1';
      const nowSec = Math.floor(Date.now() / 1000);
      botReadyAt = Date.now();

      state = {
        playerToken: `local-coop-token-${Date.now()}`,
        coopRoom: {
          matchStartedTs: 0,
          activePeek: null,
        },
        room: {
          roomCode,
          mode: 'coop',
          status: 'waiting',
          config: {
            levelId: level.id,
            maxHearts,
            boardType: level.boardType,
            variants: level.variants,
            timerSec: level.timerSec,
          },
          boards: null,
          winnerSlot: null,
          winReason: null,
          createdTs: nowSec,
          updatedTs: nowSec,
        },
        players: [
          {
            playerSlot: 1,
            playerName: cleanName,
            isReady: false,
            unlockedLevel: p1Unlocked,
            isTester: Boolean(isTester),
            filledCount: 0,
            maxStreak: 0,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: false,
            coopState: {
              grid: level.p1.givens,
              bonusSec: 0,
              moveCounter: 0,
              peeksLeft: COOP_PEEKS_PER_PLAYER,
              strikesMade: 0,
              unlockedLevel: p1Unlocked,
              isTester: Boolean(isTester),
            },
          },
          {
            playerSlot: 2,
            playerName: botName,
            isReady: true,
            unlockedLevel: 20,
            isTester: false,
            filledCount: 0,
            maxStreak: 0,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: false,
            coopState: {
              grid: level.p2.givens,
              bonusSec: 0,
              moveCounter: 0,
              peeksLeft: COOP_PEEKS_PER_PLAYER,
              strikesMade: 0,
              unlockedLevel: 20,
              isTester: false,
            },
          },
        ],
      };

      return cloneResponse(true);
    },

    async joinRoom() {
      throw new Error('Online rooms require PHP/MySQL on gameedukasi.com. Use Bot Partner offline.');
    },

    async updateConfig({ config }) {
      if (!state) throw new Error('No active Co-Op session.');
      const crs = computeCoopRoomState(Math.floor(Date.now() / 1000));
      const isCustom = Boolean(config?.isCustom);
      const maxHearts = [5, 7, 10].includes(Number(config?.maxHearts))
        ? Number(config.maxHearts)
        : state.room.config.maxHearts;

      if (isCustom) {
        if (crs.roomUnlockedLevel < 11) {
          throw new Error('Clear Level 10 to unlock Custom Match.');
        }
        const boardType = config?.boardType === 'mirror' ? 'mirror' : 'normal';
        const variants = Array.isArray(config?.variants) && config.variants.length > 0
          ? config.variants.slice(0, 3)
          : ['classic'];
        const timerSec = Math.max(300, Math.min(1200, Number(config?.timerSec) || 540));
        state.room.config = {
          isCustom: true,
          levelId: 0,
          maxHearts,
          boardType,
          variants,
          timerSec,
        };
      } else {
        const requestedId = Number(config?.levelId) || state.room.config.levelId || 1;
        if (requestedId > crs.roomUnlockedLevel) {
          throw new Error(`Level ${requestedId} is locked for this room (unlocked up to Lv ${crs.roomUnlockedLevel}).`);
        }
        const level = COOP_LEVEL_MAP[requestedId] || COOP_LEVEL_MAP[1];
        state.room.config = {
          isCustom: false,
          levelId: level.id,
          maxHearts,
          boardType: level.boardType,
          variants: level.variants,
          timerSec: level.timerSec,
        };
      }
      state.players[1].isReady = false;
      botReadyAt = Date.now() + 600;
      return cloneResponse();
    },

    async toggleReady() {
      if (!state) throw new Error('No active Co-Op session.');
      state.players[0].isReady = !state.players[0].isReady;
      advanceBot();
      return cloneResponse();
    },

    async startMatch({ customMatch } = {}) {
      if (!state) throw new Error('No active Co-Op session.');
      advanceBot();
      if (!state.players[0].isReady || !state.players[1].isReady) {
        throw new Error('Both players must be Ready to start.');
      }

      const isCustom = Boolean(state.room.config.isCustom && customMatch);
      const level = isCustom ? customMatch : (COOP_LEVEL_MAP[state.room.config.levelId] || COOP_LEVEL_MAP[1]);
      const now = Date.now();
      const nowSec = Math.floor(now / 1000);

      botGrid = parseGridValues(level.p2.givens);
      botSolution = parseGridValues(level.p2.solution);
      botRemainingIndices = [];
      for (let i = 0; i < 81; i++) {
        if (botGrid[i] === 0) botRemainingIndices.push(i);
      }
      // Shuffle bot solving order slightly so unit clears happen naturally over time
      for (let i = botRemainingIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [botRemainingIndices[i], botRemainingIndices[j]] = [botRemainingIndices[j], botRemainingIndices[i]];
      }
      botClaimedUnits = new Set();
      botLastTickMs = now;
      botStepAccumMs = 0;
      botPauseUntilMs = now + 2000;
      botNextSelfPeekMs = now + 45000;
      botMistakeSteps = 0;

      state.coopRoom = {
        matchStartedTs: nowSec,
        activePeek: null,
        customMatch: isCustom ? customMatch : null,
      };
      state.room.status = 'playing';
      state.room.winnerSlot = null;
      state.room.winReason = null;

      const p1Givens = parseGridValues(level.p1.givens);
      state.players[0].filledCount = p1Givens.filter((v) => v !== 0).length;
      state.players[0].isFinished = false;
      state.players[0].coopState = {
        ...state.players[0].coopState,
        grid: level.p1.givens,
        bonusSec: 0,
        moveCounter: 0,
        peeksLeft: COOP_PEEKS_PER_PLAYER,
        strikesMade: 0,
      };

      state.players[1].filledCount = botGrid.filter((v) => v !== 0).length;
      state.players[1].isFinished = false;
      state.players[1].coopState = {
        ...state.players[1].coopState,
        grid: level.p2.givens,
        bonusSec: 0,
        moveCounter: 0,
        peeksLeft: COOP_PEEKS_PER_PLAYER,
        strikesMade: 0,
      };

      return cloneResponse();
    },

    async syncProgress({ progress, coopSync, coopAction }) {
      if (!state) throw new Error('No active Co-Op session.');
      const p1 = state.players[0];
      const bot = state.players[1];
      const now = Date.now();
      const nowSec = Math.floor(now / 1000);

      if (state.room.status === 'playing') {
        if (coopSync) {
          if (typeof coopSync.grid === 'string' && coopSync.grid.length === 81) {
            p1.coopState.grid = coopSync.grid;
          }
          if (coopSync.bonusSec != null) {
            p1.coopState.bonusSec = Math.max(p1.coopState.bonusSec, coopSync.bonusSec);
          }
          if (coopSync.moveCounter != null) {
            p1.coopState.moveCounter = Math.max(p1.coopState.moveCounter, coopSync.moveCounter);
          }
          if (coopSync.strikesMade != null) {
            p1.coopState.strikesMade = Math.max(p1.coopState.strikesMade, coopSync.strikesMade);
          }
        }
        if (progress) {
          if (progress.filledCount != null) p1.filledCount = progress.filledCount;
          if (progress.isFinished) p1.isFinished = true;
        }

        const teamMoves = p1.coopState.moveCounter + bot.coopState.moveCounter;
        if (
          state.coopRoom.activePeek &&
          teamMoves > state.coopRoom.activePeek.startTeamMoves
        ) {
          state.coopRoom.activePeek = null;
        }

        if (coopAction) {
          if (coopAction.kind === 'start_peek' && p1.coopState.peeksLeft > 0) {
            p1.coopState.peeksLeft -= 1;
            state.coopRoom.activePeek = {
              id: coopAction.id || `peek-${now}`,
              viewerSlot: 1,
              targetSlot: 2,
              viewerName: p1.playerName,
              startTeamMoves: teamMoves,
              startedTs: nowSec,
            };
            // Bot Echo politely holds for 5.5s while Player 1 inspects its board,
            // then resumes moving (demonstrating 1-Move Auto-Cancel cleanly!)
            botPauseUntilMs = now + 5500;
          } else if (coopAction.kind === 'close_peek') {
            if (state.coopRoom.activePeek?.viewerSlot === 1) {
              state.coopRoom.activePeek = null;
            }
          }
        }
      }

      advanceBot();
      return cloneResponse();
    },
  };
}
