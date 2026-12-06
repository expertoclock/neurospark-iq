import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { sceneFingerprint } from '@/lib/puzzles/core/canonical';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

import { buildGvBank, GV_BANK_SIZE } from '@/lib/puzzles/gv/bank';
import { createGvSpec, generateGvItem } from '@/lib/puzzles/gv/generator';
import { polygonFingerprint } from '@/lib/puzzles/gv/geometry';
import { GvAnalysisSchema, type GvMode } from '@/lib/puzzles/gv/schema';
import { gvSolver, matchingGvOptionIds } from '@/lib/puzzles/gv/solver';

type GvGenerator = 'gv.rotation' | 'gv.mirror';

function generate(generator: GvGenerator, seed: string) {
  return generateGvItem(createGvSpec(seed, generator, undefined, `${generator}-${seed}`));
}

function expectedInstruction(mode: GvMode): string {
  return mode === 'mirror'
    ? 'mirror.find-match'
    : mode === 'silhouette'
      ? 'silhouette.find-match'
      : 'rotation.find-match';
}

function assertValid(
  generator: GvGenerator,
  seed: string,
  item: ReturnType<typeof generate>,
): void {
  const validation = validateGeneratedItem(item, gvSolver);

  if (!validation.ok) {
    throw new Error(`${generator}/${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== generator || item.payload.interaction.kind !== 'choice') {
    throw new Error(`${generator}/${seed}: wrong payload shape`);
  }

  const interaction = item.payload.interaction;

  if (interaction.options.length !== 6) {
    throw new Error(`${generator}/${seed}: expected six options`);
  }

  const fingerprints = new Set(interaction.options.map((option) => sceneFingerprint(option.scene)));

  if (fingerprints.size !== 6) {
    throw new Error(`${generator}/${seed}: duplicate option scenes`);
  }

  const answerKey = item.answerKey;

  if (answerKey.kind !== 'choice') {
    throw new Error(`${generator}/${seed}: expected a choice answer`);
  }

  if (!interaction.options.some((option) => option.id === answerKey.optionId)) {
    throw new Error(`${generator}/${seed}: answer is not an option`);
  }

  if (clientPayloadSafetyErrors(item.payload).length > 0) {
    throw new Error(`${generator}/${seed}: client payload leaks answer material`);
  }

  const analysis = GvAnalysisSchema.parse(item.analysis);
  const expected = expectedInstruction(analysis.mode);
  const matches = matchingGvOptionIds(item.payload, {
    spec: item.spec,
    analysis: item.analysis,
  });

  if (matches.length !== 1) {
    throw new Error(`${generator}/${seed}: ${matches.length} options match`);
  }

  if (item.payload.instructions !== expected) {
    throw new Error(`${generator}/${seed}: wrong instruction for ${analysis.mode}`);
  }

  if (item.spec.params['mode'] !== analysis.mode) {
    throw new Error(`${generator}/${seed}: spec mode does not match analysis`);
  }

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`${generator}/${seed}: payload exceeds 30 KB`);
  }

  if (new Set(analysis.options.map((option) => polygonFingerprint(option.points))).size !== 6) {
    throw new Error(`${generator}/${seed}: duplicate option geometry`);
  }
}

describe('Gv rotation and mirror generators', () => {
  it('generates deterministic valid rotation and mirror items', () => {
    const rotation = generate('gv.rotation', 'smoke');
    const mirror = generate('gv.mirror', 'smoke');

    expect(generate('gv.rotation', 'smoke')).toEqual(rotation);
    expect(generate('gv.mirror', 'smoke')).toEqual(mirror);
    expect(rotation.spec.generator).toBe('gv.rotation');
    expect(mirror.spec.generator).toBe('gv.mirror');

    assertValid('gv.rotation', 'smoke', rotation);
    assertValid('gv.mirror', 'smoke', mirror);
  });

  it('keeps ten thousand rotation seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `gv-rotation-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate('gv.rotation', seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid('gv.rotation', seed, item);
    }

    expect(slowestMs).toBeLessThan(30);
  }, 180_000);

  it('keeps ten thousand mirror seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `gv-mirror-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate('gv.mirror', seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid('gv.mirror', seed, item);
    }

    expect(slowestMs).toBeLessThan(30);
  }, 180_000);

  it('covers rotation, silhouette, and mirror modes', () => {
    const modes = new Set<GvMode>();
    const vertexCounts = new Set<number>();

    for (let index = 0; index < 300; index += 1) {
      const item = generate('gv.rotation', `gv-coverage-${index}`);
      const analysis = GvAnalysisSchema.parse(item.analysis);
      modes.add(analysis.mode);
      vertexCounts.add(analysis.target.length);
    }

    for (let index = 0; index < 50; index += 1) {
      const item = generate('gv.mirror', `gv-mirror-coverage-${index}`);
      const analysis = GvAnalysisSchema.parse(item.analysis);
      modes.add(analysis.mode);
    }

    expect(modes).toEqual(new Set(['rotation', 'silhouette', 'mirror']));
    expect([...vertexCounts].every((count) => count >= 6 && count <= 9)).toBe(true);
  });

  it('builds a valid 240-item Gv bank', () => {
    const bank = buildGvBank();

    expect(bank).toHaveLength(GV_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(bank.every((entry) => entry.domain === 'Gv')).toBe(true);
    expect(new Set(bank.map((entry) => entry.generator))).toEqual(
      new Set(['gv.rotation', 'gv.mirror']),
    );
  });

  it('keeps the client payload strict', () => {
    const item = generate('gv.rotation', 'strict');
    const leaked = {
      ...item.payload,
      answerKey: item.answerKey,
    };

    expect(ClientPuzzleItemSchema.safeParse(leaked).success).toBe(false);
  });
});
