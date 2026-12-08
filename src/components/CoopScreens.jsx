import React, { useState, useEffect, useCallback } from 'react';
import { COOP_PHASES, COOP_LEVELS, COOP_LEVEL_MAP } from '../data/coopLevels.js';
import {
  getHighestUnlockedCoopLevel,
  computeRoomUnlockedLevel,
  isCoopCustomMatchUnlocked,
} from '../engine/coopEngine.js';
import {
  COOP_ALL_VARIANTS,
  generateCoopLevelData,
} from '../engine/coopGenerator.js';
import { VS_POLL_INTERVAL_MS } from '../engine/vsApiClient.js';
import { soundEngine } from '../engine/soundEngine.js';
import { formatDuration } from '../state/storage.js';
import { ProfileNavButton } from './AuthScreen.jsx';
import {
  ThemeToggleButton,
  ModeTagBadge,
  IconArrowLeft,
  IconSettings,
  IconHelp,
  IconStar,
  IconLock,
  IconClock,
  IconHeart,
  IconUsers,
  IconBot,
  IconCopy,
  IconCheck,
  IconSparkles,
  IconLink,
  IconClose,
} from './Icons.jsx';

const SHARED_HEART_CHOICES = [
  { hearts: 5, label: 'Hardcore', desc: '5 Shared Hearts · High stakes' },
  { hearts: 7, label: 'Standard', desc: '7 Shared Hearts · Balanced' },
  { hearts: 10, label: 'Safe', desc: '10 Shared Hearts · Extra margin' },
];

const CUSTOM_TIMER_CHOICES = [
  { sec: 420, label: '07:00' },
  { sec: 540, label: '09:00' },
  { sec: 660, label: '11:00' },
  { sec: 780, label: '13:00' },
  { sec: 900, label: '15:00' },
];

const CUSTOM_MIRROR_SPLITS = [
  [10, 10],
  [12, 8],
  [14, 6],
];

const COOP_VARIANT_RULES = {
  classic: {
    name: 'Classic',
    tag: 'Base 9×9',
    rule: 'Standard 9×9 Sudoku rules: digits 1–9 appear once in every row, column, and 3×3 box.',
  },
  thermo: {
    name: 'Thermo',
    tag: 'Piercing Line (P1→ / →P2)',
    rule: 'Digits strictly increase from the bulb on P1, cross the ⇄ portal bridge, and keep rising to the tip on P2.',
  },
  palindrome: {
    name: 'Palindrome',
    tag: 'Piercing Line (P1→ / →P2)',
    rule: 'Digits read identically forward and backward across the full line from P1 start through the ⇄ portal to P2 end.',
  },
  between: {
    name: 'Between',
    tag: 'Piercing Line (P1→ / →P2)',
    rule: 'Every cell along the shaft (on both P1 and P2) must lie strictly between the endpoint circles on P1 and P2.',
  },
  whispers: {
    name: 'Whispers',
    tag: 'Piercing Line (P1→ / →P2)',
    rule: 'Adjacent digits along the green line — including across the ⇄ portal jump — must differ by at least 5.',
  },
  killer: {
    name: 'Killer',
    tag: 'Split Cage (⇄)',
    rule: 'Dashed cages split across P1 and P2 share one total sum; digits cannot repeat inside either half.',
  },
  arrow: {
    name: 'Arrow',
    tag: 'Piercing Line (P1→ / →P2)',
    rule: 'The circled digit on P1 equals the sum of all shaft cells across P1 and the continuation segment on P2.',
  },
  zipper: {
    name: 'Zipper',
    tag: 'Per-Board Line',
    rule: 'Digits at equal distance from the center diamond sum to the center digit on each board.',
  },
  kropki: {
    name: 'Kropki',
    tag: 'Owner Clue + Rainbow Ring',
    rule: 'White ○ = consecutive digits (diff 1); Black ● = 1:2 ratio. Owner sees the dot; partner sees a purple-rainbow ring.',
  },
  xv: {
    name: 'XV',
    tag: 'Owner Clue + Rainbow Ring',
    rule: 'X = digits sum to 10; V = digits sum to 5. Owner sees X/V; partner sees a purple-rainbow ring at that cell.',
  },
  sandwich: {
    name: 'Sandwich',
    tag: 'Outside Clues',
    rule: 'Row/column edge numbers equal the sum of all digits placed strictly between 1 and 9 in that line.',
  },
  evenodd: {
    name: 'Even/Odd',
    tag: 'Owner Clue + Rainbow Ring',
    rule: 'Square = Even (2,4,6,8); Circle = Odd (1,3,5,7,9). Owner sees the shape; partner sees a purple-rainbow ring.',
  },
};

