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

import { createCubeNet, type FaceFrame, type FoldedNet } from './fold';
import { renderCubeNet, renderCubeOption } from './render';
import {
  CUBE_VISIBLE_FACES,
  CubeNetAnalysisSchema,
  FACE_NORMALS,
  type CubeVisibleFace,
  type FaceNormal,
  type NetCell,
  type SymbolRotation,
} from './schema';

export const CUBE_NET_GENERATOR_VERSION = 1;

export function createCubeNetSpec(seed: string, id = `gv-cube-net-${seed}`): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gv',
    generator: 'gv.cube-net',
    generatorVersion: CUBE_NET_GENERATOR_VERSION,
    seed,
    params: {},
  });
}

function faceSymbols(fold: FoldedNet): Record<FaceNormal, string> {
  return Object.fromEntries(
    FACE_NORMALS.map((face) => [face, fold.faces[face].symbolId]),
  ) as Record<FaceNormal, string>;
}

function visibleState(
  symbols: Record<FaceNormal, string>,
  face: FaceNormal,
  rotation: SymbolRotation = 0,
): CubeVisibleFace {
  return {
    face,
    symbolId: symbols[face] as CubeVisibleFace['symbolId'],
    rotation,
  };
}

function correctVisibleFaces(fold: FoldedNet): CubeVisibleFace[] {
  const symbols = faceSymbols(fold);
  return CUBE_VISIBLE_FACES.map((face) => visibleState(symbols, face));
}

function signature(faces: readonly CubeVisibleFace[]): string {
  return canonicalize([...faces].sort((left, right) => left.face.localeCompare(right.face)));
}

function distractorVisibleStates(
  fold: FoldedNet,
  rng: ReturnType<typeof createRng>,
): CubeVisibleFace[][] {
  const symbols = faceSymbols(fold);
  const visible = [...CUBE_VISIBLE_FACES];
  const hidden = FACE_NORMALS.filter(
    (face) => !visible.includes(face as (typeof CUBE_VISIBLE_FACES)[number]),
  );
  const candidates: CubeVisibleFace[][] = [];
  const used = new Set([signature(correctVisibleFaces(fold))]);

  const addCandidate = (faces: CubeVisibleFace[]): void => {
    const candidateSignature = signature(faces);

    if (!used.has(candidateSignature)) {
      used.add(candidateSignature);
      candidates.push(faces);
    }
  };

  for (let left = 0; left < visible.length; left += 1) {
    for (let right = left + 1; right < visible.length; right += 1) {
      const swapped = { ...symbols };
      const leftFace = visible[left];
      const rightFace = visible[right];

      if (!leftFace || !rightFace) {
        continue;
      }

      swapped[leftFace] = symbols[rightFace] as string;
      swapped[rightFace] = symbols[leftFace] as string;
      addCandidate(visible.map((face) => visibleState(swapped, face)));
    }
  }

  for (const face of visible) {
    addCandidate(
      visible.map((current) => visibleState(symbols, current, current === face ? 90 : 0)),
    );
    addCandidate(
      visible.map((current) => visibleState(symbols, current, current === face ? 180 : 0)),
    );
  }

  for (const visibleFace of visible) {
    for (const hiddenFace of hidden) {
      const swapped = { ...symbols };
      swapped[visibleFace] = symbols[hiddenFace] as string;
      swapped[hiddenFace] = symbols[visibleFace] as string;
      addCandidate(visible.map((face) => visibleState(swapped, face)));
    }
  }

  const shuffled = rng.shuffle(candidates);

  if (shuffled.length < 5) {
    throw new Error('Unable to build enough unique cube-net distractors.');
  }

  return shuffled.slice(0, 5);
}

export function generateCubeNetItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (inputSpec.generator !== 'gv.cube-net' || inputSpec.domain !== 'Gv') {
    throw new Error('Cube-net generator received a non-Gv spec.');
  }

  const rng = createRng(`${inputSpec.seed}:gv.cube-net:${inputSpec.generatorVersion}`);
  const net = createCubeNet(rng);
  const correctFaces = correctVisibleFaces(net.fold);
  const distractors = distractorVisibleStates(net.fold, rng);
  const allOptions = rng.shuffle([
    { visibleFaces: correctFaces, correct: true },
    ...distractors.map((visibleFaces) => ({ visibleFaces, correct: false })),
  ]);
  const options = allOptions.map((entry, index) => ({
    id: `option-${index + 1}`,
    visibleFaces: entry.visibleFaces,
    scene: renderCubeOption(net.fold.faces, entry.visibleFaces),
  }));
  const correctOption = options.find((_, index) => allOptions[index]?.correct);

  if (!correctOption) {
    throw new Error('Cube-net generator lost the correct option.');
  }

  const payload = ClientPuzzleItemSchema.parse({
    id: inputSpec.id,
    domain: 'Gv',
    generator: 'gv.cube-net',
    instructions: 'cube.net-match',
    scene: renderCubeNet(net.cells),
    interaction: {
      kind: 'choice',
      options: options.map((option) => ({
        id: option.id,
        scene: option.scene,
      })),
    },
  });
  const analysis = CubeNetAnalysisSchema.parse({
    net: net.cells,
    options: options.map((option) => ({
      id: option.id,
      visibleFaces: option.visibleFaces,
    })),
  });
  const complexity = clamp(
    0.38 +
      (net.cells.length === 6 ? 0.08 : 0) +
      (new Set(net.cells.map((cell) => `${cell.column},${cell.row}`)).size === 6 ? 0.04 : 0),
    0,
    1,
  );

  return GeneratedPuzzleItemSchema.parse({
    spec: inputSpec,
    payload,
    answerKey: {
      kind: 'choice',
      optionId: correctOption.id,
    },
    solutionTrace: {
      steps: [
        {
          code: 'fold-net',
          label: 'Fold the six-square net',
          detail:
            'Track which symbol lands on each cube face and which edge touches which edge; then compare the three visible faces.',
        },
      ],
      ruleLabels: ['cube-net-fold'],
    },
    complexity,
    expectedSeconds: 38,
    analysis,
  });
}

export const gvCubeNetGenerator: PuzzleGenerator = {
  id: 'gv.cube-net',
  version: CUBE_NET_GENERATOR_VERSION,
  domain: 'Gv',
  generate: generateCubeNetItem,
};

export type CubeNetFaces = Record<FaceNormal, FaceFrame>;
export type CubeNetCells = NetCell[];
