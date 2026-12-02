import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  areOrthogonallyAdjacent,
  formatCoord,
  generateSolvedGrid,
  getRow,
  getCol,
  toIndex,
} from '../engine/sudokuEngine.js';
import {
  normalizeVariants,
  detectActiveVariantTags,
  solveWithVariants,
  validateVariantsAgainstSolution,
  createEmptyVariants,
} from '../engine/variantEngine.js';
import { generateRandomVersusCustomBoard } from '../engine/endlessGenerator.js';
import {
  VS_POLL_INTERVAL_MS,
  CREATE_PLAY_BUILD_SECONDS,
} from '../engine/vsApiClient.js';
import { soundEngine } from '../engine/soundEngine.js';
import {
  parseGridValues,
  serializeGridValues,
  formatDuration,
} from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import {
  ThemeToggleButton,
  ModeTagBadge,
  IconArrowLeft,
  IconClock,
  IconCheck,
  IconSparkles,
  IconTrash,
  IconHelp,
} from './Icons.jsx';

const BUILDER_TOOLS = [
  { id: 'givens', label: 'Givens', hint: 'Select a cell and press 1–9 (or use the pad below) to set givens.' },
  { id: 'thermo', label: 'Thermo', hint: 'Click cells from bulb → tip, then click Add Line.' },
  { id: 'palindrome', label: 'Palindrome', hint: 'Click cells along the symmetric line, then Add Line.' },
  { id: 'between', label: 'Between', hint: 'Click start circle → interior → end circle (min 3 cells).' },
  { id: 'whispers', label: 'Whispers', hint: 'Click cells for German Whispers line (diff ≥ 5).' },
  { id: 'arrow', label: 'Arrow', hint: '1st cell = bulb circle, remaining cells = arrow shaft.' },
  { id: 'zipper', label: 'Zipper', hint: 'Click an ODD number of cells (3, 5, 7); middle is center sum.' },
  { id: 'killer', label: 'Killer Cage', hint: 'Click cells to select cage, set sum (1–45), then Add Cage.' },
  { id: 'kropki_white', label: 'Kropki ○', hint: 'Click two orthogonally adjacent cells to toggle a White dot.' },
  { id: 'kropki_black', label: 'Kropki ●', hint: 'Click two orthogonally adjacent cells to toggle a Black dot.' },
  { id: 'xv_X', label: 'XV: X', hint: 'Click two orthogonally adjacent cells to toggle X (sum 10).' },
  { id: 'xv_V', label: 'XV: V', hint: 'Click two orthogonally adjacent cells to toggle V (sum 5).' },
  { id: 'evenodd', label: 'Even / Odd', hint: 'Click cells to cycle: None → Even (Square) → Odd (Circle).' },
  { id: 'sandwich', label: 'Sandwich', hint: 'Click outer Row/Col chips below to set Sandwich sums (0–35).' },
];

const LINE_TOOLS = ['thermo', 'palindrome', 'between', 'whispers', 'arrow', 'zipper'];
const LINE_KEY_MAP = {
  thermo: 'thermos',
  palindrome: 'palindromes',
  between: 'betweens',
  whispers: 'whispers',
  arrow: 'arrows',
  zipper: 'zippers',
};

function compactVariants(raw) {
  const v = normalizeVariants(raw);
  const out = {};
  if (v.thermos.length) out.thermos = v.thermos;
  if (v.palindromes.length) out.palindromes = v.palindromes;
  if (v.betweens.length) out.betweens = v.betweens;
  if (v.whispers.length) out.whispers = v.whispers;
  if (v.cages.length) out.cages = v.cages;
  if (v.arrows.length) out.arrows = v.arrows;
  if (v.zippers.length) out.zippers = v.zippers;
  if (v.kropki.length) out.kropki = v.kropki;
  if (v.xv.length) out.xv = v.xv;
  if (Object.keys(v.sandwich.rows).length || Object.keys(v.sandwich.cols).length) {
    out.sandwich = v.sandwich;
  }
  if (v.parity.even.length || v.parity.odd.length) {
    out.parity = v.parity;
  }
  return out;
}

/**
 * Player-accessible Custom Board Builder for Create & Play (no #dev code required).
 * Enforces unique solvability via variantEngine / lisudoku solver before submitting.
 */
