import React, { useEffect, useState } from 'react';
import { fetchUserProfile } from '../engine/vsApiClient.js';
import { soundEngine } from '../engine/soundEngine.js';
import {
  IconClose,
  IconUser,
  IconStar,
  IconTrophy,
  IconSparkles,
  IconCheck,
  IconLogOut,
  IconLock,
} from './Icons.jsx';

function formatUnixDate(ts) {
  if (!ts || !Number.isFinite(Number(ts))) return '—';
  try {
    return new Date(Number(ts) * 1000).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function ProfileModal({
  isOpen,
  authSession,
  devMode = false,
  localStats,
  onRefreshUser,
  onUnlockTester,
  onLockTester,
  onUpdateTesterName,
  onSignOut,
  onSwitchToAuth,
  onClose,
}) {
  const isGuest = !authSession || authSession.isGuest;
  const isDevUnlocked = Boolean(devMode || authSession?.isTester);
  const user = authSession?.user || null;
  const [refreshing, setRefreshing] = useState(false);
  const [testerCode, setTesterCode] = useState('');
  const [testerError, setTesterError] = useState(false);
  const [testerNameInput, setTesterNameInput] = useState(() => user?.username || '');

  useEffect(() => {
    if (isDevUnlocked && isGuest && user?.username) {
      setTesterNameInput(user.username);
    }
  }, [isDevUnlocked, isGuest, user?.username]);

  // Fetch latest account stats from DB whenever modal opens for signed-in user
  useEffect(() => {
    if (!isOpen || isGuest || !authSession?.authToken) return undefined;
    let active = true;
    setRefreshing(true);
    fetchUserProfile({ authToken: authSession.authToken })
      .then((res) => {
        if (active && res?.ok && res.user) {
          onRefreshUser(res.user);
        }
      })
      .catch(() => {
        // Keep cached stats cleanly if offline
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isGuest, authSession?.authToken, onRefreshUser]);

  if (!isOpen) return null;

  const handleTesterSubmit = (e) => {
    e.preventDefault();
    const cleaned = testerCode.trim().toLowerCase();
    if (cleaned === '#dev' || cleaned === '#tester') {
      setTesterCode('');
      setTesterError(false);
      if (onUnlockTester) onUnlockTester();
    } else {
      setTesterError(true);
      soundEngine.playMistake();
    }
  };

  const totalStars = isGuest
    ? localStats.totalEarnedStars
    : Math.max(user?.totalStars ?? 0, localStats.totalEarnedStars);
  const levelsCleared = isGuest
    ? localStats.totalCompleted
    : Math.max(user?.levelsCleared ?? 0, localStats.totalCompleted);
  const bestEndless = isGuest
    ? localStats.bestEndlessScore
    : Math.max(user?.bestEndlessScore ?? 0, localStats.bestEndlessScore);
  const vsWins = isGuest ? localStats.localVsWins : user?.vsWins ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                isDevUnlocked
                  ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                  : isGuest
                    ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                    : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
              }`}
            >
              <IconUser className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-lg font-black text-[var(--ink-primary)]">
                  {isGuest ? 'Guest Player' : user?.username}
                </h2>
                {isDevUnlocked ? (
                  <span className="rounded-full bg-[var(--accent-teal)]/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent-teal)]">
                    DEV
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isGuest
                        ? 'bg-[var(--accent-amber)]/20 text-[var(--accent-amber)]'
                        : 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                    }`}
                  >
                    {isGuest ? 'Offline Guest' : 'Account'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                {isDevUnlocked
                  ? isGuest
                    ? `All Levels, CO-OP, Studio & Online Unlocked · ${user?.username || 'Dev'}`
                    : 'All Levels, CO-OP Custom Match & Board Studio Unlocked'
                  : isGuest
                    ? 'Local progress saved in this browser'
                    : refreshing
                      ? 'Syncing latest stats...'
                      : 'Synced with SUDO-VERSE Leaderboard'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Profile"
            className="rounded-xl p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        {/* 4-Card Stats Summary */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
              <IconStar filled className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>Total Stars</span>
            </div>
            <div className="font-tabular mt-1 text-xl font-black text-[var(--ink-primary)]">
              {totalStars}
              <span className="text-xs font-bold text-[var(--ink-muted)]">
                {' '}
                / {localStats.totalMaxStars}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
              <IconCheck className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              <span>Levels Cleared</span>
            </div>
            <div className="font-tabular mt-1 text-xl font-black text-[var(--ink-primary)]">
              {levelsCleared}
              <span className="text-xs font-bold text-[var(--ink-muted)]">
                {' '}
                / {localStats.totalBoards}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
              <IconSparkles className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              <span>Best Endless</span>
            </div>
            <div className="font-tabular mt-1 text-xl font-black text-[var(--ink-primary)]">
              {bestEndless.toLocaleString()}
              <span className="text-xs font-bold text-[var(--ink-muted)]"> pts</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-secondary)]">
              <IconTrophy className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
              <span>Versus Wins</span>
            </div>
            <div className="font-tabular mt-1 text-xl font-black text-[var(--ink-primary)]">
              {vsWins}
            </div>
          </div>
        </div>

        {/* Account Metadata + Unified Dev / Tester Access Section */}
        {!isGuest && (
          <div className="mt-4 divide-y divide-[var(--border-card)] rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/55 px-4 py-1 text-xs">
            <div className="flex items-center justify-between py-2">
              <span className="font-semibold text-[var(--ink-secondary)]">Account Created</span>
              <span className="font-tabular font-bold text-[var(--ink-primary)]">
                {formatUnixDate(user?.createdTs)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="font-semibold text-[var(--ink-secondary)]">Last Login</span>
              <span className="font-tabular font-bold text-[var(--ink-primary)]">
                {formatUnixDate(user?.lastLoginTs)}
              </span>
            </div>
          </div>
        )}

        {isDevUnlocked ? (
          <div className="mt-4 rounded-2xl border border-[var(--accent-teal)]/45 bg-[var(--accent-teal)]/10 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-[var(--accent-teal)]">
                DEV Mode Active
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  if (onLockTester) onLockTester();
                }}
                className="text-[11px] font-bold text-[var(--ink-secondary)] underline hover:text-[var(--accent-rose)]"
              >
                Disable
              </button>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">
              All 39 Solo levels, all 20 CO-OP levels, Custom Match, VS Duel, Leaderboards, and Board Studio are unlocked.
            </p>
            {isGuest && (
              <>
                <div className="mt-3">
                  <label
                    htmlFor="tester-callsign-input"
                    className="block text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
                  >
                    Room Callsign
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="tester-callsign-input"
                      type="text"
                      maxLength={24}
                      value={testerNameInput}
                      onChange={(e) => setTesterNameInput(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-1.5 text-xs font-extrabold text-[var(--ink-primary)] focus:border-[var(--accent-teal)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (onUpdateTesterName) onUpdateTesterName(testerNameInput);
                      }}
                      className="btn-teal-3d rounded-xl px-3 py-1.5 text-[11px] font-extrabold"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    onSwitchToAuth();
                  }}
                  className="btn-soft-3d mt-3 w-full rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  Sign In / Register Account
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            {isGuest && (
              <div className="rounded-2xl border border-[var(--accent-coral)]/35 bg-[var(--accent-coral)]/10 p-4 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-[var(--ink-primary)]">
                  <IconLock className="h-4 w-4 text-[var(--accent-coral)]" />
                  <span>Unlock Online Multiplayer &amp; Leaderboards</span>
                </div>
                <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">
                  Sign in or create an account to save stars globally and play VS Duel &amp; CO-OP.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    onSwitchToAuth();
                  }}
                  className="btn-primary-3d mt-3 w-full rounded-xl px-4 py-2.5 text-xs font-extrabold"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            {/* Unified Dev / Tester Access Code Input (#dev or #tester) */}
            <form
              onSubmit={handleTesterSubmit}
              className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 p-3.5 text-xs"
            >
              <label
                htmlFor="profile-tester-code"
                className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
              >
                Access Code
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="profile-tester-code"
                  type="password"
                  value={testerCode}
                  onChange={(e) => {
                    setTesterCode(e.target.value);
                    if (testerError) setTesterError(false);
                  }}
                  placeholder="Enter access code"
                  className="font-tabular min-w-0 flex-1 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] focus:border-[var(--accent-teal)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-teal-3d rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  Unlock
                </button>
              </div>
              {testerError && (
                <p className="mt-1.5 text-[11px] font-bold text-[var(--accent-rose)]">
                  Invalid access code.
                </p>
              )}
            </form>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="mt-5 flex gap-2.5">
          {!isGuest && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onSignOut();
              }}
              className="btn-soft-3d inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-[var(--accent-rose)]"
            >
              <IconLogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="btn-soft-3d flex-1 rounded-2xl px-4 py-2.5 text-xs font-extrabold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
