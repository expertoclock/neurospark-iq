'use client';

import { Check, Eraser, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AnswerKey, SequenceInteraction } from '@/lib/puzzles/core/contracts';
import { cn } from '@/lib/utils';

type Phase = 'intro' | 'show' | 'recall';

export function SequenceRound({
  interaction,
  onAnswer,
  pending = false,
}: {
  interaction: SequenceInteraction;
  onAnswer: (answer: AnswerKey) => void;
  pending?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selected, setSelected] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) {
      window.clearTimeout(timer);
    }

    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    setSelected([]);
    setPhase('show');
    let delay = 300;

    interaction.stimulusTileIds.forEach((_, index) => {
      timers.current.push(window.setTimeout(() => setActiveIndex(index), delay));
      delay += interaction.presentationMs;
      timers.current.push(window.setTimeout(() => setActiveIndex(-1), delay));
      delay += interaction.gapMs;
    });

    timers.current.push(
      window.setTimeout(() => {
        setActiveIndex(-1);
        setPhase('recall');
      }, delay + 250),
    );
  }, [clearTimers, interaction.gapMs, interaction.presentationMs, interaction.stimulusTileIds]);

  const activeTileId = activeIndex >= 0 ? interaction.stimulusTileIds[activeIndex] : undefined;
  const complete = selected.length === interaction.sequenceLength;
  const selectedNumbers = new Map(selected.map((tileId, index) => [tileId, index + 1]));

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 sm:space-y-5">
      <div className="text-center">
        <p className="text-violet text-xs font-black tracking-[0.16em] uppercase">
          {phase === 'intro' ? 'Ready' : phase === 'show' ? 'Watch the glow' : 'Your turn'}
        </p>
        <p className="text-muted mt-1 text-sm" aria-live="polite">
          {phase === 'intro'
            ? `${interaction.sequenceLength} tiles will glow. Watch the order.`
            : phase === 'show'
              ? 'Keep the path in mind.'
              : `Tap ${interaction.sequenceLength} tiles in order. ${selected.length} selected.`}
        </p>
      </div>

      <div
        role="group"
        aria-label={`Memory grid with ${interaction.grid.columns} columns and ${interaction.grid.rows} rows`}
        className="border-line bg-surface shadow-lift rounded-card mx-auto grid w-full max-w-md gap-2 border p-3 sm:p-4"
        style={{ gridTemplateColumns: `repeat(${interaction.grid.columns}, minmax(0, 1fr))` }}
      >
        {interaction.tiles.map((tile) => {
          const active = activeTileId === tile.id;
          const order = selectedNumbers.get(tile.id);
          const isSelected = order !== undefined;

          return (
            <button
              key={tile.id}
              type="button"
              disabled={phase !== 'recall' || pending || isSelected}
              onClick={() => {
                if (
                  phase !== 'recall' ||
                  isSelected ||
                  selected.length >= interaction.sequenceLength
                ) {
                  return;
                }

                setSelected((current) => {
                  if (current.includes(tile.id) || current.length >= interaction.sequenceLength) {
                    return current;
                  }

                  return [...current, tile.id];
                });
              }}
              aria-label={`Row ${tile.row + 1}, column ${tile.column + 1}${isSelected ? `, selected ${order}` : ''}`}
              className={cn(
                'relative aspect-square min-h-11 touch-manipulation rounded-2xl border-2 transition-[transform,background-color,border-color,box-shadow] duration-150',
                active
                  ? 'border-violet bg-violet shadow-lift scale-[1.04]'
                  : isSelected
                    ? 'border-violet/60 bg-violet/10'
                    : 'border-line bg-paper/70 hover:border-violet/40',
                phase !== 'recall' && !active && 'opacity-60',
              )}
            >
              {active && (
                <span
                  className="bg-paper/90 absolute inset-[30%] rounded-full"
                  aria-hidden="true"
                />
              )}
              {isSelected && (
                <span className="text-violet absolute inset-0 flex items-center justify-center text-lg font-black tabular-nums">
                  {order}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {phase === 'intro' && (
        <button
          type="button"
          onClick={start}
          className="bg-violet hover:bg-violet-strong mx-auto flex min-h-16 w-full max-w-md items-center justify-center gap-2 rounded-2xl border border-transparent px-6 text-lg font-bold text-white shadow-[0_8px_0_-2px_var(--color-violet-strong)]"
        >
          <Play className="size-5" aria-hidden="true" />
          Watch sequence
        </button>
      )}

      {phase === 'recall' && (
        <div className="mx-auto flex w-full max-w-md items-center gap-2">
          <button
            type="button"
            onClick={() => setSelected([])}
            disabled={selected.length === 0 || pending}
            className="border-line bg-surface text-ink hover:bg-paper flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold disabled:opacity-50"
          >
            <Eraser className="size-4" aria-hidden="true" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => onAnswer({ kind: 'sequence', tileIds: selected })}
            disabled={!complete || pending}
            className="bg-violet hover:bg-violet-strong flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl border border-transparent px-5 text-base font-bold text-white shadow-[0_8px_0_-2px_var(--color-violet-strong)] disabled:opacity-50"
          >
            <Check className="size-5" aria-hidden="true" />
            {pending
              ? 'Checking…'
              : complete
                ? 'Submit recall'
                : `${selected.length} / ${interaction.sequenceLength}`}
          </button>
        </div>
      )}
    </div>
  );
}
