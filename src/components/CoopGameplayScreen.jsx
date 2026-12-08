import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { COOP_LEVEL_MAP } from '../data/coopLevels.js';
import {
  getRow,
  getCol,
  toIndex,
  getPeerIndices,
  getCompletedUnitsAt,
  getRemainingDigitCounts,
  isBoardSolved,
} from '../engine/sudokuEngine.js';
import {
  COOP_UNIT_BONUS_SECONDS,
  COOP_PEEKS_PER_PLAYER,
  COOP_TEAM_PEEKS_MAX,
  findNewlyCompletedUnits,
  calculateCoopStars,
} from '../engine/coopEngine.js';
import { VS_POLL_INTERVAL_MS } from '../engine/vsApiClient.js';
import { soundEngine } from '../engine/soundEngine.js';
import { parseGridValues, serializeGridValues, formatDuration } from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import { ControlPanel } from './ControlPanel.jsx';
import {
  ModeTagBadge,
  ThemeToggleButton,
  IconArrowLeft,
  IconHelp,
  IconSettings,
  IconClock,
  IconHeart,
  IconEye,
  IconStar,
  IconSparkles,
  IconCheck,
  IconClose,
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

/**
 * 2-Player CO-OP Gameplay Screen:
 *  - Separate 9×9 boards for P1 and P2 (Normal vs Mirror) with full variant clues shown on both boards
 *  - Shared Hearts Pool (5 / 7 / 10)
 *  - Shared Countdown Timer with +5s per completed Row/Col/Box & <60s warning
 *  - Peek Partner Board skill (2 uses per player = 4 team uses, live warning & 1-Move Auto-Cancel)
 *  - Solo-aligned 1★–3★ star rating (no score formulas displayed)
 */
export function CoopGameplayScreen({
  theme,
  onToggleTheme,
  client,
  session,
  coopProgress = {},
  options,
  onSessionUpdate,
  onLevelCleared,
  onLeaveMatch,
  onOpenRules,
  onOpenOptions,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const customMatchData = room.coopRoomState?.customMatch || null;
  const isCustomMatch = Boolean(customMatchData || room.config?.isCustom);
  const level =
    customMatchData || COOP_LEVEL_MAP[Number(room.config?.levelId) || 1] || COOP_LEVEL_MAP[1];
  const myBoardData = playerSlot === 1 ? level.p1 : level.p2;
  const partnerBoardData = playerSlot === 1 ? level.p2 : level.p1;

  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const partner = players.find((p) => p.playerSlot !== playerSlot) || null;
  const crs = room.coopRoomState || {
    matchStartedTs: Math.floor(Date.now() / 1000),
    sharedHearts: Number(room.config?.maxHearts) || 7,
    maxHearts: Number(room.config?.maxHearts) || 7,
    totalBonusSec: 0,
    remainingSec: level.timerSec,
    teamMoves: 0,
    activePeek: null,
  };

  const maxHearts = Number(room.config?.maxHearts) || crs.maxHearts || 7;
  const wasClearedBeforeRef = useRef(Boolean(coopProgress?.[level.id]?.cleared));

  const givensArray = useMemo(() => parseGridValues(myBoardData.givens), [myBoardData.givens]);
  const givensMask = useMemo(() => givensArray.map((v) => v !== 0), [givensArray]);
  const solutionArray = useMemo(() => parseGridValues(myBoardData.solution), [myBoardData.solution]);

  const partnerGivensMask = useMemo(
    () => parseGridValues(partnerBoardData.givens).map((v) => v !== 0),
    [partnerBoardData.givens]
  );
  const partnerLiveGrid = useMemo(() => {
    const raw = partner?.coopState?.grid;
    return raw && raw.length === 81
      ? parseGridValues(raw)
      : parseGridValues(partnerBoardData.givens);
  }, [partner?.coopState?.grid, partnerBoardData.givens]);
  const emptyPartnerNotes = useMemo(() => createEmptyNotes(), []);

  // Local board state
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

  // Co-Op per-player monotonic tracking
  const [myStrikesMade, setMyStrikesMade] = useState(0);
  const [myBonusSec, setMyBonusSec] = useState(0);
  const [myMoveCounter, setMyMoveCounter] = useState(0);
  const [myFinished, setMyFinished] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bonusToast, setBonusToast] = useState('');
  const [peekToast, setPeekToast] = useState('');
  const [showResultModal, setShowResultModal] = useState(true);

  const claimedUnitsRef = useRef(new Set());
  const seqRef = useRef(1);
  const matchFinished = room.status === 'finished';

  // Local smooth 1s countdown display synced against server/bot authoritative remainingSec
  const [displayRemainingSec, setDisplayRemainingSec] = useState(() => crs.remainingSec ?? level.timerSec);
  const lastTotalBonusRef = useRef(crs.totalBonusSec || 0);
  const wasPeekingRef = useRef(false);
  const lastUrgentBeepSecRef = useRef(61);

  useEffect(() => {
    if (crs.remainingSec != null) {
      setDisplayRemainingSec(crs.remainingSec);
    }
    if ((crs.totalBonusSec || 0) > lastTotalBonusRef.current) {
      const diff = (crs.totalBonusSec || 0) - lastTotalBonusRef.current;
      lastTotalBonusRef.current = crs.totalBonusSec || 0;
      setBonusToast(`+${diff}s Unit Clear Bonus!`);
      window.setTimeout(() => setBonusToast(''), 2200);
    }
  }, [crs.remainingSec, crs.totalBonusSec]);

  useEffect(() => {
    if (matchFinished) return undefined;
    const id = window.setInterval(() => {
      setDisplayRemainingSec((prev) => {
        const next = Math.max(0, prev - 1);
        if (next <= 15 && next > 0 && next !== lastUrgentBeepSecRef.current) {
          lastUrgentBeepSecRef.current = next;
          soundEngine.playClick();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [matchFinished]);

  // Derived shared hearts (combines server/partner strikes + latest local strikes seamlessly)
  const partnerStrikesMade = partner?.coopState?.strikesMade || 0;
  const sharedHearts = Math.max(0, maxHearts - myStrikesMade - partnerStrikesMade);
  const totalTeamStrikes = Math.min(maxHearts, myStrikesMade + partnerStrikesMade);

  // Active Peek state
  const activePeek = crs.activePeek || null;
  const amIPeeking = Boolean(activePeek && activePeek.viewerSlot === playerSlot && !matchFinished);
  const isPartnerPeekingMe = Boolean(activePeek && activePeek.targetSlot === playerSlot && !matchFinished);
  const myPeeksLeft = me?.coopState?.peeksLeft ?? COOP_PEEKS_PER_PLAYER;
  const teamPeeksLeft = (me?.coopState?.peeksLeft ?? COOP_PEEKS_PER_PLAYER) + (partner?.coopState?.peeksLeft ?? COOP_PEEKS_PER_PLAYER);

  // Notify when Peek auto-closes due to a move
  useEffect(() => {
    if (wasPeekingRef.current && !amIPeeking && !matchFinished) {
      setPeekToast('Peek closed — a board move was made!');
      window.setTimeout(() => setPeekToast(''), 2400);
    }
    wasPeekingRef.current = amIPeeking;
  }, [amIPeeking, matchFinished]);

  // Latest sync payload ref
  const latestSyncRef = useRef({
    progress: { filledCount: givensArray.filter((v) => v !== 0).length, isFinished: false },
    coopSync: {
      grid: myBoardData.givens,
      bonusSec: 0,
      moveCounter: 0,
      strikesMade: 0,
    },
  });

  useEffect(() => {
    latestSyncRef.current = {
      progress: {
        filledCount: grid.filter((v) => v !== 0).length,
        isFinished: myFinished,
      },
      coopSync: {
        grid: serializeGridValues(grid),
        bonusSec: myBonusSec,
        moveCounter: myMoveCounter,
        strikesMade: myStrikesMade,
      },
    };
  }, [grid, myFinished, myBonusSec, myMoveCounter, myStrikesMade]);

  const pushSyncNow = useCallback(
    async (overrides = null, coopAction = null) => {
      try {
        const payload = overrides || latestSyncRef.current;
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          progress: payload.progress,
          coopSync: payload.coopSync,
          coopAction: coopAction || undefined,
        });
        if (res?.ok) {
          onSessionUpdate(res);
        }
        return res;
      } catch {
        return null;
      }
    },
    [client, room.roomCode, playerToken, onSessionUpdate]
  );

  // Live 1.5s polling
  useEffect(() => {
    if (matchFinished) return undefined;
    let active = true;
    const poll = async () => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          progress: latestSyncRef.current.progress,
          coopSync: latestSyncRef.current.coopSync,
        });
        if (active && res?.ok) {
          onSessionUpdate(res);
        }
      } catch {
        // Retry next tick
      }
    };
    const timer = window.setInterval(poll, VS_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [matchFinished, client, room.roomCode, playerToken, onSessionUpdate]);

  // Percentage-based 1★–3★ Star Rating matching Solo Mode thresholds (no score displayed)
  const levelCleared =
    matchFinished && (room.winReason === 'bomb_defused' || room.winReason === 'level_cleared');

  const finalRemainingSec = crs.remainingSec ?? displayRemainingSec;
  const finalRemainingHearts = crs.sharedHearts ?? sharedHearts;
  const finalElapsedSec = Math.max(
    1,
    level.timerSec + (crs.totalBonusSec ?? myBonusSec) - finalRemainingSec
  );

  const earnedStars = useMemo(() => {
    if (!levelCleared) return 0;
    return calculateCoopStars({
      maxHearts,
      remainingHearts: finalRemainingHearts,
      remainingSeconds: finalRemainingSec,
      timerSec: level.timerSec,
    });
  }, [levelCleared, maxHearts, finalRemainingHearts, finalRemainingSec, level.timerSec]);

  const savedVictoryRef = useRef(false);
  useEffect(() => {
    if (matchFinished && !savedVictoryRef.current) {
      savedVictoryRef.current = true;
      setShowResultModal(true);
      if (levelCleared) {
        soundEngine.playVictory();
        if (onLevelCleared && !isCustomMatch && level.id > 0) {
          onLevelCleared(level.id, {
            stars: earnedStars,
            timeRemainingSec: finalRemainingSec,
            maxHearts,
          });
        }
      } else {
        soundEngine.playGameOver();
      }
    }
  }, [
    matchFinished,
    levelCleared,
    isCustomMatch,
    onLevelCleared,
    level.id,
    earnedStars,
    finalRemainingSec,
    maxHearts,
  ]);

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

  const isPlayable = !matchFinished && !myFinished && sharedHearts > 0 && displayRemainingSec > 0;

  const handleSelectCell = useCallback((idx) => {
    setSelectedIndex((prev) => {
      if (prev !== idx) soundEngine.playClick();
      return idx;
    });
  }, []);

  const handleInputDigit = useCallback(
    (digit) => {
      if (!isPlayable) return;
      if (digit < 1 || digit > 9) return;
      if (givensMask[selectedIndex] || grid[selectedIndex] !== 0) return;

      if (notesMode) {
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

      // Every digit entry increments moveCounter (+1) -> triggers 1-Move Auto-Cancel on any active Peek!
      const nextMoveCounter = myMoveCounter + 1;
      setMyMoveCounter(nextMoveCounter);

      const isCorrect = solutionArray[selectedIndex] === digit;
      if (!isCorrect) {
        const seq = seqRef.current++;
        const nextStrikes = myStrikesMade + 1;
        setStreak(0);
        setMyStrikesMade(nextStrikes);
        setMistakeFlash({ index: selectedIndex, digit, seq });
        setBoardShakeSeq(seq);
        soundEngine.playMistake();

        pushSyncNow({
          progress: { filledCount: grid.filter((v) => v !== 0).length, isFinished: false },
          coopSync: {
            grid: serializeGridValues(grid),
            bonusSec: myBonusSec,
            moveCounter: nextMoveCounter,
            strikesMade: nextStrikes,
          },
        });
        return;
      }

      const nextGrid = grid.slice();
      nextGrid[selectedIndex] = digit;
      const nextNotes = cloneNotes(notes);
      nextNotes[selectedIndex] = [];
      for (const peer of getPeerIndices(selectedIndex)) {
        if (nextNotes[peer].includes(digit)) {
          nextNotes[peer] = nextNotes[peer].filter((d) => d !== digit);
        }
      }

      const completed = getCompletedUnitsAt(nextGrid, selectedIndex);
      const newlyClaimed = findNewlyCompletedUnits(nextGrid, solutionArray, selectedIndex, claimedUnitsRef.current);
      let nextBonus = myBonusSec;
      if (newlyClaimed.length > 0) {
        newlyClaimed.forEach((k) => claimedUnitsRef.current.add(k));
        const added = newlyClaimed.length * COOP_UNIT_BONUS_SECONDS;
        nextBonus += added;
        setMyBonusSec(nextBonus);
        setDisplayRemainingSec((prev) => prev + added);
        setBonusToast(`+${added}s Unit Clear Bonus!`);
        window.setTimeout(() => setBonusToast(''), 2200);
      }

      const solved = isBoardSolved(nextGrid, solutionArray);
      const seq = seqRef.current++;

      setUndoStack((prev) => [
        ...prev.slice(-(MAX_UNDO - 1)),
        { grid: grid.slice(), notes: cloneNotes(notes) },
      ]);
      setGrid(nextGrid);
      setNotes(nextNotes);
      setStreak((s) => s + 1);
      setMistakeFlash(null);

      if (completed.count > 0) {
        setUnitPulse({ seq, waveMap: completed.waveMap, labels: completed.completedTypes });
      }
      if (solved) {
        setMyFinished(true);
        soundEngine.playUnitClear(3);
      } else if (completed.count > 0) {
        soundEngine.playUnitClear(completed.count);
      } else {
        soundEngine.playValidPlace(streak + 1);
      }

      pushSyncNow({
        progress: { filledCount: nextGrid.filter((v) => v !== 0).length, isFinished: solved },
        coopSync: {
          grid: serializeGridValues(nextGrid),
          bonusSec: nextBonus,
          moveCounter: nextMoveCounter,
          strikesMade: myStrikesMade,
        },
      });
    },
    [
      isPlayable,
      givensMask,
      selectedIndex,
      grid,
      notesMode,
      notes,
      myMoveCounter,
      solutionArray,
      myStrikesMade,
      myBonusSec,
      streak,
      pushSyncNow,
    ]
  );

  const handleErase = useCallback(() => {
    if (!isPlayable) return;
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
    soundEngine.playErase();

    if (hasVal) {
      setStreak(0);
      const nextMoveCounter = myMoveCounter + 1;
      setMyMoveCounter(nextMoveCounter);
      pushSyncNow({
        progress: { filledCount: nextGrid.filter((v) => v !== 0).length, isFinished: false },
        coopSync: {
          grid: serializeGridValues(nextGrid),
          bonusSec: myBonusSec,
          moveCounter: nextMoveCounter,
          strikesMade: myStrikesMade,
        },
      });
    }
  }, [isPlayable, givensMask, selectedIndex, grid, notes, myMoveCounter, myBonusSec, myStrikesMade, pushSyncNow]);

  const handleUndo = useCallback(() => {
    if (!isPlayable || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const gridChanged = prev.grid.some((v, idx) => v !== grid[idx]);
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((s) => s.slice(0, -1));
    setStreak(0);
    setMistakeFlash(null);
    soundEngine.playUndo();

    if (gridChanged) {
      const nextMoveCounter = myMoveCounter + 1;
      setMyMoveCounter(nextMoveCounter);
      pushSyncNow({
        progress: { filledCount: prev.grid.filter((v) => v !== 0).length, isFinished: false },
        coopSync: {
          grid: serializeGridValues(prev.grid),
          bonusSec: myBonusSec,
          moveCounter: nextMoveCounter,
          strikesMade: myStrikesMade,
        },
      });
    }
  }, [isPlayable, undoStack, grid, myMoveCounter, myBonusSec, myStrikesMade, pushSyncNow]);

  const handleToggleNotes = useCallback(() => {
    setNotesMode((m) => !m);
    soundEngine.playClick();
  }, []);

  const handleStartPeek = useCallback(async () => {
    if (matchFinished || amIPeeking || myPeeksLeft <= 0) return;
    soundEngine.playClick();
    await pushSyncNow(null, {
      kind: 'start_peek',
      id: `peek-${playerSlot}-${Date.now()}`,
    });
  }, [matchFinished, amIPeeking, myPeeksLeft, playerSlot, pushSyncNow]);

  const handleClosePeek = useCallback(async () => {
    soundEngine.playClick();
    await pushSyncNow(null, { kind: 'close_peek' });
  }, [pushSyncNow]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isPlayable) return;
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
        handleInputDigit(Number(e.key));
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
  }, [isPlayable, handleInputDigit, handleErase, handleToggleNotes, handleUndo]);

  const remainingCounts = useMemo(() => getRemainingDigitCounts(grid), [grid]);
  const myFilled = useMemo(() => grid.filter((v) => v !== 0).length, [grid]);
  const partnerFilled = partner?.filledCount ?? partnerLiveGrid.filter((v) => v !== 0).length;
  const isTimerCritical = displayRemainingSec <= 60 && !matchFinished;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Bar */}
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
                  {isCustomMatch
                    ? `Custom CO-OP · ${level.title}`
                    : `Lv ${String(level.id).padStart(2, '0')} · ${level.title}`}
                </h1>
                <span
                  className={`hidden rounded-full px-2 py-0.5 text-[10px] font-black uppercase sm:inline ${
                    level.boardType === 'mirror'
                      ? 'bg-gradient-to-r from-[#0891b2] to-[#c026d3] text-white'
                      : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
                  }`}
                >
                  {level.boardType}
                </span>
              </div>
              <div className="mt-0.5 hidden flex-wrap items-center gap-1 sm:flex">
                {level.variants.map((t) => (
                  <ModeTagBadge key={t} variantId={t} compact />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onOpenRules(level.variants)}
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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-3 px-3 py-3 sm:px-6 sm:py-4">
        {/* Shared Countdown Timer + Team Progress + Peek Button */}
        <section
          aria-label="CO-OP Team Status"
          className="game-card mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
        >
          {/* Countdown Timer */}
          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 font-tabular text-base font-black ${
                isTimerCritical
                  ? 'animate-pulse border-[var(--accent-rose)] bg-[var(--accent-rose)] text-white'
                  : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
              }`}
            >
              <IconClock className="h-4 w-4" />
              <span>{formatDuration(displayRemainingSec)}</span>
            </div>
            <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
              <div className="font-tabular text-[var(--accent-teal)]">
                +{crs.totalBonusSec ?? myBonusSec}s Bonus
              </div>
              <div className="font-tabular">
                ♥ {sharedHearts}/{maxHearts}
              </div>
            </div>
          </div>

          {/* Team Progress Badges (P1 vs P2 Separate Boards) */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1.5 font-tabular text-[var(--ink-primary)]">
              You (P{playerSlot}): {myFilled}/81 {myFinished ? '✓' : ''}
            </span>
            <span className="rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1.5 font-tabular text-[var(--ink-secondary)]">
              {partner?.playerName || 'Partner'} (P{playerSlot === 1 ? 2 : 1}): {partnerFilled}/81{' '}
              {partner?.isFinished ? '✓' : ''}
            </span>
          </div>

          {/* Peek Partner Board Skill Button */}
          <button
            type="button"
            disabled={matchFinished || amIPeeking || myPeeksLeft <= 0}
            onClick={handleStartPeek}
            title={`Peek partner's live 9×9 board (${myPeeksLeft}/2 personal, ${teamPeeksLeft}/${COOP_TEAM_PEEKS_MAX} team)`}
            className="btn-teal-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <IconEye className="h-4 w-4" />
            <span>Peek Partner</span>
            <span className="font-tabular rounded-full bg-black/20 px-1.5 py-0.5 text-[10px]">
              {myPeeksLeft}/2
            </span>
          </button>
        </section>

        {/* Partner Peeking Warning Banner (shown to Player B while Player A is viewing B's board) */}
        {isPartnerPeekingMe && (
          <div
            role="alert"
            className="game-card animate-modal-enter mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 px-4 py-2.5 text-center text-xs font-black text-[var(--ink-primary)]"
          >
            <span>
              ⚠️ Partner is viewing your board! Making a move will close their view.
            </span>
          </div>
        )}

        {/* Contextual Toasts */}
        {(bonusToast || peekToast) && (
          <div
            role="status"
            className="game-card animate-modal-enter mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal)]"
          >
            <IconSparkles className="h-4 w-4" />
            <span>{bonusToast || peekToast}</span>
          </div>
        )}

        {!matchFinished && myFinished && (
          <div className="game-card mx-auto flex w-full max-w-[880px] items-center justify-center gap-2 rounded-2xl border-[var(--accent-teal)] px-4 py-2.5 text-xs font-extrabold text-[var(--accent-teal)]">
            <IconCheck className="h-4 w-4" />
            <span>
              Your board is solved! Waiting for {partner?.playerName || 'your partner'} to finish their board...
            </span>
          </div>
        )}

        {/* Separate Player Board + Shared Hearts Control Pad */}
        <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,520px)_260px] md:justify-center md:gap-6 lg:grid-cols-[minmax(0,560px)_290px] lg:gap-8">
          <div className="w-full">
            <SudokuBoard
              values={grid}
              givens={givensMask}
              notes={notes}
              variants={myBoardData.variants}
              crossClues={myBoardData.crossClues}
              selectedIndex={selectedIndex}
              showCoords={options.showCoords}
              mistakeFlash={mistakeFlash}
              boardShakeSeq={boardShakeSeq}
              unitPulse={unitPulse}
              onSelectCell={handleSelectCell}
            />
          </div>

          <ControlPanel
            isEndless={false}
            maxHearts={maxHearts}
            statusPillText={`Team ♥ ${sharedHearts}/${maxHearts}`}
            hideReset
            elapsedSeconds={displayRemainingSec}
            strikes={totalTeamStrikes}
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

      {/* LIVE PEEK PARTNER BOARD OVERLAY (Auto-cancels after 1 move by either player) */}
      {amIPeeking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Peek Partner Board"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-4"
        >
          <div className="game-card animate-modal-enter flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto rounded-3xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0891b2] to-[#c026d3] px-2.5 py-0.5 text-[10px] font-black text-white">
                    <IconEye className="h-3 w-3" />
                    LIVE PEEK
                  </span>
                  <span className="font-tabular text-xs font-extrabold text-[var(--ink-secondary)]">
                    {partnerFilled}/81 Filled
                  </span>
                </div>
                <h2 className="mt-1 text-base font-black text-[var(--ink-primary)]">
                  {partner?.playerName || 'Partner'}&apos;s Board (P{playerSlot === 1 ? 2 : 1})
                </h2>
                <p className="text-[11px] font-semibold text-[var(--accent-amber)]">
                  Auto-closes immediately when either player makes 1 board move.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClosePeek}
                aria-label="Close Peek"
                className="btn-soft-3d rounded-xl p-2 text-[var(--ink-secondary)]"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3">
              <SudokuBoard
                values={partnerLiveGrid}
                givens={partnerGivensMask}
                notes={emptyPartnerNotes}
                variants={partnerBoardData.variants}
                crossClues={partnerBoardData.crossClues}
                selectedIndex={-1}
                showCoords={options.showCoords}
                mistakeFlash={null}
                boardShakeSeq={0}
                unitPulse={null}
                onSelectCell={() => {}}
              />
            </div>

            <button
              type="button"
              onClick={handleClosePeek}
              className="btn-primary-3d mt-4 w-full rounded-2xl py-2.5 text-xs font-extrabold"
            >
              Close Peek &amp; Return to Your Board
            </button>
          </div>
        </div>
      )}

      {/* CO-OP TEAM RESULT MODAL (Stars, Remaining Hearts & Time — No Score Formulas) */}
      {matchFinished && showResultModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-6 text-center">
            {levelCleared ? (
              <>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3].map((n) => {
                    const earned = n <= earnedStars;
                    return (
                      <IconStar
                        key={n}
                        filled={earned}
                        className={`animate-star-bounce ${
                          n === 2 ? 'h-11 w-11 -translate-y-1.5' : 'h-9 w-9'
                        } ${
                          earned ? 'text-[var(--accent-amber)]' : 'text-[var(--border-card-lip)]'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="mt-2 text-xs font-extrabold uppercase tracking-widest text-[var(--accent-teal)]">
                  {isCustomMatch
                    ? 'Custom CO-OP Clear'
                    : `CO-OP Clear · Lv ${String(level.id).padStart(2, '0')}`}
                </div>
                <h2 className="mt-1 text-3xl font-black tracking-tight text-[var(--ink-primary)]">
                  LEVEL CLEARED!
                </h2>
                {!isCustomMatch && !wasClearedBeforeRef.current && level.id < 20 && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-teal)]/15 px-3 py-1 text-xs font-black text-[var(--accent-teal)]">
                    <IconSparkles className="h-3.5 w-3.5" />
                    <span>Level {String(level.id + 1).padStart(2, '0')} Unlocked!</span>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3">
                    <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
                      Completion Time
                    </div>
                    <div className="font-tabular mt-1 inline-flex items-center gap-1 text-lg font-black text-[var(--ink-primary)]">
                      <IconClock className="h-4 w-4 text-[var(--accent-teal)]" />
                      {formatDuration(finalElapsedSec)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3">
                    <div className="text-[11px] font-bold text-[var(--ink-secondary)]">
                      Hearts Left
                    </div>
                    <div className="font-tabular mt-1 inline-flex items-center gap-1 text-lg font-black text-[var(--ink-primary)]">
                      <IconHeart filled className="h-4 w-4 text-[var(--accent-rose)]" />
                      {finalRemainingHearts}/{maxHearts}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]">
                  {room.winReason === 'hearts_depleted' ? (
                    <IconHeart filled className="h-7 w-7" />
                  ) : (
                    <IconClock className="h-7 w-7" />
                  )}
                </div>
                <div className="mt-3 text-xs font-extrabold uppercase tracking-widest text-[var(--accent-rose)]">
                  {isCustomMatch
                    ? 'Custom CO-OP Ended'
                    : `CO-OP Run Ended · Lv ${String(level.id).padStart(2, '0')}`}
                </div>
                <h2 className="mt-1 text-3xl font-black tracking-tight text-[var(--accent-rose)]">
                  {room.winReason === 'hearts_depleted' ? 'OUT OF HEARTS' : 'TIME EXPIRED'}
                </h2>
                <p className="mt-2 text-xs font-bold text-[var(--ink-secondary)]">
                  {room.winReason === 'hearts_depleted'
                    ? 'The team ran out of Shared Hearts (0 left).'
                    : 'The team countdown reached 00:00 before both boards were solved.'}
                </p>
              </>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onLeaveMatch}
                className="btn-primary-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
              >
                Back to CO-OP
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
