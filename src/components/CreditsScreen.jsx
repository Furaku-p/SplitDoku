import React from 'react';
import { SudoVerseEmblem, IconArrowLeft } from './Icons.jsx';
import teamPhoto from '../assets/sudoverse-team.webp';

const TEAM_MEMBERS = [
  {
    name: 'Alfianz Rizqia Illahi Loven Kary',
    role: 'Developer',
  },
  {
    name: 'Aqil Syafiq Dzaky',
    studentId: '5025241200',
    role: 'Developer',
  },
];

function CreditInfo({ label, children, accent = 'var(--accent-teal)' }) {
  return (
    <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 shadow-xs">
      <div className="mb-2 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          {label}
        </p>
      </div>
      <div className="text-sm font-bold leading-relaxed text-[var(--ink-primary)]">{children}</div>
    </div>
  );
}

export function CreditsScreen({ onBack }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="btn-soft-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--ink-secondary)] sm:text-sm">
            Credits
          </span>
          <div className="w-[76px]" aria-hidden="true" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-12 pt-3 sm:px-6 sm:pt-5">
        <section className="game-card relative overflow-hidden rounded-3xl p-6 text-center sm:p-9">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[var(--accent-teal)] opacity-[0.08] blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-[var(--accent-coral)] opacity-[0.08] blur-2xl" />
          <div className="relative flex flex-col items-center">
            <SudoVerseEmblem className="h-16 w-16 sm:h-20 sm:w-20" />
            <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.24em] text-[var(--accent-teal)]">
              Game Credits
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              SudoVerse
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-secondary)]">
              A puzzle universe built through collaboration, logic, and creativity.
            </p>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--accent-coral)]">
                The people behind the game
              </p>
              <h2 className="mt-1 text-xl font-black text-[var(--ink-primary)] sm:text-2xl">
                Development Team
              </h2>
            </div>
            <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1 font-tabular text-[11px] font-bold text-[var(--ink-secondary)]">
              02 Members
            </span>
          </div>

          <div className="game-card overflow-hidden rounded-3xl p-3 sm:p-5">
            <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)] shadow-[var(--shadow-card)]">
              <img
                src={teamPhoto}
                alt="Foto bersama dua anggota tim pengembang SudoVerse"
                className="block aspect-[4/3] w-full object-cover"
                loading="eager"
                decoding="async"
              />
            </div>

            <div className="mx-auto mt-4 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
              {TEAM_MEMBERS.map((member, index) => (
                <article
                  key={member.name}
                  className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 text-center sm:p-5"
                >
                  <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--accent-teal)]">
                    Team Member 0{index + 1} · {member.role}
                  </p>
                  <h3 className="text-base font-extrabold leading-snug text-[var(--ink-primary)] sm:text-lg">
                    {member.name}
                  </h3>
                  {member.studentId && (
                    <p className="mx-auto mt-2 inline-flex rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 font-tabular text-xs font-bold tracking-wide text-[var(--ink-secondary)]">
                      {member.studentId}
                    </p>
                  )}
                </article>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] font-medium tracking-wide text-[var(--ink-muted)]">
              SudoVerse Development Team
            </p>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--accent-coral)]">
              Academic information
            </p>
            <h2 className="mt-1 text-xl font-black text-[var(--ink-primary)] sm:text-2xl">
              Project Details
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CreditInfo label="Campus" accent="var(--accent-teal)">
              Departemen Teknik Informatika, ITS Surabaya
            </CreditInfo>
            <CreditInfo label="Academic Year" accent="var(--accent-amber)">
              2026/Gasal
            </CreditInfo>
            <CreditInfo label="Course" accent="var(--accent-coral)">
              Teknik Pengembangan Game
            </CreditInfo>
            <CreditInfo label="Lecturer" accent="var(--accent-plum)">
              Imam Kuswardayan, S.Kom, M.T
            </CreditInfo>
          </div>
        </section>

        <footer className="mt-8 border-t border-[var(--border-card)] pt-5 text-center">
          <p className="text-xs font-bold text-[var(--ink-secondary)]">Thank you for playing SudoVerse.</p>
          <p className="mt-1 text-[10px] font-medium tracking-wide text-[var(--ink-muted)]">
            Institut Teknologi Sepuluh Nopember · Surabaya
          </p>
        </footer>
      </main>
    </div>
  );
}
