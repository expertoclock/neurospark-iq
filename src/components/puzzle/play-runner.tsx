'use client';

import { ArrowLeft, Clock3, Sparkles } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AttemptStateDto } from '@/lib/assessment/dto';
import { ApiClientError, getAttempt, submitAnswer } from '@/lib/client/api';
import { INSTRUCTION_COPY, domainMeta, modeMeta } from '@/lib/client/format';
import { useKidsTheme } from '@/lib/client/use-kids-theme';
import type { AnswerKey } from '@/lib/puzzles/core/contracts';
import { cn } from '@/lib/utils';

import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';

import { ChoiceGrid } from './choice-grid';
import { KeyboardHelp } from './keyboard-help';
import { NbackRound } from './nback-round';
import { SceneRenderer } from './scene-renderer';
import { SequenceRound } from './sequence-round';
import { SpeedRound } from './speed-round';

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 401) {
      return 'Your session expired. Start again to create a profile.';
    }

    return error.message;
  }

  return 'Something went wrong. Check the connection and try again.';
}

function ProblemCard({ message }: { message: string }) {
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo className="size-14" />
      <div className="max-w-sm">
        <h1 className="font-display text-2xl font-black tracking-tight">We lost the thread</h1>
        <p className="text-muted mt-2 text-sm leading-relaxed">{message}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/onboarding" className={buttonVariants()}>
          Start again
        </Link>
        <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Home
        </Link>
      </div>
    </div>
  );
}

function SceneCard({
  scene,
  zoom = 1,
  crop,
  wide = false,
}: {
  scene: Parameters<typeof SceneRenderer>[0]['scene'];
  zoom?: number;
  crop?: { x: number; y: number; width: number; height: number };
  wide?: boolean;
}) {
  return (
    <div className="border-line bg-surface shadow-lift rounded-card mx-auto mt-5 w-full max-w-xl border p-3 sm:p-5">
      <div className={wide ? 'aspect-[9/4]' : 'aspect-square'}>
        <SceneRenderer scene={scene} zoom={zoom} {...(crop ? { crop } : {})} />
      </div>
    </div>
  );
}

