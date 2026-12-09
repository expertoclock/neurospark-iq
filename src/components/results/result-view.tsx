'use client';

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { AssessmentResultDto, AttemptStateDto } from '@/lib/assessment/dto';
import { ApiClientError, PROFILE_EXPORT_URL, deleteProfile } from '@/lib/client/api';
import { AGE_GROUP_STORAGE_KEY, useKidsTheme } from '@/lib/client/use-kids-theme';
import {
  VALIDITY_COPY,
  VALIDITY_FLAG_COPY,
  domainMeta,
  formatDuration,
  formatPercentileLabel,
  modeMeta,
  tierLabel,
} from '@/lib/client/format';
import { DOMAIN_CODES } from '@/lib/puzzles/core/contracts';
import { cn } from '@/lib/utils';

import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';

import { ReportCard } from './report-card';
import { DeeperAnalytics } from './deeper-analytics';

const ACCENT_BAR = {
  violet: 'bg-violet',
  cyan: 'bg-cyan',
  coral: 'bg-coral',
  amber: 'bg-amber',
  lime: 'bg-lime',
} as const;

const IQ_MIN = 40;
const IQ_MAX = 160;

function scale(value: number): number {
  return Math.min(100, Math.max(0, ((value - IQ_MIN) / (IQ_MAX - IQ_MIN)) * 100));
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.status === 401
      ? 'This profile session has ended. Start again to create a new profile.'
      : error.message;
  }

  return 'We could not load this result. Check the connection and try again.';
}

function ConfidenceScale({ result }: { result: AssessmentResultDto }) {
  const marker = scale(result.iq);
  const ciLeft = scale(result.ciLow);
  const ciWidth = Math.max(2, Math.min(100 - ciLeft, scale(result.ciHigh) - ciLeft));

  return (
    <div>
      <div className="text-muted flex items-center justify-between text-[0.65rem] font-black tracking-[0.12em] uppercase">
        <span>40</span>
        <span>100</span>
        <span>160</span>
      </div>
      <div className="relative mt-2 h-10">
        <div className="from-coral via-amber to-lime absolute inset-x-0 top-4 h-2 rounded-full bg-gradient-to-r opacity-60" />
        <div
          className="bg-violet/25 border-violet/40 absolute top-2.5 h-5 rounded-full border"
          style={{ left: `${ciLeft}%`, width: `${ciWidth}%` }}
          aria-hidden="true"
        />
        <div
          className="border-paper bg-violet absolute top-1 h-8 w-1.5 -translate-x-1/2 rounded-full border-2"
          style={{ left: `${marker}%` }}
          aria-hidden="true"
        />
      </div>
      <p className="text-muted mt-1 text-center text-xs">
        95% interval:{' '}
        <span className="text-ink font-bold">
          {result.ciLow}–{result.ciHigh}
        </span>
      </p>
    </div>
  );
}

