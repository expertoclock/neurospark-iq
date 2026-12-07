'use client';

import { useCallback, useState } from 'react';

import type { AnswerKey, Option } from '@/lib/puzzles/core/contracts';

import { ChoiceGrid } from './choice-grid';
import { SpeedTimer } from './speed-timer';

export function SpeedRound({
  options,
  servedAt,
  timeLimitMs,
  onAnswer,
  pending = false,
  optionZoom = 1,
}: {
  options: readonly Option[];
  servedAt: number;
  timeLimitMs: number;
  onAnswer: (answer: AnswerKey) => void;
  pending?: boolean;
  optionZoom?: number;
}) {
  const [expired, setExpired] = useState(false);

  const submit = useCallback(
    (optionId: string) => {
      if (pending) {
        return;
      }

      onAnswer({ kind: 'choice', optionId });
    },
    [onAnswer, pending],
  );

  const handleExpire = useCallback(() => {
    setExpired(true);
    const first = options[0];

    if (first) {
      onAnswer({ kind: 'choice', optionId: first.id });
    }
  }, [onAnswer, options]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <SpeedTimer servedAt={servedAt} timeLimitMs={timeLimitMs} onExpire={handleExpire} />
      <ChoiceGrid options={options} onSelect={submit} disabled={pending} zoom={optionZoom} />
      <p className="text-muted text-center text-xs" aria-live="polite">
        {expired ? 'Time is up.' : `Keys 1–${options.length} select an option.`}
      </p>
    </div>
  );
}
