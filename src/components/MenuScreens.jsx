import React, { useState, useRef } from 'react';
import { VARIANT_FOLDERS, VARIANT_MAP } from '../data/variantCatalog.js';
import {
  getBoardCompletionStats,
  getPackStarStats,
  formatDuration,
  normalizeDurationTier,
} from '../state/storage.js';
import { detectActiveVariantTags } from '../engine/variantEngine.js';
import { ProfileNavButton } from './AuthScreen.jsx';
import {
  SudoVerseEmblem,
  SoloCardIllustration,
  VariantSymbol,
  ThemeToggleButton,
  IconPlay,
  IconSettings,
  IconPower,
  IconArrowLeft,
  IconClock,
  IconHelp,
  IconPlus,
  IconEdit,
  IconClose,
  IconStar,
  IconLock,
  IconTrophy,
  IconInfinity,
  IconSparkles,
  IconRestart,
  IconPodium,
  IconUsers,
} from './Icons.jsx';

const DIFF_STYLE = {
  Easy: {
    backgroundColor: 'var(--diff-easy-bg)',
    color: 'var(--diff-easy-text)',
    borderColor: 'var(--diff-easy-border)',
  },
  Medium: {
    backgroundColor: 'var(--diff-med-bg)',
    color: 'var(--diff-med-text)',
    borderColor: 'var(--diff-med-border)',
  },
  Hard: {
    backgroundColor: 'var(--diff-hard-bg)',
    color: 'var(--diff-hard-text)',
    borderColor: 'var(--diff-hard-border)',
  },
  Expert: {
    backgroundColor: 'var(--diff-exp-bg)',
    color: 'var(--diff-exp-text)',
    borderColor: 'var(--diff-exp-border)',
  },
};

/* Subtle Creator Code Prompt (5 rapid taps on Solo header for touch devices) */
function CreatorCodeModal({ isOpen, onUnlock, onClose }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = code.trim().toLowerCase();
    if (cleaned === '#dev' || cleaned === '#tester') {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="game-card animate-modal-enter w-full max-w-xs rounded-2xl p-5"
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-[var(--ink-primary)]">
            Enter creator code
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-4 w-4" />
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
          className="font-tabular mt-3 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-coral)] focus:outline-none"
        />
        {error && (
          <p className="mt-1.5 text-xs font-semibold text-[var(--accent-rose)]">Invalid code</p>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            className="btn-primary-3d flex-1 rounded-xl px-3 py-2 text-xs font-bold"
          >
            Unlock
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-soft-3d flex-1 rounded-xl px-3 py-2 text-xs font-bold"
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
/* 1. TITLE / HOME SCREEN (Classic Indie Game Title Presentation)             */
/* -------------------------------------------------------------------------- */

export function MainMenuScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  onOpenLeaderboard,
  resumeInfo,
  totalEarnedStars,
  totalMaxStars,
  totalCompleted,
  totalBoards,
  onPlay,
  onResume,
  onOpenOptions,
  onOpenCredits,
  onQuit,
}) {
  const isGuest = !authSession || (authSession.isGuest && !authSession.isTester);
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      {/* Top-right Profile Tab & Theme Toggle */}
      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
        <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
        <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
      </div>

      <main className="flex w-full max-w-sm flex-col items-center text-center">
        {/* Iconic Logo Emblem */}
        <SudoVerseEmblem className="h-20 w-20" />

        <h1 className="mt-5 text-4xl font-black tracking-tight text-[var(--ink-primary)] sm:text-[2.75rem]">
          SUDO-VERSE
        </h1>

        {/* Star Progress Pill */}
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-1 text-xs font-bold text-[var(--ink-secondary)] shadow-xs">
          <IconStar filled className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
          <span className="font-tabular">
            {totalEarnedStars} / {totalMaxStars} ★ · {totalCompleted}/{totalBoards} Cleared
          </span>
        </div>

        {/* Compact Resume Banner (when a saved puzzle is in progress) */}
        {resumeInfo && (
          <button
            type="button"
            onClick={() => onResume(resumeInfo.folderId, resumeInfo.board.id)}
            className="game-card-interactive group mt-7 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)]">
                <VariantSymbol variantId={resumeInfo.folderId} size={20} />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                  Resume · {resumeInfo.stats.percent}%
                </div>
                <div className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                  {resumeInfo.board.title}
                </div>
                <div className="font-tabular text-xs text-[var(--ink-secondary)]">
                  {VARIANT_MAP[resumeInfo.folderId]?.shortName} ·{' '}
                  {formatDuration(resumeInfo.stats.elapsedSeconds)}
                </div>
              </div>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-teal)] text-white transition-transform group-hover:scale-105">
              <IconPlay className="h-4 w-4" />
            </span>
          </button>
        )}

        {/* Primary & Secondary Tactile Game Buttons */}
        <div className="mt-7 flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="btn-primary-3d flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-lg font-extrabold tracking-wide"
          >
            <IconPlay className="h-5 w-5" />
            <span>PLAY</span>
          </button>

          {/* Dedicated Global Leaderboard Button directly below Play */}
          <button
            type="button"
            onClick={onOpenLeaderboard}
            title={
              isGuest
                ? 'Sign in with an account to access Online Multiplayer & Leaderboards'
                : 'Open Global Leaderboard'
            }
            className="btn-soft-3d flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold text-[var(--ink-primary)]"
          >
            <IconTrophy className="h-4 w-4 text-[var(--accent-amber)]" />
            <span>LEADERBOARD</span>
            {isGuest && <IconLock className="h-3.5 w-3.5 text-[var(--ink-muted)]" />}
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenOptions}
              className="btn-soft-3d flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold"
            >
              <IconSettings className="h-4 w-4 text-[var(--ink-secondary)]" />
              <span>OPTIONS</span>
            </button>
            
            <button
                type="button"
                onClick={onQuit}
                className="btn-soft-3d flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--accent-rose)]"
              >
                <IconPower className="h-4 w-4" />
                <span>QUIT</span>
              </button>
            </div>

            {/* Credits Button */}
            <button
              type="button"
              onClick={onOpenCredits}
              className="btn-soft-3d flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold tracking-[0.12em] text-[var(--ink-secondary)]"
            >
              <IconUsers className="h-4 w-4 text-[var(--accent-teal)]" />
              <span>CREDITS</span>
            </button>

          </div>
        </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. QUIT SCREEN                                                             */