function DomainBreakdown({ result }: { result: AssessmentResultDto }) {
  return (
    <section aria-labelledby="domains-title" className="mt-4">
      <div className="border-line bg-surface shadow-soft rounded-card border p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="domains-title" className="font-display text-xl font-black tracking-tight">
              Domain snapshot
            </h2>
            <p className="text-muted mt-1 text-xs leading-relaxed">
              Experimental indices, not five independent IQs. Each bar includes its 95% interval.
            </p>
          </div>
          <span className="border-amber/40 bg-amber/20 shrink-0 rounded-full border px-2.5 py-1 text-[0.6rem] font-black tracking-[0.1em] uppercase">
            Experimental
          </span>
        </div>

        <ul className="mt-5 space-y-4">
          {DOMAIN_CODES.map((code) => {
            const domain = result.domains[code];

            if (!domain) {
              return null;
            }

            const meta = domainMeta(code);
            const left = scale(domain.ciLow);
            const width = Math.max(2, Math.min(100 - left, scale(domain.ciHigh) - left));
            const marker = scale(domain.index);

            return (
              <li key={code}>
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="text-sm font-black">{meta.label}</span>
                    <span className="text-muted ml-2 font-mono text-[0.65rem] font-bold">
                      {code}
                    </span>
                  </div>
                  <span className="text-sm font-black tabular-nums">
                    {domain.index}
                    <span className="text-muted ml-1 text-xs font-semibold">
                      ({domain.ciLow}–{domain.ciHigh})
                    </span>
                  </span>
                </div>
                <div className="relative mt-2 h-3">
                  <div className="bg-line/70 absolute inset-x-0 top-1 h-1.5 rounded-full" />
                  <div
                    className={cn(
                      'absolute top-0 h-3 rounded-full opacity-30',
                      ACCENT_BAR[meta.accent],
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                  <div
                    className={cn(
                      'absolute top-0.5 h-2 w-2 -translate-x-1/2 rounded-full',
                      ACCENT_BAR[meta.accent],
                    )}
                    style={{ left: `${marker}%` }}
                  />
                </div>
                <p className="text-muted mt-1 text-[0.7rem]">
                  {domain.correct} / {domain.items} correct ·{' '}
                  {formatPercentileLabel(domain.percentile)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function ResultView({
  attemptId,
  initialState,
}: {
  attemptId: string;
  initialState: AttemptStateDto;
}) {
  const router = useRouter();
  const [state] = useState(initialState);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const kids = useKidsTheme();

  const remove = async () => {
    if (deleting) {
      return;
    }

    if (
      !window.confirm(
        'Delete this profile, its attempts, and its responses? This cannot be undone.',
      )
    ) {
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      await deleteProfile();
      window.localStorage.removeItem(AGE_GROUP_STORAGE_KEY);
      router.push('/');
    } catch (caught) {
      setError(errorMessage(caught));
      setDeleting(false);
    }
  };

  if (state.attempt.status !== 'completed' || !state.result) {
    return (
      <div className="bg-paper text-ink flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <Logo className="size-14" />
        <div>
          <h1 className="font-display text-2xl font-black tracking-tight">
            This run is still open
          </h1>
          <p className="text-muted mt-2 max-w-sm text-sm">
            Resume the assessment to see your estimate. Your progress is saved on the server.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/play/${attemptId}` as Route} className={buttonVariants()}>
            Resume
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
            Home
          </Link>
        </div>
      </div>
    );
  }

  const result = state.result;
  const mode = modeMeta(state.attempt.mode);
  const validityCopy = VALIDITY_COPY[result.validity];
  const validityTone =
    result.validity === 'low'
      ? 'border-coral/40 bg-coral/10'
      : result.validity === 'caution'
        ? 'border-amber/50 bg-amber/15'
        : 'border-lime/60 bg-lime/15';

  return (
    <div className={cn('bg-paper text-ink min-h-dvh', kids && 'kids')}>
      <header className="safe-top mx-auto flex w-full max-w-3xl items-center justify-between px-4 pb-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="NeuroSpark IQ home">
          <Logo className="size-10" />
          <span className="font-display text-lg font-black tracking-tight">NeuroSpark</span>
        </Link>
        <div className="flex items-center gap-4 text-sm font-bold">
          <Link
            href="/leaderboard"
            aria-label="Leaderboard"
            className="text-muted hover:text-ink inline-flex min-h-11 items-center gap-1.5"
          >
            <Trophy className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Leaderboard</span>
          </Link>
          <Link
            href="/onboarding"
            className="text-muted hover:text-ink inline-flex min-h-11 items-center gap-2"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Retake
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-12 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-[0.65rem] font-black tracking-[0.14em] uppercase">
          <span className="text-violet">Result</span>
          <span className="text-muted">·</span>
          <span className="text-muted">{mode.label}</span>
          <span className="text-muted">·</span>
          <span className="text-muted">{formatDuration(result.durationMs)}</span>
        </div>

        <section
          aria-labelledby="score-title"
          className="border-line bg-surface shadow-lift mt-3 rounded-[2rem] border p-5 sm:p-7"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-muted text-xs font-black tracking-[0.14em] uppercase">
                Full-scale estimate
              </p>
              <h1
                id="score-title"
                className="font-display mt-1 text-7xl leading-none font-black tracking-[-0.06em] sm:text-8xl"
              >
                {result.iq}
              </h1>
              <p className="text-muted mt-2 text-sm">
                {formatPercentileLabel(result.percentile)} · {tierLabel(result.tier)} tier
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {result.norms.isDemo && (
                <span className="border-amber/40 bg-amber/20 rounded-full border px-3 py-1.5 text-[0.65rem] font-black tracking-[0.1em] uppercase">
                  Demo norms
                </span>
              )}
              <span className="border-line bg-paper text-muted rounded-full border px-3 py-1.5 text-[0.65rem] font-black tracking-[0.1em] uppercase">
                Full-scale primary
              </span>
            </div>
          </div>

          <div className="mt-6">
            <ConfidenceScale result={result} />
          </div>

          <div className="border-line mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs">
            <span className="text-muted">
              {result.answered} answered · {result.correct} correct
            </span>
            <span className="text-muted font-mono">
              SE {result.se.toFixed(2)} · θ {result.theta.toFixed(2)}
            </span>
          </div>
        </section>

        <section
          aria-labelledby="validity-title"
          className={cn('rounded-card mt-4 border p-4 sm:p-5', validityTone)}
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5">
              {result.validity === 'valid' ? (
                <CheckCircle2 className="text-lime size-5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="text-coral size-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 id="validity-title" className="text-sm font-black">
                {validityCopy.title}
              </h2>
              <p className="text-muted mt-1 text-xs leading-relaxed">{validityCopy.body}</p>
              {result.validityFlags.length > 0 && (
                <ul className="text-muted mt-2 list-inside list-disc space-y-0.5 text-[0.7rem]">
                  {result.validityFlags.map((flag) => (
                    <li key={flag}>{VALIDITY_FLAG_COPY[flag]}</li>
                  ))}
                </ul>
              )}
              {state.attempt.calmMode && (
                <p className="text-muted mt-2 text-[0.7rem]">
                  Calm mode was on: speed items were untimed, so read the Gs index cautiously.
                </p>
              )}
            </div>
          </div>
        </section>

        <ReportCard attemptId={attemptId} />

        <DomainBreakdown result={result} />

        <DeeperAnalytics result={result} />

        <section
          aria-labelledby="meaning-title"
          className="border-line bg-ink text-paper rounded-card mt-4 border p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <Info className="text-lime mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="meaning-title" className="text-sm font-black">
                How to read this
              </h2>
              <p className="text-paper/70 mt-1 text-xs leading-relaxed">
                This is an estimate from a deterministic 2PL model, not a diagnosis. Version 1 uses
                demo norms, so the percentile is a demonstration, not a representative population
                claim. The interval matters as much as the number.
              </p>
              <p className="text-paper/70 mt-2 text-xs leading-relaxed">
                Domain indices are experimental and share a single full-scale model. Use the
                full-scale estimate as the primary result.
              </p>
            </div>
          </div>
        </section>

        {error && (
          <p
            className="border-coral/40 bg-coral/10 mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold"
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Link href="/onboarding" className={cn(buttonVariants({ size: 'lg' }), 'flex-1')}>
            <Sparkles className="size-4" aria-hidden="true" />
            Take another
          </Link>
          <Link
            href="/"
            className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'flex-1')}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Home
          </Link>
        </div>

        <div className="text-muted mt-6 flex flex-wrap items-center justify-between gap-3 text-xs">
          <a
            href={PROFILE_EXPORT_URL}
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
            download
          >
            <Download className="size-4" aria-hidden="true" />
            Download my data
          </a>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={deleting}
            className="hover:text-coral inline-flex min-h-11 items-center gap-2 font-semibold disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            Delete my data
          </button>
        </div>

        <p className="text-muted mt-6 text-center text-[0.7rem] leading-relaxed">
          Demo norms · not a clinical assessment · engine {result.engineVersion} · norm{' '}
          {result.norms.version}
        </p>
      </main>
    </div>
  );
}
