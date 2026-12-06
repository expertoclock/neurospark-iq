import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

import { buildGwmBank, GWM_BANK_SIZE } from '@/lib/puzzles/gwm/bank';
import { createGwmSpec, generateGwmItem } from '@/lib/puzzles/gwm/generator';
import { GwmAnalysisSchema } from '@/lib/puzzles/gwm/schema';
import { gwmSolver, solveGwmAnswer } from '@/lib/puzzles/gwm/solver';

type GwmGenerator = 'gwm.span' | 'gwm.nback';

function generate(generator: GwmGenerator, seed: string) {
  return generateGwmItem(createGwmSpec(seed, generator, `${generator}-${seed}`));
}

function assertValid(
  generator: GwmGenerator,
  seed: string,
  item: ReturnType<typeof generate>,
): void {
  const validation = validateGeneratedItem(item, gwmSolver);

  if (!validation.ok) {
    throw new Error(`${generator}/${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== generator) {
    throw new Error(`${generator}/${seed}: wrong payload generator`);
  }

  const analysis = GwmAnalysisSchema.parse(item.analysis);

  if (clientPayloadSafetyErrors(item.payload).length > 0) {
    throw new Error(`${generator}/${seed}: client payload leaks answer material`);
  }

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`${generator}/${seed}: payload exceeds 30 KB`);
  }

  if (analysis.mode === 'span') {
    if (item.payload.interaction.kind !== 'sequence') {
      throw new Error(`${generator}/${seed}: expected a sequence interaction`);
    }

    if (item.answerKey.kind !== 'sequence') {
      throw new Error(`${generator}/${seed}: expected a sequence answer`);
    }

    if (
      item.answerKey.tileIds.length !== item.payload.interaction.sequenceLength ||
      item.answerKey.tileIds.join('|') !== item.payload.interaction.stimulusTileIds.join('|')
    ) {
      throw new Error(`${generator}/${seed}: span stimulus/answer mismatch`);
    }
  } else {
    if (item.payload.interaction.kind !== 'nback') {
      throw new Error(`${generator}/${seed}: expected an N-back interaction`);
    }

    if (item.answerKey.kind !== 'nback') {
      throw new Error(`${generator}/${seed}: expected an N-back answer`);
    }

    const responses = item.answerKey.responses;

    if (responses.length !== item.payload.interaction.trials.length) {
      throw new Error(`${generator}/${seed}: response count mismatch`);
    }

    if (responses.every((response) => response === responses[0])) {
      throw new Error(`${generator}/${seed}: N-back needs matches and non-matches`);
    }
  }

  const solved = solveGwmAnswer(item.payload, {
    spec: item.spec,
    analysis: item.analysis,
  });

  if (solved.kind !== item.answerKey.kind) {
    throw new Error(`${generator}/${seed}: solver answer kind mismatch`);
  }
}

describe('Gwm working-memory generators', () => {
  it('generates deterministic valid span and N-back items', () => {
    const span = generate('gwm.span', 'smoke');
    const nback = generate('gwm.nback', 'smoke');

    expect(generate('gwm.span', 'smoke')).toEqual(span);
    expect(generate('gwm.nback', 'smoke')).toEqual(nback);
    assertValid('gwm.span', 'smoke', span);
    assertValid('gwm.nback', 'smoke', nback);
  });

  it('keeps ten thousand span seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `span-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate('gwm.span', seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid('gwm.span', seed, item);
    }

    expect(slowestMs).toBeLessThan(25);
  }, 180_000);

  it('keeps ten thousand N-back seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `nback-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate('gwm.nback', seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid('gwm.nback', seed, item);
    }

    expect(slowestMs).toBeLessThan(25);
  }, 180_000);

  it('covers span grids and every N-back level', () => {
    const gridShapes = new Set<string>();
    const levels = new Set<number>();

    for (let index = 0; index < 200; index += 1) {
      const span = generate('gwm.span', `span-coverage-${index}`);
      const spanAnalysis = GwmAnalysisSchema.parse(span.analysis);

      if (span.payload.interaction.kind === 'sequence') {
        gridShapes.add(
          `${span.payload.interaction.grid.columns}x${span.payload.interaction.grid.rows}`,
        );
      }

      void spanAnalysis;

      const nback = generate('gwm.nback', `nback-coverage-${index}`);
      const nbackAnalysis = GwmAnalysisSchema.parse(nback.analysis);

      if (nbackAnalysis.mode === 'nback') {
        levels.add(nbackAnalysis.n);
      }
    }

    expect(gridShapes.size).toBeGreaterThanOrEqual(3);
    expect(levels).toEqual(new Set([1, 2, 3]));
  });

  it('builds a valid Gwm bank', () => {
    const bank = buildGwmBank();

    expect(bank).toHaveLength(GWM_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(new Set(bank.map((entry) => entry.generator))).toEqual(
      new Set(['gwm.span', 'gwm.nback']),
    );
  });

  it('keeps the client payload strict', () => {
    const item = generate('gwm.span', 'strict');
    const leaked = {
      ...item.payload,
      answerKey: item.answerKey,
    };

    expect(ClientPuzzleItemSchema.safeParse(leaked).success).toBe(false);
  });
});