/* -------------------------------------------------------------------------- */

export function QuitScreen({ onReturnToMenu }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10 text-center">
      <div className="game-card w-full max-w-sm rounded-3xl p-7">
        <SudoVerseEmblem className="mx-auto h-14 w-14" />
        <h2 className="mt-4 text-xl font-extrabold text-[var(--ink-primary)]">
          Session Closed
        </h2>
        <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
          Your puzzles are saved. Safe to close this tab.
        </p>
        <button
          type="button"
          onClick={onReturnToMenu}
          className="btn-primary-3d mt-6 w-full rounded-2xl px-5 py-3 text-sm font-extrabold"
        >
          Return to Menu
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MODE SELECT SCREEN (3 Large Inviting Game-Mode Cards)                   */
/* -------------------------------------------------------------------------- */

export function ModeSelectScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  totalEarnedStars,
  totalMaxStars,
  onSelectSolo,
  onSelectEndless,
  onSelectCoop,
  onSelectVersus,
  onGuestBlocked,
  onBack,
}) {
  const isGuest = !authSession || (authSession.isGuest && !authSession.isTester);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <h1 className="text-base font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-lg">
            Choose a Mode
          </h1>
          <div className="flex items-center gap-2">
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 pb-12 pt-4 sm:px-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. SOLO — Active Campaign Card */}
          <button
            type="button"
            onClick={onSelectSolo}
            className="game-card-interactive group flex flex-col items-center justify-between rounded-3xl p-6 text-center"
          >
            <div className="flex w-full items-center justify-between">
              <span className="rounded-full bg-[var(--diff-easy-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--diff-easy-text)]">
                5 Hearts · Scored
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-tabular text-xs font-bold text-[var(--ink-primary)]">
                <IconStar filled className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                {totalEarnedStars}/{totalMaxStars}
              </span>
            </div>

            <div className="my-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--bg-subtle)] transition-transform group-hover:scale-105">
              <SoloCardIllustration className="h-14 w-14" />
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                SOLO
              </h2>
              <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                13 variant packs with stars, streaks & high scores
              </p>
            </div>

            <div className="btn-primary-3d mt-5 w-full rounded-2xl py-3 text-sm font-extrabold">
              Play Solo
            </div>
          </button>

          {/* 2. ENDLESS / FREE PLAY — Active Zen Randomizer Card */}
          <button
            type="button"
            onClick={onSelectEndless}
            className="game-card-interactive group flex flex-col items-center justify-between rounded-3xl p-6 text-center"
          >
            <div className="flex w-full items-center justify-between">
              <span className="rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--accent-teal)]">
                Zen · No Hearts
              </span>
              <IconInfinity className="h-4 w-4 text-[var(--accent-teal)]" />
            </div>

            <div className="my-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--accent-teal)]/15 text-[var(--accent-teal)] transition-transform group-hover:scale-105">
              <IconSparkles className="h-9 w-9" />
            </div>

            <div>
              <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                ENDLESS
              </h2>
              <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                Free Play randomizer · Instant puzzles, zero pressure
              </p>
            </div>

            <div className="btn-teal-3d mt-5 w-full rounded-2xl py-3 text-sm font-extrabold">
              Free Play
            </div>
          </button>

          {/* 3. CO-OP — Unlocked 2-Player Co-Op Card (Sign In / #tester required for Guests) */}
          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                if (onGuestBlocked) onGuestBlocked('CO-OP');
              } else if (onSelectCoop) {
                onSelectCoop();
              }
            }}
            title={
              isGuest
                ? 'Sign in with an account to access Online Multiplayer & Leaderboards'
                : 'Enter 2-Player CO-OP'
            }
            className={`group flex flex-col items-center justify-between rounded-3xl p-6 text-center ${
              isGuest ? 'game-card opacity-85' : 'game-card-interactive'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  isGuest
                    ? 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
                }`}
              >
                {isGuest ? 'Sign In Required' : '2P · 20 Levels'}
              </span>
              {isGuest ? (
                <IconLock className="h-4 w-4 text-[var(--ink-muted)]" />
              ) : (
                <IconUsers className="h-4 w-4 text-[var(--accent-coral)]" />
              )}
            </div>

            <div
              className={`my-5 flex h-20 w-20 items-center justify-center rounded-3xl transition-transform ${
                isGuest
                  ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                  : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)] group-hover:scale-105'
              }`}
            >
              {isGuest ? <IconLock className="h-9 w-9" /> : <IconUsers className="h-9 w-9" />}
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                CO-OP
              </h2>
              <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                {isGuest
                  ? 'Sign in with an account to access Online Multiplayer & Leaderboards'
                  : 'Dual 9×9 boards & Cross-Board linked clues'}
              </p>
            </div>

            {isGuest ? (
              <div className="btn-soft-3d mt-5 w-full rounded-2xl py-3 text-xs font-extrabold text-[var(--accent-coral)]">
                Sign In to Unlock
              </div>
            ) : (
              <div className="btn-teal-3d mt-5 w-full rounded-2xl py-3 text-sm font-extrabold">
                Play Co-Op
              </div>
            )}
          </button>

          {/* 4. VS DUEL — Unlocked for Accounts, Locked with Sign-In Prompt for Guests */}
          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                if (onGuestBlocked) onGuestBlocked('VS Duel');
              } else {
                onSelectVersus();
              }
            }}
            title={
              isGuest
                ? 'Sign in with an account to access Online Multiplayer & Leaderboards'
                : 'Enter 1v1 VS Duel'
            }
            className={`group flex flex-col items-center justify-between rounded-3xl p-6 text-center ${
              isGuest ? 'game-card opacity-85' : 'game-card-interactive'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  isGuest
                    ? 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    : 'bg-[var(--accent-amber)]/20 text-[var(--accent-amber)]'
                }`}
              >
                {isGuest ? 'Sign In Required' : '1v1 · Online / Bot'}
              </span>
              {isGuest ? (
                <IconLock className="h-4 w-4 text-[var(--ink-muted)]" />
              ) : (
                <IconTrophy className="h-4 w-4 text-[var(--accent-amber)]" />
              )}
            </div>

            <div
              className={`my-5 flex h-20 w-20 items-center justify-center rounded-3xl transition-transform ${
                isGuest
                  ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                  : 'bg-[var(--accent-amber)]/15 text-[var(--accent-amber)] group-hover:scale-105'
              }`}
            >
              {isGuest ? <IconLock className="h-9 w-9" /> : <IconTrophy className="h-9 w-9" />}
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-[var(--ink-primary)]">
                VS DUEL
              </h2>
              <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                {isGuest
                  ? 'Sign in with an account to access Online Multiplayer & Leaderboards'
                  : 'Create & Play, Race & Sabotage 1v1 duels'}
              </p>
            </div>

            {isGuest ? (
              <div className="btn-soft-3d mt-5 w-full rounded-2xl py-3 text-xs font-extrabold text-[var(--accent-coral)]">
                Sign In to Unlock
              </div>
            ) : (
              <div className="btn-primary-3d mt-5 w-full rounded-2xl py-3 text-sm font-extrabold">
                Enter VS Duel
              </div>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3B. ENDLESS / FREE PLAY VARIANT HUB (13 Instant Randomizer Folders)        */
/* -------------------------------------------------------------------------- */

export function EndlessHubScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  onBack,
  onLaunchEndlessVariant,
  onOpenOptions,
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Modes</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                  Endless Free Play
                </h1>
                <span className="rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-teal)]">
                  No Hearts · Instant
                </span>
              </div>
              <p className="hidden text-xs text-[var(--ink-secondary)] sm:block">
                Pick any variant to generate and launch a fresh randomized 9×9 board immediately
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onOpenOptions}
              aria-label="Options"
              className="btn-soft-3d flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-secondary)]"
            >
              <IconSettings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {VARIANT_FOLDERS.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => onLaunchEndlessVariant(folder.id)}
              className="game-card-interactive group flex flex-col justify-between rounded-2xl p-4 text-left"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] transition-transform group-hover:scale-105">
                  <VariantSymbol variantId={folder.id} size={26} />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-teal)] transition-colors group-hover:bg-[var(--accent-teal)] group-hover:text-white">
                  <IconPlay className="h-3 w-3" />
                  <span>Play</span>
                </span>
              </div>

              <div className="mt-3.5">
                <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                  {folder.shortName}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {folder.tagline}
                </p>
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. SOLO PACKS — Simple Visual Folder Grid (13 Game Folders)                */
/* -------------------------------------------------------------------------- */

