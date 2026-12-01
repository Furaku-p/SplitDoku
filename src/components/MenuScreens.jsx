import React, { useState, useRef } from 'react';
import { VARIANT_FOLDERS, VARIANT_MAP, DIFFICULTY_META } from '../data/variantCatalog.js';
import { getBoardCompletionStats, formatDuration } from '../state/storage.js';
import { detectActiveVariantTags } from '../engine/variantEngine.js';
import {
  SudoVerseEmblem,
  VariantSymbol,
  ModeTagBadge,
  IconPlay,
  IconSettings,
  IconPower,
  IconArrowLeft,
  IconClock,
  IconCheck,
  IconHelp,
  IconPlus,
  IconEdit,
  IconUser,
  IconUsers,
  IconSwords,
  IconClose,
} from './Icons.jsx';

/* Subtle Creator Code Prompt (opened by 5 rapid taps on Solo header for touch devices) */
function CreatorCodeModal({ isOpen, onUnlock, onClose }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (code.trim() === '#dev') {
      setCode('');
      setError(false);
      onClose();
      onUnlock();
    } else {
      setError(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enter creator code"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-enter w-full max-w-xs rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#e5e7eb]">
            Enter creator code
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-[#9ca3af] hover:text-[#e5e7eb]"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        </div>
        <input
          type="password"
          autoFocus
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) setError(false);
          }}
          placeholder="Creator code"
          className="mt-3 w-full rounded-xl border border-[#373f51] bg-[#13161c] px-3 py-2 font-mono text-xs text-[#e5e7eb] focus:border-[#6085a8] focus:outline-none"
        />
        {error && (
          <p className="mt-1.5 font-mono text-[11px] text-[#c46d64]">Invalid code</p>
        )}
        <div className="mt-3 flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-xl bg-[#6085a8] px-3 py-2 text-xs font-bold text-[#13161c] hover:bg-[#7195b8]"
          >
            Unlock
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[#373f51] bg-[#242934] px-3 py-2 text-xs font-semibold text-[#e5e7eb]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function useRapidTapTrigger(enabled, onTrigger) {
  const tapsRef = useRef([]);
  return () => {
    if (!enabled) return;
    const now = Date.now();
    tapsRef.current = [...tapsRef.current.filter((t) => now - t <= 2000), now];
    if (tapsRef.current.length >= 5) {
      tapsRef.current = [];
      onTrigger();
    }
  };
}

/* -------------------------------------------------------------------------- */
/* 1. MAIN MENU SCREEN                                                        */
/* -------------------------------------------------------------------------- */

export function MainMenuScreen({
  resumeInfo,
  totalCompleted,
  totalBoards,
  onPlay,
  onResume,
  onOpenOptions,
  onQuit,
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#13161c] px-4 py-10">
      <div className="w-full max-w-md">
        {/* Emblem & Title */}
        <div className="flex flex-col items-center text-center">
          <SudoVerseEmblem className="h-14 w-14" />
          <h1 className="mt-4 font-mono text-3xl font-extrabold tracking-[0.22em] text-[#e5e7eb]">
            SUDO-VERSE
          </h1>
          <p className="mt-1.5 text-sm text-[#9ca3af]">
            9×9 Editorial Logic Suite · 13 Variant Worlds
          </p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#2d3340] bg-[#1b1f27] px-3 py-1 font-mono text-[11px] text-[#9ca3af]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5f9e7e]" />
            <span>
              {totalCompleted} / {totalBoards} Boards Cleared
            </span>
          </div>
        </div>

        {/* Quick Resume Last Board Shortcut Card */}
        {resumeInfo && (
          <button
            type="button"
            onClick={() => onResume(resumeInfo.folderId, resumeInfo.board.id)}
            className="group mt-7 w-full rounded-2xl border border-[#6085a8]/45 bg-[#1b1f27] p-4 text-left transition-all hover:border-[#6085a8] hover:bg-[#202530]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#6085a8]">
                Resume Last Board
              </span>
              <span className="rounded-md bg-[#6085a8]/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#e5e7eb]">
                In Progress ({resumeInfo.stats.percent}%)
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2d3340] bg-[#13161c]">
                  <VariantSymbol variantId={resumeInfo.folderId} size={20} />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#e5e7eb]">
                    {resumeInfo.board.title}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#9ca3af]">
                    <span>{VARIANT_MAP[resumeInfo.folderId]?.name}</span>
                    <span>·</span>
                    <span className="font-mono">{formatDuration(resumeInfo.stats.elapsedSeconds)}</span>
                  </div>
                </div>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6085a8]/20 text-[#e5e7eb] transition-transform group-hover:translate-x-0.5">
                <IconPlay className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        )}

        {/* Primary Menu Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlay}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#6085a8] px-5 py-3.5 text-sm font-bold tracking-wide text-[#13161c] transition-colors hover:bg-[#7195b8] active:scale-[0.99]"
          >
            <IconPlay className="h-4 w-4" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2d3340] bg-[#1b1f27] px-5 py-3 text-sm font-semibold text-[#e5e7eb] transition-colors hover:border-[#3f4758] hover:bg-[#242934]"
          >
            <IconSettings className="h-4 w-4 text-[#9ca3af]" />
            <span>Options</span>
          </button>

          <button
            type="button"
            onClick={onQuit}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2d3340] bg-[#161a21] px-5 py-3 text-sm font-semibold text-[#9ca3af] transition-colors hover:border-[#c46d64]/45 hover:text-[#e5e7eb]"
          >
            <IconPower className="h-4 w-4" />
            <span>Quit</span>
          </button>
        </div>

        <p className="mt-8 text-center font-mono text-[11px] text-[#6b7280]">
          100% Standalone · Offline Auto-Save Enabled
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. QUIT SCREEN                                                             */
/* -------------------------------------------------------------------------- */

export function QuitScreen({ onReturnToMenu }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#13161c] px-4 py-10 text-center">
      <div className="w-full max-w-sm rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-7 shadow-xl">
        <SudoVerseEmblem className="mx-auto h-12 w-12 opacity-80" />
        <h2 className="mt-4 font-mono text-lg font-bold tracking-wide text-[#e5e7eb]">
          Session Closed
        </h2>
        <p className="mt-1.5 text-sm text-[#9ca3af]">
          All progress is safely stored. Safe to close this tab.
        </p>
        <button
          type="button"
          onClick={onReturnToMenu}
          className="mt-6 w-full rounded-xl border border-[#3f4758] bg-[#242934] px-4 py-2.5 text-sm font-semibold text-[#e5e7eb] transition-colors hover:bg-[#2d3340]"
        >
          Return to Menu
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MODE SELECT SCREEN                                                      */
/* -------------------------------------------------------------------------- */

export function ModeSelectScreen({ totalCompleted, totalBoards, onSelectSolo, onBack }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#13161c]">
      <header className="border-b border-[#2d3340] bg-[#1b1f27]/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2d3340] bg-[#242934] px-3 py-1.5 text-xs font-semibold text-[#e5e7eb] transition-colors hover:bg-[#2d3340]"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Main Menu</span>
          </button>
          <span className="font-mono text-xs font-bold tracking-[0.2em] text-[#9ca3af]">
            MODE SELECT
          </span>
          <div className="w-24" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-8 text-center">
          <h2 className="font-mono text-2xl font-bold tracking-wide text-[#e5e7eb]">
            Choose Your Mode
          </h2>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Explore 13 handcrafted Solo variant collections or preview upcoming multiplayer modes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* SOLO — Active */}
          <button
            type="button"
            onClick={onSelectSolo}
            className="group flex flex-col justify-between rounded-2xl border border-[#6085a8]/60 bg-[#1b1f27] p-6 text-left transition-all hover:border-[#6085a8] hover:bg-[#202530]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#6085a8]/20 text-[#6085a8]">
                  <IconUser className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-[#5f9e7e]/45 bg-[#5f9e7e]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5f9e7e]">
                  Playable
                </span>
              </div>
              <h3 className="mt-5 font-mono text-xl font-extrabold tracking-wider text-[#e5e7eb]">
                SOLO
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9ca3af]">
                13 variant folders from Classic 9×9 to Hybrid Master, with instant auto-save and visual rules.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-[#2d3340] pt-3.5 text-xs font-semibold text-[#e5e7eb]">
              <span className="font-mono text-[#9ca3af]">
                {totalCompleted}/{totalBoards} Cleared
              </span>
              <span className="text-[#6085a8] transition-transform group-hover:translate-x-0.5">
                Enter Hub →
              </span>
            </div>
          </button>

          {/* CO-OP — Placeholder */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2d3340] bg-[#171b22] p-6 opacity-75">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#242934] text-[#8e7cc3]">
                  <IconUsers className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-[#8e7cc3]/40 bg-[#8e7cc3]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8e7cc3]">
                  Phase 2
                </span>
              </div>
              <h3 className="mt-5 font-mono text-xl font-extrabold tracking-wider text-[#e5e7eb]">
                CO-OP
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9ca3af]">
                Solve split or shared 9×9 variant boards side-by-side with live synced pencil marks.
              </p>
            </div>
            <div className="mt-6 rounded-lg border border-[#2d3340] bg-[#13161c] px-3 py-2 text-center font-mono text-[11px] font-medium text-[#9ca3af]">
              Coming Soon — 2-Player Linked Mode
            </div>
          </div>

          {/* VS — Placeholder */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2d3340] bg-[#171b22] p-6 opacity-75">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#242934] text-[#c99352]">
                  <IconSwords className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-[#c99352]/40 bg-[#c99352]/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#c99352]">
                  Phase 3
                </span>
              </div>
              <h3 className="mt-5 font-mono text-xl font-extrabold tracking-wider text-[#e5e7eb]">
                VS
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9ca3af]">
                Head-to-head race on identical seeded variant boards with live progress telemetry.
              </p>
            </div>
            <div className="mt-6 rounded-lg border border-[#2d3340] bg-[#13161c] px-3 py-2 text-center font-mono text-[11px] font-medium text-[#9ca3af]">
              Coming Soon — Competitive Mode
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. SOLO FOLDER HUB (13 VARIANT FOLDERS)                                    */
/* -------------------------------------------------------------------------- */

export function SoloHubScreen({
  levels,
  saves,
  devMode = false,
  onUnlockDev,
  onLockDev,
  onBack,
  onSelectFolder,
  onOpenStudio,
  onOpenOptions,
}) {
  const [showCodePrompt, setShowCodePrompt] = useState(false);
  const handleTitleTap = useRapidTapTrigger(!devMode, () => setShowCodePrompt(true));

  return (
    <div className="flex min-h-screen flex-col bg-[#13161c]">
      <header className="sticky top-0 z-20 border-b border-[#2d3340] bg-[#1b1f27]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d3340] bg-[#242934] px-2.5 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>Modes</span>
            </button>
            <div onClick={handleTitleTap} className="select-none">
              <h1 className="font-mono text-sm font-bold tracking-wider text-[#e5e7eb] sm:text-base">
                SOLO VARIANT FOLDERS
              </h1>
              <p className="hidden text-[11px] text-[#9ca3af] sm:block">
                13 curated rule collections · Click any folder to view boards
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {devMode && (
              <>
                <span className="rounded-md border border-[#c99352]/45 bg-[#c99352]/14 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-[#c99352]">
                  DEV MODE (#dev)
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudio('classic')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#6085a8]/50 bg-[#6085a8]/18 px-3 py-1.5 text-xs font-semibold text-[#e5e7eb] transition-colors hover:bg-[#6085a8]/30"
                >
                  <IconEdit className="h-3.5 w-3.5 text-[#6085a8]" />
                  <span>Board Studio</span>
                </button>
                <button
                  type="button"
                  onClick={onLockDev}
                  className="rounded-lg border border-[#c46d64]/45 bg-[#c46d64]/12 px-2.5 py-1.5 text-xs font-semibold text-[#c46d64] transition-colors hover:bg-[#c46d64]/22"
                >
                  Lock Dev
                </button>
              </>
            )}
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

      <CreatorCodeModal
        isOpen={showCodePrompt}
        onUnlock={onUnlockDev}
        onClose={() => setShowCodePrompt(false)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {VARIANT_FOLDERS.map((folder, idx) => {
            const boards = levels[folder.id] || [];
            const completedCount = boards.filter(
              (b) => getBoardCompletionStats(b, saves[b.id]).status === 'completed'
            ).length;
            const inProgressCount = boards.filter(
              (b) => getBoardCompletionStats(b, saves[b.id]).status === 'in_progress'
            ).length;
            const allDone = boards.length > 0 && completedCount === boards.length;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className="group flex flex-col justify-between rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-4 text-left transition-all hover:border-[#4b5563] hover:bg-[#202530]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: `${folder.color}48`,
                        backgroundColor: `${folder.color}16`,
                      }}
                    >
                      <VariantSymbol variantId={folder.id} size={22} />
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[#6b7280]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h2 className="mt-3.5 text-sm font-bold text-[#e5e7eb] group-hover:text-white">
                    {folder.name}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
                    {folder.tagline}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#2d3340] pt-3">
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                      allDone ? 'text-[#5f9e7e]' : 'text-[#9ca3af]'
                    }`}
                  >
                    {allDone && <IconCheck className="h-3 w-3" />}
                    {completedCount} / {boards.length} Completed
                  </span>
                  {inProgressCount > 0 && (
                    <span className="rounded bg-[#6085a8]/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#6085a8]">
                      Active
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. FOLDER CONTENTS SCREEN (3–10 BOARDS WITH MANDATORY TAGS)                */
/* -------------------------------------------------------------------------- */

export function FolderScreen({
  folderId,
  boards,
  saves,
  devMode = false,
  onUnlockDev,
  onLockDev,
  onBack,
  onOpenBoard,
  onOpenRules,
  onOpenStudio,
}) {
  const folder = VARIANT_MAP[folderId] || VARIANT_FOLDERS[0];
  const [showCodePrompt, setShowCodePrompt] = useState(false);
  const handleTitleTap = useRapidTapTrigger(!devMode, () => setShowCodePrompt(true));

  return (
    <div className="flex min-h-screen flex-col bg-[#13161c]">
      <header className="sticky top-0 z-20 border-b border-[#2d3340] bg-[#1b1f27]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d3340] bg-[#242934] px-2.5 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>Folders</span>
            </button>
            <div onClick={handleTitleTap} className="flex select-none items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{
                  borderColor: `${folder.color}48`,
                  backgroundColor: `${folder.color}18`,
                }}
              >
                <VariantSymbol variantId={folder.id} size={18} />
              </span>
              <div>
                <h1 className="text-sm font-bold text-[#e5e7eb] sm:text-base">
                  {folder.name}
                </h1>
                <p className="font-mono text-[11px] text-[#9ca3af]">
                  {boards.length} {boards.length === 1 ? 'Board' : 'Boards'} Available
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRules([folder.id])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d3340] bg-[#242934] px-3 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#2d3340]"
            >
              <IconHelp className="h-3.5 w-3.5 text-[#5c9ead]" />
              <span>Rules</span>
            </button>
            {devMode && (
              <>
                <span className="hidden rounded-md border border-[#c99352]/45 bg-[#c99352]/14 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-[#c99352] sm:inline-block">
                  DEV MODE (#dev)
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudio(folder.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#6085a8]/50 bg-[#6085a8]/18 px-3 py-1.5 text-xs font-semibold text-[#e5e7eb] hover:bg-[#6085a8]/30"
                >
                  <IconPlus className="h-3.5 w-3.5 text-[#6085a8]" />
                  <span>Add / Manage Boards</span>
                </button>
                <button
                  type="button"
                  onClick={onLockDev}
                  className="rounded-lg border border-[#c46d64]/45 bg-[#c46d64]/12 px-2.5 py-1.5 text-xs font-semibold text-[#c46d64] transition-colors hover:bg-[#c46d64]/22"
                >
                  Lock Dev
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <CreatorCodeModal
        isOpen={showCodePrompt}
        onUnlock={onUnlockDev}
        onClose={() => setShowCodePrompt(false)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {/* Rule Explanation Banner */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2d3340] bg-[#1b1f27] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span
              className="h-8 w-1 rounded-full"
              style={{ backgroundColor: folder.color }}
            />
            <div>
              <div className="text-xs font-semibold text-[#e5e7eb]">{folder.tagline}</div>
              <div className="mt-0.5 text-[11px] text-[#9ca3af]">{folder.diagramNote}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenRules([folder.id])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#373f51] bg-[#242934] px-2.5 py-1.5 text-xs font-medium text-[#e5e7eb] hover:bg-[#2d3340]"
          >
            <IconHelp className="h-3.5 w-3.5" />
            <span>Visual Diagram</span>
          </button>
        </div>

        {/* Boards Grid (3–10 boards) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board, index) => {
            const stats = getBoardCompletionStats(board, saves[board.id]);
            const diffMeta = DIFFICULTY_META[board.difficulty] || DIFFICULTY_META.Medium;
            const activeTags =
              Array.isArray(board.tags) && board.tags.length > 0
                ? board.tags
                : detectActiveVariantTags(board.variants);

            let statusLabel = 'Not Started';
            let statusClass = 'border-[#2d3340] bg-[#13161c] text-[#9ca3af]';
            if (stats.status === 'completed') {
              statusLabel = 'Completed';
              statusClass = 'border-[#5f9e7e]/45 bg-[#5f9e7e]/15 text-[#5f9e7e]';
            } else if (stats.status === 'in_progress') {
              statusLabel = `In Progress (${stats.percent}%)`;
              statusClass = 'border-[#6085a8]/45 bg-[#6085a8]/18 text-[#e5e7eb]';
            }

            return (
              <button
                key={board.id}
                type="button"
                onClick={() => onOpenBoard(folder.id, board.id)}
                className="group flex flex-col justify-between rounded-2xl border border-[#2d3340] bg-[#1b1f27] p-4 text-left transition-all hover:border-[#6085a8]/70 hover:bg-[#202530]"
              >
                <div>
                  {/* Board Number & Title */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
                        Board {String(index + 1).padStart(2, '0')}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-[#e5e7eb] group-hover:text-white">
                        {board.title}
                      </h3>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#242934] text-[#9ca3af] transition-colors group-hover:bg-[#6085a8] group-hover:text-[#13161c]">
                      <IconPlay className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  {/* Mandatory Tag 1: Mode Symbol Tag(s) */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeTags.map((tagId) => (
                      <ModeTagBadge key={tagId} variantId={tagId} compact />
                    ))}
                  </div>

                  {/* Mandatory Tag 2 (Difficulty) & Tag 3 (Estimated Time) */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span
                      style={{
                        color: diffMeta.color,
                        backgroundColor: diffMeta.bg,
                        borderColor: diffMeta.border,
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                    >
                      {diffMeta.label}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-md border border-[#2d3340] bg-[#13161c] px-2 py-0.5 font-mono text-[11px] text-[#9ca3af]">
                      <IconClock className="h-3 w-3 text-[#6b7280]" />
                      {board.estTime || '~5 min'}
                    </span>
                  </div>
                </div>

                {/* Mandatory Tag 4: Save Status Badge + Elapsed Timer */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#2d3340] pt-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusClass}`}
                  >
                    {stats.status === 'completed' && <IconCheck className="h-3 w-3" />}
                    {statusLabel}
                  </span>

                  <span className="font-mono text-[11px] text-[#9ca3af]">
                    {stats.elapsedSeconds > 0 ? formatDuration(stats.elapsedSeconds) : '00:00'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
