import { describe, expect, it } from 'vitest';

import { validateBank } from '@/lib/puzzles/core/bank';
import { sceneFingerprint } from '@/lib/puzzles/core/canonical';
import { ClientPuzzleItemSchema } from '@/lib/puzzles/core/contracts';
import { performance } from 'node:perf_hooks';

import { buildGfBank, GF_BANK_SIZE } from '@/lib/puzzles/gf/bank';
import { createGfSpec, generateGfItem } from '@/lib/puzzles/gf/generator';
import { parseRuleSetFromParams } from '@/lib/puzzles/gf/rules';
import { MatrixAnalysisSchema, MATRIX_FILLS } from '@/lib/puzzles/gf/schema';
import { gfSolver, matchingGfOptionIds } from '@/lib/puzzles/gf/solver';
import { clientPayloadSafetyErrors, validateGeneratedItem } from '@/lib/puzzles/core/validate';

function generate(seed: string) {
  return generateGfItem(createGfSpec(seed, `gf-${seed}`));
}

function assertValid(seed: string, item: ReturnType<typeof generate>): void {
  const validation = validateGeneratedItem(item, gfSolver);

  if (!validation.ok) {
    throw new Error(`seed ${seed}: ${validation.errors.join(' | ')}`);
  }

  if (item.payload.generator !== 'gf.matrix' || item.payload.interaction.kind !== 'choice') {
    throw new Error(`seed ${seed}: wrong payload shape`);
  }

  if (item.payload.interaction.options.length !== 6) {
    throw new Error(`seed ${seed}: expected six options`);
  }

  const fingerprints = new Set(
    item.payload.interaction.options.map((option) => sceneFingerprint(option.scene)),
  );

  if (fingerprints.size !== 6) {
    throw new Error(`seed ${seed}: duplicate option scenes`);
  }

  const answerKey = item.answerKey;

  if (answerKey.kind !== 'choice') {
    throw new Error(`seed ${seed}: expected a choice answer`);
  }

  if (!item.payload.interaction.options.some((option) => option.id === answerKey.optionId)) {
    throw new Error(`seed ${seed}: answer is not an option`);
  }

  if (clientPayloadSafetyErrors(item.payload).length > 0) {
    throw new Error(`seed ${seed}: client payload leaks answer material`);
  }

  const matches = matchingGfOptionIds(item.payload, {
    spec: item.spec,
    analysis: item.analysis,
  });

  if (matches.length !== 1) {
    throw new Error(`seed ${seed}: ${matches.length} options match the rules`);
  }

  const ruleSet = parseRuleSetFromParams(item.spec.params);

  if (!ruleSet || ruleSet.rules.length !== 5) {
    throw new Error(`seed ${seed}: invalid rule set`);
  }

  MatrixAnalysisSchema.parse(item.analysis);

  if (JSON.stringify(item.payload).length >= 30_000) {
    throw new Error(`seed ${seed}: payload exceeds 30 KB`);
  }
}

describe('Gf progressive matrix generator', () => {
  it('generates a deterministic, valid matrix', () => {
    const first = generate('smoke');
    const second = generate('smoke');

    expect(second).toEqual(first);
    expect(first.payload.scene.description.length).toBeLessThanOrEqual(500);
    expect(first.solutionTrace.steps).toHaveLength(5);
    expect(first.complexity).toBeGreaterThanOrEqual(0);
    expect(first.complexity).toBeLessThanOrEqual(1);
    assertValid('smoke', first);
  });

  it('keeps ten thousand seeds solvable with exactly one matching option', () => {
    const total = 10_000;
    let slowestMs = 0;

    for (let index = 0; index < total; index += 1) {
      const seed = `property-${String(index).padStart(5, '0')}`;
      const startedAt = performance.now();
      const item = generate(seed);
      const elapsed = performance.now() - startedAt;
      slowestMs = Math.max(slowestMs, elapsed);

      assertValid(seed, item);
    }

    expect(slowestMs).toBeLessThan(25);
  }, 120_000);

  it('covers every attribute across generated rule sets', () => {
    const attributes = new Set<string>();
    const fills = new Set<string>();
    const shapes = new Set<string>();

    for (let index = 0; index < 200; index += 1) {
      const item = generate(`coverage-${index}`);
      const ruleSet = parseRuleSetFromParams(item.spec.params);

      if (!ruleSet) {
        throw new Error('Coverage item has no rule set.');
      }

      for (const rule of ruleSet.rules) {
        if (rule.kind === 'sequence') {
          attributes.add(rule.attribute);
        }
      }

      const analysis = MatrixAnalysisSchema.parse(item.analysis);

      for (const visible of analysis.visible) {
        fills.add(visible.model.fill);
        shapes.add(visible.model.shape);
      }
    }

    expect(attributes).toEqual(new Set(['shape', 'count', 'rotation', 'fill', 'size']));
    expect(fills).toEqual(new Set(MATRIX_FILLS));
    expect(shapes.size).toBeGreaterThanOrEqual(4);
  });

  it('builds a valid 240-item Gf bank', () => {
    const bank = buildGfBank();

    expect(bank).toHaveLength(GF_BANK_SIZE);
    expect(validateBank(bank)).toEqual([]);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
    expect(bank.every((entry) => entry.domain === 'Gf')).toBe(true);
    expect(bank.every((entry) => entry.generator === 'gf.matrix')).toBe(true);
    expect(bank.every((entry) => entry.difficulty >= -2.5 && entry.difficulty <= 2.5)).toBe(true);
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
