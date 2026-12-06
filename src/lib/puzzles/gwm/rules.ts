import { clamp, type Rng } from '@/lib/puzzles/core/rng';

import { GWM_SYMBOLS, type GwmSymbol } from './schema';

export const GWM_GENERATOR_VERSION = 1;

export type SpanGrid = {
  columns: number;
  rows: number;
  tiles: Array<{
    id: string;
    row: number;
    column: number;
  }>;
};

export function createSpanGrid(rng: Rng): SpanGrid {
  const columns = rng.int(3, 5);
  const rows = rng.int(3, 5);
  const tiles = Array.from({ length: columns * rows }, (_, index) => ({
    id: `tile-${Math.floor(index / columns)}-${index % columns}`,
    row: Math.floor(index / columns),
    column: index % columns,
  }));

  return { columns, rows, tiles };
}

export function createSpanSequence(
  rng: Rng,
  tiles: readonly SpanGrid['tiles'][number][],
  length: number,
): string[] {
  const ids = tiles.map((tile) => tile.id);
  return rng.shuffle(ids).slice(0, Math.min(length, ids.length));
}

export function spanLength(rng: Rng, grid: SpanGrid): number {
  return rng.int(3, Math.min(9, grid.tiles.length) + 1);
}

export function spanComplexity(length: number, grid: SpanGrid, presentationMs: number): number {
  return clamp(
    0.2 + (length - 3) * 0.07 + (grid.columns - 3) * 0.04 + (presentationMs < 700 ? 0.08 : 0),
    0,
    1,
  );
}

export function createNbackSymbols(rng: Rng, n: number, trialCount: number): GwmSymbol[] {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const symbols: GwmSymbol[] = [];

    for (let index = 0; index < trialCount; index += 1) {
      const comparison = index >= n ? symbols[index - n] : undefined;

      if (comparison && rng.bool(0.34)) {
        symbols.push(comparison);
        continue;
      }

      const alternatives = GWM_SYMBOLS.filter((symbol) => symbol !== comparison);
      symbols.push(rng.pick(alternatives));
    }

    const responses = nbackResponses(symbols, n);

    if (responses.some(Boolean) && responses.some((response) => !response)) {
      return symbols;
    }
  }

  throw new Error('Unable to generate an N-back sequence with both matches and non-matches.');
}

export function nbackResponses(symbols: readonly GwmSymbol[], n: number): boolean[] {
  return symbols.map((symbol, index) => index >= n && symbols[index - n] === symbol);
}

export function nbackComplexity(n: number, trialCount: number): number {
  return clamp(0.24 + n * 0.12 + (trialCount - 10) * 0.012, 0, 1);
}
