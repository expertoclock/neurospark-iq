import { z } from 'zod';

export const GWM_MODES = ['span', 'nback'] as const;
export type GwmMode = (typeof GWM_MODES)[number];

export const GWM_SYMBOLS = ['circle', 'triangle', 'square', 'hexagon', 'star'] as const;
export type GwmSymbol = (typeof GWM_SYMBOLS)[number];

export const GwmSymbolSchema = z.enum(GWM_SYMBOLS);

export const GwmSpanAnalysisSchema = z.strictObject({
  mode: z.literal('span'),
  sequence: z.array(z.string().min(1).max(80)).min(2).max(12),
});

export const GwmNbackAnalysisSchema = z.strictObject({
  mode: z.literal('nback'),
  n: z.number().int().min(1).max(3),
  symbols: z.array(GwmSymbolSchema).min(2).max(32),
});

export const GwmAnalysisSchema = z.discriminatedUnion('mode', [
  GwmSpanAnalysisSchema,
  GwmNbackAnalysisSchema,
]);

export type GwmAnalysis = z.infer<typeof GwmAnalysisSchema>;

export const GwmParamsSchema = z.object({
  mode: z.enum(GWM_MODES).optional(),
});
