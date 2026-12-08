import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  getRow,
  getCol,
  toIndex,
  getPeerIndices,
  getCompletedUnitsAt,
  getRemainingDigitCounts,
  isBoardSolved,
} from '../engine/sudokuEngine.js';
import { detectActiveVariantTags } from '../engine/variantEngine.js';
import {
  VS_POLL_INTERVAL_MS,
  formatWinReason,
  formatMsTime,
} from '../engine/vsApiClient.js';
import {
  SUPPLY_DROP_SECONDS,
  MAX_BACKPACK_SLOTS,
  POST_SABOTAGE_IMMUNITY_SECONDS,
  AEGIS_IMMUNITY_SECONDS,
  CHRONO_FREEZE_SECONDS,
  POWERUP_MAP,
  drawRandomPowerUp,
  isOffensiveSabotage,
  pickInkFogBoxes,
  pickPhantomMaskCells,
  generateNumpadPermutation,
  computeBoardCandidates,
} from '../engine/sabotageEngine.js';
import { soundEngine } from '../engine/soundEngine.js';
import { parseGridValues, formatDuration } from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import { ControlPanel } from './ControlPanel.jsx';
import { SabotageCodexModal } from './SabotageCodexModal.jsx';
import {
  ModeTagBadge,
  ThemeToggleButton,
  PowerUpIcon,
  IconArrowLeft,
  IconHelp,
  IconSettings,
  IconHeart,
  IconTrophy,
  IconSparkles,
  IconCheck,
  IconClock,
  IconShield,
  IconZap,
} from './Icons.jsx';

const MAX_UNDO = 120;

function createEmptyNotes() {
  return Array.from({ length: 81 }, () => []);
}

function cloneNotes(notes) {
  return Array.from({ length: 81 }, (_, i) =>
    Array.isArray(notes?.[i]) ? notes[i].slice() : []
  );
}

function countFilledCells(gridArr) {
  let c = 0;
  for (let i = 0; i < gridArr.length; i++) {
    if (gridArr[i] >= 1 && gridArr[i] <= 9) c++;
  }
  return c;
}

/**
 * Unified 1v1 Versus Gameplay Screen for all 3 Versus Modes:
 *  - Mode 1: CREATE & PLAY (5 Hearts, swapped custom boards, 3-tier tie-breaker)
 *  - Mode 2: RACE (1–5 identical boards under 1 continuous stopwatch, 3/5/10 Hearts)
 *  - Mode 3: SABOTAGE (1–3 boards, 5 Hearts, 2-slot icon-only Backpack, 90s Supply Drops, 13 Power-Ups)
 */
