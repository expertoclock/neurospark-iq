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
  createChiralPolygon,
  mirrorPoints,
  polygonFingerprint,
  rotatePoints,
  rotationAngles,
} from './geometry';
import { renderGvOption, renderGvTarget } from './render';
import { GvAnalysisSchema, GvParamsSchema, type GvMode, type GvPoint } from './schema';

export const GV_GENERATOR_VERSION = 1;

type GvGeneratorId = 'gv.rotation' | 'gv.mirror';

export function createGvSpec(
  seed: string,
  generator: GvGeneratorId,
  mode?: GvMode,
  id = `${generator}-${seed}`,
): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gv',
    generator,
    generatorVersion: GV_GENERATOR_VERSION,
    seed,
    params: mode ? { mode } : {},
  });
}

function instructionForMode(
  mode: GvMode,
): 'rotation.find-match' | 'silhouette.find-match' | 'mirror.find-match' {
  switch (mode) {
    case 'rotation':
      return 'rotation.find-match';
    case 'silhouette':
      return 'silhouette.find-match';
    case 'mirror':
      return 'mirror.find-match';
  }
}

function transformedOptions(
  target: readonly GvPoint[],
  mode: GvMode,
  rng: ReturnType<typeof createRng>,
): { correct: GvPoint[]; distractors: GvPoint[][]; correctAngle: number } {
  const angles = rotationAngles();
  const correctAngle = rng.pick(angles);
  const distractorAngles = rng.shuffle([0, ...angles]).slice(0, 5);

  if (mode === 'mirror') {
    return {
      correct: rotatePoints(mirrorPoints(target), correctAngle),
      distractors: distractorAngles.map((angle) => rotatePoints(target, angle)),
      correctAngle,
    };
  }

  const mirrored = mirrorPoints(target);

  return {
    correct: rotatePoints(target, correctAngle),
    distractors: distractorAngles.map((angle) => rotatePoints(mirrored, angle)),
    correctAngle,
  };
}

export function generateGvItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (
    inputSpec.domain !== 'Gv' ||
    (inputSpec.generator !== 'gv.rotation' && inputSpec.generator !== 'gv.mirror')
  ) {
    throw new Error('Gv generator received a non-Gv item spec.');
  }

  const params = GvParamsSchema.parse(inputSpec.params);
  const rng = createRng(`${inputSpec.seed}:${inputSpec.generator}:${inputSpec.generatorVersion}`);
  let mode: GvMode;

  if (inputSpec.generator === 'gv.mirror') {
    if (params.mode && params.mode !== 'mirror') {
      throw new Error('gv.mirror only supports mirror mode.');
    }

    mode = 'mirror';
  } else {
    mode = params.mode ?? (rng.bool(0.7) ? 'rotation' : 'silhouette');

    if (mode === 'mirror') {
      throw new Error('gv.rotation cannot use mirror mode; use gv.mirror.');
    }
  }

  const target = createChiralPolygon(rng);
  const { correct, distractors, correctAngle } = transformedOptions(target, mode, rng);
  const fingerprints = new Set([polygonFingerprint(correct)]);

  for (const points of distractors) {
    fingerprints.add(polygonFingerprint(points));
  }

  if (fingerprints.size !== 6) {
    throw new Error('Gv generator produced duplicate option geometry.');
  }

  const optionModels = rng.shuffle([correct, ...distractors]);
  const options = optionModels.map((points, index) => ({
    id: `option-${index + 1}`,
    points,
    scene: renderGvOption(points),
  }));
  const correctOption = options.find(
    (option) => polygonFingerprint(option.points) === polygonFingerprint(correct),
  );

  if (!correctOption) {
    throw new Error('Gv generator lost the correct option during shuffle.');
  }

  const angle = correctAngle;
  const spec = ItemSpecSchema.parse({
    ...inputSpec,
    params: {
      ...inputSpec.params,
      mode,
      angle,
      vertexCount: target.length,
    },
  });
  const payload = ClientPuzzleItemSchema.parse({
    id: spec.id,
    domain: 'Gv',
    generator: inputSpec.generator,
    instructions: instructionForMode(mode),
    scene: renderGvTarget(target, mode),
    interaction: {
      kind: 'choice',
      options: options.map((option) => ({
        id: option.id,
        scene: option.scene,
      })),
    },
  });
  const analysis = GvAnalysisSchema.parse({
    mode,
    target,
    options: options.map((option) => ({
      id: option.id,
      points: option.points,
    })),
  });
  const complexity = clamp(
    0.24 +
      (target.length - 6) * 0.05 +
      (mode === 'mirror' ? 0.14 : 0) +
      (mode === 'silhouette' ? 0.06 : 0),
    0,
    1,
  );

  return GeneratedPuzzleItemSchema.parse({
    spec,
    payload,
    answerKey: {
      kind: 'choice',
      optionId: correctOption.id,
    },
    solutionTrace: {
      steps: [
        {
          code: mode === 'mirror' ? 'reflect-target' : 'rotate-target',
          label: mode === 'mirror' ? 'Reflect the target' : 'Rotate the target',
          detail:
            mode === 'mirror'
              ? 'Reflect the target across its vertical axis; do not merely rotate it.'
              : 'Track the polygon vertices around the center and ignore mirrored options.',
        },
      ],
      ruleLabels: [mode],
    },
    complexity,
    expectedSeconds: mode === 'mirror' ? 30 : 26,
    analysis,
  });
}

export const gvRotationGenerator: PuzzleGenerator = {
  id: 'gv.rotation',
  version: GV_GENERATOR_VERSION,
  domain: 'Gv',
  generate: generateGvItem,
};

export const gvMirrorGenerator: PuzzleGenerator = {
  id: 'gv.mirror',
  version: GV_GENERATOR_VERSION,
  domain: 'Gv',
  generate: generateGvItem,
};
