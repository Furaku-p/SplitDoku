import React, { useState, useEffect, useCallback } from 'react';
import {
  VS_POLL_INTERVAL_MS,
  normalizeConfigForMode,
} from '../engine/vsApiClient.js';
import { generateRaceBoards } from '../engine/endlessGenerator.js';
import { soundEngine } from '../engine/soundEngine.js';
import { ProfileNavButton } from './AuthScreen.jsx';
import { VARIANT_FOLDERS } from '../data/variantCatalog.js';
import {
  ThemeToggleButton,
  IconArrowLeft,
  IconSettings,
  IconTrophy,
  IconEdit,
  IconFlag,
  IconCopy,
  IconCheck,
  IconHeart,
  IconClock,
  IconSparkles,
  IconUsers,
  IconBot,
  IconZap,
} from './Icons.jsx';

const VARIANT_POOL_OPTIONS = [
  { id: 'classic', label: 'Classic Only', desc: 'Pure 9×9 Classic Sudoku boards' },
  { id: 'single', label: 'Single Random Variant', desc: '1 random variant across all boards' },
  { id: 'hybrid', label: 'Hybrid Mix', desc: 'Multi-variant combination boards' },
];

const HEART_OPTIONS = [3, 5, 10];
const BOARD_COUNT_OPTIONS = [1, 2, 3, 4, 5];
const SABOTAGE_BOARD_COUNTS = [1, 2, 3];
const SPECIFIC_VARIANTS = VARIANT_FOLDERS.filter((f) => f.id !== 'classic' && f.id !== 'hybrid');

/* -------------------------------------------------------------------------- */
/* STREAMLINED SEQUENTIAL VERSUS ENTRY (Auto-Username, No Step Indicators)    */
/*   view === 'mode'  -> Select Versus Mode (Create & Play / Race / Sabotage) */
/*   view === 'arena' -> Enter Arena (Create / Join / Local Bot Sparring)     */
/* -------------------------------------------------------------------------- */

