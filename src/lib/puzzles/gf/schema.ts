import { z } from 'zod';

export const MATRIX_SHAPES = ['circle', 'triangle', 'square', 'hexagon', 'star'] as const;
export const MATRIX_COUNTS = [1, 2, 3] as const;
export const MATRIX_ROTATIONS = [0, 90, 180, 270] as const;
export const MATRIX_FILLS = ['solid', 'outline', 'hatch', 'dots'] as const;
export const MATRIX_SIZES = ['small', 'medium', 'large'] as const;
export const MATRIX_ATTRIBUTES = ['shape', 'count', 'rotation', 'fill', 'size'] as const;

export type MatrixShape = (typeof MATRIX_SHAPES)[number];
export type MatrixCount = (typeof MATRIX_COUNTS)[number];
export type MatrixRotation = (typeof MATRIX_ROTATIONS)[number];
export type MatrixFill = (typeof MATRIX_FILLS)[number];
export type MatrixSize = (typeof MATRIX_SIZES)[number];
export type MatrixAttribute = (typeof MATRIX_ATTRIBUTES)[number];

export const CELL_ATTRIBUTE_VALUES = {
  shape: MATRIX_SHAPES,
  count: MATRIX_COUNTS,
  rotation: MATRIX_ROTATIONS,
  fill: MATRIX_FILLS,
  size: MATRIX_SIZES,
} as const;

export const CellModelSchema = z.strictObject({
  shape: z.enum(MATRIX_SHAPES),
  count: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  fill: z.enum(MATRIX_FILLS),
  size: z.enum(MATRIX_SIZES),
});

export type CellModel = z.infer<typeof CellModelSchema>;

const RuleValueSchema = z.union([z.string(), z.number()]);

const ConstantAttributeRuleSchema = z.strictObject({
  kind: z.literal('constant'),
  attribute: z.enum(MATRIX_ATTRIBUTES),
  value: RuleValueSchema,
});

const SequenceAttributeRuleSchema = z.strictObject({
  kind: z.literal('sequence'),
  attribute: z.enum(MATRIX_ATTRIBUTES),
  values: z.array(RuleValueSchema).min(2).max(6),
  rowStep: z.number().int().min(0).max(4),
  colStep: z.number().int().min(0).max(4),
});

export const AttributeRuleSchema = z.discriminatedUnion('kind', [
  ConstantAttributeRuleSchema,
  SequenceAttributeRuleSchema,
]);

export type AttributeRule = z.infer<typeof AttributeRuleSchema>;

export const MatrixRuleSetSchema = z
  .strictObject({
    version: z.literal(1),
    rules: z.array(AttributeRuleSchema).length(MATRIX_ATTRIBUTES.length),
    missing: z.strictObject({
      row: z.number().int().min(0).max(2),
      column: z.number().int().min(0).max(2),
    }),
    optionCount: z.literal(6),
  })
  .superRefine((value, context) => {
    const attributes = new Set(value.rules.map((rule) => rule.attribute));

    if (attributes.size !== MATRIX_ATTRIBUTES.length) {
      context.addIssue({
        code: 'custom',
        message: 'Every matrix attribute must have exactly one rule.',
      });
    }
  });

export type MatrixRuleSet = z.infer<typeof MatrixRuleSetSchema>;

export const MatrixSpecParamsSchema = z.object({
  rule: z.string().min(1),
  optionCount: z.literal(6).optional(),
});

export const MatrixVisibleCellSchema = z.strictObject({
  row: z.number().int().min(0).max(2),
  column: z.number().int().min(0).max(2),
  model: CellModelSchema,
});

export const MatrixOptionModelSchema = z.strictObject({
  id: z.string().min(1).max(80),
  model: CellModelSchema,
});

export const MatrixAnalysisSchema = z.strictObject({
  visible: z.array(MatrixVisibleCellSchema).length(8),
  missing: z.strictObject({
    row: z.number().int().min(0).max(2),
    column: z.number().int().min(0).max(2),
  }),
  options: z.array(MatrixOptionModelSchema).length(6),
});

export type MatrixAnalysis = z.infer<typeof MatrixAnalysisSchema>;
