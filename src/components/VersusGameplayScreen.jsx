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
import { soundEngine } from '../engine/soundEngine.js';
import { parseGridValues } from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import { ControlPanel } from './ControlPanel.jsx';
import {
  ModeTagBadge,
  ThemeToggleButton,
  IconArrowLeft,
  IconHelp,
  IconSettings,
  IconHeart,
  IconTrophy,
  IconSparkles,
  IconCheck,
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
 * Unified 1v1 Versus Gameplay Screen for both:
 *  - Mode A: CREATE & PLAY (5 Hearts, swapped custom boards, 3-tier tie-breaker)
 *  - Mode B: RACE (1–5 identical boards under 1 continuous stopwatch, 3/5/10 Hearts)
 */
export function VersusGameplayScreen({
  theme,
  onToggleTheme,
  client,
  session,
  options,
  onSessionUpdate,
  onLeaveMatch,
  onOpenRules,
  onOpenOptions,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const isRace = room.mode === 'race';
  const maxHearts = isRace ? Number(room.config?.maxHearts) || 5 : 5;

  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const opponent = players.find((p) => p.playerSlot !== playerSlot) || null;

  // Resolve board sequence: Race uses shared room.boards; Create & Play uses opponent's customBoard
  const boardList = useMemo(() => {
    if (isRace) {
      return Array.isArray(room.boards) && room.boards.length > 0 ? room.boards : [];
    }
    return opponent?.customBoard ? [opponent.customBoard] : [];
  }, [isRace, room.boards, opponent?.customBoard]);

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

  // Per-board play state (resets cleanly on Race board transition while timer/hearts/streak stay continuous)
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

  // Keep latest progress in a ref so the 1.5s poll loop always pushes fresh state
  const latestProgressRef = useRef({
    currentBoardIdx: 0,
    filledCount: countFilledCells(givensArray),
    heartsLeft: maxHearts,
    maxStreak: 0,
    finishTimeMs: null,
    isFinished: false,
    isEliminated: false,
  });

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

  // Continuous stopwatch while actively playing
  useEffect(() => {
    if (playerOutcome !== 'playing' || matchFinished) return undefined;
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - matchStartMsRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [playerOutcome, matchFinished]);

  // Helper to push immediate sync to server/bot
  const pushSyncNow = useCallback(
    async (overrideProgress = null) => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          progress: overrideProgress || latestProgressRef.current,
        });
        if (res?.ok) {
          onSessionUpdate(res);
        }
      } catch {
        // Retry automatically on next poll interval
      }
    },
    [client, room.roomCode, playerToken, onSessionUpdate]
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
  }, [matchFinished, client, room.roomCode, playerToken, onSessionUpdate]);

  // Play victory / defeat audio once when authoritative match finishes
  const announcedFinishRef = useRef(false);
  useEffect(() => {
    if (matchFinished && !announcedFinishRef.current) {
      announcedFinishRef.current = true;
      setShowResultModal(true);
      if (room.winnerSlot === playerSlot) {
        soundEngine.playVictory();
      } else if (room.winnerSlot === 0) {
        soundEngine.playUnitClear(2);
      } else {
        soundEngine.playGameOver();
      }
    }
  }, [matchFinished, room.winnerSlot, playerSlot]);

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

      const isCorrect = solutionArray[selectedIndex] === digit;
      if (!isCorrect) {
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

      const nextGrid = grid.slice();
      nextGrid[selectedIndex] = digit;
      const nextNotes = cloneNotes(notes);
      nextNotes[selectedIndex] = [];
      for (const peer of getPeerIndices(selectedIndex)) {
        if (nextNotes[peer].includes(digit)) {
          nextNotes[peer] = nextNotes[peer].filter((d) => d !== digit);
        }
      }

      const nextStreak = streak + 1;
      const nextMax = Math.max(maxStreak, nextStreak);
      const completed = getCompletedUnitsAt(nextGrid, selectedIndex);
      const solved = isBoardSolved(nextGrid, solutionArray);
      const seq = seqRef.current++;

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
        if (isRace && currentBoardIdx + 1 < totalBoards) {
          // Seamless advance to next board in Race mode under continuous stopwatch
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
          // Final board completed!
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
      isPlayable,
      givensMask,
      selectedIndex,
      grid,
      notesMode,
      notes,
      solutionArray,
      strikes,
      maxHearts,
      currentBoardIdx,
      maxStreak,
      streak,
      isRace,
      totalBoards,
      boardList,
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
    if (hasVal) setStreak(0);
    soundEngine.playErase();
  }, [isPlayable, givensMask, selectedIndex, grid, notes]);

  const handleUndo = useCallback(() => {
    if (!isPlayable || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((s) => s.slice(0, -1));
    setStreak(0);
    setMistakeFlash(null);
    soundEngine.playUndo();
  }, [isPlayable, undoStack]);

  const handleToggleNotes = useCallback(() => {
    setNotesMode((m) => !m);
    soundEngine.playClick();
  }, []);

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
  const myFilled = useMemo(() => countFilledCells(grid), [grid]);
  const myPercent = Math.round((myFilled / 81) * 100);
  const oppFilled = opponent?.filledCount ?? 0;
  const oppPercent = Math.round((oppFilled / 81) * 100);
  const myHearts = Math.max(0, maxHearts - strikes);
  const oppHearts = opponent?.heartsLeft ?? maxHearts;

  const didIWin = matchFinished && room.winnerSlot === playerSlot;
  const isDraw = matchFinished && room.winnerSlot === 0;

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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-4 px-3 py-3 sm:px-6 sm:py-4">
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
                {isRace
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
                <span className="inline-flex items-center gap-0.5 text-[var(--accent-rose)]">
                  <IconHeart filled className="h-3.5 w-3.5" />
                  {oppHearts}/{maxHearts}
                </span>
                <span className="text-[var(--accent-teal)]">×{opponent?.maxStreak ?? 0}</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--ink-secondary)]">
              <span className="font-tabular">
                {isRace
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

        {/* Contextual Live Banners */}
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
              onSelectCell={handleSelectCell}
            />
          </div>

          <ControlPanel
            isEndless={false}
            maxHearts={maxHearts}
            statusPillText={
              isRace ? `Board ${currentBoardIdx + 1}/${totalBoards}` : 'Create & Play'
            }
            hideReset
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
              {isRace ? 'Race Duel Complete' : 'Create & Play Complete'}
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
                  isWinner: room.winnerSlot !== null && room.winnerSlot !== 0 && room.winnerSlot !== playerSlot,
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
                    {isRace && (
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