export function VersusHubScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  view = 'mode', // 'mode' | 'arena'
  onViewChange,
  selectedMode = 'create_play',
  onSelectMode,
  isOnline,
  checkingOnline,
  onRecheckOnline,
  onBackToModes,
  onOpenOptions,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartLocalBotRoom,
}) {
  const username = authSession?.user?.username || 'Player 1';
  const [joinCode, setJoinCode] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [arenaError, setArenaError] = useState('');

  const handleBack = () => {
    soundEngine.playClick();
    setArenaError('');
    if (view === 'arena') {
      onViewChange('mode');
    } else {
      onBackToModes();
    }
  };

  const handleContinueToArena = () => {
    soundEngine.playClick();
    setArenaError('');
    onViewChange('arena');
  };

  const handleCreateOnline = async () => {
    setArenaError('');
    setBusyAction('create');
    soundEngine.playClick();
    try {
      await onCreateOnlineRoom({
        mode: selectedMode,
        playerName: username,
        config: normalizeConfigForMode(selectedMode),
      });
    } catch (err) {
      setArenaError(err?.message || 'Could not create online room.');
    } finally {
      setBusyAction('');
    }
  };

  const handleJoinOnline = async (e) => {
    e.preventDefault();
    const cleanedCode = joinCode.trim();
    if (!cleanedCode) {
      setArenaError('Enter a Room Code (e.g. SV-4921) to join.');
      return;
    }
    setArenaError('');
    setBusyAction('join');
    soundEngine.playClick();
    try {
      await onJoinOnlineRoom({
        roomCode: cleanedCode,
        playerName: username,
      });
    } catch (err) {
      setArenaError(err?.message || 'Could not join room.');
    } finally {
      setBusyAction('');
    }
  };

  const handleStartBot = async () => {
    setArenaError('');
    setBusyAction('bot');
    soundEngine.playClick();
    try {
      await onStartLocalBotRoom({
        mode: selectedMode,
        playerName: username,
        config: normalizeConfigForMode(selectedMode),
      });
    } catch (err) {
      setArenaError(err?.message || 'Could not start Local Bot Sparring.');
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={handleBack}
            className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <h1 className="text-base font-black tracking-tight text-[var(--ink-primary)] sm:text-lg">
            {view === 'mode'
              ? 'VS Duel'
              : selectedMode === 'race'
                ? 'RACE Arena'
                : selectedMode === 'sabotage'
                  ? 'SABOTAGE Arena'
                  : 'CREATE & PLAY Arena'}
          </h1>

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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {/* ============================================================== */}
        {/* SCREEN 1: SELECT VERSUS MODE                                   */}
        {/* ============================================================== */}
        {view === 'mode' && (
          <div className="animate-modal-enter mx-auto flex w-full max-w-4xl flex-col gap-6">
            <div className="flex flex-col items-center text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-1 text-xs font-extrabold text-[var(--ink-primary)] shadow-xs">
                <IconUsers className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                <span>Playing as {username}</span>
              </div>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                Select Versus Mode
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                Pick how you want to challenge your opponent head-to-head
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* 1. CREATE & PLAY */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectMode('create_play');
                }}
                className={`game-card-interactive flex flex-col justify-between rounded-3xl p-5 text-left transition-all ${
                  selectedMode === 'create_play'
                    ? 'ring-2 ring-[var(--accent-coral)]'
                    : 'opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]">
                      <IconEdit className="h-6 w-6" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        selectedMode === 'create_play'
                          ? 'bg-[var(--accent-coral)] text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {selectedMode === 'create_play' ? 'Selected' : '1. Duel'}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    1. CREATE &amp; PLAY
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Build a custom 9×9 puzzle with any of the 11 variants, then swap boards and solve!
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">5 Hearts</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">4-min Build</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">11 Variants</span>
                </div>
              </button>

              {/* 2. RACE */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectMode('race');
                }}
                className={`game-card-interactive flex flex-col justify-between rounded-3xl p-5 text-left transition-all ${
                  selectedMode === 'race'
                    ? 'ring-2 ring-[var(--accent-teal)]'
                    : 'opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]">
                      <IconFlag className="h-6 w-6" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        selectedMode === 'race'
                          ? 'bg-[var(--accent-teal)] text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {selectedMode === 'race' ? 'Selected' : '2. Speed'}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    2. RACE
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    1–5 identical randomized boards speed duel under one continuous stopwatch.
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">1–5 Boards</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">3 / 5 / 10 ♥</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">Hybrid Pool</span>
                </div>
              </button>

              {/* 3. SABOTAGE — Unlocked Interactive Card */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectMode('sabotage');
                }}
                className={`game-card-interactive flex flex-col justify-between rounded-3xl p-5 text-left transition-all ${
                  selectedMode === 'sabotage'
                    ? 'ring-2 ring-[var(--accent-rose)]'
                    : 'opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]">
                      <IconZap className="h-6 w-6" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        selectedMode === 'sabotage'
                          ? 'bg-[var(--accent-rose)] text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {selectedMode === 'sabotage' ? 'Selected' : '3. Chaos'}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-black tracking-tight text-[var(--ink-primary)]">
                    3. SABOTAGE
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    2-slot Backpack, 90s Supply Drops &amp; 13 tactical Power-Ups to disrupt your rival!
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-bold text-[var(--ink-secondary)]">
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">1–3 Boards</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">5 Hearts</span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">13 Power-Ups</span>
                </div>
              </button>
            </div>

            <div className="mx-auto w-full max-w-sm">
              <button
                type="button"
                onClick={handleContinueToArena}
                className={`w-full rounded-2xl px-6 py-4 text-sm font-black tracking-wide ${
                  selectedMode === 'race' ? 'btn-teal-3d' : 'btn-primary-3d'
                }`}
              >
                Enter Arena →
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SCREEN 2: CREATE / JOIN ARENA                                  */}
        {/* ============================================================== */}
        {view === 'arena' && (
          <div className="animate-modal-enter mx-auto flex w-full max-w-4xl flex-col gap-5">
            {/* Selected Mode + Account Summary Header */}
            <div className="game-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                    selectedMode === 'race'
                      ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                      : selectedMode === 'sabotage'
                        ? 'bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]'
                        : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
                  }`}
                >
                  {selectedMode === 'race' ? (
                    <IconFlag className="h-5 w-5" />
                  ) : selectedMode === 'sabotage' ? (
                    <IconZap className="h-5 w-5" />
                  ) : (
                    <IconEdit className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)]">
                      {selectedMode === 'race'
                        ? 'RACE Arena'
                        : selectedMode === 'sabotage'
                          ? 'SABOTAGE Arena'
                          : 'CREATE & PLAY Arena'}
                    </h2>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink-secondary)]">
                      {username}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {selectedMode === 'race'
                      ? 'Create or join a 1–5 board speed duel, or test offline against Bot Nova'
                      : selectedMode === 'sabotage'
                        ? 'Create or join a 1–3 board Power-Up duel, or spar offline against Bot Nova'
                        : 'Create or join a custom puzzle swap room, or spar offline against Bot Nova'}
                  </p>
                </div>
              </div>
            </div>

            {/* Online / Offline Status Pill */}
            <div
              className={`game-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                isOnline
                  ? 'border-[var(--accent-teal)]/50'
                  : 'border-[var(--accent-amber)]/60'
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
                    ? 'Checking online Versus server...'
                    : isOnline
                      ? 'Online Mode Active — Create or Join 1v1 rooms with a Room Code'
                      : 'Offline / Local Mode — Hosting on gameedukasi.com enables online rooms'}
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

            {arenaError && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs font-bold text-[var(--accent-rose)]"
              >
                {arenaError}
              </div>
            )}

            {/* 3 Clean Arena Entry Cards */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Choice 1: Create Room */}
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
                    Host a new <span className="font-tabular font-bold">SV-XXXX</span> lobby for{' '}
                    <strong>
                      {selectedMode === 'race'
                        ? 'Race'
                        : selectedMode === 'sabotage'
                          ? 'Sabotage'
                          : 'Create & Play'}
                    </strong>{' '}
                    and invite Player 2.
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

              {/* Choice 2: Join Room */}
              <form
                onSubmit={handleJoinOnline}
                className={`game-card flex flex-col justify-between rounded-3xl p-5 ${
                  !isOnline ? 'opacity-75' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                    <IconTrophy className="h-4 w-4 text-[var(--accent-teal)]" />
                    <span>Join Room</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Enter your friend&apos;s room code to join their waiting lobby.
                  </p>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="SV-4921"
                    maxLength={10}
                    disabled={!isOnline}
                    className="font-tabular mt-3 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2 text-center text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] focus:border-[var(--accent-teal)] focus:outline-none disabled:opacity-50"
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

              {/* Choice 3: Local Bot Sparring */}
              <div
                className={`game-card flex flex-col justify-between rounded-3xl p-5 ${
                  !isOnline
                    ? 'ring-2 ring-[var(--accent-teal)]'
                    : 'border-[var(--accent-teal)]/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                      <IconBot className="h-4 w-4 text-[var(--accent-teal)]" />
                      <span>Local Bot Sparring</span>
                    </div>
                    <span className="rounded-full bg-[var(--accent-teal)]/15 px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-teal)]">
                      {!isOnline ? 'Recommended' : 'Offline Test'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Instant offline test match against <strong>Bot Nova</strong> in{' '}
                    <strong>
                      {selectedMode === 'race'
                        ? 'Race'
                        : selectedMode === 'sabotage'
                          ? 'Sabotage'
                          : 'Create & Play'}
                    </strong>{' '}
                    mode.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={handleStartBot}
                  className="btn-teal-3d mt-5 flex w-full items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-extrabold"
                >
                  <IconSparkles className="h-4 w-4" />
                  <span>
                    {busyAction === 'bot' ? 'Launching...' : 'Local Bot Sparring'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ROOM LOBBY SCREEN (Clean Back Button, No Step Indicators)                  */
/* -------------------------------------------------------------------------- */

export function VersusLobbyScreen({
  theme,
  onToggleTheme,
  authSession,
  onOpenProfile,
  client,
  session,
  onSessionUpdate,
  onLeaveRoom,
}) {
  const { room, players, playerSlot, playerToken } = session;
  const isHost = playerSlot === 1;
  const isRace = room.mode === 'race';
  const isSabotage = room.mode === 'sabotage';
  const isBoardSequenceMode = isRace || isSabotage;
  const p1 = players.find((p) => p.playerSlot === 1) || null;
  const p2 = players.find((p) => p.playerSlot === 2) || null;
  const me = players.find((p) => p.playerSlot === playerSlot) || null;
  const bothReady = Boolean(p1 && p2 && p1.isReady && p2.isReady);

  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Live 1.5s polling while in waiting lobby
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
        // Keep polling gracefully on transient hiccups
      }
    };
    const timer = window.setInterval(poll, VS_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [client, room.roomCode, playerToken, onSessionUpdate]);

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(room.roomCode);
    } catch {
      // Ignore clipboard failures on file://
    }
    setCopied(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleUpdateConfig = useCallback(
    async (patch) => {
      if (!isHost || busy) return;
      setErrorMsg('');
      setBusy('config');
      soundEngine.playClick();
      try {
        const nextConfig = { ...room.config, ...patch };
        const res = await client.updateConfig({
          roomCode: room.roomCode,
          playerToken,
          config: nextConfig,
        });
        onSessionUpdate(res);
      } catch (err) {
        setErrorMsg(err?.message || 'Failed to update settings.');
      } finally {
        setBusy('');
      }
    },
    [isHost, busy, room.config, room.roomCode, playerToken, client, onSessionUpdate]
  );

  const handleToggleReady = async () => {
    if (busy) return;
    setErrorMsg('');
    setBusy('ready');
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

  const handleStartMatch = async () => {
    if (!isHost || !bothReady || busy) return;
    setErrorMsg('');
    setBusy('start');
    soundEngine.playClick();
    try {
      let boards = null;
      if (isBoardSequenceMode) {
        await new Promise((r) => window.setTimeout(r, 30));
        boards = generateRaceBoards(
          room.config.boardCount,
          room.config.variantPool,
          isSabotage ? 'Sabotage' : 'Race'
        );
      }
      const res = await client.startMatch({
        roomCode: room.roomCode,
        playerToken,
        boards,
      });
      soundEngine.playValidPlace(4);
      onSessionUpdate(res);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not start match.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--border-card)] bg-[var(--bg-canvas)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <h1 className="text-base font-black tracking-tight text-[var(--ink-primary)] sm:text-lg">
            {isRace ? 'Race Lobby' : isSabotage ? 'Sabotage Lobby' : 'Create & Play Lobby'}
          </h1>

          <div className="flex items-center gap-2">
            {client.isOfflineBot ? (
              <span className="hidden rounded-full bg-[var(--accent-amber)]/20 px-2.5 py-1 text-[10px] font-extrabold text-[var(--accent-amber)] sm:inline-block">
                Local Bot
              </span>
            ) : (
              <span className="hidden rounded-full bg-[var(--accent-teal)]/15 px-2.5 py-1 text-[10px] font-extrabold text-[var(--accent-teal)] sm:inline-block">
                Live 1.5s Sync
              </span>
            )}
            <ProfileNavButton authSession={authSession} onClick={onOpenProfile} />
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Room Code Hero Card */}
        <div className="game-card flex flex-col items-center justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:px-7">
          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--ink-secondary)]">
                Room Code
              </span>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-secondary)]">
                {isRace ? 'RACE' : isSabotage ? 'SABOTAGE' : 'CREATE & PLAY'}
              </span>
            </div>
            <div className="font-tabular mt-1 text-3xl font-black tracking-widest text-[var(--accent-coral)] sm:text-4xl">
              {room.roomCode}
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {client.isOfflineBot
                ? 'Offline sparring lobby with Bot Nova · Ready to play'
                : 'Share this code with Player 2 · Polling live every 1.5s'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="btn-soft-3d inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold"
          >
            {copied ? (
              <>
                <IconCheck className="h-4 w-4 text-[var(--accent-teal)]" />
                <span className="text-[var(--accent-teal)]">Copied!</span>
              </>
            ) : (
              <>
                <IconCopy className="h-4 w-4" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* P1 vs P2 Status Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { slot: 1, label: 'Player 1 (Host)', data: p1 },
            {
              slot: 2,
              label: client.isOfflineBot ? 'Player 2 (Bot)' : 'Player 2 (Challenger)',
              data: p2,
            },
          ].map(({ slot, label, data }) => {
            const isMe = playerSlot === slot;
            return (
              <div
                key={slot}
                className={`game-card flex items-center justify-between gap-3 rounded-2xl p-4 ${
                  isMe ? 'ring-2 ring-[var(--accent-coral)]/60' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    {label} {isMe ? '· You' : ''}
                  </div>
                  <div className="mt-1 truncate text-base font-black text-[var(--ink-primary)]">
                    {data ? data.playerName : 'Waiting for opponent...'}
                  </div>
                </div>
                {data ? (
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                      data.isReady
                        ? 'bg-[var(--accent-teal)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {data.isReady ? 'Ready' : 'Waiting'}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full border border-dashed border-[var(--border-card-lip)] px-3 py-1 text-xs font-bold text-[var(--ink-muted)]">
                    Waiting
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Agreed Match Settings Panel */}
        <section className="game-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
                Agreed Match Settings
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                {isHost
                  ? isBoardSequenceMode
                    ? 'Host controls — changing any setting resets Player 2 Ready status.'
                    : 'Fixed competitive ruleset for Create & Play duels.'
                  : 'Configured by Host (Player 1). Review and click Ready when you agree.'}
              </p>
            </div>
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] font-extrabold text-[var(--ink-secondary)]">
              {isRace ? 'Race Mode' : isSabotage ? 'Sabotage Mode' : 'Create & Play'}
            </span>
          </div>

          {!isBoardSequenceMode ? (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                  <IconHeart filled className="h-3.5 w-3.5 text-[var(--accent-rose)]" />
                  <span>Hearts</span>
                </div>
                <div className="mt-1 text-base font-black text-[var(--ink-primary)]">5 Hearts</div>
                <div className="text-[11px] text-[var(--ink-muted)]">Fixed fair ruleset</div>
              </div>

              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                  <IconClock className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                  <span>Build Timer</span>
                </div>
                <div className="mt-1 text-base font-black text-[var(--ink-primary)]">4 Minutes</div>
                <div className="text-[11px] text-[var(--ink-muted)]">Unique solution verified</div>
              </div>

              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                  <IconSparkles className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
                  <span>Builder Pool</span>
                </div>
                <div className="mt-1 text-base font-black text-[var(--ink-primary)]">
                  All 11 + Classic
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">Swap &amp; solve duel</div>
              </div>
            </div>
          ) : isSabotage ? (
            <div className="mt-4 flex flex-col gap-4">
              {/* Fixed 5 Hearts + 90s Drop Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                    <IconHeart filled className="h-3.5 w-3.5 text-[var(--accent-rose)]" />
                    <span>Match Hearts</span>
                  </div>
                  <div className="mt-0.5 text-sm font-black text-[var(--ink-primary)]">5 Hearts (Fixed)</div>
                </div>
                <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                    <IconZap className="h-3.5 w-3.5 text-[var(--accent-rose)]" />
                    <span>Supply Drops</span>
                  </div>
                  <div className="mt-0.5 text-sm font-black text-[var(--ink-primary)]">Every 90s · 2 Slots</div>
                </div>
              </div>

              {/* Board Count 1-3 */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[var(--ink-secondary)]">
                  Number of Boards (1–3)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SABOTAGE_BOARD_COUNTS.map((count) => {
                    const active = Number(room.config.boardCount) === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleUpdateConfig({ boardCount: count })}
                        className={`rounded-xl py-2.5 font-tabular text-sm font-black transition-all ${
                          active
                            ? 'btn-primary-3d'
                            : 'btn-soft-3d text-[var(--ink-primary)] disabled:opacity-65'
                        }`}
                      >
                        {count} Board{count > 1 ? 's' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Variant Pool: Classic, Hybrid Mix, or Specific Variant */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[var(--ink-secondary)]">
                  Variant Pool (Classic, Hybrid Mix, or Specific Variant)
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    { id: 'classic', label: 'Classic', desc: 'Pure 9×9 Classic boards' },
                    { id: 'hybrid', label: 'Hybrid Mix', desc: 'Multi-variant chaos' },
                  ].map((opt) => {
                    const active = room.config.variantPool === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleUpdateConfig({ variantPool: opt.id })}
                        className={`rounded-2xl p-3 text-left transition-all ${
                          active
                            ? 'border-2 border-[var(--accent-rose)] bg-[var(--accent-rose)]/10'
                            : 'btn-soft-3d disabled:opacity-65'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}

                  <div
                    className={`rounded-2xl p-3 text-left ${
                      room.config.variantPool !== 'classic' && room.config.variantPool !== 'hybrid'
                        ? 'border-2 border-[var(--accent-rose)] bg-[var(--accent-rose)]/10'
                        : 'border border-[var(--border-card)] bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    <label
                      htmlFor="sabotage-specific-variant"
                      className="block text-xs font-extrabold text-[var(--ink-primary)]"
                    >
                      Specific Variant
                    </label>
                    <select
                      id="sabotage-specific-variant"
                      disabled={!isHost || Boolean(busy)}
                      value={
                        room.config.variantPool !== 'classic' && room.config.variantPool !== 'hybrid'
                          ? room.config.variantPool
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          handleUpdateConfig({ variantPool: e.target.value });
                        }
                      }}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-bold text-[var(--ink-primary)] focus:border-[var(--accent-rose)] focus:outline-none disabled:opacity-65"
                    >
                      <option value="">Pick variant...</option>
                      {SPECIFIC_VARIANTS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.shortName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {/* Board Count 1-5 */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[var(--ink-secondary)]">
                  Number of Boards (1–5)
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {BOARD_COUNT_OPTIONS.map((count) => {
                    const active = Number(room.config.boardCount) === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleUpdateConfig({ boardCount: count })}
                        className={`rounded-xl py-2.5 font-tabular text-sm font-black transition-all ${
                          active
                            ? 'btn-teal-3d'
                            : 'btn-soft-3d text-[var(--ink-primary)] disabled:opacity-65'
                        }`}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Agreed Hearts: 3, 5, or 10 */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[var(--ink-secondary)]">
                  Agreed Hearts Limit
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {HEART_OPTIONS.map((h) => {
                    const active = Number(room.config.maxHearts) === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleUpdateConfig({ maxHearts: h })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-tabular text-xs font-extrabold ${
                          active
                            ? 'btn-primary-3d'
                            : 'btn-soft-3d text-[var(--ink-primary)] disabled:opacity-65'
                        }`}
                      >
                        <IconHeart filled className="h-3.5 w-3.5" />
                        <span>{h} Hearts</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Variant Pool */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[var(--ink-secondary)]">
                  Variant Pool
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {VARIANT_POOL_OPTIONS.map((opt) => {
                    const active = room.config.variantPool === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost || Boolean(busy)}
                        onClick={() => handleUpdateConfig({ variantPool: opt.id })}
                        className={`rounded-2xl p-3 text-left transition-all ${
                          active
                            ? 'border-2 border-[var(--accent-teal)] bg-[var(--accent-teal)]/10'
                            : 'btn-soft-3d disabled:opacity-65'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs font-bold text-[var(--accent-rose)]"
          >
            {errorMsg}
          </div>
        )}

        {/* Lobby Footer Buttons */}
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
              onClick={handleStartMatch}
              className="btn-primary-3d flex-1 rounded-2xl px-6 py-3.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy === 'start'
                ? isBoardSequenceMode
                  ? `Generating ${room.config.boardCount} Board${room.config.boardCount > 1 ? 's' : ''}...`
                  : 'Starting Build Phase...'
                : bothReady
                  ? isRace
                    ? 'Start Race Match'
                    : isSabotage
                      ? 'Start Sabotage Match'
                      : 'Start Build Phase'
                  : 'Waiting for Both Players Ready'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