export function VersusGameplayScreen({
  theme,
  onToggleTheme,
  client,
  session,
  options,
  onSessionUpdate,
  onMatchWon,
  onLeaveMatch,
  onOpenRules,
  onOpenOptions,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const isRace = room.mode === 'race';
  const isSabotage = room.mode === 'sabotage';
  const isBoardSequence = isRace || isSabotage;
  const maxHearts = isRace ? Number(room.config?.maxHearts) || 5 : 5;

  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const opponent = players.find((p) => p.playerSlot !== playerSlot) || null;

  // Resolve board sequence
  const boardList = useMemo(() => {
    if (isBoardSequence) {
      return Array.isArray(room.boards) && room.boards.length > 0 ? room.boards : [];
    }
    return opponent?.customBoard ? [opponent.customBoard] : [];
  }, [isBoardSequence, room.boards, opponent?.customBoard]);

  const totalBoards = Math.max(1, boardList.length);
  const [currentBoardIdx, setCurrentBoardIdx] = useState(0);
  const activeBoard = boardList[currentBoardIdx] || boardList[0] || null;

  const givensArray = useMemo(
    () => (activeBoard ? parseGridValues(activeBoard.givens) : new Array(81).fill(0)),
    [activeBoard]
  );
  const givensMask = useMemo(() => givensArray.map((v) => v !== 0), [givensArray]);
  const solutionArray = useMemo(
    () => (activeBoard ? parseGridValues(activeBoard.solution) : new Array(81).fill(0)),
    [activeBoard]
  );
  const activeTags = useMemo(
    () =>
      activeBoard
        ? Array.isArray(activeBoard.tags) && activeBoard.tags.length > 0
          ? activeBoard.tags
          : detectActiveVariantTags(activeBoard.variants)
        : ['classic'],
    [activeBoard]
  );

  // Per-board play state
  const [grid, setGrid] = useState(() => givensArray.slice());
  const [notes, setNotes] = useState(() => createEmptyNotes());
  const [undoStack, setUndoStack] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const firstEmpty = givensArray.findIndex((v) => v === 0);
    return firstEmpty !== -1 ? firstEmpty : 40;
  });
  const [notesMode, setNotesMode] = useState(false);
  const [mistakeFlash, setMistakeFlash] = useState(null);
  const [boardShakeSeq, setBoardShakeSeq] = useState(0);
  const [unitPulse, setUnitPulse] = useState(null);
  const [raceBanner, setRaceBanner] = useState('');

  // Match-wide continuous stats
  const matchStartMsRef = useRef(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [playerOutcome, setPlayerOutcome] = useState('playing'); // 'playing' | 'finished' | 'eliminated'
  const [myFinishTimeMs, setMyFinishTimeMs] = useState(null);
  const [showResultModal, setShowResultModal] = useState(true);
  const seqRef = useRef(1);
  const matchFinished = room.status === 'finished';

  /* ---------------------------------------------------------------------- */
  /* MODE 3: SABOTAGE STATE (Backpack, 90s Drop, Active FX, Immunity)       */
  /* ---------------------------------------------------------------------- */
  const [backpack, setBackpack] = useState([]);
  const [dropRemainingMs, setDropRemainingMs] = useState(SUPPLY_DROP_SECONDS * 1000);
  const [dropReady, setDropReady] = useState(false);
  const [chronoFreezeMs, setChronoFreezeMs] = useState(0);
  const [activeSabotage, setActiveSabotage] = useState(null);
  // activeSabotage shape:
  //   time: { id, type, category: 'time', endsAtMs, fogBoxes?, phantomCells? }
  //   step: { id, type, category: 'step', stepsLeft, digitOrder? }
  const [shieldUntilMs, setShieldUntilMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [sabotageToast, setSabotageToast] = useState('');
  const [showCodex, setShowCodex] = useState(false);
  const [pilferBusy, setPilferBusy] = useState(false);

  const processedSabotageIdsRef = useRef(new Set());
  const processedChronoIdsRef = useRef(new Set());
  const processedPilferIdsRef = useRef(new Set());
  const ackPilferIdRef = useRef('');
  const toastTimerRef = useRef(null);
  const gridRef = useRef(grid);
  gridRef.current = grid;

  const showToast = useCallback((msg) => {
    setSabotageToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setSabotageToast(''), 2800);
  }, []);

  // Keep latest progress + sabotage sync in refs for the 1.5s poll loop
  const latestProgressRef = useRef({
    currentBoardIdx: 0,
    filledCount: countFilledCells(givensArray),
    heartsLeft: maxHearts,
    maxStreak: 0,
    finishTimeMs: null,
    isFinished: false,
    isEliminated: false,
  });

  const latestSabotageSyncRef = useRef(null);

  useEffect(() => {
    latestProgressRef.current = {
      currentBoardIdx,
      filledCount: countFilledCells(grid),
      heartsLeft: Math.max(0, maxHearts - strikes),
      maxStreak,
      finishTimeMs: myFinishTimeMs,
      isFinished: playerOutcome === 'finished',
      isEliminated: playerOutcome === 'eliminated',
    };
  }, [currentBoardIdx, grid, maxHearts, strikes, maxStreak, myFinishTimeMs, playerOutcome]);

  useEffect(() => {
    if (!isSabotage) {
      latestSabotageSyncRef.current = null;
      return;
    }
    latestSabotageSyncRef.current = {
      backpack,
      ackPilferId: ackPilferIdRef.current,
      activeSabotage: activeSabotage
        ? {
            id: activeSabotage.id,
            type: activeSabotage.type,
            category: activeSabotage.category,
            stepsLeft: activeSabotage.stepsLeft ?? 0,
          }
        : null,
      shieldUntilTs: Math.floor(shieldUntilMs / 1000),
    };
  }, [isSabotage, backpack, activeSabotage, shieldUntilMs]);

  // Continuous stopwatch while actively playing
  useEffect(() => {
    if (playerOutcome !== 'playing' || matchFinished) return undefined;
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - matchStartMsRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [playerOutcome, matchFinished]);

  // Mode 3: 200ms Sabotage Tick (90s Supply Drop, Chrono Freeze pause, Time Sabotage expiry + 5s Shield)
  const lastSabTickRef = useRef(Date.now());
  useEffect(() => {
    if (!isSabotage || playerOutcome !== 'playing' || matchFinished) return undefined;
    lastSabTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.max(0, Math.min(1000, now - lastSabTickRef.current));
      lastSabTickRef.current = now;
      setNowMs(now);

      // Tick Chrono Freeze OR Supply Drop timer
      setChronoFreezeMs((prevFreeze) => {
        if (prevFreeze > 0) {
          return Math.max(0, prevFreeze - dt);
        }
        setDropRemainingMs((prevDrop) => {
          if (prevDrop <= 0) return 0;
          const next = Math.max(0, prevDrop - dt);
          if (next === 0) {
            setDropReady(true);
          }
          return next;
        });
        return 0;
      });

      // Expire active Time-based Sabotage -> grant 5s Post-Sabotage Immunity Shield
      setActiveSabotage((cur) => {
        if (cur && cur.category === 'time' && now >= cur.endsAtMs) {
          setShieldUntilMs((prev) =>
            Math.max(prev, now + POST_SABOTAGE_IMMUNITY_SECONDS * 1000)
          );
          return null;
        }
        return cur;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [isSabotage, playerOutcome, matchFinished]);

  // Auto-insert held Supply Drop the instant a Backpack slot opens (< 2 slots)
  useEffect(() => {
    if (!isSabotage || playerOutcome !== 'playing' || matchFinished) return;
    if (dropReady && backpack.length < MAX_BACKPACK_SLOTS) {
      const drawn = drawRandomPowerUp();
      setBackpack((prev) => (prev.length < MAX_BACKPACK_SLOTS ? [...prev, drawn] : prev));
      setDropReady(false);
      setDropRemainingMs(SUPPLY_DROP_SECONDS * 1000);
      setChronoFreezeMs(0); // Chrono Freeze does NOT carry over to future cycles
      soundEngine.playUnitClear(1);
      showToast(`Supply Drop: ${POWERUP_MAP[drawn]?.name || drawn}!`);
    }
  }, [isSabotage, playerOutcome, matchFinished, dropReady, backpack.length, showToast]);

  // Process incoming Sabotage, Chrono Freeze, and Pilfer events from server/Bot poll
  useEffect(() => {
    if (!isSabotage || !me?.sabotageState || matchFinished || playerOutcome !== 'playing') return;
    const sab = me.sabotageState;

    // 1. Incoming offensive Sabotage
    if (sab.incomingSabotage?.id && !processedSabotageIdsRef.current.has(sab.incomingSabotage.id)) {
      processedSabotageIdsRef.current.add(sab.incomingSabotage.id);
      const inc = sab.incomingSabotage;
      const def = POWERUP_MAP[inc.type];
      if (def) {
        const now = Date.now();
        if (now < shieldUntilMs) {
          soundEngine.playValidPlace(3);
          showToast(`Immunity Shield blocked ${inc.caster}'s ${def.name}!`);
        } else {
          soundEngine.playMistake();
          if (def.category === 'time') {
            const durSec = inc.durationSec || def.durationSec || 30;
            setActiveSabotage({
              id: inc.id,
              type: inc.type,
              category: 'time',
              endsAtMs: now + durSec * 1000,
              fogBoxes: inc.type === 'ink_fog' ? pickInkFogBoxes() : null,
              phantomCells: inc.type === 'phantom_mask' ? pickPhantomMaskCells(gridRef.current, 8) : null,
            });
          } else {
            const stepsReq = inc.stepsRequired || def.stepsRequired || 4;
            if (inc.type === 'mirror_lock') {
              setNotesMode(false);
            }
            setActiveSabotage({
              id: inc.id,
              type: inc.type,
              category: 'step',
              stepsLeft: stepsReq,
              digitOrder: inc.type === 'numpad_scramble' ? generateNumpadPermutation() : null,
            });
          }
          showToast(`${inc.caster || 'Opponent'} hit you with ${def.name}!`);
        }
      }
    }

    // 2. Incoming Chrono Freeze (freezes current 90s drop timer for 20s)
    if (sab.incomingChrono?.id && !processedChronoIdsRef.current.has(sab.incomingChrono.id)) {
      processedChronoIdsRef.current.add(sab.incomingChrono.id);
      const sec = sab.incomingChrono.freezeSec || CHRONO_FREEZE_SECONDS;
      if (!dropReady) {
        setChronoFreezeMs((prev) => prev + sec * 1000);
      }
      soundEngine.playMistake();
      showToast(`${sab.incomingChrono.caster || 'Opponent'} froze your Supply Drop for ${sec}s!`);
    }

    // 3. Incoming Pilfer Notice (opponent stole 1 item from our backpack)
    if (sab.pilferNotice?.id && !processedPilferIdsRef.current.has(sab.pilferNotice.id)) {
      processedPilferIdsRef.current.add(sab.pilferNotice.id);
      ackPilferIdRef.current = sab.pilferNotice.id;
      const stolenType = sab.pilferNotice.stolenType;
      setBackpack((prev) => {
        const idx = prev.indexOf(stolenType);
        if (idx === -1) return prev;
        const next = prev.slice();
        next.splice(idx, 1);
        return next;
      });
      soundEngine.playMistake();
      showToast(
        `${sab.pilferNotice.thief || 'Opponent'} stole your ${POWERUP_MAP[stolenType]?.name || 'Power-Up'}!`
      );
    }
  }, [isSabotage, me?.sabotageState, matchFinished, playerOutcome, shieldUntilMs, dropReady, showToast]);

  // Helper to push immediate sync to server/bot
  const pushSyncNow = useCallback(
    async (overrideProgress = null, sabotageAction = null, overrideSabotageSync = null) => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          progress: overrideProgress || latestProgressRef.current,
          sabotageSync: isSabotage ? overrideSabotageSync || latestSabotageSyncRef.current : undefined,
          sabotageAction: sabotageAction || undefined,
        });
        if (res?.ok) {
          onSessionUpdate(res);
        }
        return res;
      } catch {
        return null;
      }
    },
    [client, room.roomCode, playerToken, isSabotage, onSessionUpdate]
  );

  // Regular 1.5s short-polling until match finishes
  useEffect(() => {
    if (matchFinished) return undefined;
    let active = true;
    const poll = async () => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          progress: latestProgressRef.current,
          sabotageSync: isSabotage ? latestSabotageSyncRef.current : undefined,
        });
        if (active && res?.ok) {
          onSessionUpdate(res);
        }
      } catch {
        // Keep polling on transient error
      }
    };
    const timer = window.setInterval(poll, VS_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [matchFinished, client, room.roomCode, playerToken, isSabotage, onSessionUpdate]);

  // Play victory / defeat audio once when authoritative match finishes
  const announcedFinishRef = useRef(false);
  useEffect(() => {
    if (matchFinished && !announcedFinishRef.current) {
      announcedFinishRef.current = true;
      setShowResultModal(true);
      if (room.winnerSlot === playerSlot) {
        soundEngine.playVictory();
        if (onMatchWon) {
          onMatchWon({
            roomCode: room.roomCode,
            isOfflineBot: Boolean(client?.isOfflineBot),
          });
        }
      } else if (room.winnerSlot === 0) {
        soundEngine.playUnitClear(2);
      } else {
        soundEngine.playGameOver();
      }
    }
  }, [matchFinished, room.winnerSlot, room.roomCode, playerSlot, client?.isOfflineBot, onMatchWon]);

  useEffect(() => {
    if (!mistakeFlash) return undefined;
    const t = window.setTimeout(() => setMistakeFlash(null), 500);
    return () => window.clearTimeout(t);
  }, [mistakeFlash]);

  useEffect(() => {
    if (!unitPulse) return undefined;
    const t = window.setTimeout(() => setUnitPulse(null), 1100);
    return () => window.clearTimeout(t);
  }, [unitPulse]);

  const isPlayable = playerOutcome === 'playing' && !matchFinished && Boolean(activeBoard);
  const isMirrorLocked = isSabotage && activeSabotage?.type === 'mirror_lock';
  const scrambledDigitOrder =
    isSabotage && activeSabotage?.type === 'numpad_scramble'
      ? activeSabotage.digitOrder
      : null;

  const consumeStepSabotage = useCallback(() => {
    setActiveSabotage((cur) => {
      if (!cur || cur.category !== 'step') return cur;
      const nextSteps = (cur.stepsLeft || 1) - 1;
      if (nextSteps <= 0) {
        return null;
      }
      return { ...cur, stepsLeft: nextSteps };
    });
  }, []);

  const handleSelectCell = useCallback((idx) => {
    setSelectedIndex((prev) => {
      if (prev !== idx) soundEngine.playClick();
      return idx;
    });
  }, []);

  // Helper to commit a verified valid placement (used by player input & Insight Reveal)
  const commitValidPlacement = useCallback(
    (cellIdx, digit, countAsPenStep = true) => {
      const nextGrid = grid.slice();
      nextGrid[cellIdx] = digit;
      const nextNotes = cloneNotes(notes);
      nextNotes[cellIdx] = [];
      for (const peer of getPeerIndices(cellIdx)) {
        if (nextNotes[peer].includes(digit)) {
          nextNotes[peer] = nextNotes[peer].filter((d) => d !== digit);
        }
      }

      const nextStreak = streak + 1;
      const nextMax = Math.max(maxStreak, nextStreak);
      const completed = getCompletedUnitsAt(nextGrid, cellIdx);
      const solved = isBoardSolved(nextGrid, solutionArray);
      const seq = seqRef.current++;

      if (countAsPenStep && isSabotage) {
        consumeStepSabotage();
      }

      setUndoStack((prev) => [
        ...prev.slice(-(MAX_UNDO - 1)),
        { grid: grid.slice(), notes: cloneNotes(notes) },
      ]);
      setGrid(nextGrid);
      setNotes(nextNotes);
      setStreak(nextStreak);
      setMaxStreak(nextMax);
      setMistakeFlash(null);

      if (completed.count > 0) {
        setUnitPulse({ seq, waveMap: completed.waveMap, labels: completed.completedTypes });
      }

      if (solved) {
        if (isBoardSequence && currentBoardIdx + 1 < totalBoards) {
          const nextIdx = currentBoardIdx + 1;
          const nextBoard = boardList[nextIdx];
          const nextGivens = parseGridValues(nextBoard.givens);
          const firstEmpty = nextGivens.findIndex((v) => v === 0);

          soundEngine.playUnitClear(3);
          setRaceBanner(`Board ${currentBoardIdx + 1}/${totalBoards} Cleared! Next board ready.`);
          window.setTimeout(() => setRaceBanner(''), 2600);

          setCurrentBoardIdx(nextIdx);
          setGrid(nextGivens);
          setNotes(createEmptyNotes());
          setUndoStack([]);
          setSelectedIndex(firstEmpty !== -1 ? firstEmpty : 40);
          setUnitPulse(null);

          pushSyncNow({
            currentBoardIdx: nextIdx,
            filledCount: countFilledCells(nextGivens),
            heartsLeft: Math.max(0, maxHearts - strikes),
            maxStreak: nextMax,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: false,
          });
        } else {
          const finishMs = Math.max(100, Date.now() - matchStartMsRef.current);
          setPlayerOutcome('finished');
          setMyFinishTimeMs(finishMs);
          setElapsedSeconds(Math.floor(finishMs / 1000));
          soundEngine.playVictory();
          pushSyncNow({
            currentBoardIdx,
            filledCount: 81,
            heartsLeft: Math.max(1, maxHearts - strikes),
            maxStreak: nextMax,
            finishTimeMs: finishMs,
            isFinished: true,
            isEliminated: false,
          });
        }
      } else if (completed.count > 0) {
        soundEngine.playUnitClear(completed.count);
      } else {
        soundEngine.playValidPlace(nextStreak);
      }
    },
    [
      grid,
      notes,
      streak,
      maxStreak,
      solutionArray,
      isSabotage,
      consumeStepSabotage,
      isBoardSequence,
      currentBoardIdx,
      totalBoards,
      boardList,
      maxHearts,
      strikes,
      pushSyncNow,
    ]
  );

  const handleInputDigit = useCallback(
    (digit) => {
      if (!isPlayable) return;
      if (digit < 1 || digit > 9) return;
      if (givensMask[selectedIndex] || grid[selectedIndex] !== 0) return;

      if (notesMode && !isMirrorLocked) {
        // Pencil notes do NOT decrement Step-Based Sabotages
        const cur = notes[selectedIndex] || [];
        const exists = cur.includes(digit);
        const updated = exists
          ? cur.filter((d) => d !== digit)
          : [...cur, digit].sort((a, b) => a - b);
        const nextNotes = cloneNotes(notes);
        nextNotes[selectedIndex] = updated;
        setUndoStack((prev) => [
          ...prev.slice(-(MAX_UNDO - 1)),
          { grid: grid.slice(), notes: cloneNotes(notes) },
        ]);
        setNotes(nextNotes);
        soundEngine.playNoteToggle(!exists);
        return;
      }

      const isCorrect = solutionArray[selectedIndex] === digit;
      if (!isCorrect) {
        // Incorrect Pen entry ALSO counts toward Step-Based Sabotage expiry!
        if (isSabotage) {
          consumeStepSabotage();
        }
        const seq = seqRef.current++;
        setStreak(0);
        setMistakeFlash({ index: selectedIndex, digit, seq });
        setBoardShakeSeq(seq);

        const nextStrikes = strikes + 1;
        setStrikes(nextStrikes);
        const nextHearts = Math.max(0, maxHearts - nextStrikes);

        if (nextHearts <= 0) {
          setPlayerOutcome('eliminated');
          soundEngine.playGameOver();
          pushSyncNow({
            currentBoardIdx,
            filledCount: countFilledCells(grid),
            heartsLeft: 0,
            maxStreak,
            finishTimeMs: null,
            isFinished: false,
            isEliminated: true,
          });
        } else {
          soundEngine.playMistake();
        }
        return;
      }

      commitValidPlacement(selectedIndex, digit, true);
    },
    [
      isPlayable,
      givensMask,
      selectedIndex,
      grid,
      notesMode,
      isMirrorLocked,
      notes,
      solutionArray,
      isSabotage,
      consumeStepSabotage,
      strikes,
      maxHearts,
      currentBoardIdx,
      maxStreak,
      pushSyncNow,
      commitValidPlacement,
    ]
  );

  const handleErase = useCallback(() => {
    if (!isPlayable || isMirrorLocked) return;
    if (givensMask[selectedIndex]) return;
    const hasVal = grid[selectedIndex] !== 0;
    const hasNote = notes[selectedIndex].length > 0;
    if (!hasVal && !hasNote) return;

    const nextGrid = grid.slice();
    const nextNotes = cloneNotes(notes);
    nextGrid[selectedIndex] = 0;
    nextNotes[selectedIndex] = [];

    setUndoStack((prev) => [
      ...prev.slice(-(MAX_UNDO - 1)),
      { grid: grid.slice(), notes: cloneNotes(notes) },
    ]);
    setGrid(nextGrid);
    setNotes(nextNotes);
    if (hasVal) setStreak(0);
    soundEngine.playErase();
  }, [isPlayable, isMirrorLocked, givensMask, selectedIndex, grid, notes]);

  const handleUndo = useCallback(() => {
    if (!isPlayable || isMirrorLocked || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((s) => s.slice(0, -1));
    setStreak(0);
    setMistakeFlash(null);
    soundEngine.playUndo();
  }, [isPlayable, isMirrorLocked, undoStack]);

  const handleToggleNotes = useCallback(() => {
    if (isMirrorLocked) return;
    setNotesMode((m) => !m);
    soundEngine.playClick();
  }, [isMirrorLocked]);

  // Activate a Power-Up from Backpack slot 0 or 1
  const handleActivatePowerUp = useCallback(
    async (slotIdx) => {
      if (!isSabotage || !isPlayable || pilferBusy) return;
      const pid = backpack[slotIdx];
      if (!pid) return;
      const def = POWERUP_MAP[pid];
      if (!def) return;

      const actId = `p${playerSlot}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const removeSlot = () => {
        const nextPack = backpack.slice();
        nextPack.splice(slotIdx, 1);
        setBackpack(nextPack);
        return nextPack;
      };

      // 1. Category A & B: 7 Offensive Sabotages
      if (isOffensiveSabotage(pid)) {
        const nextPack = removeSlot();
        soundEngine.playValidPlace(5);
        showToast(`Cast ${def.name} on ${opponent?.playerName || 'Opponent'}!`);
        await pushSyncNow(
          null,
          {
            kind: 'cast_sabotage',
            id: actId,
            type: pid,
            category: def.category,
            durationSec: def.durationSec || 30,
            stepsRequired: def.stepsRequired || 0,
          },
          { ...latestSabotageSyncRef.current, backpack: nextPack }
        );
        return;
      }

      // 2. Category C: 6 Self & Tactical Power-Ups
      if (pid === 'insight_reveal') {
        let targetIdx =
          selectedIndex >= 0 && !givensMask[selectedIndex] && grid[selectedIndex] === 0
            ? selectedIndex
            : -1;
        if (targetIdx === -1) {
          const empties = [];
          for (let i = 0; i < 81; i++) {
            if (!givensMask[i] && grid[i] === 0) empties.push(i);
          }
          if (empties.length === 0) return;
          targetIdx = empties[Math.floor(Math.random() * empties.length)];
        }
        const digit = solutionArray[targetIdx];
        if (!digit) return;
        removeSlot();
        setSelectedIndex(targetIdx);
        commitValidPlacement(targetIdx, digit, false);
        showToast(`Insight Reveal filled ${digit}!`);
        return;
      }

      if (pid === 'candidate_scan') {
        const scannedNotes = computeBoardCandidates(grid);
        setUndoStack((prev) => [
          ...prev.slice(-(MAX_UNDO - 1)),
          { grid: grid.slice(), notes: cloneNotes(notes) },
        ]);
        setNotes(scannedNotes);
        removeSlot();
        soundEngine.playUnitClear(2);
        showToast('Candidate Scan populated all valid notes!');
        return;
      }

      if (pid === 'aegis_shield') {
        const nextPack = removeSlot();
        const untilMs = Date.now() + AEGIS_IMMUNITY_SECONDS * 1000;
        setActiveSabotage(null);
        setShieldUntilMs((prev) => Math.max(prev, untilMs));
        soundEngine.playUnitClear(2);
        showToast(`Aegis Shield: Cleansed + ${AEGIS_IMMUNITY_SECONDS}s Immunity!`);
        await pushSyncNow(null, null, {
          ...latestSabotageSyncRef.current,
          backpack: nextPack,
          activeSabotage: null,
          shieldUntilTs: Math.floor(untilMs / 1000),
        });
        return;
      }

      if (pid === 'heart_mend') {
        if (strikes <= 0) {
          soundEngine.playMistake();
          showToast('Already at full 5/5 Hearts!');
          return;
        }
        const nextStrikes = Math.max(0, strikes - 1);
        const nextHearts = Math.min(maxHearts, maxHearts - nextStrikes);
        setStrikes(nextStrikes);
        const nextPack = removeSlot();
        soundEngine.playValidPlace(4);
        showToast(`Heart Mend restored +1 Heart (${nextHearts}/${maxHearts})!`);
        await pushSyncNow(
          { ...latestProgressRef.current, heartsLeft: nextHearts },
          null,
          { ...latestSabotageSyncRef.current, backpack: nextPack }
        );
        return;
      }

      if (pid === 'chrono_freeze') {
        const nextPack = removeSlot();
        // One-time current cycle: advance own drop timer by 20s (clamped at 00:00)
        setDropRemainingMs((prev) => {
          const next = Math.max(0, prev - CHRONO_FREEZE_SECONDS * 1000);
          if (next === 0) setDropReady(true);
          return next;
        });
        soundEngine.playValidPlace(4);
        showToast('Chrono Freeze: Your drop -20s, Opponent frozen 20s!');
        await pushSyncNow(
          null,
          { kind: 'cast_chrono_freeze', id: actId, freezeSec: CHRONO_FREEZE_SECONDS },
          { ...latestSabotageSyncRef.current, backpack: nextPack }
        );
        return;
      }

      if (pid === 'backpack_pilfer') {
        setPilferBusy(true);
        try {
          const res = await pushSyncNow(null, { kind: 'cast_pilfer', id: actId });
          const pr = res?.pilferResult;
          if (!pr || !pr.success) {
            soundEngine.playMistake();
            showToast("Opponent's backpack is empty!");
            // Do NOT consume Backpack Pilfer when opponent's backpack is empty!
            return;
          }
          const stolen = pr.stolenType;
          setBackpack((prev) => {
            const next = prev.slice();
            if (next[slotIdx] === 'backpack_pilfer') {
              next[slotIdx] = stolen;
            } else {
              const idx = next.indexOf('backpack_pilfer');
              if (idx !== -1) next[idx] = stolen;
            }
            return next;
          });
          soundEngine.playUnitClear(2);
          showToast(`Pilfered ${POWERUP_MAP[stolen]?.name || stolen} from opponent!`);
        } finally {
          setPilferBusy(false);
        }
      }
    },
    [
      isSabotage,
      isPlayable,
      pilferBusy,
      backpack,
      playerSlot,
      opponent?.playerName,
      selectedIndex,
      givensMask,
      grid,
      solutionArray,
      notes,
      strikes,
      maxHearts,
      showToast,
      pushSyncNow,
      commitValidPlacement,
    ]
  );

  // Keyboard support (remaps physical keys 1–9 during Numpad Scramble, locks N/Z/Erase during Mirror Lock)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isPlayable || showCodex) return;
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const keyNum = Number(e.key);
        const mappedDigit =
          Array.isArray(scrambledDigitOrder) && scrambledDigitOrder.length === 9
            ? scrambledDigitOrder[keyNum - 1]
            : keyNum;
        handleInputDigit(mappedDigit);
        return;
      }
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((idx) => toIndex((getRow(idx) + 8) % 9, getCol(idx)));
          soundEngine.playClick();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((idx) => toIndex((getRow(idx) + 1) % 9, getCol(idx)));
          soundEngine.playClick();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setSelectedIndex((idx) => toIndex(getRow(idx), (getCol(idx) + 8) % 9));
          soundEngine.playClick();
          break;
        case 'ArrowRight':
          e.preventDefault();
          setSelectedIndex((idx) => toIndex(getRow(idx), (getCol(idx) + 1) % 9));
          soundEngine.playClick();
          break;
        case 'Backspace':
        case 'Delete':
        case '0':
          e.preventDefault();
          handleErase();
          break;
        case 'n':
        case 'N':
          e.preventDefault();
          handleToggleNotes();
          break;
        case 'z':
        case 'Z':
          e.preventDefault();
          handleUndo();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlayable, showCodex, scrambledDigitOrder, handleInputDigit, handleErase, handleToggleNotes, handleUndo]);

  const remainingCounts = useMemo(() => getRemainingDigitCounts(grid), [grid]);
  const myFilled = useMemo(() => countFilledCells(grid), [grid]);
  const myPercent = Math.round((myFilled / 81) * 100);
  const oppFilled = opponent?.filledCount ?? 0;
  const oppPercent = Math.round((oppFilled / 81) * 100);
  const myHearts = Math.max(0, maxHearts - strikes);
  const oppHearts = opponent?.heartsLeft ?? maxHearts;

  const didIWin = matchFinished && room.winnerSlot === playerSlot;
  const isDraw = matchFinished && room.winnerSlot === 0;

  // Derived Sabotage visual props & live badges
  const activeSabotageSecLeft =
    activeSabotage?.category === 'time'
      ? Math.max(0, Math.ceil((activeSabotage.endsAtMs - nowMs) / 1000))
      : 0;
  const shieldSecLeft = Math.max(0, Math.ceil((shieldUntilMs - nowMs) / 1000));
  const dropSecLeft = Math.ceil(dropRemainingMs / 1000);
  const freezeSecLeft = Math.ceil(chronoFreezeMs / 1000);

  const sabotageFx = useMemo(() => {
    if (!isSabotage || !activeSabotage) return null;
    return {
      inkFogBoxes: activeSabotage.type === 'ink_fog' ? activeSabotage.fogBoxes : null,
      phantomCells: activeSabotage.type === 'phantom_mask' ? activeSabotage.phantomCells : null,
      ruleBlackout: activeSabotage.type === 'rule_blackout',
      earthquakeShake: activeSabotage.type === 'earthquake_shake',
      boardFlip: activeSabotage.type === 'board_flip',
    };
  }, [isSabotage, activeSabotage]);

  if (!activeBoard) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="game-card rounded-3xl p-6 text-center">
          <p className="text-sm font-bold text-[var(--ink-primary)]">
            Syncing match board...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onLeaveMatch}
              className="btn-soft-3d inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Leave</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-black tracking-tight text-[var(--ink-primary)] sm:text-base">
                  {activeBoard.title}
                </h1>
                <span className="font-tabular hidden rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)] sm:inline">
                  {room.roomCode}
                </span>
              </div>
              <div className="mt-0.5 hidden flex-wrap items-center gap-1 sm:flex">
                {activeTags.map((t) => (
                  <ModeTagBadge key={t} variantId={t} compact />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isSabotage && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowCodex(true);
                }}
                aria-label="Power-Up Codex Help"
                title="Power-Up Codex (?)"
                className="btn-soft-3d inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold text-[var(--accent-rose)]"
              >
                <IconHelp className="h-4 w-4" />
                <span className="hidden sm:inline">Power-Ups</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenRules(activeTags)}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span className="hidden sm:inline">Rules</span>
            </button>
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} className="!h-9 !w-9" />
            <button
              type="button"
              onClick={onOpenOptions}
              aria-label="Options"
              className="btn-soft-3d flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-secondary)]"
            >
              <IconSettings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-3.5 px-3 py-3 sm:px-6 sm:py-4">
        {/* Live 1v1 Opponent HUD Bar */}
        <section
          aria-label="Live Match HUD"
          className="mx-auto grid w-full max-w-[880px] grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          {/* My HUD Card */}
          <div className="game-card rounded-2xl border-[var(--accent-coral)]/50 px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded-md bg-[var(--accent-coral)] px-1.5 py-0.5 text-[10px] font-black text-white">
                  YOU
                </span>
                <span className="truncate text-xs font-black text-[var(--ink-primary)]">
                  {me?.playerName || 'You'}
                </span>
              </div>
              <div className="flex items-center gap-2 font-tabular text-xs font-extrabold">
                <span className="inline-flex items-center gap-0.5 text-[var(--accent-rose)]">
                  <IconHeart filled className="h-3.5 w-3.5" />
                  {myHearts}/{maxHearts}
                </span>
                <span className="text-[var(--accent-teal)]">×{maxStreak}</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--ink-secondary)]">
              <span className="font-tabular">
                {isBoardSequence
                  ? `Board ${Math.min(currentBoardIdx + 1, totalBoards)} / ${totalBoards} · ${myPercent}%`
                  : `Filled ${myFilled}/81`}
              </span>
              <span>
                {playerOutcome === 'finished'
                  ? 'Finished ✓'
                  : playerOutcome === 'eliminated'
                    ? 'Eliminated'
                    : 'Playing'}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-coral)] transition-all duration-300"
                style={{ width: `${myPercent}%` }}
              />
            </div>
          </div>

          {/* Opponent HUD Card */}
          <div className="game-card rounded-2xl border-[var(--accent-teal)]/50 px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded-md bg-[var(--accent-teal)] px-1.5 py-0.5 text-[10px] font-black text-white">
                  OPP
                </span>
                <span className="truncate text-xs font-black text-[var(--ink-primary)]">
                  {opponent?.playerName || 'Opponent'}
                </span>
              </div>
              <div className="flex items-center gap-2 font-tabular text-xs font-extrabold">
                {isSabotage && (
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-secondary)]">
                    Bag {opponent?.sabotageState?.backpack?.length ?? 0}/2
                  </span>
                )}
                <span className="inline-flex items-center gap-0.5 text-[var(--accent-rose)]">
                  <IconHeart filled className="h-3.5 w-3.5" />
                  {oppHearts}/{maxHearts}
                </span>
                <span className="text-[var(--accent-teal)]">×{opponent?.maxStreak ?? 0}</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--ink-secondary)]">
              <span className="font-tabular">
                {isBoardSequence
                  ? `Board ${Math.min((opponent?.currentBoardIdx ?? 0) + 1, totalBoards)} / ${totalBoards} · ${oppPercent}%`
                  : `Filled ${oppFilled}/81`}
              </span>
              <span
                className={
                  opponent?.isFinished
                    ? 'text-[var(--accent-teal)]'
                    : opponent?.isEliminated
                      ? 'text-[var(--accent-rose)]'
                      : ''
                }
              >
                {opponent?.isFinished
                  ? 'Finished ✓'
                  : opponent?.isEliminated
                    ? 'Eliminated'
                    : 'Live'}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-teal)] transition-all duration-300"
                style={{ width: `${oppPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* MODE 3: SABOTAGE — Compact Icon-Only 2-Slot Backpack + 90s Supply Drop + Active FX Status */}
        {isSabotage && (
          <section
            aria-label="Sabotage Backpack and Status"
            className="game-card mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5"
          >
            {/* Left: 2 Icon-Only Backpack Slots + 90s Drop Countdown + ? Codex Button */}
            <div className="flex items-center gap-2.5">
              {/* 2 Strictly Icon-Only Backpack Slots */}
              <div className="flex items-center gap-2" aria-label="2-Slot Power-Up Backpack">
                {[0, 1].map((slotIdx) => {
                  const pid = backpack[slotIdx] || null;
                  const def = pid ? POWERUP_MAP[pid] : null;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={!pid || !isPlayable || pilferBusy}
                      onClick={() => handleActivatePowerUp(slotIdx)}
                      title={def ? `${def.name} — Click to activate` : 'Empty Backpack Slot'}
                      aria-label={def ? `Activate ${def.name}` : `Empty backpack slot ${slotIdx + 1}`}
                      style={def ? { color: def.accent, borderColor: def.accent } : undefined}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all ${
                        def
                          ? 'btn-soft-3d border-2 hover:scale-105'
                          : 'border border-dashed border-[var(--border-card-lip)] bg-[var(--bg-subtle)]/70 text-[var(--ink-muted)] opacity-60'
                      }`}
                    >
                      {def ? (
                        <PowerUpIcon type={def.id} size={23} />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-[var(--border-card-lip)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 90-Second Random Supply Drop Countdown */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-tabular text-xs font-extrabold ${
                  freezeSecLeft > 0
                    ? 'border-[#388096] bg-[#388096]/15 text-[#388096]'
                    : dropReady
                      ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                }`}
                title="Random Power-Up drops every 90 seconds"
              >
                <IconClock className="h-3.5 w-3.5" />
                <span>
                  {freezeSecLeft > 0
                    ? `Frozen ${freezeSecLeft}s`
                    : dropReady
                      ? 'Drop Ready'
                      : formatDuration(dropSecLeft)}
                </span>
              </div>

              {/* Compact ? Power-Up Codex Help Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowCodex(true);
                }}
                aria-label="Open Power-Up Codex"
                title="Power-Up Codex (?)"
                className="btn-soft-3d flex h-9 w-9 items-center justify-center rounded-xl font-black text-[var(--accent-rose)]"
              >
                ?
              </button>
            </div>

            {/* Right: Live Active Sabotage Badge / Immunity Shield Badge */}
            <div className="flex flex-wrap items-center gap-2">
              {activeSabotage && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-rose)] px-3 py-1 font-tabular text-xs font-black text-white shadow-xs">
                  <PowerUpIcon type={activeSabotage.type} size={15} />
                  <span>
                    {POWERUP_MAP[activeSabotage.type]?.name} ·{' '}
                    {activeSabotage.category === 'time'
                      ? `${activeSabotageSecLeft}s Left`
                      : `${activeSabotage.stepsLeft} Pen Steps Left`}
                  </span>
                </div>
              )}

              {shieldSecLeft > 0 && (
                <div className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal)] px-3 py-1 font-tabular text-xs font-black text-white shadow-xs">
                  <IconShield className="h-3.5 w-3.5" />
                  <span>Shield {shieldSecLeft}s</span>
                </div>
              )}

              {!activeSabotage && shieldSecLeft === 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ink-muted)]">
                  <IconZap className="h-3.5 w-3.5" />
                  <span>No Active Sabotage</span>
                </span>
              )}
            </div>
          </section>
        )}

        {/* Contextual Live Banners */}
        {sabotageToast && (
          <div
            role="status"
            className="game-card animate-modal-enter mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-[var(--accent-coral)] px-4 py-2 text-xs font-extrabold text-[var(--accent-coral)]"
          >
            <IconZap className="h-4 w-4" />
            <span>{sabotageToast}</span>
          </div>
        )}

        {raceBanner && (
          <div className="game-card mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal)]">
            <IconSparkles className="h-4 w-4" />
            <span>{raceBanner}</span>
          </div>
        )}

        {!matchFinished && playerOutcome === 'finished' && (
          <div className="game-card mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-2 rounded-2xl border-[var(--accent-teal)] px-4 py-3 text-xs font-extrabold text-[var(--accent-teal)]">
            <div className="flex items-center gap-2">
              <IconCheck className="h-4 w-4" />
              <span>
                Board Complete in {formatMsTime(myFinishTimeMs)}! Waiting for{' '}
                {opponent?.playerName || 'opponent'} to finish to decide winner...
              </span>
            </div>
          </div>
        )}

        {!matchFinished && playerOutcome === 'eliminated' && (
          <div className="game-card mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-[var(--accent-rose)] px-4 py-3 text-xs font-extrabold text-[var(--accent-rose)]">
            <span>
              0 Hearts Remaining — Eliminated! Waiting for {opponent?.playerName || 'opponent'}&apos;s result...
            </span>
          </div>
        )}

        {matchFinished && !showResultModal && (
          <div className="game-card mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5">
            <span className="text-xs font-extrabold text-[var(--ink-primary)]">
              Match Finished — {didIWin ? 'Victory!' : isDraw ? 'Draw!' : 'Defeat'}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowResultModal(true)}
                className="btn-primary-3d rounded-xl px-3 py-1.5 text-xs font-extrabold"
              >
                View Result
              </button>
              <button
                type="button"
                onClick={onLeaveMatch}
                className="btn-soft-3d rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                Back to VS Hub
              </button>
            </div>
          </div>
        )}

        {/* Board + Shared Controller Pad */}
        <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,520px)_260px] md:justify-center md:gap-6 lg:grid-cols-[minmax(0,560px)_290px] lg:gap-8">
          <div className="w-full">
            <SudokuBoard
              values={grid}
              givens={givensMask}
              notes={notes}
              variants={activeBoard.variants}
              selectedIndex={selectedIndex}
              showCoords={options.showCoords}
              mistakeFlash={mistakeFlash}
              boardShakeSeq={boardShakeSeq}
              unitPulse={unitPulse}
              sabotageFx={sabotageFx}
              onSelectCell={handleSelectCell}
            />
          </div>

          <ControlPanel
            isEndless={false}
            maxHearts={maxHearts}
            statusPillText={
              isBoardSequence ? `Board ${currentBoardIdx + 1}/${totalBoards}` : 'Create & Play'
            }
            hideReset
            lockTools={isMirrorLocked}
            digitOrder={scrambledDigitOrder}
            elapsedSeconds={elapsedSeconds}
            strikes={strikes}
            streak={streak}
            notesMode={notesMode}
            canUndo={undoStack.length > 0}
            isPlaying={isPlayable}
            remainingCounts={remainingCounts}
            selectedValue={grid[selectedIndex]}
            onInputDigit={handleInputDigit}
            onToggleNotes={handleToggleNotes}
            onUndo={handleUndo}
            onErase={handleErase}
            onRequestReset={() => {}}
          />
        </div>
      </main>

      {/* Power-Up Codex Modal (?) */}
      <SabotageCodexModal isOpen={showCodex} onClose={() => setShowCodex(false)} />

      {/* Authoritative Match Result Modal */}
      {matchFinished && showResultModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-6 text-center">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
                didIWin
                  ? 'bg-[var(--accent-amber)]/20 text-[var(--accent-amber)]'
                  : isDraw
                    ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                    : 'bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]'
              }`}
            >
              <IconTrophy className="h-7 w-7" />
            </div>

            <div className="mt-3 text-xs font-extrabold uppercase tracking-widest text-[var(--ink-secondary)]">
              {isRace
                ? 'Race Duel Complete'
                : isSabotage
                  ? 'Sabotage Duel Complete'
                  : 'Create & Play Complete'}
            </div>
            <h2
              className={`mt-1 text-3xl font-black tracking-tight ${
                didIWin
                  ? 'text-[var(--accent-teal)]'
                  : isDraw
                    ? 'text-[var(--accent-amber)]'
                    : 'text-[var(--accent-rose)]'
              }`}
            >
              {didIWin ? 'VICTORY!' : isDraw ? 'DRAW!' : 'DEFEAT'}
            </h2>
            <p className="mt-1.5 text-xs font-bold text-[var(--ink-secondary)]">
              {formatWinReason(room.winReason)}
            </p>

            {/* Side-by-Side Comparison */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              {[
                { label: 'You', data: me, isWinner: room.winnerSlot === playerSlot },
                {
                  label: 'Opponent',
                  data: opponent,
                  isWinner:
                    room.winnerSlot !== null &&
                    room.winnerSlot !== 0 &&
                    room.winnerSlot !== playerSlot,
                },
              ].map(({ label, data, isWinner }) => (
                <div
                  key={label}
                  className={`rounded-2xl border p-3.5 ${
                    isWinner
                      ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]/10'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                      {label}
                    </span>
                    {isWinner && (
                      <span className="rounded-full bg-[var(--accent-teal)] px-2 py-0.5 text-[9px] font-black text-white">
                        WIN
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-sm font-black text-[var(--ink-primary)]">
                    {data?.playerName || label}
                  </div>
                  <div className="mt-2.5 space-y-1 font-tabular text-xs font-bold text-[var(--ink-secondary)]">
                    <div className="flex justify-between">
                      <span>Hearts</span>
                      <span className="text-[var(--accent-rose)]">
                        ♥ {data?.heartsLeft ?? 0}/{maxHearts}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Time</span>
                      <span className="text-[var(--ink-primary)]">
                        {formatMsTime(data?.finishTimeMs)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Max Streak</span>
                      <span className="text-[var(--accent-teal)]">×{data?.maxStreak ?? 0}</span>
                    </div>
                    {isBoardSequence && (
                      <div className="flex justify-between">
                        <span>Boards</span>
                        <span className="text-[var(--ink-primary)]">
                          {data?.isFinished
                            ? `${totalBoards}/${totalBoards}`
                            : `${Math.min((data?.currentBoardIdx ?? 0) + 1, totalBoards)}/${totalBoards}`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onLeaveMatch}
                className="btn-primary-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
              >
                Back to VS Hub
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="py-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                Inspect Board
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