export function PlayRunner({
  attemptId,
  initialState,
}: {
  attemptId: string;
  initialState: AttemptStateDto;
}) {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [helpItemId, setHelpItemId] = useState<string | null>(null);
  const activeItemId = state.item?.id;
  const helpOpen = activeItemId !== undefined && helpItemId === activeItemId;
  const handleHelpOpenChange = useCallback(
    (open: boolean) => {
      setHelpItemId(open ? (activeItemId ?? null) : null);
    },
    [activeItemId],
  );
  const kids = useKidsTheme();
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const refresh = useCallback(async (): Promise<boolean> => {
    try {
      const next = await getAttempt(attemptId);

      if (next.attempt.status === 'completed' || next.result) {
        router.replace(`/results/${attemptId}` as Route);
        return true;
      }

      setState(next);
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    }
  }, [attemptId, router]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 2_400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (state.item) {
      heading.current?.focus();
    }
  }, [state.item]);

  const handleAnswer = useCallback(
    async (answer: AnswerKey) => {
      if (submitting.current || !state.item) {
        return;
      }

      submitting.current = true;
      setPending(true);
      setError(null);

      try {
        const result = await submitAnswer({
          attemptId,
          itemId: state.item.id,
          response: answer,
        });

        if (result.result || result.attempt.status === 'completed') {
          router.push(`/results/${attemptId}` as Route);
          return;
        }

        if (result.feedback.timedOut) {
          setNotice('Time — moving to the next one.');
        }

        setState({
          attempt: result.attempt,
          item: result.item,
          result: result.result,
        });
      } catch (caught) {
        if (caught instanceof ApiClientError && (caught.status === 409 || caught.status === 404)) {
          const refreshed = await refresh();

          if (refreshed) {
            setNotice('The test moved on. Here is the current item.');
          }
        } else {
          setError(errorMessage(caught));
        }
      } finally {
        submitting.current = false;
        setPending(false);
      }
    },
    [attemptId, refresh, router, state.item],
  );

  const item = state.item;

  if (!item) {
    return (
      <ProblemCard message="This attempt has no current item. Start a new assessment to continue." />
    );
  }

  const copy = INSTRUCTION_COPY[item.payload.instructions];
  const domain = domainMeta(item.payload.domain);
  const mode = modeMeta(state.attempt.mode);
  const progress =
    state.attempt.totalItems > 0
      ? Math.min(100, (state.attempt.answeredItems / state.attempt.totalItems) * 100)
      : 0;
  const interaction = item.payload.interaction;
  const selectOption = (optionId: string) => void handleAnswer({ kind: 'choice', optionId });
  const optionZoom =
    item.payload.generator === 'gf.matrix' || item.payload.generator === 'gs.match'
      ? 2.6
      : item.payload.generator === 'gq.sequence'
        ? 2.6
        : 1;
  const sceneZoom = item.payload.generator === 'gs.match' ? 1.3 : 1;
  const wideScene = item.payload.generator === 'gq.sequence';

  return (
    <div className={cn('bg-paper text-ink flex min-h-dvh flex-col', kids && 'kids')}>
      <header className="safe-top mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pb-3 sm:px-6">
        <Link href="/" aria-label="NeuroSpark IQ home" className="flex items-center gap-2">
          <Logo className="size-9" />
          <span className="font-display hidden text-lg font-black tracking-tight sm:block">
            NeuroSpark
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {interaction.kind === 'choice' && (
            <KeyboardHelp key={item.id} onOpenChange={handleHelpOpenChange} />
          )}
          <div className="text-right">
            <p className="text-xs font-black tracking-[0.12em] uppercase">{mode.label}</p>
            <p className="text-muted text-[0.7rem] font-semibold">
              {state.attempt.answeredItems + 1} of {state.attempt.totalItems}
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="bg-line/70 h-2 overflow-hidden rounded-full" aria-hidden="true">
          <div
            className="bg-violet h-full rounded-full transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-5 pb-8 sm:px-6 sm:pt-7">
        <div className="text-center">
          <div className="text-muted inline-flex flex-wrap items-center justify-center gap-2 text-[0.65rem] font-black tracking-[0.14em] uppercase">
            <span className="border-line bg-surface rounded-full border px-3 py-1.5">
              {domain.code} · {domain.shortLabel}
            </span>
            <span className="border-line bg-surface rounded-full border px-3 py-1.5">
              {state.attempt.calmMode ? (
                <>
                  <Clock3 className="mr-1 inline size-3" aria-hidden="true" />
                  Calm
                </>
              ) : (
                'Timed'
              )}
            </span>
          </div>
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-display mt-3 text-3xl font-black tracking-tight text-balance outline-none sm:text-4xl"
          >
            {copy.title}
          </h1>
          <p className="text-muted mx-auto mt-2 max-w-md text-sm leading-relaxed">{copy.hint}</p>
        </div>

        {error && (
          <p
            className="border-coral/40 bg-coral/10 text-ink mx-auto mt-4 w-full max-w-xl rounded-2xl border px-4 py-3 text-center text-sm font-semibold"
            role="alert"
          >
            {error}
          </p>
        )}

        {notice && (
          <p
            className="border-amber/50 bg-amber/20 mx-auto mt-4 w-full max-w-xl rounded-2xl border px-4 py-2 text-center text-sm font-semibold"
            aria-live="polite"
          >
            {notice}
          </p>
        )}

        {interaction.kind === 'choice' && (
          <>
            {wideScene ? (
              <SceneCard
                scene={item.payload.scene}
                crop={{ x: 0, y: 28, width: 100, height: 44 }}
                wide
              />
            ) : (
              <SceneCard scene={item.payload.scene} zoom={sceneZoom} />
            )}
            <div className="mt-5 sm:mt-6">
              <ChoiceGrid
                key={item.id}
                options={interaction.options}
                onSelect={selectOption}
                disabled={pending || helpOpen}
                zoom={optionZoom}
              />
            </div>
          </>
        )}

        {interaction.kind === 'speed' && (
          <>
            <SceneCard scene={item.payload.scene} zoom={sceneZoom} />
            <div className="mt-5 sm:mt-6">
              <SpeedRound
                key={item.id}
                options={interaction.options}
                servedAt={item.servedAt}
                timeLimitMs={item.payload.timeLimitMs ?? 15_000}
                onAnswer={(answer) => void handleAnswer(answer)}
                pending={pending}
                optionZoom={2.7}
              />
            </div>
          </>
        )}

        {interaction.kind === 'sequence' && (
          <div className="mt-5 sm:mt-6">
            <SequenceRound
              key={item.id}
              interaction={interaction}
              onAnswer={(answer) => void handleAnswer(answer)}
              pending={pending}
            />
          </div>
        )}

        {interaction.kind === 'nback' && (
          <div className="mt-5 sm:mt-6">
            <NbackRound
              key={item.id}
              interaction={interaction}
              onAnswer={(answer) => void handleAnswer(answer)}
              pending={pending}
            />
          </div>
        )}
      </main>

      <footer className="safe-bottom text-muted mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pb-4 text-[0.7rem] font-semibold sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="text-violet size-3.5" aria-hidden="true" />
          Demo norms · not a diagnosis
        </span>
        <span>{pending ? 'Checking…' : 'Server-graded · adaptive'}</span>
      </footer>
    </div>
  );
}
