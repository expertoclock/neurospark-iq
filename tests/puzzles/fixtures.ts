import {
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  type ClientPuzzleItem,
  type GeneratedPuzzleItem,
  type ItemSpec,
  type Option,
  type PuzzleSolver,
} from '@/lib/puzzles/core/contracts';
import { SceneSchema, type Scene, type SceneNode } from '@/lib/puzzles/core/scene';
import { BankEntrySchema, type BankEntry } from '@/lib/puzzles/core/bank';

export function makePromptScene(): Scene {
  return SceneSchema.parse({
    viewBox: { width: 100, height: 100 },
    background: { color: 'paper', pattern: 'solid' },
    description: 'A prompt board with a frame and a center dot.',
    nodes: [
      {
        type: 'rect',
        x: 4,
        y: 4,
        width: 92,
        height: 92,
        rx: 8,
        fill: { color: 'paper', pattern: 'outline' },
        stroke: { color: 'ink', width: 1.5 },
      },
      {
        type: 'circle',
        cx: 50,
        cy: 50,
        r: 4,
        fill: { color: 'violet', pattern: 'solid' },
      },
    ],
  });
}

export function makeCircleScene(
  radius: number,
  color: 'violet' | 'cyan' | 'coral' = 'violet',
): Scene {
  return SceneSchema.parse({
    viewBox: { width: 100, height: 100 },
    description: `A ${radius} unit ${color} circle.`,
    nodes: [
      {
        type: 'circle',
        cx: 50,
        cy: 50,
        r: radius,
        fill: { color, pattern: 'solid' },
        stroke: { color: 'ink', width: 1 },
      },
    ],
  });
}

export function makeChoiceOptions(): Option[] {
  return [
    { id: 'option-a', scene: makeCircleScene(20) },
    { id: 'option-b', scene: makeCircleScene(30, 'cyan') },
    { id: 'option-c', scene: makeCircleScene(40, 'coral') },
  ];
}

export function makeChoicePayload(): ClientPuzzleItem {
  return ClientPuzzleItemSchema.parse({
    id: 'item-choice-1',
    domain: 'Gf',
    generator: 'gf.matrix',
    instructions: 'matrix.find-missing',
    scene: makePromptScene(),
    interaction: {
      kind: 'choice',
      options: makeChoiceOptions(),
    },
  });
}

export function makeSpeedPayload(): ClientPuzzleItem {
  return ClientPuzzleItemSchema.parse({
    id: 'item-speed-1',
    domain: 'Gs',
    generator: 'gs.match',
    instructions: 'speed.find-match',
    scene: makePromptScene(),
    interaction: {
      kind: 'speed',
      options: makeChoiceOptions(),
    },
    timeLimitMs: 30_000,
  });
}

export function makeSequencePayload(): ClientPuzzleItem {
  return ClientPuzzleItemSchema.parse({
    id: 'item-sequence-1',
    domain: 'Gwm',
    generator: 'gwm.span',
    instructions: 'span.recall',
    scene: makePromptScene(),
    interaction: {
      kind: 'sequence',
      grid: { columns: 3, rows: 3 },
      tiles: Array.from({ length: 9 }, (_, index) => ({
        id: `tile-${index + 1}`,
        row: Math.floor(index / 3),
        column: index % 3,
      })),
      sequenceLength: 4,
      presentationMs: 600,
      gapMs: 300,
      stimulusTileIds: ['tile-1', 'tile-5', 'tile-9', 'tile-3'],
    },
  });
}

export function makeNbackPayload(): ClientPuzzleItem {
  return ClientPuzzleItemSchema.parse({
    id: 'item-nback-1',
    domain: 'Gwm',
    generator: 'gwm.nback',
    instructions: 'nback.respond',
    scene: makePromptScene(),
    interaction: {
      kind: 'nback',
      n: 2,
      trials: [
        { id: 'trial-1', scene: makeCircleScene(20) },
        { id: 'trial-2', scene: makeCircleScene(30, 'cyan') },
        { id: 'trial-3', scene: makeCircleScene(20) },
      ],
    },
  });
}

