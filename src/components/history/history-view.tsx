import { ArrowLeft, ArrowRight, Download, Sparkles, Trophy } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';

import type { AttemptHistoryDto, AttemptHistoryItemDto } from '@/lib/assessment/dto';
import {
  ageGroupLabel,
  formatDuration,
  formatPercentileLabel,
  formatTimestamp,
  modeMeta,
  tierLabel,
} from '@/lib/client/format';
import { cn } from '@/lib/utils';

import { Logo } from '@/components/brand/logo';
import { AvatarBadge } from '@/components/profile/avatar-badge';
import { buttonVariants } from '@/components/ui/button';

const VALIDITY_LABEL = {
  valid: 'Valid timing',
  caution: 'Timing caution',
  low: 'Low confidence',
} as const;

function StatusChip({ attempt }: { attempt: AttemptHistoryItemDto }) {
  if (attempt.status === 'completed') {
    return (
      <span className="border-lime/60 bg-lime/15 rounded-full border px-2.5 py-1 text-[0.6rem] font-black tracking-[0.08em] uppercase">
        Complete
      </span>
    );
  }

  if (attempt.status === 'in_progress') {
    return (
      <span className="border-violet/40 bg-violet/10 text-violet rounded-full border px-2.5 py-1 text-[0.6rem] font-black tracking-[0.08em] uppercase">
        In progress
      </span>
    );
  }

  return (
    <span className="border-line bg-paper text-muted rounded-full border px-2.5 py-1 text-[0.6rem] font-black tracking-[0.08em] uppercase">
      Abandoned
    </span>
  );
}

function AttemptCard({ attempt }: { attempt: AttemptHistoryItemDto }) {
  const mode = modeMeta(attempt.mode);
  const href =
    attempt.status === 'completed'
      ? (`/results/${attempt.id}` as Route)
      : (`/play/${attempt.id}` as Route);
  const actionLabel = attempt.status === 'completed' ? 'View result' : 'Resume';

  return (
    <article className="border-line bg-surface shadow-soft rounded-card border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusChip attempt={attempt} />
          <span className="text-muted text-xs font-bold">{mode.label}</span>
        </div>
        <time className="text-muted text-xs" dateTime={new Date(attempt.startedAt).toISOString()}>
          {formatTimestamp(attempt.startedAt)}
        </time>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          {attempt.status === 'completed' && attempt.iq !== null ? (
            <>
              <p className="font-display text-4xl leading-none font-black tabular-nums">
                {attempt.iq}
              </p>
              <p className="text-muted mt-1 text-xs">
                IQ estimate · {formatPercentileLabel(attempt.percentile ?? 0)} ·{' '}
                {tierLabel(attempt.tier ?? '')}
              </p>
              {attempt.ciLow !== null && attempt.ciHigh !== null && (
                <p className="text-muted mt-1 text-[0.7rem]">
                  95% interval {attempt.ciLow}–{attempt.ciHigh}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="font-display text-2xl font-black">
                {attempt.answeredItems} / {attempt.totalItems} answered
              </p>
              <p className="text-muted mt-1 text-xs">
                {attempt.status === 'in_progress'
                  ? 'Your next puzzle is waiting.'
                  : 'This run was not completed.'}
              </p>
            </>
          )}
        </div>
        <div className="text-right">
          {attempt.status === 'completed' && attempt.durationMs !== null && (
            <p className="text-muted text-xs">{formatDuration(attempt.durationMs)}</p>
          )}
          {attempt.status !== 'abandoned' && (
            <Link
              href={href}
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'mt-2 inline-flex',
              )}
            >
              {actionLabel}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {attempt.status === 'completed' && attempt.validity && (
        <div className="border-line mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-[0.7rem]">
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 font-bold',
              attempt.validity === 'valid'
                ? 'border-lime/60 bg-lime/15'
                : attempt.validity === 'caution'
                  ? 'border-amber/50 bg-amber/15'
                  : 'border-coral/40 bg-coral/10',
            )}
          >
            {VALIDITY_LABEL[attempt.validity]}
          </span>
          <span className="text-muted">
            θ {attempt.theta?.toFixed(2) ?? '—'} · SE {attempt.se?.toFixed(2) ?? '—'}
          </span>
          {attempt.validityFlags.length > 0 && (
            <span className="text-muted">· {attempt.validityFlags.length} flag(s)</span>
          )}
        </div>
      )}
    </article>
  );
}

export function HistoryView({ data }: { data: AttemptHistoryDto }) {
  const { profile, attempts } = data;

  return (
    <div className="bg-paper text-ink min-h-dvh">
      <header className="safe-top mx-auto flex w-full max-w-3xl items-center justify-between px-4 pb-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="NeuroSpark IQ home">
          <Logo className="size-10" />
          <span className="font-display hidden text-lg font-black tracking-tight sm:block">
            NeuroSpark
          </span>
        </Link>
        <nav className="flex items-center gap-3 text-sm font-bold">
          <Link
            href="/leaderboard"
            aria-label="Leaderboard"
            className="text-muted hover:text-ink inline-flex min-h-11 items-center gap-1.5"
          >
            <Trophy className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Leaderboard</span>
          </Link>
          <Link href="/onboarding" className={buttonVariants({ size: 'sm' })}>
            New run
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-cyan text-xs font-black tracking-[0.16em] uppercase">Your history</p>
            <h1 className="font-display mt-1 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              Your runs
            </h1>
            <p className="text-muted mt-2 text-sm leading-relaxed">
              Every attempt keeps its estimate, interval, and validity note.
            </p>
          </div>
          <div className="border-line bg-surface flex items-center gap-3 rounded-2xl border px-3 py-2">
            <AvatarBadge avatar={profile.avatar} nickname={profile.nickname} />
            <div>
              <p className="text-sm font-black">{profile.nickname}</p>
              <p className="text-muted text-xs">
                {ageGroupLabel(profile.ageGroup)} ·{' '}
                {profile.leaderboardOptIn ? 'Leaderboard on' : 'Leaderboard off'}
              </p>
            </div>
          </div>
        </div>

        {attempts.length === 0 ? (
          <div className="border-line bg-surface rounded-card mt-6 border p-8 text-center">
            <Sparkles className="text-violet mx-auto size-8" aria-hidden="true" />
            <h2 className="font-display mt-3 text-xl font-black">No runs yet</h2>
            <p className="text-muted mt-1 text-sm">
              Start with a Quick Spark. It takes about four minutes.
            </p>
            <Link
              href="/onboarding"
              className={cn(buttonVariants({ size: 'lg' }), 'mt-4 inline-flex')}
            >
              Start assessment
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {attempts.map((attempt) => (
              <AttemptCard key={attempt.id} attempt={attempt} />
            ))}
          </div>
        )}

        <div className="text-muted mt-6 flex flex-wrap items-center justify-between gap-3 text-xs">
          <a
            href="/api/profiles/me/export"
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
            download
          >
            <Download className="size-4" aria-hidden="true" />
            Download my data
          </a>
          <Link
            href="/leaderboard"
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            <Trophy className="size-4" aria-hidden="true" />
            Leaderboard
          </Link>
          <Link
            href="/"
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Home
          </Link>
        </div>

        <p className="text-muted mt-6 text-center text-[0.7rem]">
          Demo norms · not a clinical assessment · every score includes its uncertainty
        </p>
      </main>
    </div>
  );
}
