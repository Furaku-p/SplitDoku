import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { VARIANT_FOLDERS, VARIANT_MAP } from '../data/variantCatalog.js';
import {
  areOrthogonallyAdjacent,
  formatCoord,
  generateSolvedGrid,
  getRow,
  getCol,
  toIndex,
  getRowIndices,
  getColIndices,
  computeSandwichSum,
} from '../engine/sudokuEngine.js';
import {
  normalizeVariants,
  detectActiveVariantTags,
  solveWithVariants,
  validateVariantsAgainstSolution,
  createEmptyVariants,
} from '../engine/variantEngine.js';
import {
  parseGridValues,
  serializeGridValues,
  generateDefaultLevelsExportCode,
  cloneDefaultLevels,
  DURATION_TIERS,
  normalizeDurationTier,
} from '../state/storage.js';
import { SudokuBoard } from './SudokuBoard.jsx';
import {
  VariantSymbol,
  IconArrowLeft,
  IconPlus,
  IconTrash,
  IconCopy,
  IconDownload,
  IconChevronUp,
  IconChevronDown,
  IconCheck,
  IconPlay,
  IconSparkles,
  IconClose,
} from './Icons.jsx';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert'];

const STUDIO_TOOLS = [
  { id: 'givens', label: 'Givens', group: 'grid', hint: 'Select cells and type 1–9 to set starting clues.' },
  { id: 'solution', label: 'Solution', group: 'grid', hint: 'Select cells and type 1–9 to edit the reference solution.' },
  { id: 'thermo', label: 'Thermo', group: 'line', hint: 'Pick cells from bulb → tip, then Add Line.' },
  { id: 'palindrome', label: 'Palindrome', group: 'line', hint: 'Pick cells along the symmetric line, then Add Line.' },
  { id: 'between', label: 'Between', group: 'line', hint: 'Pick start circle → interior → end circle (min 3 cells).' },
  { id: 'whispers', label: 'Whispers', group: 'line', hint: 'Pick cells for German Whispers line (diff ≥ 5).' },
  { id: 'arrow', label: 'Arrow', group: 'line', hint: '1st cell = bulb circle, remaining cells = arrow shaft.' },
  { id: 'zipper', label: 'Zipper', group: 'line', hint: 'Pick an ODD number of cells (3, 5, 7); middle is center sum.' },
  { id: 'killer', label: 'Killer Cage', group: 'cage', hint: 'Toggle cells to build a cage, set sum, then Add Cage.' },
  { id: 'kropki_white', label: 'Kropki ○', group: 'pair', hint: 'Select two orthogonally adjacent cells to toggle a White dot.' },
  { id: 'kropki_black', label: 'Kropki ●', group: 'pair', hint: 'Select two orthogonally adjacent cells to toggle a Black dot.' },
  { id: 'xv_X', label: 'XV: X', group: 'pair', hint: 'Select two orthogonally adjacent cells to toggle an X (sum 10).' },
  { id: 'xv_V', label: 'XV: V', group: 'pair', hint: 'Select two orthogonally adjacent cells to toggle a V (sum 5).' },
  { id: 'evenodd', label: 'Even / Odd', group: 'cell', hint: 'Toggle cells to cycle: None → Even (Square) → Odd (Circle).' },
  { id: 'sandwich', label: 'Sandwich', group: 'outer', hint: 'Click outer Row/Col buttons, or press R / C on the active cell.' },
];

function getToolShortcutSummary(tool, group) {
  if (group === 'grid') {
    return 'Arrows: Move · 1–9: Fill · 0/Del/Backspace: Clear';
  }
  if (group === 'line') {
    return 'Arrows: Move · Space: Pick/Step Back · Backspace: Undo Step · Enter / Ctrl+Enter: Add Line · Esc: Clear';
  }
  if (tool === 'killer') {
    return 'Arrows: Move · Space: Toggle Cell · Backspace: Remove Last · Enter / Ctrl+Enter: Add Cage · Esc: Clear';
  }
  if (group === 'pair') {
    return 'Arrows: Move · Space/Enter: Set Anchor / Toggle Neighbor · Esc/Del: Clear Anchor';
  }
  if (tool === 'evenodd') {
    return 'Arrows: Move · Space/Enter: Cycle Parity · 0/Del/Backspace: Clear Cell';
  }
  if (tool === 'sandwich') {
    return 'Arrows: Move · R: Edit Row Clue · C: Edit Col Clue';
  }
  return 'Arrows: Move';
}