export function makeSpec(overrides: Partial<ItemSpec> = {}): ItemSpec {
  return ItemSpecSchema.parse({
    id: 'item-choice-1',
    domain: 'Gf',
    generator: 'gf.matrix',
    generatorVersion: 1,
    seed: 'seed-1',
    params: {},
    ...overrides,
  });
}

export function makeGenerated(overrides: Partial<GeneratedPuzzleItem> = {}): GeneratedPuzzleItem {
  return GeneratedPuzzleItemSchema.parse({
    spec: makeSpec(),
    payload: makeChoicePayload(),
    answerKey: { kind: 'choice', optionId: 'option-b' },
    solutionTrace: {
      steps: [
        {
          code: 'constant-shape',
          label: 'Shape constant',
          detail: 'The circle shape is constant in every cell.',
        },
      ],
      ruleLabels: ['constant-shape'],
    },
    complexity: 0.35,
    expectedSeconds: 20,
    ...overrides,
  });
}

export function makeSequenceGenerated(): GeneratedPuzzleItem {
  return GeneratedPuzzleItemSchema.parse({
    spec: makeSpec({
      id: 'item-sequence-1',
      domain: 'Gwm',
      generator: 'gwm.span',
      seed: 'seed-sequence',
    }),
    payload: makeSequencePayload(),
    answerKey: { kind: 'sequence', tileIds: ['tile-1', 'tile-5', 'tile-9', 'tile-3'] },
    solutionTrace: {
      steps: [
        {
          code: 'span-recall',
          label: 'Recall the glowing path',
          detail: 'Replay the four tiles in the order they were shown.',
        },
      ],
      ruleLabels: ['span-recall'],
    },
    complexity: 0.4,
    expectedSeconds: 25,
  });
}

export function makeNbackGenerated(): GeneratedPuzzleItem {
  return GeneratedPuzzleItemSchema.parse({
    spec: makeSpec({
      id: 'item-nback-1',
      domain: 'Gwm',
      generator: 'gwm.nback',
      seed: 'seed-nback',
    }),
    payload: makeNbackPayload(),
    answerKey: { kind: 'nback', responses: [false, true, true] },
    solutionTrace: {
      steps: [
        {
          code: 'nback-compare',
          label: 'Compare with two trials back',
          detail: 'Respond true only when the current symbol matches the one two trials earlier.',
        },
      ],
      ruleLabels: ['nback-compare'],
    },
    complexity: 0.5,
    expectedSeconds: 30,
  });
}

function hasCircleRadius(nodes: readonly SceneNode[], radius: number): boolean {
  return nodes.some((node) => {
    if (node.type === 'circle') {
      return node.r === radius;
    }

    if (node.type === 'group') {
      return hasCircleRadius(node.nodes, radius);
    }

    return false;
  });
}

export const radiusSolver: PuzzleSolver = {
  solve(payload) {
    if (payload.interaction.kind !== 'choice' && payload.interaction.kind !== 'speed') {
      throw new Error('Radius solver only handles choice/speed items.');
    }

    const correct = payload.interaction.options.find((option) =>
      hasCircleRadius(option.scene.nodes, 30),
    );

    if (!correct) {
      throw new Error('No radius-30 option found.');
    }

    return { kind: 'choice', optionId: correct.id };
  },
};

export const wrongRadiusSolver: PuzzleSolver = {
  solve() {
    return { kind: 'choice', optionId: 'option-a' };
  },
};

export function makeBankEntry(overrides: Partial<BankEntry> = {}): BankEntry {
  return BankEntrySchema.parse({
    ...makeSpec(),
    difficulty: 0.2,
    discrimination: 1.2,
    complexity: 0.4,
    expectedSeconds: 25,
    ...overrides,
  });
}
