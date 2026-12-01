import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  getRow,
  getCol,
  toIndex,
  formatCoord,
  getPeerIndices,
  getCompletedUnitsAt,
  getRemainingDigitCounts,
  isBoardSolved,
} from '../engine/sudokuEngine.js';
import { detectActiveVariantTags } from '../engine/variantEngine.js';
import { soundEngine } from '../engine/soundEngine.js';
import { DIFFICULTY_META } from '../data/variantCatalog.js';
import { parseGridValues, formatDuration } from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import {
  ModeTagBadge,
  IconArrowLeft,
  IconHelp,
  IconRestart,
  IconSettings,
  IconUndo,
  IconErase,
  IconPencil,
  IconCheck,
  IconClock,
  IconShield,
  IconInfinity,
  IconTrophy,
} from './Icons.jsx';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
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

  // If user toggles Casual Mode ON in Options while struck out, resume playing
  useEffect(() => {
    if (options.casualMode && status === 'lost') {
      setStatus('playing');
    }
  }, [options.casualMode, status]);

  // Persist save state immediately on any change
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
        undoStack: nextUndo.slice(-50), // keep localStorage compact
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

  // Active 1s timer with auto-save
  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Auto-save whenever state updates (including elapsedSeconds)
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

  // Clear transient mistake flash
  useEffect(() => {
    if (!mistakeFlash) return undefined;
    const timer = window.setTimeout(() => setMistakeFlash(null), 540);
    return () => window.clearTimeout(timer);
  }, [mistakeFlash]);

  // Clear unit pulse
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

      // Normal placement: validate against verified unique solution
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

      // Valid digit placement + auto-clear matching peer pencil marks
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
  const filledCount = useMemo(() => grid.filter((v) => v !== 0).length, [grid]);
  const accuracy = totalAttempts === 0 ? 100 : Math.round((correctPlacements / totalAttempts) * 100);
  const diffMeta = DIFFICULTY_META[board.difficulty] || DIFFICULTY_META.Medium;

  return (
    <div className="flex min-h-screen flex-col bg-[#13161c] text-[#e5e7eb]">
      {/* Top Gameplay Bar */}
      <header className="sticky top-0 z-20 border-b border-[#2d3340] bg-[#1b1f27]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToFolder}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2d3340] bg-[#242934] px-2.5 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold text-[#e5e7eb] sm:text-base">
                  {board.title}
                </h1>
                <span
                  style={{
                    color: diffMeta.color,
                    backgroundColor: diffMeta.bg,
                    borderColor: diffMeta.border,
                  }}
                  className="hidden rounded border px-1.5 py-0.5 text-[10px] font-semibold sm:inline-block"
                >
                  {diffMeta.label}
                </span>
              </div>
              <div className="mt-0.5 hidden flex-wrap gap-1 sm:flex">
                {activeTags.map((t) => (
                  <ModeTagBadge key={t} variantId={t} compact />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenRules(activeTags)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2d3340] bg-[#242934] px-2.5 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
            >
              <IconHelp className="h-3.5 w-3.5 text-[#5c9ead]" />
              <span className="hidden sm:inline">Rules</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRestartConfirm(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2d3340] bg-[#242934] px-2.5 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:border-[#c46d64]/50 hover:text-[#c46d64]"
            >
              <IconRestart className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Restart Board</span>
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              aria-label="Options"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2d3340] bg-[#242934] text-[#9ca3af] hover:text-[#e5e7eb]"
            >
              <IconSettings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Board & Controls */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-3 py-3 sm:px-5 sm:py-6">
        {status === 'completed' && !showVictoryModal && (
          <div className="mx-auto mb-3 flex w-full max-w-[900px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#5f9e7e]/45 bg-[#5f9e7e]/12 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5f9e7e]">
              <IconCheck className="h-4 w-4" />
              <span>Board Completed in {formatDuration(elapsedSeconds)}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRestartConfirm(true)}
                className="rounded-lg border border-[#3f4758] bg-[#242934] px-2.5 py-1 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
              >
                Replay Board
              </button>
              {nextBoardId && (
                <button
                  type="button"
                  onClick={() => onOpenNextBoard(folderId, nextBoardId)}
                  className="rounded-lg bg-[#5f9e7e] px-2.5 py-1 text-xs font-bold text-[#13161c]"
                >
                  Next Board →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,540px)_minmax(280px,330px)] lg:justify-center lg:gap-7">
          {/* Left Column: Board */}
          <div className="flex w-full flex-col gap-3">
            {/* Compact Mobile Stats Strip */}
            <div className="grid grid-cols-3 gap-2 lg:hidden">
              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3 py-2">
                <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#9ca3af]">
                  <IconClock className="h-3 w-3" /> Time
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3 py-2">
                <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#9ca3af]">
                  {options.casualMode ? (
                    <IconInfinity className="h-3 w-3 text-[#5f9e7e]" />
                  ) : (
                    <IconShield className="h-3 w-3 text-[#c46d64]" />
                  )}
                  Strikes
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                  {options.casualMode ? `∞ (${strikes})` : `${strikes}/3`}
                </div>
              </div>
              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3 py-2">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#9ca3af]">
                  <span>Filled</span>
                  {options.showCoords && (
                    <span className="text-[#6085a8]">{formatCoord(selectedIndex)}</span>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                  {filledCount}/81
                </div>
              </div>
            </div>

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

          {/* Right Column: Desktop Telemetry + Controls + Numpad */}
          <aside className="mx-auto flex w-full max-w-[540px] flex-col gap-3.5 lg:mx-0 lg:max-w-none">
            {/* Desktop 2×2 Telemetry */}
            <div className="hidden grid-cols-2 gap-2.5 lg:grid">
              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9ca3af]">
                  <IconClock className="h-3 w-3" /> Time
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#e5e7eb]">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>

              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9ca3af]">
                  {options.casualMode ? (
                    <IconInfinity className="h-3 w-3 text-[#5f9e7e]" />
                  ) : (
                    <IconShield className="h-3 w-3 text-[#c46d64]" />
                  )}
                  Strikes
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-mono text-base font-bold tabular-nums text-[#e5e7eb]">
                    {options.casualMode ? `∞ (${strikes})` : `${strikes}/3`}
                  </span>
                  {!options.casualMode && (
                    <div className="flex gap-1" aria-hidden="true">
                      {[0, 1, 2].map((p) => (
                        <span
                          key={p}
                          className={`h-2 w-2 rounded-full ${
                            p < strikes ? 'bg-[#c46d64]' : 'bg-[#2d3340]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3.5 py-2.5">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#9ca3af]">
                  <span>Progress</span>
                  {options.showCoords && (
                    <span className="font-bold text-[#6085a8]">{formatCoord(selectedIndex)}</span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-sm font-bold tabular-nums text-[#e5e7eb]">
                    {filledCount}/81
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#242934]">
                    <div
                      className="h-full rounded-full bg-[#5f9e7e] transition-all duration-300"
                      style={{ width: `${Math.round((filledCount / 81) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#2d3340] bg-[#1b1f27] px-3.5 py-2.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#9ca3af]">
                  Mode
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#e5e7eb]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      notesMode ? 'bg-[#5c9ead]' : 'bg-[#6085a8]'
                    }`}
                  />
                  <span>{notesMode ? 'Pencil Notes' : 'Digit Entry'}</span>
                </div>
              </div>
            </div>

            {/* Action Tools */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0 || status !== 'playing'}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#2d3340] bg-[#1b1f27] px-2 py-2.5 text-[#e5e7eb] transition-colors hover:bg-[#242934] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <IconUndo className="h-4 w-4 text-[#9ca3af]" />
                <span className="text-[11px] font-semibold">Undo</span>
                <kbd className="hidden rounded border border-[#2d3340] bg-[#13161c] px-1 font-mono text-[9px] text-[#9ca3af] sm:inline-block">
                  Z
                </kbd>
              </button>

              <button
                type="button"
                onClick={handleErase}
                disabled={status !== 'playing'}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#2d3340] bg-[#1b1f27] px-2 py-2.5 text-[#e5e7eb] transition-colors hover:bg-[#242934] disabled:opacity-40"
              >
                <IconErase className="h-4 w-4 text-[#9ca3af]" />
                <span className="text-[11px] font-semibold">Erase</span>
                <kbd className="hidden rounded border border-[#2d3340] bg-[#13161c] px-1 font-mono text-[9px] text-[#9ca3af] sm:inline-block">
                  Del
                </kbd>
              </button>

              <button
                type="button"
                onClick={handleToggleNotes}
                aria-pressed={notesMode}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 transition-colors ${
                  notesMode
                    ? 'border-[#5c9ead] bg-[#5c9ead]/20 text-[#e5e7eb]'
                    : 'border-[#2d3340] bg-[#1b1f27] text-[#e5e7eb] hover:bg-[#242934]'
                }`}
              >
                <span
                  className={`absolute right-1.5 top-1.5 rounded px-1 py-[1px] font-mono text-[8px] font-bold uppercase ${
                    notesMode ? 'bg-[#5c9ead] text-[#13161c]' : 'bg-[#242934] text-[#9ca3af]'
                  }`}
                >
                  {notesMode ? 'ON' : 'OFF'}
                </span>
                <IconPencil className={`h-4 w-4 ${notesMode ? 'text-[#5c9ead]' : 'text-[#9ca3af]'}`} />
                <span className="text-[11px] font-semibold">Notes</span>
                <kbd className="hidden rounded border border-[#2d3340] bg-[#13161c] px-1 font-mono text-[9px] text-[#9ca3af] sm:inline-block">
                  N
                </kbd>
              </button>
            </div>

            {/* 1–9 Numpad with Remaining Digit Counts */}
            <div className="grid grid-cols-9 gap-1 sm:gap-1.5 lg:grid-cols-3 lg:gap-2">
              {DIGITS.map((digit) => {
                const rem = remainingCounts[digit] ?? 0;
                const done = rem === 0;
                const isSelectedDigit = grid[selectedIndex] === digit;

                return (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleInputDigit(digit)}
                    disabled={(done && !notesMode) || status !== 'playing'}
                    aria-label={`Place digit ${digit}, ${rem} remaining`}
                    className={`flex flex-col items-center justify-center rounded-xl border py-2 transition-colors sm:py-2.5 lg:py-3.5 ${
                      done
                        ? 'border-[#242934] bg-[#161a21] text-[#6b7280]'
                        : notesMode
                          ? 'border-[#5c9ead]/45 bg-[#1b1f27] text-[#e5e7eb] hover:bg-[#5c9ead]/15'
                          : isSelectedDigit
                            ? 'border-[#6085a8] bg-[#6085a8]/25 text-[#e5e7eb]'
                            : 'border-[#2d3340] bg-[#1b1f27] text-[#e5e7eb] hover:border-[#6085a8]/60 hover:bg-[#242934]'
                    } disabled:cursor-default`}
                  >
                    <span className="font-mono text-lg font-bold leading-none sm:text-xl lg:text-2xl">
                      {digit}
                    </span>
                    <span
                      className={`mt-1 flex items-center justify-center font-mono text-[10px] leading-none ${
                        done ? 'text-[#5f9e7e]' : 'text-[#9ca3af]'
                      }`}
                    >
                      {done ? <IconCheck className="h-3 w-3" /> : rem}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Keyboard Hints */}
            <div className="hidden flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2d3340] bg-[#161a21] px-3 py-2 font-mono text-[10px] text-[#9ca3af] lg:flex">
              <span>Arrows: Move</span>
              <span>1–9: Place</span>
              <span>N: Notes</span>
              <span>Z: Undo</span>
              <span>Del: Erase</span>
            </div>
          </aside>
        </div>
      </main>

      {/* Restart Board Confirmation Modal */}
      {showRestartConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowRestartConfirm(false)}
        >
          <div
            className="animate-modal-enter w-full max-w-sm rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-[#e5e7eb]">Restart This Board?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9ca3af]">
              Your placed digits, pencil marks, strikes, and timer on “{board.title}” will be cleared.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={handleRestartConfirmed}
                className="flex-1 rounded-xl bg-[#c46d64] px-3 py-2 text-xs font-bold text-[#13161c] hover:opacity-90"
              >
                Yes, Restart
              </button>
              <button
                type="button"
                onClick={() => setShowRestartConfirm(false)}
                className="flex-1 rounded-xl border border-[#373f51] bg-[#242934] px-3 py-2 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Summary Modal */}
      {showVictoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#5f9e7e]/45 bg-[#5f9e7e]/15 text-[#5f9e7e]">
              <IconTrophy className="h-6 w-6" />
            </span>
            <h2 className="mt-3 font-mono text-xl font-bold text-[#e5e7eb]">Board Solved</h2>
            <p className="mt-1 text-xs text-[#9ca3af]">{board.title} · {board.difficulty}</p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#2d3340] bg-[#13161c] p-3">
                <div className="font-mono text-sm font-bold text-[#e5e7eb]">
                  {formatDuration(elapsedSeconds)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] uppercase text-[#9ca3af]">Time</div>
              </div>
              <div className="rounded-xl border border-[#2d3340] bg-[#13161c] p-3">
                <div className="font-mono text-sm font-bold text-[#5f9e7e]">{accuracy}%</div>
                <div className="mt-0.5 font-mono text-[10px] uppercase text-[#9ca3af]">Accuracy</div>
              </div>
              <div className="rounded-xl border border-[#2d3340] bg-[#13161c] p-3">
                <div className="font-mono text-sm font-bold text-[#c99352]">{strikes}</div>
                <div className="mt-0.5 font-mono text-[10px] uppercase text-[#9ca3af]">Mistakes</div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              {nextBoardId && (
                <button
                  type="button"
                  onClick={() => onOpenNextBoard(folderId, nextBoardId)}
                  className="w-full rounded-xl bg-[#5f9e7e] px-4 py-2.5 text-sm font-bold text-[#13161c] hover:opacity-95"
                >
                  Next Board →
                </button>
              )}
              <button
                type="button"
                onClick={onBackToFolder}
                className="w-full rounded-xl border border-[#373f51] bg-[#242934] px-4 py-2.5 text-sm font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
              >
                Back to Folder
              </button>
              <button
                type="button"
                onClick={() => setShowVictoryModal(false)}
                className="w-full rounded-xl px-4 py-2 text-xs font-medium text-[#9ca3af] hover:text-[#e5e7eb]"
              >
                Inspect Solved Grid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strikeout Modal (3/3 Strikes in Standard Mode) */}
      {status === 'lost' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-[#c46d64]/45 bg-[#1b1f27] p-6 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c46d64]/45 bg-[#c46d64]/15 text-[#c46d64]">
              <IconShield className="h-6 w-6" />
            </span>
            <h2 className="mt-3 font-mono text-xl font-bold text-[#e5e7eb]">Strike Limit Reached</h2>
            <p className="mt-1 text-xs text-[#9ca3af]">
              You reached 3 mistakes on “{board.title}”. Switch to Casual Unlimited mode to finish, or restart fresh.
            </p>

            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onEnableCasualMode();
                  setStatus('playing');
                }}
                className="w-full rounded-xl bg-[#5f9e7e] px-4 py-2.5 text-sm font-bold text-[#13161c] hover:opacity-95"
              >
                Continue in Casual Mode (∞)
              </button>
              <button
                type="button"
                onClick={handleRestartConfirmed}
                className="w-full rounded-xl border border-[#373f51] bg-[#242934] px-4 py-2.5 text-sm font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
              >
                Restart Board
              </button>
              <button
                type="button"
                onClick={onBackToFolder}
                className="w-full rounded-xl px-4 py-2 text-xs font-medium text-[#9ca3af] hover:text-[#e5e7eb]"
              >
                Back to Folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
