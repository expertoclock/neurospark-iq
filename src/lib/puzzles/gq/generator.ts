import {
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  type GeneratedPuzzleItem,
  type ItemSpec,
  type PuzzleGenerator,
} from '@/lib/puzzles/core/contracts';
import { clamp, createRng } from '@/lib/puzzles/core/rng';

import {
  renderGlyphOption,
  renderNumberOption,
  renderNumberSequence,
  renderVisualSequence,
} from './render';
import {
  GQ_GENERATOR_VERSION,
  buildGlyphSequence,
  buildNumberDistractors,
  buildNumberSequence,
  buildVisualDistractors,
  createNumberRule,
  createVisualRuleSet,
} from './rules';
import { GqAnalysisSchema, GqParamsSchema, type GqGlyph, type GqNumberRule } from './schema';

export function createGqSpec(
  seed: string,
  mode?: 'visual' | 'number',
  id = `gq-${seed}`,
): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gq',
    generator: 'gq.sequence',
    generatorVersion: GQ_GENERATOR_VERSION,
    seed,
    params: mode ? { mode } : {},
  });
}

function visualOptions(
  correct: GqGlyph,
  rng: ReturnType<typeof createRng>,
): { glyph: GqGlyph; correct: boolean }[] {
  const distractors = buildVisualDistractors(correct, rng);
  return rng.shuffle([
    { glyph: correct, correct: true },
    ...distractors.map((glyph) => ({ glyph, correct: false })),
  ]);
}

function numberOptions(
  correct: number,
  rule: GqNumberRule,
  rng: ReturnType<typeof createRng>,
): { value: number; correct: boolean }[] {
  const distractors = buildNumberDistractors(correct, rule, rng);
  return rng.shuffle([
    { value: correct, correct: true },
    ...distractors.map((value) => ({ value, correct: false })),
  ]);
}

export function generateGqItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (inputSpec.generator !== 'gq.sequence' || inputSpec.domain !== 'Gq') {
    throw new Error('Gq generator received a non-Gq spec.');
  }

  const params = GqParamsSchema.parse(inputSpec.params);
  const rng = createRng(`${inputSpec.seed}:gq.sequence:${inputSpec.generatorVersion}`);
  const mode = params.mode ?? (rng.bool(0.6) ? 'visual' : 'number');

  if (mode === 'visual') {
    const ruleSet = createVisualRuleSet(rng);
    const glyphs = buildGlyphSequence(ruleSet);
    const correct = glyphs[4];

    if (!correct) {
      throw new Error('Gq visual sequence has no answer glyph.');
    }

    const rawOptions = visualOptions(correct, rng);
    const options = rawOptions.map((entry, index) => ({
      id: `option-${index + 1}`,
      glyph: entry.glyph,
      correct: entry.correct,
      scene: renderGlyphOption(entry.glyph),
    }));
    const correctOption = options.find((option) => option.correct);

    if (!correctOption) {
      throw new Error('Gq visual generator lost the correct option.');
    }

    const spec = ItemSpecSchema.parse({ ...inputSpec, params: { ...inputSpec.params, mode } });
    const payload = ClientPuzzleItemSchema.parse({
      id: spec.id,
      domain: 'Gq',
      generator: 'gq.sequence',
      instructions: 'sequence.find-next',
      scene: renderVisualSequence(glyphs.slice(0, 4)),
      interaction: {
        kind: 'choice',
        options: options.map((option) => ({ id: option.id, scene: option.scene })),
      },
    });
    const analysis = GqAnalysisSchema.parse({
      mode: 'visual',
      rules: ruleSet,
      visible: glyphs.slice(0, 4),
      options: options.map((option) => ({ id: option.id, glyph: option.glyph })),
    });

    return GeneratedPuzzleItemSchema.parse({
      spec,
      payload,
      answerKey: { kind: 'choice', optionId: correctOption.id },
      solutionTrace: {
        steps: [
          {
            code: 'visual-sequence',
            label: 'Continue the visual rhythm',
            detail:
              'Track each attribute separately across the four visible items and continue its cycle into the fifth slot.',
          },
        ],
        ruleLabels: ruleSet.rules.map((rule) => `${rule.attribute}:${rule.kind}`),
      },
      complexity: clamp(
        0.3 + (ruleSet.rules.filter((rule) => rule.kind === 'cycle').length - 2) * 0.1,
        0,
        1,
      ),
      expectedSeconds: 26,
      analysis,
    });
  }

  const rule = createNumberRule(rng);
  const values = buildNumberSequence(rule);
  const correct = values[4];

  if (correct === undefined) {
    throw new Error('Gq number sequence has no answer value.');
  }

  const rawOptions = numberOptions(correct, rule, rng);
  const options = rawOptions.map((entry, index) => ({
    id: `option-${index + 1}`,
    value: entry.value,
    correct: entry.correct,
    scene: renderNumberOption(entry.value),
  }));
  const correctOption = options.find((option) => option.correct);

  if (!correctOption) {
    throw new Error('Gq number generator lost the correct option.');
  }

  const spec = ItemSpecSchema.parse({ ...inputSpec, params: { ...inputSpec.params, mode } });
  const payload = ClientPuzzleItemSchema.parse({
    id: spec.id,
    domain: 'Gq',
    generator: 'gq.sequence',
    instructions: 'sequence.find-next',
    scene: renderNumberSequence(values.slice(0, 4)),
    interaction: {
      kind: 'choice',
      options: options.map((option) => ({ id: option.id, scene: option.scene })),
    },
  });
  const analysis = GqAnalysisSchema.parse({
    mode: 'number',
    rule,
    visible: values.slice(0, 4),
    options: options.map((option) => ({ id: option.id, value: option.value })),
  });

  return GeneratedPuzzleItemSchema.parse({
    spec,
    payload,
    answerKey: { kind: 'choice', optionId: correctOption.id },
    solutionTrace: {
      steps: [
        {
          code: 'number-sequence',
          label: 'Continue the number pattern',
          detail:
            rule.kind === 'arithmetic'
              ? `Add ${rule.step} each time.`
              : `Alternate the two step sizes: ${rule.firstStep} then ${rule.secondStep}.`,
        },
      ],
      ruleLabels: [rule.kind],
    },
    complexity: rule.kind === 'alternating' ? 0.46 : 0.34,
    expectedSeconds: 24,
    analysis,
  });
}

export const gqGenerator: PuzzleGenerator = {
  id: 'gq.sequence',
  version: GQ_GENERATOR_VERSION,
  domain: 'Gq',
  generate: generateGqItem,
};
