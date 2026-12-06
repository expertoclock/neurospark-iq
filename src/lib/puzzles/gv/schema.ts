import { z } from 'zod';

export const GV_MODES = ['rotation', 'silhouette', 'mirror'] as const;
export type GvMode = (typeof GV_MODES)[number];

export const GvModeSchema = z.enum(GV_MODES);

export const GvPointSchema = z.strictObject({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export type GvPoint = z.infer<typeof GvPointSchema>;

export const GvOptionSchema = z.strictObject({
  id: z.string().min(1).max(80),
  points: z.array(GvPointSchema).min(6).max(9),
});

export const GvAnalysisSchema = z.strictObject({
  mode: GvModeSchema,
  target: z.array(GvPointSchema).min(6).max(9),
  options: z.array(GvOptionSchema).length(6),
});

export type GvAnalysis = z.infer<typeof GvAnalysisSchema>;

export const GvParamsSchema = z.object({
  mode: GvModeSchema.optional(),
  angle: z.number().optional(),
  vertexCount: z.number().int().min(6).max(9).optional(),
});

export type GvParams = z.infer<typeof GvParamsSchema>;
