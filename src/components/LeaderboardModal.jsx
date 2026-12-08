import React, { useState, useEffect } from 'react';
import {
  fetchGlobalLeaderboard,
  fetchLevelLeaderboard,
  formatMsTime,
} from '../engine/vsApiClient.js';
import { soundEngine } from '../engine/soundEngine.js';
import {
  IconClose,
  IconTrophy,
  IconStar,
  IconHeart,
  IconLock,
  IconSparkles,
  ModeTagBadge,
} from './Icons.jsx';

const GLOBAL_TABS = [
  { id: 'stars', label: 'Stars & Cleared' },
  { id: 'endless', label: 'Endless High Scores' },
  { id: 'vs_wins', label: 'Versus Wins' },
];

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#e6a117] font-tabular text-xs font-black text-white shadow-xs">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#8e99a8] font-tabular text-xs font-black text-white shadow-xs">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#b87344] font-tabular text-xs font-black text-white shadow-xs">
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] font-tabular text-xs font-extrabold text-[var(--ink-secondary)]">
      #{rank}
    </span>
  );
}

/**
 * Reusable Guest Restriction Prompt Modal (for VS Duel, CO-OP, and Leaderboards).
 * Includes inline Tester Access Code (#tester) unlock input for QA testing.
 */
export function GuestGateModal({
  isOpen,
  featureLabel = 'Online Multiplayer & Leaderboards',
  onSignIn,
  onUnlockTester,
  onClose,
}) {
  const [testerCode, setTesterCode] = useState('');
  const [testerError, setTesterError] = useState(false);

  if (!isOpen) return null;

  const handleUnlockSubmit = (e) => {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in required"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter w-full max-w-sm rounded-3xl p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]">
          <IconLock className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-black text-[var(--ink-primary)]">
          Account Required
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          Sign in with an account to access Online Multiplayer &amp; Leaderboards
          {featureLabel ? ` (${featureLabel})` : ''}.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
              onSignIn();
            }}
            className="btn-primary-3d w-full rounded-2xl px-4 py-3 text-xs font-extrabold"
          >
            Sign In / Register
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-soft-3d w-full rounded-2xl px-4 py-2.5 text-xs font-bold"
          >
            Continue as Guest
          </button>
        </div>

        {/* Unified Dev / Tester Access Code (#dev) Inline Unlock */}
        {onUnlockTester && (
          <form
            onSubmit={handleUnlockSubmit}
            className="mt-4 border-t border-[var(--border-card)] pt-4 text-left"
          >
            <label
              htmlFor="gate-tester-code"
              className="block text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]"
            >
              Access Code
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="gate-tester-code"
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
                className="btn-teal-3d rounded-xl px-3.5 py-2 text-xs font-extrabold"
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
        )}
      </div>
    </div>
  );
}

/**
 * Unified Leaderboard Modal:
 * - mode="global": 3 tabs (Total Stars & Cleared, Endless High Scores, Versus Wins)
 * - mode="level": Top 50 rankings for a specific level (Stars DESC, Fastest Time ASC)
 */