export function VersusBuilderScreen({
  theme,
  onToggleTheme,
  client,
  session,
  options,
  onSessionUpdate,
  onLeaveMatch,
  onOpenRules,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const opponent = players.find((p) => p.playerSlot !== playerSlot) || null;
  const mySubmitted = Boolean(me?.boardSubmitted);
  const oppSubmitted = Boolean(opponent?.boardSubmitted);

  // Start with a fresh 34-given valid Classic base grid so players can either tweak immediately or clear & craft from scratch
  const [givens, setGivens] = useState(() => {
    const starter = generateRandomVersusCustomBoard('classic');
    return parseGridValues(starter.givens);
  });
  const [variants, setVariants] = useState(() => createEmptyVariants());
  const [boardTitle, setBoardTitle] = useState(
    () => `${me?.playerName || 'My'}'s Challenge`
  );

  const [tool, setTool] = useState('givens');
  const [selectedCell, setSelectedCell] = useState(0);
  const [draftLine, setDraftLine] = useState([]);
  const [draftCage, setDraftCage] = useState([]);
  const [cageSumInput, setCageSumInput] = useState('15');
  const [pairAnchor, setPairAnchor] = useState(null);
  const [sandwichAxis, setSandwichAxis] = useState('rows');
  const [sandwichIdx, setSandwichIdx] = useState(0);
  const [sandwichVal, setSandwichVal] = useState('');

  const [statusMessage, setStatusMessage] = useState(null); // { ok: boolean, text: string }
  const [submitting, setSubmitting] = useState(false);

  const buildTotalSec = room.config?.buildSeconds || CREATE_PLAY_BUILD_SECONDS;
  const mountTimeRef = useRef(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(buildTotalSec);
  const autoSubmittedRef = useRef(false);

  // Countdown timer
  useEffect(() => {
    if (mySubmitted) return undefined;
    const id = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - mountTimeRef.current) / 1000);
      setSecondsLeft(Math.max(0, buildTotalSec - elapsed));
    }, 500);
    return () => window.clearInterval(id);
  }, [mySubmitted, buildTotalSec]);

  // Clear drafts on tool switch
  useEffect(() => {
    setDraftLine([]);
    setDraftCage([]);
    setPairAnchor(null);
  }, [tool]);

  // Live 1.5s polling during building phase so transition to 'playing' is automatic
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
        });
        if (active && res?.ok) {
          onSessionUpdate(res);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    const timer = window.setInterval(poll, VS_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [client, room.roomCode, playerToken, onSessionUpdate]);

  // Keyboard support for Givens editing & arrow movement
  useEffect(() => {
    if (mySubmitted) return undefined;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (tool === 'givens' && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const d = Number(e.key);
        setGivens((prev) => {
          const next = prev.slice();
          next[selectedCell] = d;
          return next;
        });
        setStatusMessage(null);
        soundEngine.playClick();
      } else if (tool === 'givens' && (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0')) {
        e.preventDefault();
        setGivens((prev) => {
          const next = prev.slice();
          next[selectedCell] = 0;
          return next;
        });
        setStatusMessage(null);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCell((idx) => toIndex((getRow(idx) + 8) % 9, getCol(idx)));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCell((idx) => toIndex((getRow(idx) + 1) % 9, getCol(idx)));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedCell((idx) => toIndex(getRow(idx), (getCol(idx) + 8) % 9));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedCell((idx) => toIndex(getRow(idx), (getCol(idx) + 1) % 9));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mySubmitted, tool, selectedCell]);

  const handleCellClick = useCallback(
    (idx) => {
      if (mySubmitted) return;
      setSelectedCell(idx);
      setStatusMessage(null);

      if (tool === 'givens' || tool === 'sandwich') return;

      if (LINE_TOOLS.includes(tool)) {
        setDraftLine((prev) => {
          if (prev.length > 0 && prev[prev.length - 1] === idx) {
            return prev.slice(0, -1);
          }
          if (prev.includes(idx)) return prev;
          return [...prev, idx];
        });
        soundEngine.playClick();
        return;
      }

      if (tool === 'killer') {
        setDraftCage((prev) =>
          prev.includes(idx)
            ? prev.filter((c) => c !== idx)
            : [...prev, idx].sort((a, b) => a - b)
        );
        soundEngine.playClick();
        return;
      }

      if (['kropki_white', 'kropki_black', 'xv_X', 'xv_V'].includes(tool)) {
        if (pairAnchor === null) {
          setPairAnchor(idx);
          return;
        }
        if (pairAnchor === idx) {
          setPairAnchor(null);
          return;
        }
        if (!areOrthogonallyAdjacent(pairAnchor, idx)) {
          setPairAnchor(idx);
          return;
        }
        const a = Math.min(pairAnchor, idx);
        const b = Math.max(pairAnchor, idx);
        setPairAnchor(null);
        soundEngine.playClick();

        if (tool === 'kropki_white' || tool === 'kropki_black') {
          const dotType = tool === 'kropki_white' ? 'white' : 'black';
          setVariants((prev) => {
            const exists = prev.kropki.some((k) => k.a === a && k.b === b && k.type === dotType);
            const filtered = prev.kropki.filter((k) => !(k.a === a && k.b === b));
            return {
              ...prev,
              kropki: exists ? filtered : [...filtered, { a, b, type: dotType }],
            };
          });
        } else {
          const xvType = tool === 'xv_X' ? 'X' : 'V';
          setVariants((prev) => {
            const exists = prev.xv.some((x) => x.a === a && x.b === b && x.type === xvType);
            const filtered = prev.xv.filter((x) => !(x.a === a && x.b === b));
            return {
              ...prev,
              xv: exists ? filtered : [...filtered, { a, b, type: xvType }],
            };
          });
        }
        return;
      }

      if (tool === 'evenodd') {
        soundEngine.playClick();
        setVariants((prev) => {
          const isEven = prev.parity.even.includes(idx);
          const isOdd = prev.parity.odd.includes(idx);
          let nextEven = prev.parity.even.filter((c) => c !== idx);
          let nextOdd = prev.parity.odd.filter((c) => c !== idx);
          if (!isEven && !isOdd) {
            nextEven = [...nextEven, idx].sort((a, b) => a - b);
          } else if (isEven) {
            nextOdd = [...nextOdd, idx].sort((a, b) => a - b);
          }
          return { ...prev, parity: { even: nextEven, odd: nextOdd } };
        });
      }
    },
    [mySubmitted, tool, pairAnchor]
  );

  const handleAddLine = () => {
    const minLen = tool === 'between' || tool === 'zipper' ? 3 : 2;
    if (draftLine.length < minLen) {
      setStatusMessage({ ok: false, text: `Select at least ${minLen} cells for ${tool}.` });
      return;
    }
    if (tool === 'zipper' && draftLine.length % 2 === 0) {
      setStatusMessage({ ok: false, text: 'Zipper line requires an ODD number of cells (3, 5, 7).' });
      return;
    }
    const key = LINE_KEY_MAP[tool];
    setVariants((prev) => ({
      ...prev,
      [key]: [...prev[key], draftLine.slice()],
    }));
    setDraftLine([]);
    setStatusMessage(null);
    soundEngine.playValidPlace(2);
  };

  const handleAddCage = () => {
    if (draftCage.length === 0) return;
    const sum = Number(cageSumInput);
    if (!Number.isInteger(sum) || sum < 1 || sum > 45) {
      setStatusMessage({ ok: false, text: 'Cage sum must be an integer between 1 and 45.' });
      return;
    }
    setVariants((prev) => ({
      ...prev,
      cages: [...prev.cages, { cells: draftCage.slice(), sum }],
    }));
    setDraftCage([]);
    setStatusMessage(null);
    soundEngine.playValidPlace(2);
  };

  const handleSaveSandwich = () => {
    const trimmed = sandwichVal.trim();
    setVariants((prev) => {
      const nextSide = { ...prev.sandwich[sandwichAxis] };
      if (trimmed === '') {
        delete nextSide[sandwichIdx];
      } else {
        const n = Number(trimmed);
        if (!Number.isInteger(n) || n < 0 || n > 35) {
          setStatusMessage({ ok: false, text: 'Sandwich clue must be 0–35 (or empty to remove).' });
          return prev;
        }
        nextSide[sandwichIdx] = n;
      }
      setStatusMessage(null);
      return {
        ...prev,
        sandwich: { ...prev.sandwich, [sandwichAxis]: nextSide },
      };
    });
    soundEngine.playClick();
  };

  const handleGenerateStarter = (randomVariant = false) => {
    soundEngine.playClick();
    if (randomVariant) {
      const generated = generateRandomVersusCustomBoard();
      setGivens(parseGridValues(generated.givens));
      setVariants(normalizeVariants(generated.variants));
      setStatusMessage({ ok: true, text: `Loaded a verified ${generated.title} template. Edit freely!` });
      return;
    }
    const sol = generateSolvedGrid();
    const puzzle = sol.slice();
    const order = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - 0.5);
    let clues = 81;
    for (const idx of order) {
      if (clues <= 34) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      const res = solveWithVariants(puzzle, createEmptyVariants(), 2, 22000);
      if (!res.aborted && res.count === 1) clues--;
      else puzzle[idx] = saved;
    }
    setGivens(puzzle);
    setVariants(createEmptyVariants());
    setStatusMessage({ ok: true, text: 'Generated a fresh unique 34-given Classic base grid.' });
  };

  const handleClearAll = () => {
    setGivens(new Array(81).fill(0));
    setVariants(createEmptyVariants());
    setDraftLine([]);
    setDraftCage([]);
    setPairAnchor(null);
    setStatusMessage(null);
    soundEngine.playErase();
  };

  const submitValidatedBoard = useCallback(
    async (boardPayload) => {
      setSubmitting(true);
      try {
        const res = await client.submitCustomBoard({
          roomCode: room.roomCode,
          playerToken,
          board: boardPayload,
        });
        soundEngine.playVictory();
        onSessionUpdate(res);
      } catch (err) {
        setStatusMessage({ ok: false, text: err?.message || 'Failed to submit board.' });
      } finally {
        setSubmitting(false);
      }
    },
    [client, room.roomCode, playerToken, onSessionUpdate]
  );

  const handleValidateAndSubmit = useCallback(async () => {
    if (submitting || mySubmitted) return;
    setStatusMessage(null);

    const solved = solveWithVariants(givens, variants, 2, 130000);
    if (solved.aborted) {
      setStatusMessage({
        ok: false,
        text: 'Search limit reached — add a few more givens or variant clues and validate again.',
      });
      soundEngine.playMistake();
      return;
    }
    if (solved.count === 0) {
      setStatusMessage({
        ok: false,
        text: 'Invalid puzzle: no valid solution exists for these givens and variant constraints.',
      });
      soundEngine.playMistake();
      return;
    }
    if (solved.count > 1) {
      setStatusMessage({
        ok: false,
        text: 'Multiple solutions found (not unique yet). Add more givens or variant clues before submitting.',
      });
      soundEngine.playMistake();
      return;
    }

    const vCheck = validateVariantsAgainstSolution(solved.solution, variants);
    if (!vCheck.valid) {
      setStatusMessage({ ok: false, text: vCheck.errors[0] || 'Variant constraint conflict.' });
      soundEngine.playMistake();
      return;
    }

    const emptyCount = givens.filter((v) => v === 0).length;
    if (emptyCount < 5) {
      setStatusMessage({
        ok: false,
        text: 'Leave at least 5 empty cells for your opponent to solve!',
      });
      soundEngine.playMistake();
      return;
    }

    const autoTags = detectActiveVariantTags(variants);
    const boardPayload = {
      id: `vs-custom-${playerSlot}-${Date.now().toString(36)}`,
      title: boardTitle.trim() || `${me?.playerName || 'Player'}'s Board`,
      difficulty: 'Custom',
      estTime: 'Versus',
      tags: autoTags,
      givens: serializeGridValues(givens),
      solution: serializeGridValues(solved.solution),
      variants: compactVariants(variants),
    };

    await submitValidatedBoard(boardPayload);
  }, [
    submitting,
    mySubmitted,
    givens,
    variants,
    boardTitle,
    playerSlot,
    me?.playerName,
    submitValidatedBoard,
  ]);

  // Timer expiry auto-fallback so matches never deadlock
  useEffect(() => {
    if (secondsLeft > 0 || mySubmitted || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    const runFallback = async () => {
      const check = solveWithVariants(givens, variants, 2, 60000);
      const emptyCount = givens.filter((v) => v === 0).length;
      if (!check.aborted && check.count === 1 && emptyCount >= 5) {
        const vCheck = validateVariantsAgainstSolution(check.solution, variants);
        if (vCheck.valid) {
          await submitValidatedBoard({
            id: `vs-custom-${playerSlot}-${Date.now().toString(36)}`,
            title: boardTitle.trim() || `${me?.playerName || 'Player'}'s Board`,
            difficulty: 'Custom',
            estTime: 'Versus',
            tags: detectActiveVariantTags(variants),
            givens: serializeGridValues(givens),
            solution: serializeGridValues(check.solution),
            variants: compactVariants(variants),
          });
          return;
        }
      }
      const fallback = generateRandomVersusCustomBoard();
      fallback.title = `${me?.playerName || 'Auto'}'s Fallback Board`;
      setStatusMessage({
        ok: true,
        text: "Time's up! Auto-submitted a verified fallback board.",
      });
      await submitValidatedBoard(fallback);
    };
    runFallback();
  }, [secondsLeft, mySubmitted, givens, variants, boardTitle, playerSlot, me?.playerName, submitValidatedBoard]);

  // Preview variants including active draft line/cage
  const previewVariants = useMemo(() => {
    const v = normalizeVariants(variants);
    if (LINE_TOOLS.includes(tool) && draftLine.length >= 2) {
      const k = LINE_KEY_MAP[tool];
      v[k] = [...v[k], draftLine];
    }
    if (tool === 'killer' && draftCage.length >= 1) {
      v.cages = [...v.cages, { cells: draftCage, sum: Number(cageSumInput) || '?' }];
    }
    return v;
  }, [variants, tool, draftLine, draftCage, cageSumInput]);

  const activeTags = useMemo(() => detectActiveVariantTags(variants), [variants]);
  const givensMask = useMemo(() => givens.map((v) => v !== 0), [givens]);
  const emptyNotes = useMemo(() => Array.from({ length: 81 }, () => []), []);
  const activeToolMeta = BUILDER_TOOLS.find((t) => t.id === tool) || BUILDER_TOOLS[0];
  const emptyCellsCount = useMemo(() => givens.filter((v) => v === 0).length, [givens]);

  const removeLastOfTool = () => {
    if (LINE_TOOLS.includes(tool)) {
      const k = LINE_KEY_MAP[tool];
      setVariants((prev) => ({ ...prev, [k]: prev[k].slice(0, -1) }));
    } else if (tool === 'killer') {
      setVariants((prev) => ({ ...prev, cages: prev.cages.slice(0, -1) }));
    } else if (tool === 'kropki_white' || tool === 'kropki_black') {
      setVariants((prev) => ({ ...prev, kropki: prev.kropki.slice(0, -1) }));
    } else if (tool === 'xv_X' || tool === 'xv_V') {
      setVariants((prev) => ({ ...prev, xv: prev.xv.slice(0, -1) }));
    }
    soundEngine.playErase();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onLeaveMatch}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Leave</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-black tracking-tight text-[var(--ink-primary)] sm:text-base">
                  Build Opponent&apos;s Board
                </h1>
                <span className="font-tabular hidden rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)] sm:inline">
                  {room.roomCode}
                </span>
              </div>
              <div className="mt-0.5 hidden flex-wrap gap-1 sm:flex">
                {activeTags.map((t) => (
                  <ModeTagBadge key={t} variantId={t} compact />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 4-Minute Build Countdown */}
            <div
              className={`game-card inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-tabular text-xs font-black ${
                secondsLeft <= 30
                  ? 'border-[var(--accent-rose)] text-[var(--accent-rose)]'
                  : 'text-[var(--ink-primary)]'
              }`}
            >
              <IconClock className="h-3.5 w-3.5" />
              <span>{formatDuration(secondsLeft)}</span>
            </div>

            {/* Opponent Status */}
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                oppSubmitted
                  ? 'bg-[var(--accent-teal)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              {opponent?.playerName || 'Opponent'}: {oppSubmitted ? 'Submitted ✓' : 'Building...'}
            </span>

            <button
              type="button"
              onClick={() => onOpenRules(activeTags)}
              className="btn-soft-3d hidden items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold sm:inline-flex"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span>Rules</span>
            </button>

            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} className="!h-9 !w-9" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-3 py-4 sm:px-6 sm:py-5">
        {mySubmitted ? (
          <div className="game-card mx-auto my-8 flex w-full max-w-md flex-col items-center rounded-3xl p-7 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]">
              <IconCheck className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-black text-[var(--ink-primary)]">
              Board Validated &amp; Submitted!
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Waiting for <strong>{opponent?.playerName || 'your opponent'}</strong> to finish building their puzzle. As soon as both boards are locked in, you&apos;ll swap and start playing automatically!
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-xs font-bold text-[var(--ink-secondary)]">
              <IconClock className="h-4 w-4 text-[var(--accent-coral)]" />
              <span>Polling every 1.5s...</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,520px)_1fr]">
            {/* Left: Interactive 9×9 Builder Board */}
            <div className="mx-auto w-full max-w-[520px]">
              <SudokuBoard
                values={givens}
                givens={givensMask}
                notes={emptyNotes}
                variants={previewVariants}
                selectedIndex={selectedCell}
                showCoords={options.showCoords}
                mistakeFlash={null}
                boardShakeSeq={0}
                unitPulse={null}
                onSelectCell={handleCellClick}
              />

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-bold text-[var(--ink-secondary)]">
                <span>
                  Cell: <strong className="font-tabular text-[var(--ink-primary)]">{formatCoord(selectedCell)}</strong>
                  {pairAnchor !== null && (
                    <span className="ml-2 text-[var(--accent-coral)]">
                      Anchor: {formatCoord(pairAnchor)} (click neighbor)
                    </span>
                  )}
                </span>
                <span className="font-tabular">
                  Givens: {81 - emptyCellsCount} · Empty: {emptyCellsCount}
                </span>
              </div>
            </div>

            {/* Right: Builder Toolbox & Submit */}
            <div className="flex flex-col gap-3.5">
              {/* Board Name + Quick Templates */}
              <div className="game-card rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    maxLength={48}
                    value={boardTitle}
                    onChange={(e) => setBoardTitle(e.target.value)}
                    placeholder="Board title"
                    className="min-w-0 flex-1 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2 text-xs font-extrabold text-[var(--ink-primary)] focus:border-[var(--accent-coral)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleGenerateStarter(false)}
                    className="btn-soft-3d rounded-xl px-3 py-2 text-[11px] font-extrabold"
                  >
                    Classic Base
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateStarter(true)}
                    className="btn-soft-3d inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-extrabold text-[var(--accent-teal)]"
                  >
                    <IconSparkles className="h-3.5 w-3.5" />
                    <span>Random Variant</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    aria-label="Clear board"
                    title="Clear entire board"
                    className="btn-soft-3d rounded-xl p-2 text-[var(--accent-rose)]"
                  >
                    <IconTrash className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Tool Palette (Givens + All 11 Variants) */}
              <div className="game-card rounded-2xl p-4">
                <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Builder Tools (Classic + 11 Variants)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BUILDER_TOOLS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTool(t.id);
                        soundEngine.playClick();
                      }}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-all ${
                        tool === t.id
                          ? 'btn-primary-3d'
                          : 'btn-soft-3d text-[var(--ink-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-[var(--ink-secondary)]">{activeToolMeta.hint}</p>

                {/* Context Tool Panel */}
                {tool === 'givens' && (
                  <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setGivens((prev) => {
                            const next = prev.slice();
                            next[selectedCell] = d;
                            return next;
                          });
                          setStatusMessage(null);
                          soundEngine.playClick();
                        }}
                        className="btn-soft-3d rounded-xl py-2 font-tabular text-sm font-black text-[var(--ink-primary)]"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setGivens((prev) => {
                          const next = prev.slice();
                          next[selectedCell] = 0;
                          return next;
                        });
                        soundEngine.playErase();
                      }}
                      className="btn-soft-3d rounded-xl py-2 text-xs font-extrabold text-[var(--accent-rose)]"
                    >
                      Clr
                    </button>
                  </div>
                )}

                {LINE_TOOLS.includes(tool) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="font-tabular rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)]">
                      Draft ({draftLine.length}): {draftLine.map(formatCoord).join(' → ') || 'Click cells'}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddLine}
                      className="btn-teal-3d rounded-xl px-3 py-1.5 text-xs font-extrabold"
                    >
                      Add Line
                    </button>
                    {draftLine.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDraftLine([])}
                        className="btn-soft-3d rounded-xl px-2.5 py-1.5 text-xs font-bold"
                      >
                        Clear Draft
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={removeLastOfTool}
                      className="btn-soft-3d rounded-xl px-2.5 py-1.5 text-xs font-bold text-[var(--accent-rose)]"
                    >
                      Undo Last
                    </button>
                  </div>
                )}

                {tool === 'killer' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="font-tabular rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)]">
                      Cells ({draftCage.length}): {draftCage.map(formatCoord).join(', ') || 'None'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={45}
                      value={cageSumInput}
                      onChange={(e) => setCageSumInput(e.target.value)}
                      className="font-tabular w-16 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-2 py-1.5 text-center text-xs font-extrabold text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCage}
                      className="btn-teal-3d rounded-xl px-3 py-1.5 text-xs font-extrabold"
                    >
                      Add Cage
                    </button>
                    <button
                      type="button"
                      onClick={removeLastOfTool}
                      className="btn-soft-3d rounded-xl px-2.5 py-1.5 text-xs font-bold text-[var(--accent-rose)]"
                    >
                      Undo Cage
                    </button>
                  </div>
                )}

                {(tool === 'kropki_white' || tool === 'kropki_black' || tool === 'xv_X' || tool === 'xv_V') && (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={removeLastOfTool}
                      className="btn-soft-3d rounded-xl px-3 py-1.5 text-xs font-bold text-[var(--accent-rose)]"
                    >
                      Remove Last Mark
                    </button>
                  </div>
                )}

                {tool === 'sandwich' && (
                  <div className="mt-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={sandwichAxis}
                        onChange={(e) => {
                          const ax = e.target.value;
                          setSandwichAxis(ax);
                          const existing = variants.sandwich[ax][sandwichIdx];
                          setSandwichVal(existing !== undefined ? String(existing) : '');
                        }}
                        className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink-primary)]"
                      >
                        <option value="rows">Row</option>
                        <option value="cols">Column</option>
                      </select>
                      <select
                        value={sandwichIdx}
                        onChange={(e) => {
                          const i = Number(e.target.value);
                          setSandwichIdx(i);
                          const existing = variants.sandwich[sandwichAxis][i];
                          setSandwichVal(existing !== undefined ? String(existing) : '');
                        }}
                        className="font-tabular rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink-primary)]"
                      >
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <option key={n} value={n}>
                            {sandwichAxis === 'rows' ? `R${n + 1}` : `C${n + 1}`}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={sandwichVal}
                        onChange={(e) => setSandwichVal(e.target.value)}
                        placeholder="0–35 or blank"
                        className="font-tabular w-24 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink-primary)]"
                      />
                      <button
                        type="button"
                        onClick={handleSaveSandwich}
                        className="btn-teal-3d rounded-xl px-3 py-1.5 text-xs font-extrabold"
                      >
                        Set Clue
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Validation Feedback */}
              {statusMessage && (
                <div
                  role="status"
                  className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                    statusMessage.ok
                      ? 'border-[var(--accent-teal)]/50 bg-[var(--accent-teal)]/10 text-[var(--accent-teal)]'
                      : 'border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 text-[var(--accent-rose)]'
                  }`}
                >
                  {statusMessage.text}
                </div>
              )}

              {/* Primary CTA: Validate & Submit Board */}
              <button
                type="button"
                disabled={submitting}
                onClick={handleValidateAndSubmit}
                className="btn-primary-3d flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-sm font-black tracking-wide"
              >
                <IconCheck className="h-5 w-5" />
                <span>
                  {submitting
                    ? 'Validating & Submitting...'
                    : 'Validate & Submit Board'}
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
