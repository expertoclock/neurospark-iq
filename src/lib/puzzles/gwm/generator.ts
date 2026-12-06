import {
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  type GeneratedPuzzleItem,
  type ItemSpec,
  type PuzzleGenerator,
} from '@/lib/puzzles/core/contracts';
import { createRng } from '@/lib/puzzles/core/rng';

import { renderNbackPrompt, renderNbackTrial, renderSpanPrompt } from './render';
import {
  GWM_GENERATOR_VERSION,
  createNbackSymbols,
  createSpanGrid,
  createSpanSequence,
  nbackComplexity,
  nbackResponses,
  spanComplexity,
  spanLength,
} from './rules';
import { GwmAnalysisSchema, GwmParamsSchema } from './schema';

export function createGwmSpec(
  seed: string,
  generator: 'gwm.span' | 'gwm.nback',
  id = `${generator}-${seed}`,
): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gwm',
    generator,
    generatorVersion: GWM_GENERATOR_VERSION,
    seed,
    params: {},
  });
}

export function generateGwmItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (
    inputSpec.domain !== 'Gwm' ||
    (inputSpec.generator !== 'gwm.span' && inputSpec.generator !== 'gwm.nback')
  ) {
    throw new Error('Gwm generator received a non-Gwm spec.');
  }

  const params = GwmParamsSchema.parse(inputSpec.params);
  const rng = createRng(`${inputSpec.seed}:${inputSpec.generator}:${inputSpec.generatorVersion}`);

  if (inputSpec.generator === 'gwm.span') {
    if (params.mode && params.mode !== 'span') {
      throw new Error('gwm.span only supports span mode.');
    }

    const grid = createSpanGrid(rng);
    const length = spanLength(rng, grid);
    const sequence = createSpanSequence(rng, grid.tiles, length);
    const presentationMs = rng.int(550, 1_100);
    const gapMs = rng.int(200, 450);
    const spec = ItemSpecSchema.parse({
      ...inputSpec,
      params: { ...inputSpec.params, mode: 'span' },
    });
    const payload = ClientPuzzleItemSchema.parse({
      id: spec.id,
      domain: 'Gwm',
      generator: 'gwm.span',
      instructions: 'span.recall',
      scene: renderSpanPrompt(grid),
      interaction: {
        kind: 'sequence',
        grid: { columns: grid.columns, rows: grid.rows },
        tiles: grid.tiles,
        sequenceLength: length,
        presentationMs,
        gapMs,
        stimulusTileIds: sequence,
      },
    });
    const analysis = GwmAnalysisSchema.parse({
      mode: 'span',
      sequence,
    });

    return GeneratedPuzzleItemSchema.parse({
      spec,
      payload,
      answerKey: { kind: 'sequence', tileIds: sequence },
      solutionTrace: {
        steps: [
          {
            code: 'span-recall',
            label: 'Replay the glowing path',
            detail:
              'The same tiles are presented in order; tap them back in that exact order without adding extra tiles.',
          },
        ],
        ruleLabels: ['corsi-span'],
      },
      complexity: spanComplexity(length, grid, presentationMs),
      expectedSeconds: 20 + length * 3,
      analysis,
    });
  }

  if (params.mode && params.mode !== 'nback') {
    throw new Error('gwm.nback only supports n-back mode.');
  }

  const n = rng.int(1, 4);
  const trialCount = rng.int(10, 15);
  const symbols = createNbackSymbols(rng, n, trialCount);
  const responses = nbackResponses(symbols, n);
  const trials = symbols.map((symbol, index) => ({
    id: `trial-${index + 1}`,
    scene: renderNbackTrial(symbol),
  }));
  const spec = ItemSpecSchema.parse({
    ...inputSpec,
    params: { ...inputSpec.params, mode: 'nback' },
  });
  const payload = ClientPuzzleItemSchema.parse({
    id: spec.id,
    domain: 'Gwm',
    generator: 'gwm.nback',
    instructions: 'nback.respond',
    scene: renderNbackPrompt(),
    interaction: {
      kind: 'nback',
      n,
      trials,
    },
  });
  const analysis = GwmAnalysisSchema.parse({
    mode: 'nback',
    n,
    symbols,
  });

  return GeneratedPuzzleItemSchema.parse({
    spec,
    payload,
    answerKey: { kind: 'nback', responses },
    solutionTrace: {
      steps: [
        {
          code: 'nback-compare',
          label: `Compare each symbol with ${n} trial(s) back`,
          detail:
            'Respond match only when the current symbol equals the symbol from exactly n trials earlier.',
        },
      ],
      ruleLabels: ['nback'],
    },
    complexity: nbackComplexity(n, trialCount),
    expectedSeconds: 34,
    analysis,
  });
}

export const gwmSpanGenerator: PuzzleGenerator = {
  id: 'gwm.span',
  version: GWM_GENERATOR_VERSION,
  domain: 'Gwm',
  generate: generateGwmItem,
};

export const gwmNbackGenerator: PuzzleGenerator = {
  id: 'gwm.nback',
  version: GWM_GENERATOR_VERSION,
  domain: 'Gwm',
  generate: generateGwmItem,
};
