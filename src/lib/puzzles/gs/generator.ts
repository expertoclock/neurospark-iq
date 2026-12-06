import { canonicalize } from '@/lib/puzzles/core/canonical';
import {
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  type GeneratedPuzzleItem,
  type ItemSpec,
  type PuzzleGenerator,
} from '@/lib/puzzles/core/contracts';
import { clamp, createRng } from '@/lib/puzzles/core/rng';

import { allGlyphVariants } from './glyphs';
import { renderGsOption, renderGsTarget } from './render';
import { GsAnalysisSchema, GS_BASES, type GsGlyph } from './schema';

export const GS_GENERATOR_VERSION = 1;

export function createGsSpec(seed: string, id = `gs-${seed}`): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gs',
    generator: 'gs.match',
    generatorVersion: GS_GENERATOR_VERSION,
    seed,
    params: {},
  });
}

function glyphKey(glyph: GsGlyph): string {
  return canonicalize(glyph);
}

export function generateGsItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (inputSpec.generator !== 'gs.match' || inputSpec.domain !== 'Gs') {
    throw new Error('Gs generator received a non-Gs spec.');
  }

  const rng = createRng(`${inputSpec.seed}:gs.match:${inputSpec.generatorVersion}`);
  const base = rng.pick(GS_BASES);
  const target: GsGlyph = {
    base,
    rotation: rng.pick([0, 90, 180, 270]),
    mirrored: rng.bool(),
  };
  const variants = rng.shuffle(
    allGlyphVariants(base).filter((glyph) => glyphKey(glyph) !== glyphKey(target)),
  );
  const distractors = variants.slice(0, 5);

  if (distractors.length !== 5) {
    throw new Error('Gs generator could not build five symbol variants.');
  }

  const allOptions = rng.shuffle([
    { glyph: target, correct: true },
    ...distractors.map((glyph) => ({ glyph, correct: false })),
  ]);
  const options = allOptions.map((entry, index) => ({
    id: `option-${index + 1}`,
    glyph: entry.glyph,
    correct: entry.correct,
    scene: renderGsOption(entry.glyph),
  }));
  const correctOption = options.find((option) => option.correct);

  if (!correctOption) {
    throw new Error('Gs generator lost the correct option.');
  }

  const baseIndex = GS_BASES.indexOf(base);
  const timeLimitMs = 12_000 + baseIndex * 400 + (target.mirrored ? 400 : 0);
  const payload = ClientPuzzleItemSchema.parse({
    id: inputSpec.id,
    domain: 'Gs',
    generator: 'gs.match',
    instructions: 'speed.find-match',
    scene: renderGsTarget(target),
    interaction: {
      kind: 'speed',
      options: options.map((option) => ({
        id: option.id,
        scene: option.scene,
      })),
    },
    timeLimitMs,
  });
  const analysis = GsAnalysisSchema.parse({
    target,
    options: options.map((option) => ({
      id: option.id,
      glyph: option.glyph,
    })),
  });
  const complexity = clamp(0.24 + baseIndex * 0.06 + (target.mirrored ? 0.05 : 0), 0, 1);

  return GeneratedPuzzleItemSchema.parse({
    spec: inputSpec,
    payload,
    answerKey: { kind: 'choice', optionId: correctOption.id },
    solutionTrace: {
      steps: [
        {
          code: 'speed-match',
          label: 'Match the exact symbol',
          detail:
            'Compare base shape, rotation, and mirroring. A near-miss that differs in one of those is not the target.',
        },
      ],
      ruleLabels: ['exact-glyph-match'],
    },
    complexity,
    expectedSeconds: 18,
    analysis,
  });
}

export const gsGenerator: PuzzleGenerator = {
  id: 'gs.match',
  version: GS_GENERATOR_VERSION,
  domain: 'Gs',
  generate: generateGsItem,
};
