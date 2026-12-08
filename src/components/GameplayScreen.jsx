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
import { MAX_HEARTS, calculateSoloScore } from '../engine/scoring.js';
import { soundEngine } from '../engine/soundEngine.js';
import { parseGridValues, formatDuration } from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import { ControlPanel } from './ControlPanel.jsx';
import {
  ModeTagBadge,
  ThemeToggleButton,
  IconArrowLeft,
  IconHelp,
  IconSettings,
  IconStar,
  IconHeart,
  IconSparkles,
} from './Icons.jsx';

const MAX_UNDO = 200;

function createEmptyNotes() {
  return Array.from({ length: 81 }, () => []);
}

function cloneNotes(notes) {
  return Array.from({ length: 81 }, (_, i) =>
    Array.isArray(notes?.[i]) ? notes[i].slice() : []
  );
}

export function GameplayScreen({
  mode = 'solo', // 'solo' | 'endless'
  theme,
  onToggleTheme,
  folderId,
  board,
  initialSave,
  options,
  nextBoardId,
  onSaveChange,
  onResetBoardRetry,
  onSoloBoardCleared,
  onEndlessBoardCleared,
  onNextRandomBoard,
  onBackToFolder,
  onOpenNextBoard,
  onOpenRules,
  onOpenOptions,
}) {
  const isEndless = mode === 'endless';
  const givensArray = useMemo(() => parseGridValues(board.givens), [board.givens]);
  const givensMask = useMemo(() => givensArray.map((v) => v !== 0), [givensArray]);
  const emptyCellsCount = useMemo(
    () => givensArray.filter((v) => v === 0).length,
    [givensArray]
  );
  const solutionArray = useMemo(() => parseGridValues(board.solution), [board.solution]);
  const activeTags = useMemo(
    () =>
      Array.isArray(board.tags) && board.tags.length > 0
        ? board.tags
        : detectActiveVariantTags(board.variants),
    [board.tags, board.variants]
  );

  // Restore exact saved state on mount (Solo) or fresh state (Endless)
  const [grid, setGrid] = useState(() =>
    !isEndless && initialSave?.grid ? parseGridValues(initialSave.grid) : givensArray.slice()
  );
  const [notes, setNotes] = useState(() =>
    !isEndless && initialSave?.notes ? cloneNotes(initialSave.notes) : createEmptyNotes()
  );
  const [undoStack, setUndoStack] = useState(() =>
    !isEndless && Array.isArray(initialSave?.undoStack)
      ? initialSave.undoStack.slice(-MAX_UNDO)
      : []
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    !isEndless ? initialSave?.elapsedSeconds || 0 : 0
  );
  const [strikes, setStrikes] = useState(() => (!isEndless ? initialSave?.strikes || 0 : 0));
  const [streak, setStreak] = useState(() => (!isEndless ? initialSave?.streak || 0 : 0));
  const [maxStreak, setMaxStreak] = useState(() =>
    !isEndless ? initialSave?.maxStreak || 0 : 0
  );
  const [correctPlacements, setCorrectPlacements] = useState(() =>
    !isEndless ? initialSave?.correctPlacements || 0 : 0
  );
  const [totalAttempts, setTotalAttempts] = useState(() =>
    !isEndless ? initialSave?.totalAttempts || 0 : 0
  );
  const [tryCount, setTryCount] = useState(() => (!isEndless ? initialSave?.tryCount || 1 : 1));
  const [hasClearedOnce, setHasClearedOnce] = useState(() =>
    !isEndless ? Boolean(initialSave?.hasClearedOnce || initialSave?.status === 'completed') : false
  );
  const [highScore, setHighScore] = useState(() => (!isEndless ? initialSave?.highScore || 0 : 0));
  const [bestStars, setBestStars] = useState(() => (!isEndless ? initialSave?.bestStars || 0 : 0));
  const [scoreBreakdown, setScoreBreakdown] = useState(() =>
    !isEndless ? initialSave?.lastScoreBreakdown || null : null
  );
  const [isNewHighScore, setIsNewHighScore] = useState(false);

  const [status, setStatus] = useState(() => {
    if (isEndless) return 'playing';
    if (initialSave?.status === 'completed') return 'completed';
    if ((initialSave?.strikes || 0) >= MAX_HEARTS) return 'lost';
    return 'playing';
  });

  const [selectedIndex, setSelectedIndex] = useState(() => {
    const firstEmpty = givensArray.findIndex((v) => v === 0);
    return firstEmpty !== -1 ? firstEmpty : 40;
  });
  const [notesMode, setNotesMode] = useState(false);
  const [mistakeFlash, setMistakeFlash] = useState(null);
  const [boardShakeSeq, setBoardShakeSeq] = useState(0);
  const [unitPulse, setUnitPulse] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [endlessEarnedScore, setEndlessEarnedScore] = useState(0);
  const seqRef = useRef(1);
  const runStartMsRef = useRef(Date.now());

  const persistState = useCallback(
    (overrides = {}) => {
      if (isEndless || !onSaveChange) return;
      const nextGrid = overrides.grid ?? grid;
      const nextNotes = overrides.notes ?? notes;
      const nextUndo = overrides.undoStack ?? undoStack;
      const nextElapsed = overrides.elapsedSeconds ?? elapsedSeconds;
      const nextStrikes = overrides.strikes ?? strikes;
      const nextStreak = overrides.streak ?? streak;
      const nextMaxStreak = overrides.maxStreak ?? maxStreak;
      const nextCorrect = overrides.correctPlacements ?? correctPlacements;
      const nextAttempts = overrides.totalAttempts ?? totalAttempts;
      const nextStatus = overrides.status ?? status;
      const nextTryCount = overrides.tryCount ?? tryCount;
      const nextHasClearedOnce = overrides.hasClearedOnce ?? hasClearedOnce;
      const nextHighScore = overrides.highScore ?? highScore;
      const nextBestStars = overrides.bestStars ?? bestStars;
      const nextBreakdown = overrides.lastScoreBreakdown ?? scoreBreakdown;

      const hasStarted =
        nextStatus === 'completed' ||
        nextElapsed > 0 ||
        nextStrikes > 0 ||
        nextGrid.some((v, i) => !givensMask[i] && v !== 0) ||
        nextNotes.some((n) => n.length > 0);

      onSaveChange(board.id, {
        grid: nextGrid,
        notes: nextNotes,
        undoStack: nextUndo.slice(-50),
        elapsedSeconds: nextElapsed,
        strikes: nextStrikes,
        streak: nextStreak,
        maxStreak: nextMaxStreak,
        correctPlacements: nextCorrect,
        totalAttempts: nextAttempts,
        tryCount: nextTryCount,
        hasClearedOnce: nextHasClearedOnce,
        highScore: nextHighScore,
        bestStars: nextBestStars,
        lastScoreBreakdown: nextBreakdown,
        status:
          nextStatus === 'completed'
            ? 'completed'
            : hasStarted
              ? 'in_progress'
              : 'not_started',
      });
    },
    [
      isEndless,
      onSaveChange,
      board.id,
      givensMask,
      grid,
      notes,
      undoStack,
      elapsedSeconds,
      strikes,
      streak,
      maxStreak,
      correctPlacements,
      totalAttempts,
      status,
      tryCount,
      hasClearedOnce,
      highScore,
      bestStars,
      scoreBreakdown,
    ]
  );

  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    persistState();
  }, [
    grid,
    notes,
    undoStack,
    elapsedSeconds,
    strikes,
    streak,
    maxStreak,
    correctPlacements,
    totalAttempts,
    status,
    tryCount,
    hasClearedOnce,
    highScore,
    bestStars,
    scoreBreakdown,
    persistState,
  ]);

  useEffect(() => {
    if (!mistakeFlash) return undefined;
    const timer = window.setTimeout(() => setMistakeFlash(null), 500);
    return () => window.clearTimeout(timer);
  }, [mistakeFlash]);

  useEffect(() => {
    if (!unitPulse) return undefined;
    const timer = window.setTimeout(() => setUnitPulse(null), 1100);
    return () => window.clearTimeout(timer);
  }, [unitPulse]);

  const handleSelectCell = useCallback((idx) => {
    setSelectedIndex((prev) => {
      if (prev !== idx) soundEngine.playClick();
      return idx;
    });
  }, []);

  const handleInputDigit = useCallback(
    (digit) => {
      if (status !== 'playing') return;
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
        setTotalAttempts((t) => t + 1);
        setMistakeFlash({ index: selectedIndex, digit, seq });
        setBoardShakeSeq(seq);

        if (isEndless) {
          // Endless / Free Play: flash red without losing hearts or Game Over
          soundEngine.playMistake();
          return;
        }

        const nextStrikes = strikes + 1;
        setStrikes(nextStrikes);
        if (nextStrikes >= MAX_HEARTS) {
          setStatus('lost');
          soundEngine.playGameOver();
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
      setCorrectPlacements((c) => c + 1);
      setTotalAttempts((t) => t + 1);
      setMistakeFlash(null);

      if (completed.count > 0) {
        setUnitPulse({ seq, waveMap: completed.waveMap, labels: completed.completedTypes });
      }

      if (solved) {
        setStatus('completed');
        if (!isEndless) {
          const isFirstClear = !hasClearedOnce;
          const heartsLeft = Math.max(1, MAX_HEARTS - strikes);
          const breakdown = calculateSoloScore({
            emptyCells: emptyCellsCount,
            heartsLeft,
            elapsedSeconds,
            durationTier: board.estTime,
            difficulty: board.difficulty,
            maxStreak: nextMax,
            isFirstClear,
          });
          const beaten = breakdown.totalScore > highScore;
          setScoreBreakdown(breakdown);
          setIsNewHighScore(beaten);
          setHasClearedOnce(true);
          setHighScore((prev) => Math.max(prev, breakdown.totalScore));
          setBestStars((prev) => Math.max(prev, breakdown.stars));

          if (onSoloBoardCleared) {
            const sessionElapsedMs = Math.max(500, Date.now() - runStartMsRef.current);
            const bestTimeMs =
              elapsedSeconds > 0
                ? Math.max(elapsedSeconds * 1000, sessionElapsedMs < (elapsedSeconds + 2) * 1000 ? sessionElapsedMs : elapsedSeconds * 1000)
                : sessionElapsedMs;
            onSoloBoardCleared({
              variantId: folderId,
              levelId: board.id,
              stars: breakdown.stars,
              bestTimeMs: Math.round(bestTimeMs),
              heartsLeft,
              totalScore: breakdown.totalScore,
            });
          }
        } else {
          const endlessBreakdown = calculateSoloScore({
            emptyCells: emptyCellsCount,
            heartsLeft: MAX_HEARTS,
            elapsedSeconds,
            durationTier: 'Medium',
            difficulty: 'Medium',
            maxStreak: nextMax,
            isFirstClear: false,
          });
          setEndlessEarnedScore(endlessBreakdown.totalScore);
          if (onEndlessBoardCleared) {
            onEndlessBoardCleared({ endlessScore: endlessBreakdown.totalScore });
          }
        }
        setShowVictoryModal(true);
        soundEngine.playVictory();
      } else if (completed.count > 0) {
        soundEngine.playUnitClear(completed.count);
      } else {
        soundEngine.playValidPlace(nextStreak);
      }
    },
    [
      status,
      givensMask,
      selectedIndex,
      grid,
      notesMode,
      notes,
      solutionArray,
      isEndless,
      strikes,
      streak,
      maxStreak,
      hasClearedOnce,
      emptyCellsCount,
      elapsedSeconds,
      folderId,
      board.id,
      board.estTime,
      board.difficulty,
      highScore,
      onSoloBoardCleared,
      onEndlessBoardCleared,
    ]
  );

  const handleErase = useCallback(() => {
    if (status !== 'playing') return;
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
  }, [status, givensMask, selectedIndex, grid, notes]);

  // Undo immediately resets currentStreak to 0 (maxStreak preserved, tryCount unchanged)
  const handleUndo = useCallback(() => {
    if (status !== 'playing' || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((s) => s.slice(0, -1));
    setStreak(0);
    setMistakeFlash(null);
    soundEngine.playUndo();
  }, [status, undoStack]);

  const handleToggleNotes = useCallback(() => {
    setNotesMode((m) => !m);
    soundEngine.playClick();
  }, []);

  // Reset board to initial givens, restore 5 hearts, reset streak/maxStreak/timer, tryCount + 1
  const handleResetConfirmed = useCallback(() => {
    setGrid(givensArray.slice());
    setNotes(createEmptyNotes());
    setUndoStack([]);
    setElapsedSeconds(0);
    setStrikes(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectPlacements(0);
    setTotalAttempts(0);
    setStatus('playing');
    setMistakeFlash(null);
    setUnitPulse(null);
    setShowVictoryModal(false);
    setShowResetConfirm(false);
    setIsNewHighScore(false);

    if (!isEndless) {
      setTryCount((prev) => prev + 1);
      if (onResetBoardRetry) {
        onResetBoardRetry(board.id, givensArray);
      }
    }
    soundEngine.playClick();
  }, [isEndless, board.id, givensArray, onResetBoardRetry]);

  // Full keyboard support: 1–9, Arrows, Backspace/Delete, N, Z
  useEffect(() => {
    const onKeyDown = (e) => {
      if (showResetConfirm) return;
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
  }, [showResetConfirm, handleInputDigit, handleErase, handleToggleNotes, handleUndo]);

  const remainingCounts = useMemo(() => getRemainingDigitCounts(grid), [grid]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Friendly Spacious Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToFolder}
              className="btn-soft-3d inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-black tracking-tight text-[var(--ink-primary)] sm:text-base">
                {board.title}
              </h1>
              <div className="mt-0.5 hidden flex-wrap items-center gap-1 sm:flex">
                {activeTags.map((t) => (
                  <ModeTagBadge key={t} variantId={t} compact />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isEndless && onNextRandomBoard && (
              <button
                type="button"
                onClick={onNextRandomBoard}
                className="btn-teal-3d hidden items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold sm:inline-flex"
              >
                <IconSparkles className="h-3.5 w-3.5" />
                <span>Next Random</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenRules(activeTags)}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span className="hidden sm:inline">How to Play</span>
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

      {/* Main Board & Controller Pad */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-3 py-4 sm:px-6 sm:py-6">
        {status === 'completed' && !showVictoryModal && (
          <div className="game-card mx-auto mb-4 flex w-full max-w-[880px] flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--accent-teal)]">
              <IconStar filled className="h-4 w-4 text-[var(--accent-amber)]" />
              <span>
                {isEndless
                  ? `Solved in ${formatDuration(elapsedSeconds)}`
                  : `Cleared · High Score ${highScore.toLocaleString()} pts`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!isEndless && scoreBreakdown && (
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(true)}
                  className="btn-soft-3d rounded-xl px-3 py-1.5 text-xs font-bold"
                >
                  Score Summary
                </button>
              )}
              <button
                type="button"
                onClick={() => (isEndless && onNextRandomBoard ? onNextRandomBoard() : setShowResetConfirm(true))}
                className="btn-soft-3d rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                {isEndless ? 'Next Random Board' : 'Replay Board'}
              </button>
              {!isEndless && nextBoardId && (
                <button
                  type="button"
                  onClick={() => onOpenNextBoard(folderId, nextBoardId)}
                  className="btn-teal-3d rounded-xl px-3.5 py-1.5 text-xs font-extrabold"
                >
                  Next Board →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,520px)_260px] md:justify-center md:gap-6 lg:grid-cols-[minmax(0,560px)_290px] lg:gap-8">
          <div className="w-full">
            <SudokuBoard
              values={grid}
              givens={givensMask}
              notes={notes}
              variants={board.variants}
              selectedIndex={selectedIndex}
              showCoords={options.showCoords}
              mistakeFlash={mistakeFlash}
              boardShakeSeq={boardShakeSeq}
              unitPulse={unitPulse}
              onSelectCell={handleSelectCell}
            />
          </div>

          <ControlPanel
            isEndless={isEndless}
            elapsedSeconds={elapsedSeconds}
            strikes={strikes}
            streak={streak}
            tryCount={tryCount}
            notesMode={notesMode}
            canUndo={undoStack.length > 0}
            isPlaying={status === 'playing'}
            remainingCounts={remainingCounts}
            selectedValue={grid[selectedIndex]}
            onInputDigit={handleInputDigit}
            onToggleNotes={handleToggleNotes}
            onUndo={handleUndo}
            onErase={handleErase}
            onRequestReset={() => setShowResetConfirm(true)}
            onNextRandomBoard={isEndless ? onNextRandomBoard : null}
          />
        </div>
      </main>

      {/* Reset Board Confirmation Modal */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            className="game-card animate-modal-enter w-full max-w-sm rounded-3xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-black text-[var(--ink-primary)]">Reset this board?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {isEndless
                ? 'Your placed digits, notes, and timer will restart from 00:00.'
                : `Resets digits, restores all ${MAX_HEARTS} hearts, clears timer & streaks, and starts Try #${tryCount + 1}.`}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={handleResetConfirmed}
                className="btn-primary-3d flex-1 rounded-2xl px-4 py-2.5 text-xs font-extrabold"
              >
                Reset Board
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="btn-soft-3d flex-1 rounded-2xl px-4 py-2.5 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Summary Modal (Solo Scoring Breakdown OR Endless Zen Clear) */}
      {showVictoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          {isEndless ? (
            <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-7 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]">
                <IconSparkles className="h-7 w-7" />
              </div>
              <div className="mt-3 text-xs font-extrabold uppercase tracking-widest text-[var(--accent-teal)]">
                Endless Board Solved!
              </div>
              <h2 className="mt-1 text-2xl font-black text-[var(--ink-primary)]">{board.title}</h2>
              {endlessEarnedScore > 0 && (
                <div className="mt-1 font-tabular text-2xl font-black text-[var(--accent-teal)]">
                  {endlessEarnedScore.toLocaleString()}{' '}
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">pts</span>
                </div>
              )}
              <p className="mt-2 font-tabular text-sm font-bold text-[var(--ink-secondary)]">
                Time: {formatDuration(elapsedSeconds)} · Max Streak: ×{maxStreak}
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                {onNextRandomBoard && (
                  <button
                    type="button"
                    onClick={onNextRandomBoard}
                    className="btn-teal-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
                  >
                    Next Random Board →
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToFolder}
                  className="btn-soft-3d w-full rounded-2xl px-5 py-3 text-sm font-bold"
                >
                  Back to Variants
                </button>
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(false)}
                  className="py-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Inspect Solved Board
                </button>
              </div>
            </div>
          ) : (
            <div className="game-card animate-modal-enter max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6 text-center">
              {/* Earned Stars */}
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3].map((n) => {
                  const earned = n <= (scoreBreakdown?.stars ?? 0);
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

              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                {scoreBreakdown?.isFirstClear && (
                  <span className="rounded-full bg-[var(--accent-coral)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    First-Time Clear Bonus!
                  </span>
                )}
                {isNewHighScore && (
                  <span className="rounded-full bg-[var(--accent-teal)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    New High Score
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                {board.title}
              </h2>
              <div className="mt-1 font-tabular text-3xl font-black text-[var(--accent-coral)]">
                {(scoreBreakdown?.totalScore ?? 0).toLocaleString()} <span className="text-sm font-bold text-[var(--ink-secondary)]">pts</span>
              </div>

              {/* Exact Score Breakdown Table */}
              {scoreBreakdown && (
                <div className="mt-4 divide-y divide-[var(--border-card)] rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 px-4 py-1 text-left text-xs">
                  <div className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Remaining Hearts ({scoreBreakdown.heartsLeft}/{MAX_HEARTS} ♥)
                      {scoreBreakdown.isFirstClear ? ' ×2' : ''}
                    </span>
                    <span className="font-tabular font-extrabold text-[var(--ink-primary)]">
                      +{scoreBreakdown.heartScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Time Bonus ({formatDuration(elapsedSeconds)} · {scoreBreakdown.tier})
                    </span>
                    <span className="font-tabular font-extrabold text-[var(--ink-primary)]">
                      +{scoreBreakdown.timeScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Max Streak (×{maxStreak} / {emptyCellsCount})
                    </span>
                    <span className="font-tabular font-extrabold text-[var(--ink-primary)]">
                      +{scoreBreakdown.streakScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Difficulty ({scoreBreakdown.difficulty})
                      {scoreBreakdown.isFirstClear ? ' ×3' : ''}
                    </span>
                    <span className="font-tabular font-extrabold text-[var(--ink-primary)]">
                      +{scoreBreakdown.diffScore.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2">
                {nextBoardId && (
                  <button
                    type="button"
                    onClick={() => onOpenNextBoard(folderId, nextBoardId)}
                    className="btn-teal-3d w-full rounded-2xl px-5 py-3 text-sm font-extrabold"
                  >
                    Next Board →
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleResetConfirmed}
                    className="btn-soft-3d rounded-2xl px-4 py-2.5 text-xs font-bold"
                  >
                    Replay (Try #{tryCount + 1})
                  </button>
                  <button
                    type="button"
                    onClick={onBackToFolder}
                    className="btn-soft-3d rounded-2xl px-4 py-2.5 text-xs font-bold"
                  >
                    Back to Pack
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVictoryModal(false)}
                  className="py-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Inspect Solved Board
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Game Over Modal (Solo 0/5 Hearts) */}
      {!isEndless && status === 'lost' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-7 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]">
              <IconHeart filled={false} className="h-7 w-7" />
            </div>
            <h2 className="mt-3 text-2xl font-black text-[var(--ink-primary)]">Game Over</h2>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              You ran out of all {MAX_HEARTS} hearts on “{board.title}” (Try #{tryCount}).
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleResetConfirmed}
                className="btn-primary-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
              >
                Try Again (Start Try #{tryCount + 1})
              </button>
              <button
                type="button"
                onClick={onBackToFolder}
                className="btn-soft-3d w-full rounded-2xl px-5 py-3 text-sm font-bold"
              >
                Back to Pack
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
