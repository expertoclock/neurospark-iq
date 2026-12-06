import { canonicalize } from '@/lib/puzzles/core/canonical';
import type { Rng } from '@/lib/puzzles/core/rng';

import {
  GQ_ATTRIBUTE_VALUES,
  GQ_ATTRIBUTES,
  GqGlyphSchema,
  GqVisualRuleSetSchema,
  type GqGlyph,
  type GqNumberRule,
  type GqPattern,
  type GqVisualRuleSet,
} from './schema';

export const GQ_GENERATOR_VERSION = 1;

export function patternValue(pattern: GqPattern, index: number): string | number {
  if (pattern.kind === 'constant') {
    return pattern.value;
  }

  const value = pattern.values[index % pattern.values.length];

  if (value === undefined) {
    throw new Error('Gq pattern produced an undefined value.');
  }

  return value;
}

function patternFor(rules: readonly GqPattern[], attribute: GqPattern['attribute']): GqPattern {
  const pattern = rules.find((rule) => rule.attribute === attribute);

  if (!pattern) {
    throw new Error(`Missing Gq pattern for ${attribute}.`);
  }

  return pattern;
}

export function glyphAt(rules: readonly GqPattern[], index: number): GqGlyph {
  return GqGlyphSchema.parse({
    shape: patternValue(patternFor(rules, 'shape'), index),
    count: patternValue(patternFor(rules, 'count'), index),
    rotation: patternValue(patternFor(rules, 'rotation'), index),
    fill: patternValue(patternFor(rules, 'fill'), index),
    size: patternValue(patternFor(rules, 'size'), index),
  });
}

export function buildGlyphSequence(ruleSet: GqVisualRuleSet): GqGlyph[] {
  return Array.from({ length: 5 }, (_, index) => glyphAt(ruleSet.rules, index));
}

export function createVisualRuleSet(rng: Rng): GqVisualRuleSet {
  const varyingCount = rng.int(2, 4);
  const shuffled = rng.shuffle([...GQ_ATTRIBUTES]);
  const varying = new Set(shuffled.slice(0, varyingCount));
  const rules = GQ_ATTRIBUTES.map((attribute) => {
    const values: readonly (string | number)[] = GQ_ATTRIBUTE_VALUES[attribute];

    if (!varying.has(attribute)) {
      return {
        kind: 'constant' as const,
        attribute,
        value: rng.pick(values),
      };
    }

    const cycleLength = rng.int(2, Math.min(4, values.length) + 1);
    const cycle = rng.shuffle(values).slice(0, cycleLength);

    return {
      kind: 'cycle' as const,
      attribute,
      values: cycle,
    };
  });

  return GqVisualRuleSetSchema.parse({
    rules,
    missingIndex: 4,
  });
}

export function buildNumberSequence(rule: GqNumberRule): number[] {
  if (rule.kind === 'arithmetic') {
    return Array.from({ length: 5 }, (_, index) => rule.start + rule.step * index);
  }

  const values = [rule.start];

  for (let index = 1; index < 5; index += 1) {
    const previous = values[index - 1];

    if (previous === undefined) {
      throw new Error('Number sequence lost a value.');
    }

    values.push(previous + (index % 2 === 1 ? rule.firstStep : rule.secondStep));
  }

  return values;
}

export function createNumberRule(rng: Rng): GqNumberRule {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (rng.bool(0.55)) {
      const rule: GqNumberRule = {
        kind: 'arithmetic',
        start: rng.int(2, 14),
        step: rng.int(2, 7),
      };
      const values = buildNumberSequence(rule);

      if (values.every((value) => value >= 1 && value <= 60)) {
        return rule;
      }
    } else {
      const firstStep = rng.int(2, 7);
      const secondStep = rng.int(2, 7);

      if (firstStep === secondStep) {
        continue;
      }

      const rule: GqNumberRule = {
        kind: 'alternating',
        start: rng.int(2, 14),
        firstStep,
        secondStep,
      };
      const values = buildNumberSequence(rule);

      if (values.every((value) => value >= 1 && value <= 60)) {
        return rule;
      }
    }
  }

  throw new Error('Unable to generate a bounded number sequence.');
}

export function glyphKey(glyph: GqGlyph): string {
  return canonicalize(glyph);
}

export function buildVisualDistractors(correct: GqGlyph, rng: Rng, count = 3): GqGlyph[] {
  const used = new Set([glyphKey(correct)]);
  const result: GqGlyph[] = [];

  for (const attribute of rng.shuffle([...GQ_ATTRIBUTES])) {
    const current = correct[attribute];
    const values: readonly (string | number)[] = GQ_ATTRIBUTE_VALUES[attribute];
    const alternatives = rng.shuffle(values.filter((value) => value !== current));

    for (const alternative of alternatives) {
      const candidate = GqGlyphSchema.parse({
        ...correct,
        [attribute]: alternative,
      });
      const key = glyphKey(candidate);

      if (!used.has(key)) {
        used.add(key);
        result.push(candidate);
      }

      if (result.length === count) {
        return result;
      }
    }
  }

  throw new Error('Unable to build enough Gq visual distractors.');
}

export function buildNumberDistractors(
  correct: number,
  rule: GqNumberRule,
  rng: Rng,
  count = 3,
): number[] {
  const step = rule.kind === 'arithmetic' ? rule.step : Math.max(rule.firstStep, rule.secondStep);
  const candidates = rng.shuffle([
    correct - 1,
    correct + 1,
    correct - 2,
    correct + 2,
    correct - step,
    correct + step,
    correct + step + 1,
  ]);
  const result: number[] = [];
  const used = new Set([correct]);

  for (const candidate of candidates) {
    if (candidate >= 1 && candidate <= 60 && !used.has(candidate)) {
      used.add(candidate);
      result.push(candidate);
    }

    if (result.length === count) {
      break;
    }
  }

  if (result.length !== count) {
    throw new Error('Unable to build enough Gq number distractors.');
  }

  return result;
}