function BoardTypePill({ boardType }) {
  const isMirror = boardType === 'mirror';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
        isMirror
          ? 'bg-gradient-to-r from-[#0891b2] to-[#c026d3] text-white'
          : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
      }`}
    >
      <IconLink className="h-3 w-3" />
      <span>{isMirror ? 'Mirror' : 'Normal'}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* CONCISE CO-OP "HOW TO PLAY" GUIDE MODAL (No Score Formula)                 */
/* -------------------------------------------------------------------------- */

export function CoopHowToPlayModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How to Play CO-OP"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent-teal)]">
              <IconHelp className="h-3 w-3" />
              CO-OP Guide
            </span>
            <h2 className="mt-1.5 text-xl font-black tracking-tight text-[var(--ink-primary)]">
              How to Play CO-OP
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {/* 1. Normal vs Mirror */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
              <IconUsers className="h-4 w-4 text-[var(--accent-coral)]" />
              <span>1. Normal vs. Mirror Boards</span>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                <strong className="text-[var(--ink-primary)]">Normal:</strong> P1 and P2 solve{' '}
                <strong>two different 9×9 boards</strong> linked by cross-board clues.
              </li>
              <li>
                <strong className="text-[var(--ink-primary)]">Mirror:</strong> P1 and P2 share the{' '}
                <strong>exact same 9×9 solution</strong> with starting given digits split between
                both screens.
              </li>
            </ul>
          </div>

          {/* 2. Cross-Board Portal Lines & Split Cages */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
              <IconLink className="h-4 w-4 text-[var(--accent-teal)]" />
              <span>2. Cross-Board Portal Lines (P1→ / →P2 &amp; ⇄)</span>
            </div>
            <p className="mt-1.5">
              <strong>Thermo, Arrow, Palindrome, Between, Whispers</strong>, and split{' '}
              <strong>Killer cages</strong> pierce across boards: the segment on Board 1 exits at{' '}
              <span className="font-mono font-bold text-[var(--ink-primary)]">P1→ ⇄</span> and
              continues onto Board 2 at{' '}
              <span className="font-mono font-bold text-[var(--ink-primary)]">⇄ →P2</span>.
            </p>
          </div>

          {/* 3. Mystery Rainbow Ring vs Original Clue */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
              <IconSparkles className="h-4 w-4 text-[#a855f7]" />
              <span>3. Mystery Rainbow Ring vs. Original Clue</span>
            </div>
            <p className="mt-1.5">
              For <strong>XV</strong>, <strong>Kropki</strong>, and <strong>Even/Odd</strong>, one
              player sees the original Solo symbol/color in the cell background, while their partner
              sees a <strong className="text-[#a855f7]">symbol-free purple-rainbow ring</strong> at
              that exact coordinate — ask your partner what&apos;s inside!
            </p>
          </div>

          {/* 4. Shared Hearts, Countdown Timer & Peek Skill */}
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3.5">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
              <IconHeart filled className="h-4 w-4 text-[var(--accent-rose)]" />
              <span>4. Shared Hearts, Timer &amp; Peek Skill</span>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                <strong className="text-[var(--ink-primary)]">Shared Hearts (5 / 7 / 10):</strong>{' '}
                Every mistake deducts 1 team heart; 0 hearts ends the run.
              </li>
              <li>
                <strong className="text-[var(--ink-primary)]">Countdown Timer (+5s Bonus):</strong>{' '}
                Completing any Row, Column, or 3×3 Box on either board adds{' '}
                <strong className="text-[var(--accent-teal)]">+5s</strong>.
              </li>
              <li>
                <strong className="text-[var(--ink-primary)]">Peek Partner (2 Uses / Player):</strong>{' '}
                View your partner&apos;s live board (shows a warning banner and auto-cancels after
                any 1 board move).
              </li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-primary-3d mt-5 w-full rounded-2xl py-3 text-xs font-extrabold"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. CO-OP ROOM ENTRY SCREEN (Create Room / Join Room / Bot Echo First!)     */
/* -------------------------------------------------------------------------- */

export function CoopHubScreen({
  theme,
  onToggleTheme,
  authSession,
  devMode = false,
  onOpenProfile,
  coopProgress,
  isOnline,
  checkingOnline,
  onRecheckOnline,
  onBack,
  onOpenOptions,
  onCreateOnlineCoop,
  onJoinOnlineCoop,
  onStartBotCoop,
}) {
  const username = authSession?.user?.username || 'Player 1';
  const isTester = Boolean(devMode || authSession?.isTester);
  const myUnlockedLevel = getHighestUnlockedCoopLevel(coopProgress, isTester);

  const [showGuide, setShowGuide] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const totalCoopStars = COOP_LEVELS.reduce(
    (sum, lvl) => sum + (coopProgress[lvl.id]?.bestStars || 0),
    0
  );
  const totalCleared = COOP_LEVELS.filter((lvl) => coopProgress[lvl.id]?.cleared).length;

  const defaultLevel = COOP_LEVEL_MAP[isTester ? 1 : myUnlockedLevel] || COOP_LEVEL_MAP[1];

  const handleCreateOnline = async () => {
    setErrorMsg('');
    setBusyAction('create');
    soundEngine.playClick();
    try {
      await onCreateOnlineCoop({
        playerName: username,
        unlockedLevel: myUnlockedLevel,
        isTester,
        config: {
          levelId: defaultLevel.id,
          maxHearts: 7,
          boardType: defaultLevel.boardType,
          variants: defaultLevel.variants,
          timerSec: defaultLevel.timerSec,
        },
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not create online CO-OP room.');
    } finally {
      setBusyAction('');
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim();
    if (!cleaned) {
      setErrorMsg('Enter a Room Code (e.g. SV-4921) to join your partner.');
      return;
    }
    setErrorMsg('');
    setBusyAction('join');
    soundEngine.playClick();
    try {
      await onJoinOnlineCoop({
        roomCode: cleaned,
        playerName: username,
        unlockedLevel: myUnlockedLevel,
        isTester,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not join CO-OP room.');
    } finally {
      setBusyAction('');
    }
  };

  const handleStartBot = async () => {
    setErrorMsg('');
    setBusyAction('bot');
    soundEngine.playClick();
    try {
      await onStartBotCoop({
        playerName: username,
        unlockedLevel: myUnlockedLevel,
        isTester,
        config: {
          levelId: defaultLevel.id,
          maxHearts: 7,
          boardType: defaultLevel.boardType,
          variants: defaultLevel.variants,
          timerSec: defaultLevel.timerSec,
        },
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not start CO-OP Bot Partner.');
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Short, Scannable CO-OP Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Modes</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                CO-OP
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-xs font-extrabold text-[var(--ink-primary)]">
                {totalCleared}/20 Cleared
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-xs font-extrabold text-[var(--ink-primary)]">
                <IconStar filled className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                {totalCoopStars}/60
              </span>
              {isTester && (
                <span className="rounded-full bg-[var(--accent-teal)]/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent-teal)]">
                  DEV
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowGuide(true);
              }}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--ink-primary)]"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span className="hidden sm:inline">How to Play</span>
            </button>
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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-5 px-4 py-8 sm:px-6">
        <div className="animate-modal-enter mx-auto flex w-full max-w-4xl flex-col gap-5">
          {/* Player & Progress Summary */}
          <div className="game-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]">
                <IconUsers className="h-5 w-5" />
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)]">
                  CO-OP Lobby Entry
                </h2>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink-secondary)]">
                  {username}
                </span>
              </div>
            </div>
            <span className="font-tabular rounded-full bg-[var(--accent-teal)]/15 px-3 py-1 text-xs font-black text-[var(--accent-teal)]">
              {isTester ? 'All 20 Unlocked' : `Unlocked: Lv 1–${myUnlockedLevel}`}
            </span>
          </div>

          {/* Online / Offline Status Strip */}
          <div
            className={`game-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
              isOnline ? 'border-[var(--accent-teal)]/50' : 'border-[var(--accent-amber)]/60'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  checkingOnline
                    ? 'bg-[var(--ink-muted)]'
                    : isOnline
                      ? 'bg-[var(--accent-teal)]'
                      : 'bg-[var(--accent-amber)]'
                }`}
              />
              <span className="text-xs font-bold text-[var(--ink-primary)]">
                {checkingOnline
                  ? 'Checking CO-OP server...'
                  : isOnline
                    ? 'Online CO-OP Active — Create or join a 2-player room with a Room Code'
                    : 'Offline / Local Mode — Play CO-OP with Bot Echo Partner'}
              </span>
            </div>

            {!isOnline && !checkingOnline && (
              <button
                type="button"
                onClick={onRecheckOnline}
                className="btn-soft-3d rounded-xl px-3 py-1.5 text-[11px] font-bold"
              >
                Retry Online
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs font-bold text-[var(--accent-rose)]"
            >
              {errorMsg}
            </div>
          )}

          {/* 3 Clean Room Entry Cards (Mirroring Versus Mode) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* 1. Create Room */}
            <div
              className={`game-card flex flex-col justify-between rounded-3xl p-5 ${
                !isOnline ? 'opacity-75' : ''
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                  <IconUsers className="h-4 w-4 text-[var(--accent-coral)]" />
                  <span>Create Room</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Host a new <span className="font-tabular font-bold">SV-XXXX</span> CO-OP lobby,
                  invite Player 2, and choose any unlocked level together.
                </p>
              </div>
              <button
                type="button"
                disabled={!isOnline || Boolean(busyAction)}
                onClick={handleCreateOnline}
                className="btn-primary-3d mt-5 w-full rounded-2xl px-4 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busyAction === 'create' ? 'Creating Room...' : 'Create Room'}
              </button>
            </div>

            {/* 2. Join Room */}
            <form
              onSubmit={handleJoinRoom}
              className={`game-card flex flex-col justify-between rounded-3xl p-5 ${
                !isOnline ? 'opacity-75' : ''
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                  <IconLink className="h-4 w-4 text-[var(--accent-teal)]" />
                  <span>Join Room</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Enter your partner&apos;s room code. Unlocked stages sync automatically to both
                  players&apos; progress.
                </p>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="SV-4921"
                  maxLength={10}
                  disabled={!isOnline}
                  className="font-tabular mt-3 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2.5 text-center text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] focus:border-[var(--accent-teal)] focus:outline-none disabled:opacity-50"
                />
              </div>
              <button
                type="submit"
                disabled={!isOnline || Boolean(busyAction)}
                className="btn-teal-3d mt-4 w-full rounded-2xl px-4 py-3 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busyAction === 'join' ? 'Joining...' : 'Join Room'}
              </button>
            </form>

            {/* 3. Play with Bot Echo */}
            <div className="game-card flex flex-col justify-between rounded-3xl p-5">
              <div>
                <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                  <IconBot className="h-4 w-4 text-[var(--accent-teal)]" />
                  <span>Play with Bot Echo</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  Enter a local CO-OP lobby paired with <strong>Bot Echo</strong> to play all your
                  unlocked levels offline.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleStartBot}
                className="btn-soft-3d mt-5 w-full rounded-2xl px-4 py-3 text-xs font-extrabold text-[var(--ink-primary)]"
              >
                {busyAction === 'bot' ? 'Launching Lobby...' : 'Open Bot Echo Lobby'}
              </button>
            </div>
          </div>
        </div>
      </main>

      <CoopHowToPlayModal isOpen={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. CO-OP ROOM LOBBY (Synced Progress Gate + Stage Picker + Shared Hearts)  */
/* -------------------------------------------------------------------------- */

export function CoopLobbyScreen({
  theme,
  onToggleTheme,
  authSession,
  devMode = false,
  onOpenProfile,
  coopProgress = {},
  client,
  session,
  onSessionUpdate,
  onLeaveRoom,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const isHost = playerSlot === 1;
  const localIsTester = Boolean(devMode || authSession?.isTester);
  const myUnlockedLevel = getHighestUnlockedCoopLevel(coopProgress, localIsTester);

  const p1 = players.find((p) => p.playerSlot === 1) || null;
  const p2 = players.find((p) => p.playerSlot === 2) || null;
  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const bothReady = Boolean(p1 && p2 && p1.isReady && p2.isReady);

  const roomUnlockedLevel = computeRoomUnlockedLevel(players, localIsTester);
  const anyTesterInRoom =
    localIsTester ||
    Boolean(p1?.isTester || p1?.coopState?.isTester || p2?.isTester || p2?.coopState?.isTester);
  const canUseCustomMatch = isCoopCustomMatchUnlocked(roomUnlockedLevel, anyTesterInRoom);

  const p1Unlocked = Number(p1?.unlockedLevel ?? p1?.coopState?.unlockedLevel ?? 1);
  const p2Unlocked = p2 ? Number(p2?.unlockedLevel ?? p2?.coopState?.unlockedLevel ?? 1) : null;

  const isCustomMode = Boolean(room.config?.isCustom) && canUseCustomMatch;
  const selectedLevelId = Math.min(
    roomUnlockedLevel,
    Math.max(1, Number(room.config?.levelId) || 1)
  );
  const campaignLevel = COOP_LEVEL_MAP[selectedLevelId] || COOP_LEVEL_MAP[1];
  const activeVariants =
    Array.isArray(room.config?.variants) && room.config.variants.length > 0
      ? room.config.variants.slice(0, 3)
      : ['classic'];
  const activeBoardType = isCustomMode
    ? room.config?.boardType === 'mirror'
      ? 'mirror'
      : 'normal'
    : campaignLevel.boardType;
  const activeTimerSec = isCustomMode
    ? Number(room.config?.timerSec) || 540
    : campaignLevel.timerSec;
  const activeTitle = isCustomMode
    ? `Custom ${activeBoardType === 'mirror' ? 'Mirror' : 'Normal'}`
    : campaignLevel.title;

  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showAllVariantRules, setShowAllVariantRules] = useState(false);
  const [busy, setBusy] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Poll lobby state + keep local unlockedLevel synced
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await client.syncProgress({
          roomCode: room.roomCode,
          playerToken,
          unlockedLevel: myUnlockedLevel,
          isTester: localIsTester,
        });
        if (active && res?.ok) {
          onSessionUpdate(res);
        }
      } catch {
        // Keep polling gracefully
      }
    };
    const timer = window.setInterval(poll, VS_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [client, room.roomCode, playerToken, myUnlockedLevel, localIsTester, onSessionUpdate]);

  // If P2 joined with lower progress than the host's currently chosen stage (or locks Custom Match), host auto-clamps config
  useEffect(() => {
    if (!isHost || busy) return;
    const rawIsCustom = Boolean(room.config?.isCustom);
    if (rawIsCustom && !canUseCustomMatch) {
      const clamped = COOP_LEVEL_MAP[roomUnlockedLevel] || COOP_LEVEL_MAP[1];
      client
        .updateConfig({
          roomCode: room.roomCode,
          playerToken,
          config: {
            ...room.config,
            isCustom: false,
            levelId: clamped.id,
            boardType: clamped.boardType,
            variants: clamped.variants,
            timerSec: clamped.timerSec,
          },
        })
        .then((res) => {
          if (res?.ok) onSessionUpdate(res);
        })
        .catch(() => {});
      return;
    }
    if (rawIsCustom) return;
    const currentId = Number(room.config?.levelId) || 1;
    if (currentId > roomUnlockedLevel) {
      const clamped = COOP_LEVEL_MAP[roomUnlockedLevel] || COOP_LEVEL_MAP[1];
      client
        .updateConfig({
          roomCode: room.roomCode,
          playerToken,
          config: {
            ...room.config,
            isCustom: false,
            levelId: clamped.id,
            boardType: clamped.boardType,
            variants: clamped.variants,
            timerSec: clamped.timerSec,
          },
        })
        .then((res) => {
          if (res?.ok) onSessionUpdate(res);
        })
        .catch(() => {});
    }
  }, [isHost, busy, canUseCustomMatch, room.config, room.roomCode, roomUnlockedLevel, client, playerToken, onSessionUpdate]);

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(room.roomCode);
    } catch {
      // Ignore clipboard error
    }
    setCopied(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const pushConfigUpdate = useCallback(
    async (nextConfig, busyTag = 'config') => {
      if (!isHost || busy) return;
      setBusy(busyTag);
      setErrorMsg('');
      soundEngine.playClick();
      try {
        const res = await client.updateConfig({
          roomCode: room.roomCode,
          playerToken,
          config: nextConfig,
        });
        onSessionUpdate(res);
      } catch (err) {
        setErrorMsg(err?.message || 'Could not update CO-OP settings.');
      } finally {
        setBusy('');
      }
    },
    [isHost, busy, client, room.roomCode, playerToken, onSessionUpdate]
  );

  const handleSelectHearts = useCallback(
    (maxHearts) => pushConfigUpdate({ ...room.config, maxHearts }, 'config'),
    [pushConfigUpdate, room.config]
  );

  const handleSelectStage = useCallback(
    (lvl) => {
      if (lvl.id > roomUnlockedLevel) return;
      pushConfigUpdate(
        {
          ...room.config,
          isCustom: false,
          levelId: lvl.id,
          boardType: lvl.boardType,
          variants: lvl.variants,
          timerSec: lvl.timerSec,
        },
        'stage'
      );
    },
    [roomUnlockedLevel, pushConfigUpdate, room.config]
  );

  const handleSwitchLobbyTab = useCallback(
    (targetMode) => {
      if (!isHost || busy) return;
      if (targetMode === 'custom') {
        if (!canUseCustomMatch) {
          setErrorMsg('Clear Level 10 to unlock Custom Match.');
          soundEngine.playMistake();
          return;
        }
        pushConfigUpdate(
          {
            ...room.config,
            isCustom: true,
            levelId: 0,
            boardType: room.config?.boardType === 'mirror' ? 'mirror' : 'normal',
            variants:
              Array.isArray(room.config?.variants) && room.config.variants.length > 0
                ? room.config.variants.slice(0, 3)
                : ['thermo'],
            timerSec: Number(room.config?.timerSec) || 540,
          },
          'tab'
        );
      } else {
        const lvl = COOP_LEVEL_MAP[selectedLevelId] || COOP_LEVEL_MAP[1];
        pushConfigUpdate(
          {
            ...room.config,
            isCustom: false,
            levelId: lvl.id,
            boardType: lvl.boardType,
            variants: lvl.variants,
            timerSec: lvl.timerSec,
          },
          'tab'
        );
      }
    },
    [isHost, busy, canUseCustomMatch, pushConfigUpdate, room.config, selectedLevelId]
  );

  const handleCustomBoardType = useCallback(
    (boardType) => {
      pushConfigUpdate({ ...room.config, isCustom: true, levelId: 0, boardType }, 'custom');
    },
    [pushConfigUpdate, room.config]
  );

  const handleCustomTimer = useCallback(
    (timerSec) => {
      pushConfigUpdate({ ...room.config, isCustom: true, levelId: 0, timerSec }, 'custom');
    },
    [pushConfigUpdate, room.config]
  );

  const handleToggleCustomVariant = useCallback(
    (vid) => {
      if (!isHost || busy) return;
      let next;
      if (vid === 'classic') {
        next = ['classic'];
      } else {
        const currentNonClassic = activeVariants.filter((v) => v !== 'classic');
        if (currentNonClassic.includes(vid)) {
          const removed = currentNonClassic.filter((v) => v !== vid);
          next = removed.length > 0 ? removed : ['classic'];
        } else if (currentNonClassic.length < 3) {
          next = [...currentNonClassic, vid];
        } else {
          return; // Max 3 variants
        }
      }
      pushConfigUpdate({ ...room.config, isCustom: true, levelId: 0, variants: next }, 'custom');
    },
    [isHost, busy, activeVariants, pushConfigUpdate, room.config]
  );

  const handleToggleReady = async () => {
    if (busy) return;
    setBusy('ready');
    setErrorMsg('');
    soundEngine.playClick();
    try {
      const res = await client.toggleReady({
        roomCode: room.roomCode,
        playerToken,
      });
      onSessionUpdate(res);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update Ready status.');
    } finally {
      setBusy('');
    }
  };

  const handleStart = async () => {
    if (!isHost || !bothReady || busy) return;
    setBusy('start');
    setErrorMsg('');
    soundEngine.playClick();
    try {
      let customMatch = null;
      if (isCustomMode) {
        const split =
          CUSTOM_MIRROR_SPLITS[Math.floor(Math.random() * CUSTOM_MIRROR_SPLITS.length)];
        const variantCount = activeVariants.includes('classic') ? 0 : activeVariants.length;
        customMatch = generateCoopLevelData({
          id: 0,
          code: 'COOP-CUSTOM',
          phase: variantCount >= 3 ? 4 : variantCount === 2 ? 3 : 2,
          title: activeTitle,
          boardType: activeBoardType,
          variants: activeVariants,
          timerSec: activeTimerSec,
          mirrorSplit: split,
          seed: Date.now(),
          fastMode: true,
          isCustom: true,
        });
      }
      const res = await client.startMatch({
        roomCode: room.roomCode,
        playerToken,
        customMatch,
      });
      soundEngine.playValidPlace(4);
      onSessionUpdate(res);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not start CO-OP match.');
    } finally {
      setBusy('');
    }
  };

  const totalCleared = COOP_LEVELS.filter((l) => coopProgress[l.id]?.cleared).length;
  const totalStars = COOP_LEVELS.reduce((sum, l) => sum + (coopProgress[l.id]?.bestStars || 0), 0);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Concise Lobby Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Leave</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-black tracking-tight text-[var(--ink-primary)] sm:text-lg">
                CO-OP Lobby
              </h1>
              <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--ink-primary)]">
                {room.roomCode}
              </span>
              <span className="hidden items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-xs font-extrabold text-[var(--ink-secondary)] sm:inline-flex">
                {totalCleared}/20 · <IconStar filled className="h-3 w-3 text-[var(--accent-amber)]" />
                {totalStars}/60
              </span>
              {anyTesterInRoom && (
                <span className="rounded-full bg-[var(--accent-teal)]/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent-teal)]">
                  DEV
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowGuide(true);
              }}
              className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--ink-primary)]"
            >
              <IconHelp className="h-4 w-4 text-[var(--accent-teal)]" />
              <span className="hidden sm:inline">How to Play</span>
            </button>
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
        {/* Top Active Stage & Room Code Summary */}
        <div className="game-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-tabular rounded-lg px-2.5 py-0.5 text-xs font-black text-white ${
                  isCustomMode
                    ? 'bg-gradient-to-r from-[#a855f7] to-[#06b6d4]'
                    : 'bg-[var(--accent-coral)]'
                }`}
              >
                {isCustomMode
                  ? 'Custom Match'
                  : `Selected: Lv ${String(campaignLevel.id).padStart(2, '0')}`}
              </span>
              <BoardTypePill boardType={activeBoardType} />
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-[11px] font-black text-[var(--ink-primary)]">
                <IconClock className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                {formatDuration(activeTimerSec)} (+5s / Unit)
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-black text-[var(--ink-primary)] sm:text-2xl">
              {activeTitle}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(isCustomMode ? activeVariants : campaignLevel.variants).map((v) => (
                <ModeTagBadge key={v} variantId={v} compact />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-soft-3d inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold"
          >
            {copied ? (
              <>
                <IconCheck className="h-4 w-4 text-[var(--accent-teal)]" />
                <span className="text-[var(--accent-teal)]">Copied!</span>
              </>
            ) : (
              <>
                <IconCopy className="h-4 w-4" />
                <span>Copy {room.roomCode}</span>
              </>
            )}
          </button>
        </div>

        {/* Team Roster (P1 + P2) with Individual Progress Badges */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {[
            {
              slot: 1,
              label: 'Player 1 (Board A · Host)',
              data: p1,
              progLevel: p1Unlocked,
            },
            {
              slot: 2,
              label: client.isOfflineBot
                ? 'Player 2 (Board B · Bot Echo)'
                : 'Player 2 (Board B · Partner)',
              data: p2,
              progLevel: p2Unlocked,
            },
          ].map(({ slot, label, data, progLevel }) => {
            const isMe = playerSlot === slot;
            const slotTester = Boolean(data?.isTester || data?.coopState?.isTester);
            return (
              <div
                key={slot}
                className={`game-card flex items-center justify-between gap-3 rounded-2xl p-4 ${
                  isMe ? 'ring-2 ring-[var(--accent-teal)]/60' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    {label} {isMe ? '· You' : ''}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-black text-[var(--ink-primary)]">
                      {data ? data.playerName : 'Waiting for partner...'}
                    </span>
                    {data && (
                      <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-secondary)]">
                        {slotTester ? 'Lv 20' : `Lv ${progLevel}`}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                    data?.isReady
                      ? 'bg-[var(--accent-teal)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {data?.isReady ? 'Ready' : 'Waiting'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Synced Room Unlock Progress Banner */}
        <div className="game-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-bold text-[var(--ink-secondary)]">
            <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[var(--ink-primary)]">
              P1: Lv {p1Unlocked}
            </span>
            <span>·</span>
            <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[var(--ink-primary)]">
              {p2 ? `P2: Lv ${p2Unlocked}` : 'P2: Waiting...'}
            </span>
            <span>→</span>
            <span className="font-tabular rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-0.5 font-black text-[var(--accent-teal)]">
              {anyTesterInRoom
                ? 'Room Unlocked: Lv 1–20'
                : `Room Unlocked: Lv 1–${roomUnlockedLevel}`}
            </span>
          </div>
          {!isHost && (
            <span className="text-[11px] font-bold text-[var(--ink-muted)]">
              Host selects stage &amp; hearts
            </span>
          )}
        </div>

        {/* Shared Hearts Picker + Ready / Start Action Bar */}
        <section className="game-card flex flex-col gap-4 rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              Shared Team Hearts
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-bold text-[var(--ink-secondary)]">
              <IconSparkles className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              2 Peeks per Player (Auto-cancels after 1 move)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SHARED_HEART_CHOICES.map((opt) => {
              const active = Number(room.config?.maxHearts) === opt.hearts;
              return (
                <button
                  key={opt.hearts}
                  type="button"
                  disabled={!isHost || Boolean(busy)}
                  onClick={() => handleSelectHearts(opt.hearts)}
                  className={`rounded-2xl p-3 text-left transition-all ${
                    active
                      ? 'border-2 border-[var(--accent-coral)] bg-[var(--accent-coral)]/10'
                      : 'btn-soft-3d disabled:opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-tabular text-sm font-black text-[var(--ink-primary)]">
                      <IconHeart filled className="h-4 w-4 text-[var(--accent-rose)]" />
                      {opt.hearts} Hearts
                    </span>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-black text-[var(--ink-secondary)]">
                      {opt.label}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-secondary)]">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs font-bold text-[var(--accent-rose)]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleToggleReady}
              className={`flex-1 rounded-2xl px-6 py-3.5 text-sm font-extrabold ${
                me?.isReady ? 'btn-soft-3d text-[var(--accent-teal)]' : 'btn-teal-3d'
              }`}
            >
              {me?.isReady ? 'Ready ✓ (Click to Unready)' : 'Mark Ready'}
            </button>

            {isHost && (
              <button
                type="button"
                disabled={!bothReady || Boolean(busy)}
                onClick={handleStart}
                className="btn-primary-3d flex-1 rounded-2xl px-6 py-3.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busy === 'start'
                  ? isCustomMode
                    ? 'Generating Custom Boards...'
                    : 'Starting CO-OP...'
                  : bothReady
                    ? isCustomMode
                      ? 'Start Custom CO-OP'
                      : `Start Lv ${String(campaignLevel.id).padStart(2, '0')} CO-OP`
                    : 'Waiting for Both Players Ready'}
              </button>
            )}
          </div>
        </section>

        {/* Stage Mode Switcher: Campaign (20 Levels) vs Custom Match Builder */}
        <section className="flex flex-col gap-4 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                disabled={!isHost || Boolean(busy)}
                onClick={() => handleSwitchLobbyTab('campaign')}
                className={`rounded-xl px-4 py-2 text-xs font-black transition-all ${
                  !isCustomMode
                    ? 'bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Campaign (20 Levels)
              </button>
              <button
                type="button"
                disabled={!isHost || Boolean(busy) || !canUseCustomMatch}
                title={
                  canUseCustomMatch
                    ? 'Build a custom CO-OP match'
                    : 'Clear Level 10 to unlock Custom Match'
                }
                onClick={() => handleSwitchLobbyTab('custom')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                  isCustomMode
                    ? 'bg-gradient-to-r from-[#a855f7] to-[#06b6d4] text-white shadow-xs'
                    : canUseCustomMatch
                      ? 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      : 'cursor-not-allowed text-[var(--ink-muted)] opacity-65'
                }`}
              >
                {canUseCustomMatch ? (
                  <IconSparkles className="h-3.5 w-3.5" />
                ) : (
                  <IconLock className="h-3.5 w-3.5" />
                )}
                <span>Custom Match</span>
              </button>
            </div>

            {!canUseCustomMatch ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-bold text-[var(--ink-secondary)]">
                <IconLock className="h-3 w-3 text-[var(--accent-coral)]" />
                <span>Clear Level 10 to unlock Custom Match</span>
              </span>
            ) : (
              <span className="font-tabular text-xs font-bold text-[var(--ink-secondary)]">
                {isCustomMode
                  ? isHost
                    ? 'Select Board Type, 1–3 Variants & Timer'
                    : 'Host is configuring a Custom Match'
                  : isHost
                    ? 'Select any unlocked stage'
                    : 'Synced with Host'}
              </span>
            )}
          </div>

          {/* CUSTOM MATCH BUILDER */}
          {isCustomMode ? (
            <div className="game-card flex flex-col gap-5 rounded-3xl p-5 sm:p-6">
              {/* 1. Board Type Selector */}
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
                  1. Board Type
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      id: 'normal',
                      label: 'Normal Boards',
                      desc: 'Two distinct 9×9 solutions with reduced starting givens (20–25) & piercing cross-board links.',
                    },
                    {
                      id: 'mirror',
                      label: 'Mirror Boards',
                      desc: 'One shared 9×9 solution duplicated & split asymmetrically (10/10, 12/8, or 14/6 givens).',
                    },
                  ].map((opt) => {
                    const active = activeBoardType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleCustomBoardType(opt.id)}
                        className={`rounded-2xl p-3.5 text-left transition-all ${
                          active
                            ? 'border-2 border-[var(--accent-coral)] bg-[var(--accent-coral)]/10'
                            : 'btn-soft-3d disabled:opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-[var(--ink-primary)]">
                            {opt.label}
                          </span>
                          <BoardTypePill boardType={opt.id} />
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Variant Multi-Select (1 to 3 of 12) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
                    2. Choose Variants (1–3 Max)
                  </span>
                  <span className="font-tabular rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-teal)]">
                    {activeVariants.length}/3 Selected
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {COOP_ALL_VARIANTS.map((vItem) => {
                    const selected = activeVariants.includes(vItem.id);
                    const atCap =
                      !selected &&
                      vItem.id !== 'classic' &&
                      activeVariants.filter((v) => v !== 'classic').length >= 3;
                    return (
                      <button
                        key={vItem.id}
                        type="button"
                        disabled={!isHost || Boolean(busy) || atCap}
                        onClick={() => handleToggleCustomVariant(vItem.id)}
                        className={`flex items-center justify-between gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition-all ${
                          selected
                            ? 'border-2 border-[var(--accent-teal)] bg-[var(--accent-teal)]/15 text-[var(--ink-primary)]'
                            : 'btn-soft-3d text-[var(--ink-secondary)] disabled:opacity-45'
                        }`}
                      >
                        <span>{vItem.label}</span>
                        {selected && <IconCheck className="h-3.5 w-3.5 text-[var(--accent-teal)]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Timer Selector (07:00 - 15:00) */}
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
                  3. Countdown Timer (+5s per Row/Col/Box)
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {CUSTOM_TIMER_CHOICES.map((t) => {
                    const active = activeTimerSec === t.sec;
                    return (
                      <button
                        key={t.sec}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleCustomTimer(t.sec)}
                        className={`font-tabular inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                          active
                            ? 'btn-primary-3d'
                            : 'btn-soft-3d text-[var(--ink-primary)] disabled:opacity-65'
                        }`}
                      >
                        <IconClock className="h-3.5 w-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Per-Variant CO-OP Rules Reference (Selected + Expandable All 12 Guide) */}
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink-primary)]">
                    <IconHelp className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
                    <span>Selected Variant Rules</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowAllVariantRules((v) => !v);
                    }}
                    className="btn-soft-3d rounded-xl px-3 py-1 text-[11px] font-extrabold text-[var(--accent-teal)]"
                  >
                    {showAllVariantRules ? 'Hide All 12 Rules' : 'All 12 Variant Rules Guide'}
                  </button>
                </div>

                {/* Live Rule Cards for Currently Selected Variants */}
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {activeVariants.map((vid) => {
                    const info = COOP_VARIANT_RULES[vid];
                    if (!info) return null;
                    return (
                      <div
                        key={`sel-rule-${vid}`}
                        className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-[var(--ink-primary)]">{info.name}</span>
                          <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[9px] font-extrabold text-[var(--accent-teal)]">
                            {info.tag}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {info.rule}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Expandable Full 12-Variant Reference */}
                {showAllVariantRules && (
                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--border-card)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                    {COOP_ALL_VARIANTS.map(({ id: vid }) => {
                      const info = COOP_VARIANT_RULES[vid];
                      if (!info) return null;
                      const isPicked = activeVariants.includes(vid);
                      return (
                        <div
                          key={`all-rule-${vid}`}
                          className={`rounded-xl border p-2.5 text-xs ${
                            isPicked
                              ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]/10'
                              : 'border-[var(--border-card)] bg-[var(--bg-card)]/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-black text-[var(--ink-primary)]">{info.name}</span>
                            <span className="text-[9px] font-extrabold text-[var(--ink-muted)]">
                              {info.tag}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[var(--ink-secondary)]">
                            {info.rule}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* CAMPAIGN 20-LEVEL SELECTOR */
            COOP_PHASES.map((phase) => {
              const phaseLevels = COOP_LEVELS.filter((l) => l.phase === phase.id);
              return (
                <div key={phase.id} className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
                      {phase.name}
                    </h4>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-tabular text-[10px] font-bold text-[var(--ink-muted)]">
                      {phaseLevels.length} Levels
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {phaseLevels.map((lvl) => {
                      const unlocked = lvl.id <= roomUnlockedLevel;
                      const isSelected = !isCustomMode && lvl.id === campaignLevel.id;
                      const bestStars = coopProgress[lvl.id]?.bestStars || 0;

                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          disabled={!unlocked || !isHost || Boolean(busy)}
                          onClick={() => handleSelectStage(lvl)}
                          className={`flex flex-col justify-between rounded-2xl p-3.5 text-left transition-all ${
                            isSelected
                              ? 'game-card border-2 border-[var(--accent-coral)] ring-2 ring-[var(--accent-coral)]/25'
                              : unlocked
                                ? isHost
                                  ? 'game-card-interactive cursor-pointer'
                                  : 'game-card'
                                : 'game-card cursor-not-allowed opacity-55'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className={`font-tabular rounded-lg px-2 py-0.5 text-[11px] font-black ${
                                  isSelected
                                    ? 'bg-[var(--accent-coral)] text-white'
                                    : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                                }`}
                              >
                                Lv {String(lvl.id).padStart(2, '0')}
                              </span>
                              <BoardTypePill boardType={lvl.boardType} />
                            </div>

                            <div className="mt-2 text-sm font-black tracking-tight text-[var(--ink-primary)]">
                              {lvl.title}
                            </div>

                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {lvl.variants.map((vid) => (
                                <ModeTagBadge key={vid} variantId={vid} compact />
                              ))}
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[var(--border-card)] pt-2">
                            <span className="inline-flex items-center gap-1 font-tabular text-[11px] font-extrabold text-[var(--ink-secondary)]">
                              <IconClock className="h-3 w-3 text-[var(--accent-coral)]" />
                              {formatDuration(lvl.timerSec)}
                            </span>

                            {unlocked ? (
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3].map((n) => (
                                  <IconStar
                                    key={n}
                                    filled={n <= bestStars}
                                    className={`h-3.5 w-3.5 ${
                                      n <= bestStars
                                        ? 'text-[var(--accent-amber)]'
                                        : 'text-[var(--border-card-lip)]'
                                    }`}
                                  />
                                ))}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--ink-muted)]">
                                <IconLock className="h-3 w-3" />
                                Locked
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>

      <CoopHowToPlayModal isOpen={showGuide} onClose={() => setShowGuide(false)} />
    </div>
  );
}
