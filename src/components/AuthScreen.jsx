import React, { useState } from 'react';
import {
  SudoVerseEmblem,
  ThemeToggleButton,
  IconUser,
  IconLock,
  IconSparkles,
} from './Icons.jsx';
import { soundEngine } from '../engine/soundEngine.js';

/**
 * Reusable Top-Bar Profile Pill Button ("Profile" tab across main screens).
 */
export function ProfileNavButton({ authSession, onClick }) {
  const isGuest = !authSession || authSession.isGuest;
  const isTester = Boolean(authSession?.isTester);
  const label = isGuest ? 'Guest' : authSession.user?.username || 'Profile';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Profile"
      title={
        isTester
          ? `Profile (${isGuest ? 'Guest' : label} · DEV)`
          : isGuest
            ? 'Profile (Guest Mode)'
            : `Profile (${label})`
      }
      className="btn-soft-3d inline-flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-extrabold text-[var(--ink-primary)]"
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-lg ${
          isTester
            ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
            : isGuest
              ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
              : 'bg-[var(--accent-coral)]/15 text-[var(--accent-coral)]'
        }`}
      >
        <IconUser className="h-3.5 w-3.5" />
      </span>
      <span className="max-w-[90px] truncate">{label}</span>
      {isTester && (
        <span className="rounded-full bg-[var(--accent-teal)]/15 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[var(--accent-teal)]">
          DEV
        </span>
      )}
    </button>
  );
}

/**
 * Full-Screen Entry Authentication Gate:
 * - Sign In / Create Account tabs (backed by 5025241164_sudoverse_users in api.php)
 * - Play as Guest (Offline Mode) option for Solo & Endless local play
 */
export function AuthScreen({
  theme,
  onToggleTheme,
  isOnline,
  checkingOnline,
  onLogin,
  onRegister,
  onContinueGuest,
}) {
  const [tab, setTab] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUser = username.trim();
    if (!cleanUser) {
      setErrorMsg('Please enter a username.');
      return;
    }
    if (tab === 'register') {
      if (!/^[A-Za-z0-9_.-]{3,24}$/.test(cleanUser)) {
        setErrorMsg('Username must be 3–24 characters (letters, numbers, "_", ".", "-").');
        return;
      }
      if (password.length < 4) {
        setErrorMsg('Password must be at least 4 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setBusy(true);
    soundEngine.playClick();
    try {
      if (tab === 'register') {
        await onRegister({ username: cleanUser, password });
      } else {
        await onLogin({ username: cleanUser, password });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Authentication failed.');
      soundEngine.playMistake();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
      </div>

      <main className="w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <SudoVerseEmblem className="h-16 w-16" />
          <h1 className="mt-4 text-3xl font-black tracking-tight text-[var(--ink-primary)] sm:text-4xl">
            SUDO-VERSE
          </h1>
          <p className="mt-1 text-xs font-semibold text-[var(--ink-secondary)]">
            Sign in to sync stars, climb global leaderboards &amp; play 1v1 VS Duel
          </p>
        </div>

        <div className="game-card animate-modal-enter mt-6 rounded-3xl p-6 sm:p-7">
          {/* Online / Offline Status Pill */}
          <div className="mb-5 flex items-center justify-center gap-2 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[11px] font-bold text-[var(--ink-secondary)]">
            <span
              className={`h-2 w-2 rounded-full ${
                checkingOnline
                  ? 'bg-[var(--ink-muted)]'
                  : isOnline
                    ? 'bg-[var(--accent-teal)]'
                    : 'bg-[var(--accent-amber)]'
              }`}
            />
            <span>
              {checkingOnline
                ? 'Checking online server...'
                : isOnline
                  ? 'Online Server Connected — Accounts & Leaderboards Ready'
                  : 'Offline / Local Mode — Use Guest Mode locally or host on gameedukasi.com'}
            </span>
          </div>

          {/* Sign In / Create Account Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
                soundEngine.playClick();
              }}
              className={`rounded-xl py-2 text-xs font-extrabold transition-all ${
                tab === 'login'
                  ? 'bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg('');
                soundEngine.playClick();
              }}
              className={`rounded-xl py-2 text-xs font-extrabold transition-all ${
                tab === 'register'
                  ? 'bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="auth-username"
                className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                maxLength={24}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="e.g. GridFox"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--accent-coral)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                maxLength={72}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Enter password"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--accent-coral)] focus:outline-none"
              />
            </div>

            {tab === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type="password"
                  autoComplete="new-password"
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Re-enter password"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--accent-coral)] focus:outline-none"
                />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-3.5 py-2.5 text-xs font-bold text-[var(--accent-rose)]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-primary-3d mt-1 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-black tracking-wide disabled:opacity-55"
            >
              <IconLock className="h-4 w-4" />
              <span>
                {busy
                  ? tab === 'register'
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : tab === 'register'
                    ? 'Create Account & Play'
                    : 'Sign In'}
              </span>
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--border-card)]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              or
            </span>
            <div className="h-px flex-1 bg-[var(--border-card)]" />
          </div>

          {/* Guest Mode Option */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onContinueGuest();
            }}
            className="btn-soft-3d flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold text-[var(--ink-primary)]"
          >
            <IconSparkles className="h-4 w-4 text-[var(--accent-teal)]" />
            <span>Play as Guest (Offline Mode)</span>
          </button>
          <p className="mt-2 text-center text-[11px] text-[var(--ink-muted)]">
            Guest mode supports Solo &amp; Endless locally. Online Multiplayer &amp; Leaderboards require an account.
          </p>
        </div>
      </main>
    </div>
  );
}
