import { z } from 'zod';

import { canonicalize } from './canonical';
import { SceneSchema, type Scene } from './scene';

export const DOMAIN_CODES = ['Gf', 'Gv', 'Gq', 'Gwm', 'Gs'] as const;
export const GENERATOR_IDS = [
  'gf.matrix',
  'gv.rotation',
  'gv.mirror',
  'gv.cube-net',
  'gq.sequence',
  'gwm.span',
  'gwm.nback',
  'gs.match',
] as const;

export const INSTRUCTION_KEYS = [
  'matrix.find-missing',
  'rotation.find-match',
  'mirror.find-match',
  'silhouette.find-match',
  'cube.net-match',
  'sequence.find-next',
  'span.recall',
  'nback.respond',
  'speed.find-match',
] as const;

export const GENERATOR_DOMAINS = {
  'gf.matrix': 'Gf',
  'gv.rotation': 'Gv',
  'gv.mirror': 'Gv',
  'gv.cube-net': 'Gv',
  'gq.sequence': 'Gq',
  'gwm.span': 'Gwm',
  'gwm.nback': 'Gwm',
  'gs.match': 'Gs',
} as const satisfies Record<(typeof GENERATOR_IDS)[number], (typeof DOMAIN_CODES)[number]>;

export type DomainCode = (typeof DOMAIN_CODES)[number];
export type GeneratorId = (typeof GENERATOR_IDS)[number];
export type InstructionKey = (typeof INSTRUCTION_KEYS)[number];

export const DomainCodeSchema = z.enum(DOMAIN_CODES);
export const GeneratorIdSchema = z.enum(GENERATOR_IDS);
export const InstructionKeySchema = z.enum(INSTRUCTION_KEYS);

export const OptionSchema = z.strictObject({
  id: z.string().min(1).max(80),
  scene: SceneSchema,
});

export type Option = z.infer<typeof OptionSchema>;

const choiceAnswerSchema = z.strictObject({
  kind: z.literal('choice'),
  optionId: z.string().min(1).max(80),
});

const sequenceAnswerSchema = z.strictObject({
  kind: z.literal('sequence'),
  tileIds: z.array(z.string().min(1).max(80)).min(1).max(32),
});

const nbackAnswerSchema = z.strictObject({
  kind: z.literal('nback'),
  responses: z.array(z.boolean()).min(1).max(64),
});

export const AnswerKeySchema = z.discriminatedUnion('kind', [
  choiceAnswerSchema,
  sequenceAnswerSchema,
  nbackAnswerSchema,
]);

export type AnswerKey = z.infer<typeof AnswerKeySchema>;

export const SolutionTraceSchema = z.strictObject({
  steps: z
    .array(
      z.strictObject({
        code: z.string().min(1).max(80),
        label: z.string().min(1).max(160),
        detail: z.string().min(1).max(300),
      }),
    )
    .min(1)
    .max(12),
  ruleLabels: z.array(z.string().min(1).max(80)).max(12),
});

export type SolutionTrace = z.infer<typeof SolutionTraceSchema>;

const choiceInteractionSchema = z.strictObject({
  kind: z.literal('choice'),
  options: z.array(OptionSchema).min(2).max(8),
});

const sequenceInteractionSchema = z.strictObject({
  kind: z.literal('sequence'),
  grid: z.strictObject({
    columns: z.number().int().min(2).max(6),
    rows: z.number().int().min(2).max(6),
  }),
  tiles: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(80),
        row: z.number().int().min(0).max(5),
        column: z.number().int().min(0).max(5),
      }),
    )
    .min(4)
    .max(36),
  sequenceLength: z.number().int().min(2).max(12),
  presentationMs: z.number().int().min(200).max(2_000),
  gapMs: z.number().int().min(0).max(1_000),
  stimulusTileIds: z.array(z.string().min(1).max(80)).min(2).max(12),
});

const nbackInteractionSchema = z.strictObject({
  kind: z.literal('nback'),
  n: z.number().int().min(1).max(3),
  trials: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(80),
        scene: SceneSchema,
      }),
    )
    .min(2)
    .max(64),
});

const speedInteractionSchema = z.strictObject({
  kind: z.literal('speed'),
  options: z.array(OptionSchema).min(2).max(8),
});

export const InteractionSchema = z.discriminatedUnion('kind', [
  choiceInteractionSchema,
  sequenceInteractionSchema,
  nbackInteractionSchema,
  speedInteractionSchema,
]);

export type ChoiceInteraction = z.infer<typeof choiceInteractionSchema>;
export type SequenceInteraction = z.infer<typeof sequenceInteractionSchema>;
export type NbackInteraction = z.infer<typeof nbackInteractionSchema>;
export type SpeedInteraction = z.infer<typeof speedInteractionSchema>;
export type Interaction = z.infer<typeof InteractionSchema>;

export const ItemSpecSchema = z.strictObject({
  id: z.string().min(1).max(100),
  domain: DomainCodeSchema,
  generator: GeneratorIdSchema,
  generatorVersion: z.number().int().min(1).max(10_000),
  seed: z.string().min(1).max(128),
  params: z.record(z.string(), z.unknown()).default({}),
});

export type ItemSpec = z.infer<typeof ItemSpecSchema>;

export const ClientPuzzleItemSchema = z.strictObject({
  id: z.string().min(1).max(100),
  domain: DomainCodeSchema,
  generator: GeneratorIdSchema,
  instructions: InstructionKeySchema,
  scene: SceneSchema,
  interaction: InteractionSchema,
  timeLimitMs: z.number().int().min(1_000).max(600_000).optional(),
});

export type ClientPuzzleItem = z.infer<typeof ClientPuzzleItemSchema>;

export const GeneratedPuzzleItemSchema = z.strictObject({
  spec: ItemSpecSchema,
  payload: ClientPuzzleItemSchema,
  answerKey: AnswerKeySchema,
  solutionTrace: SolutionTraceSchema,
  complexity: z.number().min(0).max(1),
  expectedSeconds: z.number().int().min(1).max(600),
  /**
   * Server-only semantic data for the independent solver. It must never contain
   * the correct option id and is never serialized into the client payload.
   */
  analysis: z.record(z.string(), z.unknown()).optional(),
});

export type GeneratedPuzzleItem = z.infer<typeof GeneratedPuzzleItemSchema>;

export type PuzzleGenerator = {
  readonly id: GeneratorId;
  readonly version: number;
  readonly domain: DomainCode;
  generate(spec: ItemSpec): GeneratedPuzzleItem;
};

export type SolverContext = {
  spec: ItemSpec;
  analysis?: Record<string, unknown> | undefined;
};

export type PuzzleSolver = {
  solve(payload: ClientPuzzleItem, context?: SolverContext): AnswerKey;
};

export function toClientItem(item: GeneratedPuzzleItem): ClientPuzzleItem {
  return ClientPuzzleItemSchema.parse(item.payload);
}

export function answerKeyEquals(left: AnswerKey, right: AnswerKey): boolean {
  return canonicalize(left) === canonicalize(right);
}

export function choiceOptions(item: ClientPuzzleItem): Option[] {
  if (item.interaction.kind === 'choice' || item.interaction.kind === 'speed') {
    return item.interaction.options;
  }

  return [];
}

export function optionScene(option: Option): Scene {
  return option.scene;
}
