import { z } from 'zod';

export const GS_BASES = ['arrow', 'corner', 'tee', 'bolt', 'flag', 'step'] as const;
export type GsBase = (typeof GS_BASES)[number];

export const GsGlyphSchema = z.strictObject({
  base: z.enum(GS_BASES),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  mirrored: z.boolean(),
});

export type GsGlyph = z.infer<typeof GsGlyphSchema>;

export const GsOptionSchema = z.strictObject({
  id: z.string().min(1).max(80),
  glyph: GsGlyphSchema,
});

export const GsAnalysisSchema = z.strictObject({
  target: GsGlyphSchema,
  options: z.array(GsOptionSchema).length(6),
});

export type GsAnalysis = z.infer<typeof GsAnalysisSchema>;
