'use client';

import { useEffect } from 'react';

import type { Option } from '@/lib/puzzles/core/contracts';
import { cn } from '@/lib/utils';

import { SceneRenderer } from './scene-renderer';

export function ChoiceGrid({
  options,
  onSelect,
  disabled = false,
  selectedId,
  zoom = 1,
}: {
  options: readonly Option[];
  onSelect: (optionId: string) => void;
  disabled?: boolean;
  selectedId?: string;
  zoom?: number;
}) {
  useEffect(() => {
    if (disabled) {
      return;
    }

    const handleKey = (event: KeyboardEvent) => {
      const index = Number.parseInt(event.key, 10) - 1;
      const option = options[index];

      if (!option || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      event.preventDefault();
      onSelect(option.id);
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [disabled, onSelect, options]);

  return (
    <div
      className={cn(
        'mx-auto grid w-full max-w-3xl gap-2.5 sm:gap-4',
        options.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3',
      )}
    >
      {options.map((option, index) => {
        const selected = selectedId === option.id;
        const description = option.scene.description.replace(/^Option \d+:\s*/i, '');

        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(option.id)}
            aria-label={`Option ${index + 1}. ${description}`}
            className={cn(
              'group rounded-tile relative aspect-square min-h-24 overflow-hidden border-2 p-2 text-left transition-[transform,border-color,box-shadow,background-color] duration-150 sm:min-h-[140px] sm:p-3',
              selected
                ? 'border-violet bg-violet/10 shadow-lift scale-[0.99]'
                : 'border-line bg-surface shadow-soft hover:border-violet/50 hover:shadow-lift hover:-translate-y-0.5',
              disabled && 'cursor-default opacity-60 hover:translate-y-0',
            )}
          >
            <span
              className="border-line bg-paper/90 text-muted absolute top-2 left-2 z-10 flex size-6 items-center justify-center rounded-full border text-[0.65rem] font-black tabular-nums sm:top-3 sm:left-3"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <SceneRenderer scene={option.scene} zoom={zoom} />
          </button>
        );
      })}
    </div>
  );
}
