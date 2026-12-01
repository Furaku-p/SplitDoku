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
  theme,
  onToggleTheme,
  folderId,
  board,
  initialSave,
  options,
  nextBoardId,
  onSaveChange,
  onClearSave,
  onBackToFolder,
  onOpenNextBoard,
  onOpenRules,
  onOpenOptions,
  onEnableCasualMode,
}) {
  const givensArray = useMemo(() => parseGridValues(board.givens), [board.givens]);
  const givensMask = useMemo(() => givensArray.map((v) => v !== 0), [givensArray]);
  const solutionArray = useMemo(() => parseGridValues(board.solution), [board.solution]);
  const activeTags = useMemo(
    () =>
      Array.isArray(board.tags) && board.tags.length > 0
        ? board.tags
        : detectActiveVariantTags(board.variants),
    [board.tags, board.variants]
  );

  // Restore exact saved state on mount
  const [grid, setGrid] = useState(() =>
    initialSave?.grid ? parseGridValues(initialSave.grid) : givensArray.slice()
  );
  const [notes, setNotes] = useState(() =>
    initialSave?.notes ? cloneNotes(initialSave.notes) : createEmptyNotes()
  );
  const [undoStack, setUndoStack] = useState(() =>
    Array.isArray(initialSave?.undoStack) ? initialSave.undoStack.slice(-MAX_UNDO) : []
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() => initialSave?.elapsedSeconds || 0);
  const [strikes, setStrikes] = useState(() => initialSave?.strikes || 0);
  const [streak, setStreak] = useState(() => initialSave?.streak || 0);
  const [maxStreak, setMaxStreak] = useState(() => initialSave?.maxStreak || 0);
  const [correctPlacements, setCorrectPlacements] = useState(
    () => initialSave?.correctPlacements || 0
  );
  const [totalAttempts, setTotalAttempts] = useState(() => initialSave?.totalAttempts || 0);
  const [status, setStatus] = useState(() => {
    if (initialSave?.status === 'completed') return 'completed';
    if (!options.casualMode && (initialSave?.strikes || 0) >= 3) return 'lost';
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
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const seqRef = useRef(1);

  useEffect(() => {
    if (options.casualMode && status === 'lost') {
      setStatus('playing');
    }
  }, [options.casualMode, status]);

  const persistState = useCallback(
    (overrides = {}) => {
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
        status:
          nextStatus === 'completed'
            ? 'completed'
            : hasStarted
              ? 'in_progress'
              : 'not_started',
      });
    },
    [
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
      onSaveChange,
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
        const nextStrikes = strikes + 1;
        const seq = seqRef.current++;
        setStrikes(nextStrikes);
        setStreak(0);
        setTotalAttempts((t) => t + 1);
        setMistakeFlash({ index: selectedIndex, digit, seq });
        setBoardShakeSeq(seq);

        if (!options.casualMode && nextStrikes >= 3) {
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
      strikes,
      options.casualMode,
      streak,
      maxStreak,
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

  const handleUndo = useCallback(() => {
    if (status !== 'playing' || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setGrid(prev.grid);
    setNotes(prev.notes);
    setUndoStack((s) => s.slice(0, -1));
    setMistakeFlash(null);
    soundEngine.playUndo();
  }, [status, undoStack]);

  const handleToggleNotes = useCallback(() => {
    setNotesMode((m) => !m);
    soundEngine.playClick();
  }, []);

  const handleRestartConfirmed = useCallback(() => {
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
    setShowRestartConfirm(false);
    onClearSave(board.id);
    soundEngine.playClick();
  }, [board.id, givensArray, onClearSave]);

  // Full keyboard support: 1–9, Arrows, Backspace/Delete, N, Z
  useEffect(() => {
    const onKeyDown = (e) => {
      if (showRestartConfirm) return;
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
  }, [showRestartConfirm, handleInputDigit, handleErase, handleToggleNotes, handleUndo]);

  const remainingCounts = useMemo(() => getRemainingDigitCounts(grid), [grid]);
  const accuracy = totalAttempts === 0 ? 100 : Math.round((correctPlacements / totalAttempts) * 100);
  const starsEarned = strikes === 0 ? 3 : strikes === 1 ? 2 : 1;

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
              <span>Cleared in {formatDuration(elapsedSeconds)}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRestartConfirm(true)}
                className="btn-soft-3d rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                Play Again
              </button>
              {nextBoardId && (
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
            elapsedSeconds={elapsedSeconds}
            strikes={strikes}
            streak={streak}
            casualMode={options.casualMode}
            notesMode={notesMode}
            canUndo={undoStack.length > 0}
            isPlaying={status === 'playing'}
            remainingCounts={remainingCounts}
            selectedValue={grid[selectedIndex]}
            onInputDigit={handleInputDigit}
            onToggleNotes={handleToggleNotes}
            onUndo={handleUndo}
            onErase={handleErase}
            onRequestRestart={() => setShowRestartConfirm(true)}
          />
        </div>
      </main>

      {/* Restart Board Confirmation Modal */}
      {showRestartConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowRestartConfirm(false)}
        >
          <div
            className="game-card animate-modal-enter w-full max-w-sm rounded-3xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-black text-[var(--ink-primary)]">Restart this board?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Your numbers, notes, and timer on “{board.title}” will start fresh.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={handleRestartConfirmed}
                className="btn-primary-3d flex-1 rounded-2xl px-4 py-2.5 text-xs font-extrabold"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={() => setShowRestartConfirm(false)}
                className="btn-soft-3d flex-1 rounded-2xl px-4 py-2.5 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cheerful Stage Clear Victory Modal */}
      {showVictoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-7 text-center">
            {/* 3 Bouncing Stars */}
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <IconStar
                  key={n}
                  filled={n <= starsEarned}
                  className={`animate-star-bounce ${
                    n === 2 ? 'h-11 w-11 -translate-y-1.5' : 'h-9 w-9'
                  } ${
                    n <= starsEarned
                      ? 'text-[var(--accent-amber)]'
                      : 'text-[var(--border-card-lip)]'
                  }`}
                />
              ))}
            </div>

            <div className="mt-3 text-xs font-extrabold uppercase tracking-widest text-[var(--accent-teal)]">
              Stage Clear!
            </div>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-[var(--ink-primary)]">
              {board.title}
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                <div className="font-tabular text-base font-black text-[var(--ink-primary)]">
                  {formatDuration(elapsedSeconds)}
                </div>
                <div className="mt-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">Time</div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                <div className="font-tabular text-base font-black text-[var(--accent-teal)]">
                  {accuracy}%
                </div>
                <div className="mt-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                  Accuracy
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                <div className="font-tabular text-base font-black text-[var(--accent-coral)]">
                  ×{maxStreak}
                </div>
                <div className="mt-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                  Best Streak
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              {nextBoardId && (
                <button
                  type="button"
                  onClick={() => onOpenNextBoard(folderId, nextBoardId)}
                  className="btn-teal-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
                >
                  Next Board →
                </button>
              )}
              <button
                type="button"
                onClick={onBackToFolder}
                className="btn-soft-3d w-full rounded-2xl px-5 py-3 text-sm font-bold"
              >
                Back to Pack
              </button>
              <button
                type="button"
                onClick={() => setShowVictoryModal(false)}
                className="py-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                View Solved Board
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Out of Hearts Modal */}
      {status === 'lost' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="game-card animate-modal-enter w-full max-w-md rounded-3xl p-7 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]">
              <IconHeart filled={false} className="h-7 w-7" />
            </div>
            <h2 className="mt-3 text-2xl font-black text-[var(--ink-primary)]">Out of Hearts</h2>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Switch to Casual Mode to keep solving “{board.title}”, or try again fresh!
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onEnableCasualMode();
                  setStatus('playing');
                }}
                className="btn-teal-3d w-full rounded-2xl px-5 py-3.5 text-sm font-extrabold"
              >
                Continue in Casual Mode
              </button>
              <button
                type="button"
                onClick={handleRestartConfirmed}
                className="btn-primary-3d w-full rounded-2xl px-5 py-3 text-sm font-extrabold"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onBackToFolder}
                className="py-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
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