function compactVariantsForSave(raw) {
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

export function BoardStudioScreen({
  initialFolderId = 'classic',
  levels,
  onUpdateLevels,
  onClearBoardSave,
  onLockDev,
  onBack,
  onTestPlay,
}) {
  const [folderId, setFolderId] = useState(initialFolderId);
  const folderBoards = levels[folderId] || [];
  const [selectedBoardId, setSelectedBoardId] = useState(() => folderBoards[0]?.id || '');

  // Keep selectedBoardId synced when switching folders
  useEffect(() => {
    const list = levels[folderId] || [];
    if (!list.some((b) => b.id === selectedBoardId)) {
      setSelectedBoardId(list[0]?.id || '');
    }
  }, [folderId, levels, selectedBoardId]);

  const activeBoard = useMemo(
    () => folderBoards.find((b) => b.id === selectedBoardId) || folderBoards[0] || null,
    [folderBoards, selectedBoardId]
  );

  // Editable draft copy of active board
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [estTime, setEstTime] = useState('Medium');
  const [tags, setTags] = useState(['classic']);
  const [givens, setGivens] = useState(() => new Array(81).fill(0));
  const [solution, setSolution] = useState(() => new Array(81).fill(0));
  const [variants, setVariants] = useState(() => createEmptyVariants());

  // Studio tool states
  const [tool, setTool] = useState('givens');
  const [selectedCell, setSelectedCell] = useState(0);
  const [draftLine, setDraftLine] = useState([]);
  const [draftCage, setDraftCage] = useState([]);
  const [cageSumInput, setCageSumInput] = useState('15');
  const [pairAnchor, setPairAnchor] = useState(null);
  const [sandwichPrompt, setSandwichPrompt] = useState(null); // { axis: 'rows' | 'cols', index: number, value: string }
  const [validationResult, setValidationResult] = useState(null);
  const [saveToast, setSaveToast] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [copiedExport, setCopiedExport] = useState(false);
  const boardContainerRef = useRef(null);
  const activeToolMeta = useMemo(() => STUDIO_TOOLS.find((t) => t.id === tool), [tool]);

  const focusGridCell = useCallback((idx) => {
    window.requestAnimationFrame(() => {
      const btn = boardContainerRef.current?.querySelector(`[data-cell-index="${idx}"]`);
      btn?.focus({ preventScroll: true });
    });
  }, []);

  // Sync draft state whenever activeBoard switches
  useEffect(() => {
    if (!activeBoard) return;
    setTitle(activeBoard.title || 'Untitled Board');
    setDifficulty(activeBoard.difficulty || 'Medium');
    setEstTime(normalizeDurationTier(activeBoard.estTime));
    setTags(
      Array.isArray(activeBoard.tags) && activeBoard.tags.length > 0
        ? activeBoard.tags
        : detectActiveVariantTags(activeBoard.variants)
    );
    setGivens(parseGridValues(activeBoard.givens));
    setSolution(parseGridValues(activeBoard.solution));
    setVariants(normalizeVariants(activeBoard.variants));
    setDraftLine([]);
    setDraftCage([]);
    setPairAnchor(null);
    setValidationResult(null);
  }, [activeBoard?.id]);

  // Clear tool drafts when changing tool
  useEffect(() => {
    setDraftLine([]);
    setDraftCage([]);
    setPairAnchor(null);
    setSandwichPrompt(null);
  }, [tool]);

  const showToast = (msg) => {
    setSaveToast(msg);
    window.setTimeout(() => setSaveToast(''), 2200);
  };

  const commitDraftToLevels = useCallback(
    (customOverrides = {}) => {
      if (!activeBoard) return;
      const nextBoard = {
        ...activeBoard,
        title: (customOverrides.title ?? title).trim() || 'Untitled Board',
        difficulty: customOverrides.difficulty ?? difficulty,
        estTime: normalizeDurationTier(customOverrides.estTime ?? estTime),
        tags: (customOverrides.tags ?? tags).length ? customOverrides.tags ?? tags : ['classic'],
        givens: serializeGridValues(customOverrides.givens ?? givens),
        solution: serializeGridValues(customOverrides.solution ?? solution),
        variants: compactVariantsForSave(customOverrides.variants ?? variants),
      };

      const nextList = (levels[folderId] || []).map((b) =>
        b.id === activeBoard.id ? nextBoard : b
      );
      onUpdateLevels({ ...levels, [folderId]: nextList });
      showToast('Board saved');
      return nextBoard;
    },
    [activeBoard, title, difficulty, estTime, tags, givens, solution, variants, levels, folderId, onUpdateLevels]
  );

  // Handle cell click according to active studio tool
  const handleCellClick = useCallback(
    (idx) => {
      setSelectedCell(idx);

      if (tool === 'givens' || tool === 'solution' || tool === 'sandwich') {
        return;
      }

      // Line tools
      if (['thermo', 'palindrome', 'between', 'whispers', 'arrow', 'zipper'].includes(tool)) {
        setDraftLine((prev) => {
          if (prev.length > 0 && prev[prev.length - 1] === idx) {
            return prev.slice(0, -1); // click last cell again to step back
          }
          if (prev.includes(idx)) return prev;
          return [...prev, idx];
        });
        return;
      }

      // Killer cage selection
      if (tool === 'killer') {
        setDraftCage((prev) => {
          const exists = prev.includes(idx);
          const next = exists ? prev.filter((c) => c !== idx) : [...prev, idx].sort((a, b) => a - b);
          // Auto-suggest sum from solution if all selected cells have solution digits
          if (next.length > 0 && next.every((c) => solution[c] >= 1 && solution[c] <= 9)) {
            setCageSumInput(String(next.reduce((s, c) => s + solution[c], 0)));
          }
          return next;
        });
        return;
      }

      // Adjacent pair tools (Kropki / XV)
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

      // Even / Odd parity cycling
      if (tool === 'evenodd') {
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
          return {
            ...prev,
            parity: { even: nextEven, odd: nextOdd },
          };
        });
      }
    },
    [tool, pairAnchor, solution]
  );

  const handleAddDraftLine = useCallback(() => {
    const minLen = tool === 'between' || tool === 'zipper' ? 3 : 2;
    if (draftLine.length < minLen) {
      setValidationResult({ ok: false, message: `Need at least ${minLen} cells for ${tool}.` });
      return;
    }
    if (tool === 'zipper' && draftLine.length % 2 === 0) {
      setValidationResult({ ok: false, message: 'Zipper line must have an ODD number of cells (3, 5, 7).' });
      return;
    }

    const keyMap = {
      thermo: 'thermos',
      palindrome: 'palindromes',
      between: 'betweens',
      whispers: 'whispers',
      arrow: 'arrows',
      zipper: 'zippers',
    };
    const key = keyMap[tool];
    setVariants((prev) => ({
      ...prev,
      [key]: [...prev[key], draftLine.slice()],
    }));
    setDraftLine([]);
    setValidationResult(null);
  }, [tool, draftLine]);

  const handleAddDraftCage = useCallback(() => {
    if (draftCage.length === 0) return;
    const sum = Number(cageSumInput);
    if (!Number.isInteger(sum) || sum < 1 || sum > 45) {
      setValidationResult({ ok: false, message: 'Enter a valid cage sum (1–45).' });
      return;
    }
    setVariants((prev) => ({
      ...prev,
      cages: [...prev.cages, { cells: draftCage.slice(), sum }],
    }));
    setDraftCage([]);
    setValidationResult(null);
  }, [draftCage, cageSumInput]);

  const handleAutoSolveAndValidate = () => {
    const solved = solveWithVariants(givens, variants, 2, 140000);
    if (solved.aborted) {
      setValidationResult({
        ok: false,
        message: 'Search limit reached — add a few more givens or constraints and try again.',
      });
      return;
    }
    if (solved.count === 0) {
      setValidationResult({
        ok: false,
        message: 'No valid solution exists for the current givens and variant constraints.',
      });
      return;
    }
    if (solved.count > 1) {
      // Still fill first solution as reference, but warn non-unique
      if (solved.solution) setSolution(solved.solution);
      setValidationResult({
        ok: false,
        message: 'Multiple solutions found (not unique yet). Add more givens or variant clues.',
      });
      return;
    }

    const uniqueSol = solved.solution;
    const vCheck = validateVariantsAgainstSolution(uniqueSol, variants);
    if (!vCheck.valid) {
      setValidationResult({ ok: false, message: vCheck.errors[0] });
      return;
    }

    setSolution(uniqueSol);
    const autoTags = detectActiveVariantTags(variants);
    setTags(autoTags);
    setValidationResult({
      ok: true,
      message: 'Unique solution verified and auto-filled! All variant constraints pass.',
    });
  };

  const handleGenerateStarterGrid = () => {
    const sol = generateSolvedGrid();
    const puzzle = sol.slice();
    // Leave 34 givens cleanly
    const indices = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - 0.5);
    let clues = 81;
    for (const idx of indices) {
      if (clues <= 34) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      const res = solveWithVariants(puzzle, createEmptyVariants(), 2, 30000);
      if (!res.aborted && res.count === 1) clues--;
      else puzzle[idx] = saved;
    }
    setGivens(puzzle);
    setSolution(sol);
    setValidationResult({ ok: true, message: 'Generated a fresh unique 34-given base grid.' });
  };

  // Board list operations (3–10 boards per folder)
  const handleAddBoard = () => {
    if (folderBoards.length >= 10) {
      showToast('Max 10 boards per folder');
      return;
    }
    const sol = generateSolvedGrid();
    const puzzle = sol.slice();
    const indices = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - 0.5);
    let clues = 81;
    for (const idx of indices) {
      if (clues <= 36) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      const res = solveWithVariants(puzzle, createEmptyVariants(), 2, 20000);
      if (!res.aborted && res.count === 1) clues--;
      else puzzle[idx] = saved;
    }

    const newBoard = {
      id: `${folderId}-custom-${Date.now().toString(36)}`,
      title: `Custom Board ${folderBoards.length + 1}`,
      difficulty: 'Medium',
      estTime: 'Medium',
      tags: [folderId === 'hybrid' ? 'classic' : folderId],
      givens: serializeGridValues(puzzle),
      solution: serializeGridValues(sol),
      variants: {},
    };

    const nextList = [...folderBoards, newBoard];
    onUpdateLevels({ ...levels, [folderId]: nextList });
    setSelectedBoardId(newBoard.id);
    showToast('New board added');
  };

  const handleDuplicateBoard = (board) => {
    if (folderBoards.length >= 10) {
      showToast('Max 10 boards per folder');
      return;
    }
    const copy = {
      ...JSON.parse(JSON.stringify(board)),
      id: `${folderId}-copy-${Date.now().toString(36)}`,
      title: `${board.title} (Copy)`,
    };
    const nextList = [...folderBoards, copy];
    onUpdateLevels({ ...levels, [folderId]: nextList });
    setSelectedBoardId(copy.id);
    showToast('Board duplicated');
  };

  const handleMoveBoard = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= folderBoards.length) return;
    const nextList = folderBoards.slice();
    [nextList[index], nextList[target]] = [nextList[target], nextList[index]];
    onUpdateLevels({ ...levels, [folderId]: nextList });
  };

  const handleDeleteBoard = (boardId) => {
    if (folderBoards.length <= 1) {
      showToast('Each folder needs at least 1 board');
      return;
    }
    const nextList = folderBoards.filter((b) => b.id !== boardId);
    onUpdateLevels({ ...levels, [folderId]: nextList });
    onClearBoardSave(boardId);
    if (selectedBoardId === boardId) {
      setSelectedBoardId(nextList[0]?.id || '');
    }
    showToast('Board deleted');
  };

  const handleSetDigit = (d) => {
    if (tool === 'solution') {
      setSolution((prev) => {
        const next = prev.slice();
        next[selectedCell] = d;
        return next;
      });
    } else {
      setGivens((prev) => {
        const next = prev.slice();
        next[selectedCell] = d;
        return next;
      });
    }
  };

  const handleOpenSandwichEdit = useCallback(
    (axis, idx) => {
      const existing = variants.sandwich[axis][idx];
      let suggested = existing !== undefined ? String(existing) : '';
      if (suggested === '') {
        const line =
          axis === 'rows'
            ? getRowIndices(idx).map((i) => solution[i])
            : getColIndices(idx).map((i) => solution[i]);
        const calc = computeSandwichSum(line);
        if (calc !== null) suggested = String(calc);
      }
      setSandwichPrompt({ axis, index: idx, value: suggested });
    },
    [variants.sandwich, solution]
  );

  const handleSaveSandwichClue = useCallback(() => {
    if (!sandwichPrompt) return;
    const { axis, index, value } = sandwichPrompt;
    setVariants((prev) => {
      const nextAxis = { ...prev.sandwich[axis] };
      if (value.trim() === '') {
        delete nextAxis[index];
      } else {
        const n = Number(value);
        if (Number.isInteger(n) && n >= 0 && n <= 35) {
          nextAxis[index] = n;
        }
      }
      return {
        ...prev,
        sandwich: { ...prev.sandwich, [axis]: nextAxis },
      };
    });
    setSandwichPrompt(null);
    focusGridCell(selectedCell);
  }, [sandwichPrompt, focusGridCell, selectedCell]);

  // Full keyboard navigation & tool shortcuts for Board Studio
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showExportModal) {
          e.preventDefault();
          setShowExportModal(false);
          return;
        }
        if (sandwichPrompt) {
          e.preventDefault();
          setSandwichPrompt(null);
          focusGridCell(selectedCell);
          return;
        }
        const tagName = e.target?.tagName;
        if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;
        if (draftLine.length > 0 || draftCage.length > 0 || pairAnchor !== null) {
          e.preventDefault();
          setDraftLine([]);
          setDraftCage([]);
          setPairAnchor(null);
        }
        return;
      }

      if (showExportModal) return;

      const tagName = e.target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || e.target?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (activeToolMeta?.group === 'line') {
          e.preventDefault();
          handleAddDraftLine();
        } else if (tool === 'killer') {
          e.preventDefault();
          handleAddDraftCage();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Wrap-around 9x9 grid navigation across all studio tools
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const dRow = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dCol = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        setSelectedCell((prev) => {
          const next = toIndex((getRow(prev) + dRow + 9) % 9, (getCol(prev) + dCol + 9) % 9);
          focusGridCell(next);
          return next;
        });
        return;
      }

      // Digit entry for Givens / Solution (cursor stays on selected cell)
      if (e.key >= '1' && e.key <= '9') {
        if (tool !== 'givens' && tool !== 'solution') return;
        e.preventDefault();
        const d = Number(e.key);
        if (tool === 'givens') {
          setGivens((prev) => {
            const next = prev.slice();
            next[selectedCell] = d;
            return next;
          });
        } else {
          setSolution((prev) => {
            const next = prev.slice();
            next[selectedCell] = d;
            return next;
          });
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        if (tool === 'givens') {
          e.preventDefault();
          setGivens((prev) => {
            const next = prev.slice();
            next[selectedCell] = 0;
            return next;
          });
        } else if (tool === 'solution') {
          e.preventDefault();
          setSolution((prev) => {
            const next = prev.slice();
            next[selectedCell] = 0;
            return next;
          });
        } else if (e.key !== '0' && activeToolMeta?.group === 'line') {
          e.preventDefault();
          setDraftLine((prev) => prev.slice(0, -1));
        } else if (e.key !== '0' && tool === 'killer') {
          e.preventDefault();
          setDraftCage((prev) =>
            prev.includes(selectedCell)
              ? prev.filter((c) => c !== selectedCell)
              : prev.slice(0, -1)
          );
        } else if (e.key !== '0' && activeToolMeta?.group === 'pair') {
          e.preventDefault();
          setPairAnchor(null);
        } else if (tool === 'evenodd') {
          e.preventDefault();
          setVariants((prev) => ({
            ...prev,
            parity: {
              even: prev.parity.even.filter((c) => c !== selectedCell),
              odd: prev.parity.odd.filter((c) => c !== selectedCell),
            },
          }));
        }
        return;
      }

      const isGridCellTarget = Boolean(e.target?.closest?.('[data-cell-index]'));
      const isNonButtonTarget =
        !e.target?.closest?.('button, a, input, select, textarea, [role="button"]');
      const canActOnGrid = isGridCellTarget || isNonButtonTarget;

      if (!canActOnGrid) return;

      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        handleCellClick(selectedCell);
        return;
      }

      if (e.key === 'Enter') {
        if (activeToolMeta?.group === 'line') {
          e.preventDefault();
          handleAddDraftLine();
        } else if (tool === 'killer') {
          e.preventDefault();
          handleAddDraftCage();
        } else if (activeToolMeta?.group === 'pair' || tool === 'evenodd') {
          e.preventDefault();
          handleCellClick(selectedCell);
        }
        return;
      }

      if (tool === 'sandwich') {
        if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleOpenSandwichEdit('rows', getRow(selectedCell));
        } else if (e.key === 'c' || e.key === 'C') {
          e.preventDefault();
          handleOpenSandwichEdit('cols', getCol(selectedCell));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    const suppressCellButtonActivation = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.code !== 'Space') return;
      if (e.target?.closest?.('[data-cell-index]')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keypress', suppressCellButtonActivation, true);
    window.addEventListener('keyup', suppressCellButtonActivation, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keypress', suppressCellButtonActivation, true);
      window.removeEventListener('keyup', suppressCellButtonActivation, true);
    };
  }, [
    showExportModal,
    sandwichPrompt,
    draftLine.length,
    draftCage.length,
    pairAnchor,
    activeToolMeta,
    tool,
    selectedCell,
    focusGridCell,
    handleCellClick,
    handleAddDraftLine,
    handleAddDraftCage,
    handleOpenSandwichEdit,
  ]);

  const exportCode = useMemo(
    () => (showExportModal ? generateDefaultLevelsExportCode(levels) : ''),
    [showExportModal, levels]
  );

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportCode);
      setCopiedExport(true);
      window.setTimeout(() => setCopiedExport(false), 1800);
    } catch {
      setCopiedExport(false);
    }
  };

  const handleDownloadExport = () => {
    const blob = new Blob([exportCode], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'defaultLevels.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const displayValues = tool === 'solution' ? solution : givens;
  const displayGivensMask = useMemo(
    () => displayValues.map((v) => tool === 'givens' && v !== 0),
    [displayValues, tool]
  );
  const emptyNotes = useMemo(() => Array.from({ length: 81 }, () => []), []);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-card)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[#2d3340]"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>Exit Studio</span>
            </button>
            <div>
              <h1 className="font-mono text-sm font-bold tracking-wider text-[var(--ink-primary)]">
                BOARD STUDIO
              </h1>
              <p className="hidden text-[11px] text-[var(--ink-secondary)] sm:block">
                Create, validate, reorder (3–10 per folder) & export defaultLevels.js
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {saveToast && (
              <span className="rounded-md border border-[#5f9e7e]/45 bg-[#5f9e7e]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#5f9e7e]">
                {saveToast}
              </span>
            )}
            <span className="hidden rounded-md border border-[#c99352]/45 bg-[#c99352]/14 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-[#c99352] md:inline-block">
              DEV MODE (#dev)
            </span>
            {onLockDev && (
              <button
                type="button"
                onClick={onLockDev}
                className="rounded-lg border border-[#c46d64]/45 bg-[#c46d64]/12 px-2.5 py-1.5 text-xs font-semibold text-[#c46d64] transition-colors hover:bg-[#c46d64]/22"
              >
                Lock Dev
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                commitDraftToLevels();
                setShowExportModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c99352]/50 bg-[#c99352]/18 px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[#c99352]/28"
            >
              <IconDownload className="h-3.5 w-3.5 text-[#c99352]" />
              <span>Export Levels Code</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const saved = commitDraftToLevels();
                if (saved) onTestPlay(folderId, saved.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5f9e7e] px-3 py-1.5 text-xs font-bold text-[#13161c] hover:opacity-95"
            >
              <IconPlay className="h-3.5 w-3.5" />
              <span>Save & Play</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Studio Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-4 py-5 xl:grid-cols-[260px_minmax(0,1fr)_310px]">
        {/* COLUMN 1: Folder & Board Manager */}
        <section className="flex flex-col gap-3 rounded-sm border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
          <div>
            <label
              htmlFor="studio-folder-select"
              className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
            >
              Variant Folder (13)
            </label>
            <select
              id="studio-folder-select"
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#373f51] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] focus:border-[#6085a8] focus:outline-none"
            >
              {VARIANT_FOLDERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({(levels[f.id] || []).length})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              Boards ({folderBoards.length}/10)
            </span>
            <button
              type="button"
              onClick={handleAddBoard}
              disabled={folderBoards.length >= 10}
              className="inline-flex items-center gap-1 rounded-lg border border-[#6085a8]/50 bg-[#6085a8]/18 px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[#6085a8]/30 disabled:opacity-40"
            >
              <IconPlus className="h-3 w-3" />
              New Board
            </button>
          </div>

          <div className="flex max-h-[420px] flex-col gap-1.5 overflow-y-auto pr-0.5">
            {folderBoards.map((b, idx) => {
              const isSelected = activeBoard?.id === b.id;
              return (
                <div
                  key={b.id}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition-colors ${
                    isSelected
                      ? 'border-[#6085a8] bg-[var(--bg-subtle)]'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)] hover:bg-[#1e232d]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedBoardId(b.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                      {idx + 1}. {b.title}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--ink-secondary)]">
                      {b.difficulty} · {normalizeDurationTier(b.estTime)}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleMoveBoard(idx, -1)}
                      disabled={idx === 0}
                      title="Move Up"
                      className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[#2d3340] hover:text-[var(--ink-primary)] disabled:opacity-25"
                    >
                      <IconChevronUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveBoard(idx, 1)}
                      disabled={idx === folderBoards.length - 1}
                      title="Move Down"
                      className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[#2d3340] hover:text-[var(--ink-primary)] disabled:opacity-25"
                    >
                      <IconChevronDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateBoard(b)}
                      disabled={folderBoards.length >= 10}
                      title="Duplicate Board"
                      className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[#2d3340] hover:text-[var(--ink-primary)] disabled:opacity-25"
                    >
                      <IconCopy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBoard(b.id)}
                      disabled={folderBoards.length <= 1}
                      title="Delete Board"
                      className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[#c46d64]/20 hover:text-[#c46d64] disabled:opacity-25"
                    >
                      <IconTrash className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* COLUMN 2: Interactive 9×9 Grid + Tool Palette */}
        <section className="flex flex-col gap-3.5">
          {/* Interactive Tool Palette */}
          <div className="rounded-sm border border-[var(--border-card)] bg-[var(--bg-card)] p-3">
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_TOOLS.map((t) => {
                const active = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTool(t.id);
                      focusGridCell(selectedCell);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-[#6085a8] bg-[#6085a8]/25 text-[var(--ink-primary)]'
                        : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {activeToolMeta?.hint && (
              <p className="mt-2.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                {activeToolMeta.hint}
                {pairAnchor !== null && (
                  <span className="ml-2 text-[#c99352]">
                    Anchor: {formatCoord(pairAnchor)} (move to neighbor & press Space/Enter)
                  </span>
                )}
              </p>
            )}

            <p className="mt-1.5 font-mono text-[10px] text-[var(--ink-secondary)]/85">
              <span className="text-[var(--accent-coral)]">Cell {formatCoord(selectedCell)}</span>
              {' · '}
              {getToolShortcutSummary(tool, activeToolMeta?.group)}
            </p>

            {/* Line Builder Action Bar */}
            {activeToolMeta?.group === 'line' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-card)] pt-2.5">
                <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  Draft ({draftLine.length} cells):{' '}
                  {draftLine.length ? draftLine.map(formatCoord).join(' → ') : 'Click cells on grid'}
                </span>
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftLine([])}
                    disabled={!draftLine.length}
                    className="rounded-lg border border-[#373f51] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] disabled:opacity-40"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleAddDraftLine}
                    disabled={draftLine.length < 2}
                    className="rounded-lg bg-[#5f9e7e] px-3 py-1 text-[11px] font-bold text-[#13161c] disabled:opacity-40"
                  >
                    + Add Line
                  </button>
                </div>
              </div>
            )}

            {/* Killer Cage Action Bar */}
            {tool === 'killer' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-card)] pt-2.5">
                <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  Cage ({draftCage.length} cells)
                </span>
                <label className="flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                  Sum:
                  <input
                    type="number"
                    min="1"
                    max="45"
                    value={cageSumInput}
                    onChange={(e) => setCageSumInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDraftCage();
                        focusGridCell(selectedCell);
                      }
                    }}
                    className="w-16 rounded-lg border border-[#373f51] bg-[var(--bg-subtle)] px-2 py-1 font-mono text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftCage([])}
                    disabled={!draftCage.length}
                    className="rounded-lg border border-[#373f51] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] disabled:opacity-40"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleAddDraftCage}
                    disabled={!draftCage.length}
                    className="rounded-lg bg-[#c99352] px-3 py-1 text-[11px] font-bold text-[#13161c] disabled:opacity-40"
                  >
                    + Add Cage
                  </button>
                </div>
              </div>
            )}

            {/* Sandwich Inline Clue Input */}
            {sandwichPrompt && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-card)] pt-2.5">
                <span className="font-mono text-xs text-[var(--ink-primary)]">
                  Sandwich {sandwichPrompt.axis === 'rows' ? `Row ${String.fromCharCode(65 + sandwichPrompt.index)}` : `Col ${sandwichPrompt.index + 1}`}:
                </span>
                <input
                  type="number"
                  min="0"
                  max="35"
                  autoFocus
                  placeholder="Blank to clear"
                  value={sandwichPrompt.value}
                  onChange={(e) => setSandwichPrompt({ ...sandwichPrompt, value: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveSandwichClue();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setSandwichPrompt(null);
                      focusGridCell(selectedCell);
                    }
                  }}
                  className="w-28 rounded-lg border border-[#373f51] bg-[var(--bg-subtle)] px-2 py-1 font-mono text-xs text-[var(--ink-primary)]"
                />
                <button
                  type="button"
                  onClick={handleSaveSandwichClue}
                  className="rounded-lg bg-[#c46d64] px-3 py-1 text-xs font-bold text-[#13161c]"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() => setSandwichPrompt(null)}
                  className="rounded-lg border border-[#373f51] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* 9×9 Interactive Board */}
          <div ref={boardContainerRef}>
            <SudokuBoard
              values={displayValues}
              givens={displayGivensMask}
              notes={emptyNotes}
              variants={variants}
              selectedIndex={selectedCell}
              anchorIndex={pairAnchor}
              showCoords={true}
              onSelectCell={handleCellClick}
              draftLine={draftLine}
              draftCage={draftCage}
              onClickSandwichRow={
                tool === 'sandwich' ? (r) => handleOpenSandwichEdit('rows', r) : null
              }
              onClickSandwichCol={
                tool === 'sandwich' ? (c) => handleOpenSandwichEdit('cols', c) : null
              }
            />
          </div>

          {/* Digit Keypad + Solver Controls */}
          <div className="flex flex-col gap-2.5 rounded-sm border border-[var(--border-card)] bg-[var(--bg-card)] p-3">
            {(tool === 'givens' || tool === 'solution') && (
              <div className="grid grid-cols-10 gap-1">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleSetDigit(d)}
                    className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] py-2 font-mono text-xs font-bold text-[var(--ink-primary)] hover:border-[#6085a8] hover:bg-[var(--bg-subtle)]"
                  >
                    {d === 0 ? '×' : d}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAutoSolveAndValidate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6085a8] px-3.5 py-2 text-xs font-bold text-[#13161c] hover:bg-[#7195b8]"
              >
                <IconSparkles className="h-3.5 w-3.5" />
                Auto-Solve & Validate
              </button>
              <button
                type="button"
                onClick={handleGenerateStarterGrid}
                className="rounded-xl border border-[#373f51] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[#2d3340]"
              >
                Generate Classic Base
              </button>
              <button
                type="button"
                onClick={() => {
                  setGivens(new Array(81).fill(0));
                  setValidationResult(null);
                }}
                className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                Clear Givens
              </button>
            </div>

            {validationResult && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  validationResult.ok
                    ? 'border-[#5f9e7e]/50 bg-[#5f9e7e]/14 text-[#5f9e7e]'
                    : 'border-[#c46d64]/50 bg-[#c46d64]/14 text-[#c46d64]'
                }`}
              >
                {validationResult.message}
              </div>
            )}
          </div>
        </section>

        {/* COLUMN 3: Metadata & Attached Constraints */}
        <section className="flex flex-col gap-3.5 rounded-sm border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
          <div className="flex items-center justify-between border-b border-[var(--border-card)] pb-2.5">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Board Metadata
            </h2>
            <button
              type="button"
              onClick={() => commitDraftToLevels()}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[#5f9e7e] hover:bg-[#2d3340]"
            >
              <IconCheck className="h-3.5 w-3.5" />
              Save
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)]">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#373f51] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] focus:border-[#6085a8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#373f51] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--ink-primary)]"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                Duration
              </span>
              <div role="group" aria-label="Estimated Duration" className="mt-1.5 grid grid-cols-2 gap-1.5">
                {DURATION_TIERS.map((tier) => {
                  const active = estTime === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setEstTime(tier)}
                      className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)]/18 text-[var(--accent-coral)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {tier}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Symbol Tags Multi-Toggle */}
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                  Mode Symbol Tags
                </span>
                <button
                  type="button"
                  onClick={() => setTags(detectActiveVariantTags(variants))}
                  className="font-mono text-[10px] text-[#6085a8] hover:underline"
                >
                  Auto-Detect
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {VARIANT_FOLDERS.filter((f) => f.id !== 'hybrid').map((f) => {
                  const active = tags.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setTags((prev) =>
                          prev.includes(f.id)
                            ? prev.filter((id) => id !== f.id)
                            : [...prev, f.id]
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                        active
                          ? 'border-[#6085a8] bg-[#6085a8]/22 text-[var(--ink-primary)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[#6b7280] hover:text-[var(--ink-secondary)]'
                      }`}
                    >
                      <VariantSymbol variantId={f.id} size={12} />
                      {f.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Attached Variant Constraints Inspector */}
          <div className="mt-1 border-t border-[var(--border-card)] pt-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                Attached Constraints
              </span>
              <button
                type="button"
                onClick={() => setVariants(createEmptyVariants())}
                className="font-mono text-[10px] text-[#c46d64] hover:underline"
              >
                Clear All
              </button>
            </div>

            <div className="mt-2 flex max-h-[240px] flex-col gap-1.5 overflow-y-auto pr-0.5 text-xs">
              {[
                { key: 'thermos', label: 'Thermo', color: '#5c9ead' },
                { key: 'palindromes', label: 'Palindrome', color: '#8e7cc3' },
                { key: 'betweens', label: 'Between', color: '#c99352' },
                { key: 'whispers', label: 'Whispers', color: '#5f9e7e' },
                { key: 'arrows', label: 'Arrow', color: '#5c9ead' },
                { key: 'zippers', label: 'Zipper', color: '#c46d64' },
              ].map(({ key, label, color }) =>
                variants[key].map((line, i) => (
                  <div
                    key={`${key}-${i}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
                  >
                    <span className="truncate font-mono text-[11px]" style={{ color }}>
                      {label} #{i + 1}: {line.map(formatCoord).join('-')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => ({
                          ...prev,
                          [key]: prev[key].filter((_, idx) => idx !== i),
                        }))
                      }
                      className="ml-2 text-[var(--ink-secondary)] hover:text-[#c46d64]"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}

              {variants.cages.map((cage, i) => (
                <div
                  key={`cage-${i}`}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5"
                >
                  <span className="truncate font-mono text-[11px] text-[#c99352]">
                    Cage #{i + 1} (sum {cage.sum}): {cage.cells.map(formatCoord).join(',')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => ({
                        ...prev,
                        cages: prev.cages.filter((_, idx) => idx !== i),
                      }))
                    }
                    className="ml-2 text-[var(--ink-secondary)] hover:text-[#c46d64]"
                  >
                    ×
                  </button>
                </div>
              ))}

              {variants.kropki.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)]">
                  <span>Kropki Dots: {variants.kropki.length}</span>
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => ({ ...prev, kropki: [] }))}
                    className="text-[var(--ink-secondary)] hover:text-[#c46d64]"
                  >
                    Clear
                  </button>
                </div>
              )}

              {variants.xv.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[#c99352]">
                  <span>XV Markers: {variants.xv.length}</span>
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => ({ ...prev, xv: [] }))}
                    className="text-[var(--ink-secondary)] hover:text-[#c46d64]"
                  >
                    Clear
                  </button>
                </div>
              )}

              {(Object.keys(variants.sandwich.rows).length > 0 ||
                Object.keys(variants.sandwich.cols).length > 0) && (
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[#c46d64]">
                  <span>
                    Sandwich: {Object.keys(variants.sandwich.rows).length}R /{' '}
                    {Object.keys(variants.sandwich.cols).length}C
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => ({ ...prev, sandwich: { rows: {}, cols: {} } }))
                    }
                    className="text-[var(--ink-secondary)] hover:text-[#c46d64]"
                  >
                    Clear
                  </button>
                </div>
              )}

              {(variants.parity.even.length > 0 || variants.parity.odd.length > 0) && (
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[#5f9e7e]">
                  <span>
                    Parity: {variants.parity.even.length} Even / {variants.parity.odd.length} Odd
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => ({ ...prev, parity: { even: [], odd: [] } }))
                    }
                    className="text-[var(--ink-secondary)] hover:text-[#c46d64]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Export defaultLevels.js Modal */}
      {showExportModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowExportModal(false)}
        >
          <div
            className="animate-modal-enter flex max-h-[85vh] w-full max-w-2xl flex-col rounded-sm border border-[var(--border-card)] bg-[var(--bg-card)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-card)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--ink-primary)]">Export defaultLevels.js</h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Paste into <code className="font-mono text-[var(--ink-primary)]">src/data/defaultLevels.js</code> and run{' '}
                  <code className="font-mono text-[var(--ink-primary)]">npm run build</code> to bake into standalone index.html.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            <textarea
              readOnly
              value={exportCode}
              className="mt-3 h-72 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px] text-[var(--ink-primary)] focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateLevels(cloneDefaultLevels());
                  setShowExportModal(false);
                  showToast('Restored starter level packs');
                }}
                className="rounded-xl border border-[#c46d64]/45 bg-[#c46d64]/12 px-3 py-2 text-xs font-semibold text-[#c46d64] hover:bg-[#c46d64]/20"
              >
                Restore Built-In Packs
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyExport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#373f51] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[#2d3340]"
                >
                  <IconCopy className="h-3.5 w-3.5" />
                  {copiedExport ? 'Copied!' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6085a8] px-3.5 py-2 text-xs font-bold text-[#13161c] hover:bg-[#7195b8]"
                >
                  <IconDownload className="h-3.5 w-3.5" />
                  Download defaultLevels.js
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
