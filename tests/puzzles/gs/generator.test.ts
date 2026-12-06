import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { sceneFingerprint } from '@/lib/puzzles/core/canonical';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

import { buildGsBank, GS_BANK_SIZE } from '@/lib/puzzles/gs/bank';
import { createGsSpec, generateGsItem } from '@/lib/puzzles/gs/generator';
import { GS_BASES, GsAnalysisSchema } from '@/lib/puzzles/gs/schema';
import { gsSolver, matchingGsOptionIds } from '@/lib/puzzles/gs/solver';

function generate(seed: string) {
  return generateGsItem(createGsSpec(seed, `gs-${seed}`));
}

function assertValid(seed: string, item: ReturnType<typeof generate>): void {
  const validation = validateGeneratedItem(item, gsSolver);

  if (!validation.ok) {
    throw new Error(`${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== 'gs.match' || item.payload.interaction.kind !== 'speed') {
    throw new Error(`${seed}: wrong payload shape`);
  }

  const interaction = item.payload.interaction;

  if (interaction.options.length !== 6) {
    throw new Error(`${seed}: expected six options`);
  }

  if (new Set(interaction.options.map((option) => sceneFingerprint(option.scene))).size !== 6) {
    throw new Error(`${seed}: duplicate option scenes`);
  }

  const answerKey = item.answerKey;

  if (answerKey.kind !== 'choice') {
    throw new Error(`${seed}: expected a choice answer`);
  }

  if (!interaction.options.some((option) => option.id === answerKey.optionId)) {
    throw new Error(`${seed}: answer is not an option`);
  }

  if (clientPayloadSafetyErrors(item.payload).length > 0) {
    throw new Error(`${seed}: client payload leaks answer material`);
  }

  if (
    item.payload.timeLimitMs === undefined ||
    item.payload.timeLimitMs < 10_000 ||
    item.payload.timeLimitMs > 20_000
  ) {
    throw new Error(`${seed}: unexpected time limit`);
  }

  const analysis = GsAnalysisSchema.parse(item.analysis);

  if (
    matchingGsOptionIds(item.payload, { spec: item.spec, analysis: item.analysis }).length !== 1
  ) {
    throw new Error(`${seed}: not exactly one matching target`);
  }

  if (
    analysis.options.filter(
      (option) => JSON.stringify(option.glyph) === JSON.stringify(analysis.target),
    ).length !== 1
  ) {
    throw new Error(`${seed}: target appears incorrectly in options`);
  }

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`${seed}: payload exceeds 30 KB`);
  }
}

describe('Gs speed-match generator', () => {
  it('generates deterministic valid items', () => {
    const first = generate('smoke');
    const second = generate('smoke');

    expect(second).toEqual(first);
    assertValid('smoke', first);
  });

  it('keeps ten thousand speed seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `property-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate(seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid(seed, item);
    }

    expect(slowestMs).toBeLessThan(25);
  }, 180_000);

  it('covers every base glyph, mirror state, and rotation', () => {
    const bases = new Set<string>();
    const mirrors = new Set<boolean>();
    const rotations = new Set<number>();

    for (let index = 0; index < 300; index += 1) {
      const item = generate(`coverage-${index}`);
      const analysis = GsAnalysisSchema.parse(item.analysis);
      bases.add(analysis.target.base);
      mirrors.add(analysis.target.mirrored);
      rotations.add(analysis.target.rotation);
    }

    expect(bases).toEqual(new Set(GS_BASES));
    expect(mirrors).toEqual(new Set([false, true]));
    expect(rotations).toEqual(new Set([0, 90, 180, 270]));
  });

  it('builds a valid Gs bank', () => {
    const bank = buildGsBank();

    expect(bank).toHaveLength(GS_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(bank.every((entry) => entry.generator === 'gs.match')).toBe(true);
    expect(bank.every((entry) => entry.domain === 'Gs')).toBe(true);
  });

  it('keeps the client payload strict', () => {
    const item = generate('strict');
    const leaked = {
      ...item.payload,
      answerKey: item.answerKey,
    };

    expect(ClientPuzzleItemSchema.safeParse(leaked).success).toBe(false);
  });
});
