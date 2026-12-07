import { Output, streamText } from 'ai';

import type { AppDatabase } from '@/lib/db/factory';
import { getServerEnv } from '@/lib/env';
import { ApiError } from '@/lib/api/errors';
import { getAttemptState, getProfile } from '@/lib/assessment/service';

import { AiQueueFullError, AiTimeoutError, enqueueAiTask } from './queue';
import {
  buildReportInput,
  buildReportPrompt,
  templateReport,
  unsafeReportLanguage,
  unsafeReportNumbers,
  REPORT_SYSTEM_PROMPT,
  type ReportInput,
} from './report';
import {
  AiReportContentSchema,
  AiReportSchema,
  DEMO_REPORT_DISCLAIMER,
  type AiReport,
} from './schema';
import { recordAiEvent } from './events';
import { getReportModel } from './provider';

export type ReportEngineResult = {
  readonly report: AiReport;
  readonly promptTokens?: number;
  readonly completionTokens?: number;
};

export type ReportEngine = (input: ReportInput, signal: AbortSignal) => Promise<ReportEngineResult>;

export type GenerateReportOptions = {
  readonly forceFallback?: boolean;
  readonly fallbackStatus?: 'disabled' | 'rate_limited';
  /** Omit to use the local Ollama engine; pass null to simulate disabled AI. */
  readonly engine?: ReportEngine | null;
  readonly timeoutMs?: number;
  readonly maxQueue?: number;
  readonly modelId?: string;
};

function createDefaultReportEngine(): ReportEngine | null {
  const modelInfo = getReportModel();

  if (!modelInfo) {
    return null;
  }

  return async (input, signal) => {
    const result = streamText({
      model: modelInfo.model,
      output: Output.object({ schema: AiReportContentSchema }),
      system: REPORT_SYSTEM_PROMPT,
      prompt: buildReportPrompt(input),
      maxOutputTokens: 320,
      abortSignal: signal,
    });
    const content = AiReportContentSchema.parse(await result.output);
    const report = AiReportSchema.parse({
      ...content,
      headline: templateReport(input).headline,
      source: 'llm',
      disclaimer: DEMO_REPORT_DISCLAIMER,
    });
    const usage = await result.usage;

    return {
      report,
      ...(usage.inputTokens !== undefined ? { promptTokens: usage.inputTokens } : {}),
      ...(usage.outputTokens !== undefined ? { completionTokens: usage.outputTokens } : {}),
    };
  };
}

export async function generateReportForAttempt(
  db: AppDatabase,
  input: {
    attemptId: string;
    profileId: string;
  },
  options: GenerateReportOptions = {},
): Promise<{ report: AiReport }> {
  const state = await getAttemptState(db, input.attemptId, input.profileId);

  if (!state.result) {
    throw new ApiError(
      409,
      'attempt_incomplete',
      'Complete the attempt before requesting a report.',
    );
  }

  const profile = await getProfile(db, input.profileId);

  if (!profile) {
    throw new ApiError(401, 'unauthorized', 'Profile not found.');
  }

  const reportInput = buildReportInput({
    mode: state.attempt.mode,
    ageGroup: profile.ageGroup,
    result: state.result,
  });
  const fallback = templateReport(reportInput);
  const modelId = options.modelId ?? getServerEnv().LLM_MODEL;
  const startedAt = Date.now();

  if (options.forceFallback) {
    await recordAiEvent(db, {
      attemptId: state.attempt.id,
      kind: 'report',
      model: modelId,
      source: 'template',
      status: options.fallbackStatus ?? 'disabled',
      latencyMs: 0,
    });

    return { report: fallback };
  }

  const engine = options.engine === undefined ? createDefaultReportEngine() : options.engine;

  if (!engine) {
    await recordAiEvent(db, {
      attemptId: state.attempt.id,
      kind: 'report',
      model: modelId,
      source: 'template',
      status: 'disabled',
      latencyMs: 0,
    });

    return { report: fallback };
  }

  try {
    const { value, queueWaitMs } = await enqueueAiTask((signal) => engine(reportInput, signal), {
      ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
      ...(options.maxQueue !== undefined ? { maxQueue: options.maxQueue } : {}),
    });
    const report = AiReportSchema.parse(value.report);

    if (unsafeReportLanguage(report).length > 0) {
      throw new Error('Model report contained unsafe language.');
    }

    if (unsafeReportNumbers(report, reportInput).length > 0) {
      throw new Error('Model report contained an unsupported number.');
    }

    await recordAiEvent(db, {
      attemptId: state.attempt.id,
      kind: 'report',
      model: modelId,
      source: report.source,
      status: 'ok',
      latencyMs: Math.max(0, Date.now() - startedAt),
      queueWaitMs,
      ...(value.promptTokens !== undefined ? { promptTokens: value.promptTokens } : {}),
      ...(value.completionTokens !== undefined ? { completionTokens: value.completionTokens } : {}),
    });

    return { report };
  } catch (error) {
    const status =
      error instanceof AiTimeoutError
        ? 'timeout'
        : error instanceof AiQueueFullError
          ? 'rate_limited'
          : 'error';

    await recordAiEvent(db, {
      attemptId: state.attempt.id,
      kind: 'report',
      model: modelId,
      source: 'template',
      status,
      latencyMs: Math.max(0, Date.now() - startedAt),
    });

    return { report: fallback };
  }
}
