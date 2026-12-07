'use client';

import { Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AnswerKey, NbackInteraction } from '@/lib/puzzles/core/contracts';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';

import { SceneRenderer } from './scene-renderer';

const TRIAL_MS = 2_300;

type Phase = 'intro' | 'run' | 'submitting';

export function NbackRound({
  interaction,
  onAnswer,
  pending = false,
}: {
  interaction: NbackInteraction;
  onAnswer: (answer: AnswerKey) => void;
  pending?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const responses = useRef<boolean[]>([]);
  const locked = useRef(false);

  const record = useCallback(
    (value: boolean) => {
      if (phase !== 'run' || locked.current) {
        return;
      }

      locked.current = true;
      const next = [...responses.current, value];
      responses.current = next;

      if (next.length >= interaction.trials.length) {
        setPhase('submitting');
        onAnswer({ kind: 'nback', responses: next });
        return;
      }

      setIndex(next.length);
    },
    [interaction.trials.length, onAnswer, phase],
  );

  useEffect(() => {
    locked.current = false;
  }, [index]);

  useEffect(() => {
    if (phase !== 'run') {
      return;
    }

    const timer = window.setTimeout(() => record(false), TRIAL_MS);
    return () => window.clearTimeout(timer);
  }, [index, phase, record]);

  useEffect(() => {
    if (phase !== 'run') {
      return;
    }

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        record(true);
      } else if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        record(false);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, record]);

  const trial = interaction.trials[index];

  if (phase === 'intro') {
    return (
      <div className="border-line bg-surface shadow-lift rounded-card mx-auto w-full max-w-xl border p-6 text-center sm:p-8">
        <p className="text-cyan text-xs font-black tracking-[0.16em] uppercase">N-back</p>
        <h2 className="font-display mt-2 text-2xl font-black tracking-tight">
          Keep {interaction.n} symbol{interaction.n === 1 ? '' : 's'} in mind
        </h2>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          Tap Match when the current symbol equals the one from exactly {interaction.n} trial
          {interaction.n === 1 ? '' : 's'} earlier. No tap counts as no match.
        </p>
        <div className="text-muted mt-5 flex items-center justify-center gap-3 text-xs font-bold tracking-[0.12em] uppercase">
          <span className="border-line bg-paper rounded-full border px-3 py-1.5">
            N = {interaction.n}
          </span>
          <span className="border-line bg-paper rounded-full border px-3 py-1.5">
            {interaction.trials.length} trials
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            responses.current = [];
            setIndex(0);
            setPhase('run');
            locked.current = false;
          }}
          className="bg-violet hover:bg-violet-strong mx-auto mt-6 flex min-h-16 w-full max-w-sm items-center justify-center gap-2 rounded-2xl border border-transparent px-6 text-lg font-bold text-white shadow-[0_8px_0_-2px_var(--color-violet-strong)]"
        >
          <Play className="size-5" aria-hidden="true" />
          Start trials
        </button>
      </div>
    );
  }

  if (phase === 'submitting' || !trial) {
    return (
      <div className="border-line bg-surface shadow-lift rounded-card mx-auto flex min-h-64 w-full max-w-xl flex-col items-center justify-center gap-4 border p-8 text-center">
        {pending ? (
          <p
            className="text-muted text-sm font-bold tracking-[0.12em] uppercase"
            aria-live="polite"
          >
            Finishing…
          </p>
        ) : (
          <>
            <p className="text-muted max-w-xs text-sm leading-relaxed">
              This round did not save. Your responses are still here.
            </p>
            <Button onClick={() => onAnswer({ kind: 'nback', responses: responses.current })}>
              Try again
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-cyan text-xs font-black tracking-[0.16em] uppercase">N-back</p>
          <p className="text-muted mt-1 text-sm" aria-live="polite">
            Trial {index + 1} of {interaction.trials.length}
          </p>
        </div>
        <span className="border-line bg-paper text-muted rounded-full border px-3 py-1.5 text-xs font-black tracking-[0.12em] uppercase">
          N = {interaction.n}
        </span>
      </div>

      <div className="border-line bg-surface shadow-lift rounded-card border p-4 sm:p-6">
        <div className="mx-auto aspect-square w-full max-w-sm">
          <SceneRenderer scene={trial.scene} zoom={2} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => record(false)}
          disabled={pending}
          className="border-line bg-surface text-ink hover:bg-paper flex min-h-16 items-center justify-center rounded-2xl border px-4 text-lg font-bold disabled:opacity-50"
        >
          No match
        </button>
        <button
          type="button"
          onClick={() => record(true)}
          disabled={pending}
          className="bg-violet hover:bg-violet-strong flex min-h-16 items-center justify-center rounded-2xl border border-transparent px-4 text-lg font-bold text-white shadow-[0_8px_0_-2px_var(--color-violet-strong)] disabled:opacity-50"
        >
          Match
        </button>
      </div>

      <div className="flex justify-center gap-1" aria-hidden="true">
        {interaction.trials.map((candidate, candidateIndex) => (
          <span
            key={candidate.id}
            className={cn(
              'h-1.5 rounded-full transition-[width,background-color]',
              candidateIndex === index ? 'bg-violet w-6' : 'bg-line w-2',
              candidateIndex < index && 'bg-violet/40',
            )}
          />
        ))}
      </div>
      <p className="text-muted text-center text-xs">Keys M / N also work.</p>
    </div>
  );
}
