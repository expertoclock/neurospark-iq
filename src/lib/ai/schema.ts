import { z } from 'zod';

export const DEMO_REPORT_DISCLAIMER = 'Demo norms; not a clinical assessment.';

export const AI_REPORT_SOURCES = ['llm', 'template'] as const;
export type AiReportSource = (typeof AI_REPORT_SOURCES)[number];

export const AiReportContentSchema = z.strictObject({
  summary: z.string().min(1).max(600),
  strengths: z.array(z.string().min(1).max(160)).min(1).max(3),
  focus: z.string().min(1).max(240),
  practice: z.string().min(1).max(240),
  tone: z.enum(['encouraging', 'neutral', 'playful']),
});

export type AiReportContent = z.infer<typeof AiReportContentSchema>;

export const AiReportSchema = AiReportContentSchema.extend({
  headline: z.string().min(1).max(80),
  source: z.enum(AI_REPORT_SOURCES),
  disclaimer: z.literal(DEMO_REPORT_DISCLAIMER),
});

export type AiReport = z.infer<typeof AiReportSchema>;

export const ReportRequestSchema = z.strictObject({
  fallback: z.boolean().optional(),
});

export type ReportRequest = z.infer<typeof ReportRequestSchema>;