export function SoloHubScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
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
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Modes</span>
            </button>
            <div onClick={handleTitleTap} className="select-none">
              <h1 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                Solo Packs
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {devMode && (
              <>
                <span className="font-tabular rounded-full border border-[var(--accent-coral)]/50 bg-[var(--accent-coral)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--accent-coral)]">
                  DEV
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudio('classic')}
                  className="btn-primary-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  <IconEdit className="h-3.5 w-3.5" />
                  <span>Board Studio</span>
                </button>
                <button
                  type="button"
                  onClick={onLockDev}
                  className="btn-soft-3d rounded-xl px-3 py-2 text-xs font-bold text-[var(--accent-rose)]"
                >
                  Lock Dev
                </button>
              </>
            )}
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onOpenOptions}
              aria-label="Options"
              className="btn-soft-3d flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-secondary)]"
            >
              <IconSettings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <CreatorCodeModal
        isOpen={showCodePrompt}
        onUnlock={onUnlockDev}
        onClose={() => setShowCodePrompt(false)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {VARIANT_FOLDERS.map((folder) => {
            const boards = levels[folder.id] || [];
            const packStats = getPackStarStats(boards, saves);
            const allStarsEarned =
              packStats.maxStars > 0 && packStats.earnedStars === packStats.maxStars;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className="game-card-interactive group flex flex-col justify-between rounded-2xl p-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] transition-transform group-hover:scale-105">
                    <VariantSymbol variantId={folder.id} size={26} />
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-tabular text-xs font-extrabold ${
                      allStarsEarned
                        ? 'bg-[var(--accent-teal)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <span>
                      {packStats.earnedStars}/{packStats.maxStars}
                    </span>
                    <IconStar
                      filled={allStarsEarned || packStats.earnedStars > 0}
                      className={`h-3.5 w-3.5 ${
                        allStarsEarned ? 'text-white' : 'text-[var(--accent-amber)]'
                      }`}
                    />
                  </span>
                </div>

                <div className="mt-3.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                      {folder.shortName}
                    </h2>
                    {packStats.inProgressCount > 0 && (
                      <span className="rounded-full bg-[var(--accent-coral)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent-coral)]">
                        In Play
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {folder.tagline}
                  </p>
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
/* 5. INSIDE A FOLDER — Clean Visual Level Cards                              */
/* -------------------------------------------------------------------------- */

export function FolderScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  folderId,
  boards,
  saves,
  devMode = false,
  onUnlockDev,
  onLockDev,
  onBack,
  onOpenBoard,
  onResetBoard,
  onOpenLevelRank,
  onOpenRules,
  onOpenStudio,
}) {
  const folder = VARIANT_MAP[folderId] || VARIANT_FOLDERS[0];
  const packStats = getPackStarStats(boards, saves);
  const [showCodePrompt, setShowCodePrompt] = useState(false);
  const [confirmResetId, setConfirmResetId] = useState(null);
  const handleTitleTap = useRapidTapTrigger(!devMode, () => setShowCodePrompt(true));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <div onClick={handleTitleTap} className="flex select-none items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-subtle)]">
                <VariantSymbol variantId={folder.id} size={22} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-black tracking-tight text-[var(--ink-primary)] sm:text-lg">
                    {folder.name}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-xs font-extrabold text-[var(--ink-secondary)]">
                    <span>
                      {packStats.earnedStars}/{packStats.maxStars}
                    </span>
                    <IconStar
                      filled={packStats.earnedStars > 0}
                      className="h-3.5 w-3.5 text-[var(--accent-amber)]"
                    />
                  </span>
                </div>
                <p className="hidden text-xs text-[var(--ink-secondary)] sm:block">
                  {folder.tagline}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRules([folder.id])}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span>How to Play</span>
            </button>

            {devMode && (
              <>
                <span className="font-tabular hidden rounded-full border border-[var(--accent-coral)]/50 bg-[var(--accent-coral)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--accent-coral)] sm:inline-block">
                  DEV
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudio(folder.id)}
                  className="btn-primary-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  <IconPlus className="h-3.5 w-3.5" />
                  <span>Add / Manage Boards</span>
                </button>
                <button
                  type="button"
                  onClick={onLockDev}
                  className="btn-soft-3d rounded-xl px-3 py-2 text-xs font-bold text-[var(--accent-rose)]"
                >
                  Lock Dev
                </button>
              </>
            )}
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <CreatorCodeModal
        isOpen={showCodePrompt}
        onUnlock={onUnlockDev}
        onClose={() => setShowCodePrompt(false)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => {
            const stats = getBoardCompletionStats(board, saves[board.id]);
            const diffStyle = DIFF_STYLE[board.difficulty] || DIFF_STYLE.Medium;
            const activeTags =
              Array.isArray(board.tags) && board.tags.length > 0
                ? board.tags
                : detectActiveVariantTags(board.variants);

            const canReset =
              stats.status === 'in_progress' ||
              stats.status === 'completed' ||
              stats.elapsedSeconds > 0 ||
              stats.strikes > 0;
            const isConfirmingReset = confirmResetId === board.id;

            return (
              <div
                key={board.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isConfirmingReset) onOpenBoard(folder.id, board.id);
                }}
                onKeyDown={(e) => {
                  if (!isConfirmingReset && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onOpenBoard(folder.id, board.id);
                  }
                }}
                className="game-card-interactive group flex cursor-pointer flex-col justify-between rounded-2xl p-5 text-left"
              >
                <div>
                  {/* Top Row: Mode Symbol Icon(s) + Difficulty Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeTags.map((tagId) => (
                        <span
                          key={tagId}
                          title={VARIANT_MAP[tagId]?.name || tagId}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-subtle)]"
                        >
                          <VariantSymbol variantId={tagId} size={18} />
                        </span>
                      ))}
                    </div>

                    <span
                      style={diffStyle}
                      className="rounded-full border px-2.5 py-0.5 text-xs font-bold"
                    >
                      {board.difficulty || 'Medium'}
                    </span>
                  </div>

                  {/* Board Name + Duration Tier + Try #N */}
                  <h2 className="mt-4 text-lg font-extrabold text-[var(--ink-primary)]">
                    {board.title}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      <IconClock className="h-3 w-3 text-[var(--ink-muted)]" />
                      <span>{normalizeDurationTier(board.estTime)}</span>
                    </span>
                    <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      Try #{stats.tryCount}
                    </span>
                  </div>

                  {/* High Score & 3-Star Rating Row */}
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-subtle)]/65 px-3 py-2">
                    <div className="flex items-center gap-0.5" aria-label={`${stats.bestStars} of 3 stars`}>
                      {[1, 2, 3].map((n) => (
                        <IconStar
                          key={n}
                          filled={n <= stats.bestStars}
                          className={`h-4 w-4 ${
                            n <= stats.bestStars
                              ? 'text-[var(--accent-amber)]'
                              : 'text-[var(--border-card-lip)]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-tabular text-xs font-extrabold text-[var(--ink-primary)]">
                      {stats.highScore > 0 ? `${stats.highScore.toLocaleString()} pts` : 'No score yet'}
                    </span>
                  </div>
                </div>

                {/* Play / Resume / Cleared Action Strip + Inline Reset */}
                <div
                  className="mt-4 border-t border-[var(--border-card)] pt-3.5"
                  onClick={(e) => {
                    if (isConfirmingReset) e.stopPropagation();
                  }}
                >
                  {isConfirmingReset ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/10 px-2.5 py-1.5">
                      <span className="text-[11px] font-extrabold text-[var(--ink-primary)]">
                        Confirm Reset?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onResetBoard) onResetBoard(board.id, board.givens);
                            setConfirmResetId(null);
                          }}
                          className="rounded-lg bg-[var(--accent-rose)] px-2.5 py-1 text-[11px] font-extrabold text-white hover:opacity-90"
                        >
                          Reset
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmResetId(null);
                          }}
                          className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {stats.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-teal)]/15 px-3 py-1 text-xs font-extrabold text-[var(--accent-teal)]">
                            <span>Cleared</span>
                            <IconStar filled className="h-3.5 w-3.5" />
                          </span>
                        ) : stats.status === 'in_progress' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-coral)]/15 px-3 py-1 font-tabular text-xs font-extrabold text-[var(--accent-coral)]">
                            <span>Resume • {formatDuration(stats.elapsedSeconds)}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-extrabold text-[var(--ink-primary)] transition-colors group-hover:bg-[var(--accent-coral)] group-hover:text-white">
                            <IconPlay className="h-3 w-3" />
                            <span>Play</span>
                          </span>
                        )}

                        {/* Per-Level Rank Button directly to the right of Play / Resume / Cleared */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onOpenLevelRank) onOpenLevelRank(board);
                          }}
                          title={`Global Rankings for ${board.title}`}
                          aria-label={`Rankings for ${board.title}`}
                          className="btn-soft-3d inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink-primary)] hover:text-[var(--accent-amber)]"
                        >
                          <IconPodium className="h-3 w-3 text-[var(--accent-amber)]" />
                          <span>Rank</span>
                        </button>

                        {canReset && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmResetId(board.id);
                            }}
                            title={`Reset ${board.title}`}
                            aria-label={`Reset ${board.title}`}
                            className="btn-soft-3d inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--accent-rose)]"
                          >
                            <IconRestart className="h-3 w-3" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>

                      {stats.status === 'in_progress' && (
                        <span className="font-tabular text-xs font-bold text-[var(--ink-secondary)]">
                          {stats.percent}%
                        </span>
                      )}
                      {stats.status === 'completed' && (
                        <span className="font-tabular text-xs font-semibold text-[var(--ink-secondary)]">
                          {formatDuration(stats.elapsedSeconds)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
