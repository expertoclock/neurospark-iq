import { z } from 'zod';

export const GQ_MODES = ['visual', 'number'] as const;
export type GqMode = (typeof GQ_MODES)[number];

export const GQ_SHAPES = ['circle', 'triangle', 'square', 'hexagon', 'star'] as const;
export const GQ_COUNTS = [1, 2, 3] as const;
export const GQ_ROTATIONS = [0, 90, 180, 270] as const;
export const GQ_FILLS = ['solid', 'outline', 'hatch', 'dots'] as const;
export const GQ_SIZES = ['small', 'medium', 'large'] as const;
export const GQ_ATTRIBUTES = ['shape', 'count', 'rotation', 'fill', 'size'] as const;

export type GqAttribute = (typeof GQ_ATTRIBUTES)[number];
export type GqShape = (typeof GQ_SHAPES)[number];
export type GqFill = (typeof GQ_FILLS)[number];
export type GqSize = (typeof GQ_SIZES)[number];

export const GQ_ATTRIBUTE_VALUES = {
  shape: GQ_SHAPES,
  count: GQ_COUNTS,
  rotation: GQ_ROTATIONS,
  fill: GQ_FILLS,
  size: GQ_SIZES,
} as const;

export const GqGlyphSchema = z.strictObject({
  shape: z.enum(GQ_SHAPES),
  count: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  fill: z.enum(GQ_FILLS),
  size: z.enum(GQ_SIZES),
});

export type GqGlyph = z.infer<typeof GqGlyphSchema>;

const PatternValueSchema = z.union([z.string(), z.number()]);

const ConstantPatternSchema = z.strictObject({
  kind: z.literal('constant'),
  attribute: z.enum(GQ_ATTRIBUTES),
  value: PatternValueSchema,
});

const CyclePatternSchema = z.strictObject({
  kind: z.literal('cycle'),
  attribute: z.enum(GQ_ATTRIBUTES),
  values: z.array(PatternValueSchema).min(2).max(4),
});

export const GqPatternSchema = z.discriminatedUnion('kind', [
  ConstantPatternSchema,
  CyclePatternSchema,
]);

export type GqPattern = z.infer<typeof GqPatternSchema>;

export const GqVisualRuleSetSchema = z
  .strictObject({
    rules: z.array(GqPatternSchema).length(GQ_ATTRIBUTES.length),
    missingIndex: z.literal(4),
  })
  .superRefine((value, context) => {
    const attributes = new Set(value.rules.map((rule) => rule.attribute));

    if (attributes.size !== GQ_ATTRIBUTES.length) {
      context.addIssue({
        code: 'custom',
        message: 'Every sequence attribute must have exactly one pattern.',
      });
    }
  });

export type GqVisualRuleSet = z.infer<typeof GqVisualRuleSetSchema>;

export const GqNumberRuleSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('arithmetic'),
    start: z.number().int().min(1).max(30),
    step: z.number().int().min(1).max(9),
  }),
  z.strictObject({
    kind: z.literal('alternating'),
    start: z.number().int().min(1).max(30),
    firstStep: z.number().int().min(1).max(9),
    secondStep: z.number().int().min(1).max(9),
  }),
]);

export type GqNumberRule = z.infer<typeof GqNumberRuleSchema>;

export const GqVisualAnalysisSchema = z.strictObject({
  mode: z.literal('visual'),
  rules: GqVisualRuleSetSchema,
  visible: z.array(GqGlyphSchema).length(4),
  options: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(80),
        glyph: GqGlyphSchema,
      }),
    )
    .length(4),
});

export const GqNumberAnalysisSchema = z.strictObject({
  mode: z.literal('number'),
  rule: GqNumberRuleSchema,
  visible: z.array(z.number().int().min(1).max(99)).length(4),
  options: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(80),
        value: z.number().int().min(1).max(99),
      }),
    )
    .length(4),
});

export const GqAnalysisSchema = z.discriminatedUnion('mode', [
  GqVisualAnalysisSchema,
  GqNumberAnalysisSchema,
]);

export type GqAnalysis = z.infer<typeof GqAnalysisSchema>;

export const GqParamsSchema = z.object({
  mode: z.enum(GQ_MODES).optional(),
});