export function LeaderboardModal({
  isOpen,
  mode = 'global', // 'global' | 'level'
  levelBoard = null,
  authSession,
  onSwitchToAuth,
  onUnlockTester,
  onClose,
}) {
  const isLockedGuest = !authSession || (authSession.isGuest && !authSession.isTester);
  const [category, setCategory] = useState('stars');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [entries, setEntries] = useState([]);
  const [myEntry, setMyEntry] = useState(null);

  useEffect(() => {
    if (!isOpen || isLockedGuest) return undefined;
    let active = true;
    setLoading(true);
    setErrorMsg('');

    const req =
      mode === 'level' && levelBoard
        ? fetchLevelLeaderboard({
            levelId: levelBoard.id,
            authToken: authSession?.authToken || null,
          })
        : fetchGlobalLeaderboard({
            category,
            authToken: authSession?.authToken || null,
          });

    req
      .then((res) => {
        if (!active) return;
        setEntries(Array.isArray(res?.entries) ? res.entries : []);
        setMyEntry(res?.myEntry || null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err?.message || 'Could not load leaderboard.');
        setEntries([]);
        setMyEntry(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, isLockedGuest, mode, levelBoard?.id, category, authSession?.authToken]);

  if (!isOpen) return null;

  if (isLockedGuest) {
    return (
      <GuestGateModal
        isOpen={isOpen}
        featureLabel={mode === 'level' ? 'Level Rankings' : 'Global Leaderboard'}
        onSignIn={onSwitchToAuth}
        onUnlockTester={onUnlockTester}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'level' ? 'Level Rankings' : 'Global Leaderboard'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="game-card animate-modal-enter flex max-h-[88vh] w-full max-w-xl flex-col rounded-3xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-amber)]/20 text-[var(--accent-amber)]">
              <IconTrophy className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-black text-[var(--ink-primary)]">
                {mode === 'level' ? `${levelBoard?.title || 'Level'} · Rankings` : 'Global Leaderboard'}
              </h2>
              {mode === 'level' && levelBoard ? (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {(levelBoard.tags || ['classic']).map((t) => (
                    <ModeTagBadge key={t} variantId={t} compact />
                  ))}
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    · Top 50 by Stars &amp; Fastest Time
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-secondary)]">
                  Top 50 players across SUDO-VERSE
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="rounded-xl p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        {/* Global Category Tabs */}
        {mode === 'global' && (
          <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--bg-subtle)] p-1">
            {GLOBAL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCategory(t.id);
                }}
                className={`rounded-xl px-2 py-2 text-[11px] font-extrabold transition-all sm:text-xs ${
                  category === t.id
                    ? 'bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Leaderboard Table Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {loading ? (
            <div className="py-12 text-center text-xs font-bold text-[var(--ink-secondary)]">
              Loading rankings...
            </div>
          ) : errorMsg ? (
            <div className="rounded-2xl border border-[var(--accent-rose)]/40 bg-[var(--accent-rose)]/10 p-4 text-center text-xs font-bold text-[var(--accent-rose)]">
              {errorMsg}
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-card-lip)] bg-[var(--bg-subtle)]/50 px-4 py-10 text-center">
              <IconSparkles className="mx-auto h-7 w-7 text-[var(--ink-muted)]" />
              <p className="mt-2 text-xs font-extrabold text-[var(--ink-primary)]">
                No scores recorded yet
              </p>
              <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                Be the first to clear this challenge and claim #1!
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {entries.map((row) => (
                <div
                  key={`${row.userId}-${row.rank}`}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                    row.isMe
                      ? 'border-[var(--accent-coral)] bg-[var(--accent-coral)]/10'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/55'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <RankBadge rank={row.rank} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-black text-[var(--ink-primary)]">
                          {row.username}
                        </span>
                        {row.isMe && (
                          <span className="rounded-full bg-[var(--accent-coral)] px-1.5 py-0.5 text-[9px] font-black text-white">
                            YOU
                          </span>
                        )}
                      </div>
                      {mode === 'global' && category === 'stars' && (
                        <div className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                          {row.levelsCleared} level{row.levelsCleared === 1 ? '' : 's'} cleared
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Stat Columns */}
                  {mode === 'level' ? (
                    <div className="flex shrink-0 items-center gap-3 font-tabular text-xs font-extrabold">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <IconStar
                            key={n}
                            filled={n <= row.stars}
                            className={`h-3.5 w-3.5 ${
                              n <= row.stars
                                ? 'text-[var(--accent-amber)]'
                                : 'text-[var(--border-card-lip)]'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[var(--ink-primary)]">
                        {formatMsTime(row.bestTimeMs)}
                      </span>
                      <span className="hidden items-center gap-0.5 text-[var(--accent-rose)] sm:inline-flex">
                        <IconHeart filled className="h-3 w-3" />
                        {row.heartsLeft}
                      </span>
                    </div>
                  ) : category === 'stars' ? (
                    <div className="flex shrink-0 items-center gap-1 font-tabular text-sm font-black text-[var(--ink-primary)]">
                      <span>{row.totalStars}</span>
                      <IconStar filled className="h-4 w-4 text-[var(--accent-amber)]" />
                    </div>
                  ) : category === 'endless' ? (
                    <div className="font-tabular shrink-0 text-sm font-black text-[var(--accent-teal)]">
                      {row.bestEndlessScore.toLocaleString()}{' '}
                      <span className="text-[11px] font-bold text-[var(--ink-muted)]">pts</span>
                    </div>
                  ) : (
                    <div className="font-tabular shrink-0 text-sm font-black text-[var(--accent-coral)]">
                      {row.vsWins}{' '}
                      <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                        win{row.vsWins === 1 ? '' : 's'}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Current Player Standing Footer */}
        {myEntry && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent-coral)]/50 bg-[var(--accent-coral)]/10 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-[var(--ink-primary)]">
              <span className="rounded-full bg-[var(--accent-coral)] px-2 py-0.5 font-tabular text-[10px] font-black text-white">
                Your Rank #{myEntry.rank}
              </span>
              <span className="truncate">{myEntry.username}</span>
            </div>
            <div className="font-tabular font-black text-[var(--ink-primary)]">
              {mode === 'level'
                ? `${myEntry.stars}★ · ${formatMsTime(myEntry.bestTimeMs)}`
                : category === 'stars'
                  ? `${myEntry.totalStars}★ (${myEntry.levelsCleared} cleared)`
                  : category === 'endless'
                    ? `${myEntry.bestEndlessScore.toLocaleString()} pts`
                    : `${myEntry.vsWins} wins`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
