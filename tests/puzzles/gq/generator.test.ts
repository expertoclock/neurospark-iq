import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { sceneFingerprint } from '@/lib/puzzles/core/canonical';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

import { buildGqBank, GQ_BANK_SIZE } from '@/lib/puzzles/gq/bank';
import { createGqSpec, generateGqItem } from '@/lib/puzzles/gq/generator';
import { GqAnalysisSchema } from '@/lib/puzzles/gq/schema';
import { gqSolver, matchingGqOptionIds } from '@/lib/puzzles/gq/solver';

function generate(seed: string) {
  return generateGqItem(createGqSpec(seed, undefined, `gq-${seed}`));
}

function assertValid(seed: string, item: ReturnType<typeof generate>): void {
  const validation = validateGeneratedItem(item, gqSolver);

  if (!validation.ok) {
    throw new Error(`${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== 'gq.sequence' || item.payload.interaction.kind !== 'choice') {
    throw new Error(`${seed}: wrong payload shape`);
  }

  const interaction = item.payload.interaction;

  if (interaction.options.length !== 4) {
    throw new Error(`${seed}: expected four options`);
  }

  if (new Set(interaction.options.map((option) => sceneFingerprint(option.scene))).size !== 4) {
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

  const analysis = GqAnalysisSchema.parse(item.analysis);
  const matches = matchingGqOptionIds(item.payload, {
    spec: item.spec,
    analysis: item.analysis,
  });

  if (matches.length !== 1) {
    throw new Error(`${seed}: ${matches.length} options match`);
  }

  if (item.payload.instructions !== 'sequence.find-next') {
    throw new Error(`${seed}: wrong instruction`);
  }

  if (analysis.visible.length !== 4) {
    throw new Error(`${seed}: expected four visible sequence items`);
  }

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`${seed}: payload exceeds 30 KB`);
  }
}

describe('Gq sequence generator', () => {
  it('generates deterministic valid items', () => {
    const first = generate('smoke');
    const second = generate('smoke');

    expect(second).toEqual(first);
    assertValid('smoke', first);
  });

  it('keeps ten thousand sequence seeds solvable', () => {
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

  it('covers visual and number modes, plus every visual shape and fill', () => {
    const modes = new Set<string>();
    const shapes = new Set<string>();
    const fills = new Set<string>();
    let maxNumber = 0;

    for (let index = 0; index < 300; index += 1) {
      const item = generate(`coverage-${index}`);
      const analysis = GqAnalysisSchema.parse(item.analysis);
      modes.add(analysis.mode);

      if (analysis.mode === 'visual') {
        for (const glyph of analysis.visible) {
          shapes.add(glyph.shape);
          fills.add(glyph.fill);
        }
      } else {
        for (const value of analysis.visible) {
          maxNumber = Math.max(maxNumber, value);
        }
      }
    }

    expect(modes).toEqual(new Set(['visual', 'number']));
    expect(shapes.size).toBe(5);
    expect(fills.size).toBe(4);
    expect(maxNumber).toBeGreaterThan(10);
  });

  it('builds a valid Gq bank', () => {
    const bank = buildGqBank();

    expect(bank).toHaveLength(GQ_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(bank.every((entry) => entry.generator === 'gq.sequence')).toBe(true);
    expect(bank.every((entry) => entry.domain === 'Gq')).toBe(true);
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
