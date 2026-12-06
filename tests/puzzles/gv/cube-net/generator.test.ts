import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { sceneFingerprint } from '@/lib/puzzles/core/canonical';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

import { buildCubeNetBank, CUBE_NET_BANK_SIZE } from '@/lib/puzzles/gv/cube-net/bank';
import { foldNet } from '@/lib/puzzles/gv/cube-net/fold';
import { createCubeNetSpec, generateCubeNetItem } from '@/lib/puzzles/gv/cube-net/generator';
import { CubeNetAnalysisSchema, type NetCell } from '@/lib/puzzles/gv/cube-net/schema';
import { gvCubeNetSolver, matchingCubeNetOptionIds } from '@/lib/puzzles/gv/cube-net/solver';

function generate(seed: string) {
  return generateCubeNetItem(createCubeNetSpec(seed, `cube-net-${seed}`));
}

function assertValid(seed: string, item: ReturnType<typeof generate>): void {
  const validation = validateGeneratedItem(item, gvCubeNetSolver);

  if (!validation.ok) {
    throw new Error(`seed ${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== 'gv.cube-net' || item.payload.interaction.kind !== 'choice') {
    throw new Error(`seed ${seed}: wrong payload shape`);
  }

  const interaction = item.payload.interaction;

  if (interaction.options.length !== 6) {
    throw new Error(`seed ${seed}: expected six options`);
  }

  if (new Set(interaction.options.map((option) => sceneFingerprint(option.scene))).size !== 6) {
    throw new Error(`seed ${seed}: duplicate option scenes`);
  }

  const answerKey = item.answerKey;

  if (answerKey.kind !== 'choice') {
    throw new Error(`seed ${seed}: expected a choice answer`);
  }

  if (!interaction.options.some((option) => option.id === answerKey.optionId)) {
    throw new Error(`seed ${seed}: answer is not an option`);
  }

  if (clientPayloadSafetyErrors(item.payload).length > 0) {
    throw new Error(`seed ${seed}: client payload leaks answer material`);
  }

  const analysis = CubeNetAnalysisSchema.parse(item.analysis);

  if (analysis.net.length !== 6) {
    throw new Error(`seed ${seed}: net must have six cells`);
  }

  if (new Set(analysis.net.map((cell) => `${cell.column},${cell.row}`)).size !== 6) {
    throw new Error(`seed ${seed}: duplicate net cells`);
  }

  if (!foldNet(analysis.net)) {
    throw new Error(`seed ${seed}: net does not fold`);
  }

  const matches = matchingCubeNetOptionIds(item.payload, {
    spec: item.spec,
    analysis: item.analysis,
  });

  if (matches.length !== 1) {
    throw new Error(`seed ${seed}: ${matches.length} options match the fold`);
  }

  if (item.payload.instructions !== 'cube.net-match') {
    throw new Error(`seed ${seed}: wrong instruction`);
  }

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`seed ${seed}: payload exceeds 30 KB`);
  }

  for (const option of analysis.options) {
    if (new Set(option.visibleFaces.map((face) => face.face)).size !== 3) {
      throw new Error(`seed ${seed}: duplicate visible face`);
    }
  }
}

describe('Gv cube-net generator', () => {
  it('folds a known cross net into six distinct faces', () => {
    const cells: NetCell[] = [
      { column: 1, row: 0, symbolId: 'arrow' },
      { column: 0, row: 1, symbolId: 'corner' },
      { column: 1, row: 1, symbolId: 'tee' },
      { column: 2, row: 1, symbolId: 'bolt' },
      { column: 3, row: 1, symbolId: 'flag' },
      { column: 1, row: 2, symbolId: 'step' },
    ];

    const folded = foldNet(cells);

    expect(folded).not.toBeNull();
    expect(Object.keys(folded?.faces ?? {})).toHaveLength(6);
    expect(new Set(Object.values(folded?.faces ?? {}).map((face) => face.symbolId)).size).toBe(6);
  });

  it('generates a deterministic, valid cube net item', () => {
    const first = generate('smoke');
    const second = generate('smoke');

    expect(second).toEqual(first);
    expect(first.payload.scene.description.length).toBeLessThanOrEqual(500);
    assertValid('smoke', first);
  });

  it('keeps ten thousand cube-net seeds solvable', () => {
    let slowestMs = 0;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `cube-net-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate(seed);
      slowestMs = Math.max(slowestMs, performance.now() - startedAt);
      assertValid(seed, item);
    }

    expect(slowestMs).toBeLessThan(40);
  }, 240_000);

  it('covers all six symbols and varied net shapes', () => {
    const symbols = new Set<string>();
    const shapes = new Set<string>();

    for (let index = 0; index < 300; index += 1) {
      const item = generate(`cube-net-coverage-${index}`);
      const analysis = CubeNetAnalysisSchema.parse(item.analysis);

      for (const cell of analysis.net) {
        symbols.add(cell.symbolId);
      }

      shapes.add(
        analysis.net
          .map((cell) => `${cell.column},${cell.row}`)
          .sort()
          .join('|'),
      );
    }

    expect(symbols.size).toBe(6);
    expect(shapes.size).toBeGreaterThanOrEqual(6);
  });

  it('builds a valid cube-net bank', () => {
    const bank = buildCubeNetBank();

    expect(bank).toHaveLength(CUBE_NET_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(bank.every((entry) => entry.generator === 'gv.cube-net')).toBe(true);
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
