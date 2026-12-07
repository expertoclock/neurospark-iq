import { randomUUID } from 'node:crypto';

import type { AppDatabase } from '@/lib/db/factory';
import { aiEvents } from '@/lib/db/schema';

export type AiEventInput = {
  attemptId: string | null;
  kind: 'report' | 'hint' | 'bonus' | 'health';
  model: string | null;
  source: 'llm' | 'template' | 'none';
  status: 'ok' | 'timeout' | 'error' | 'rate_limited' | 'disabled';
  latencyMs?: number;
  queueWaitMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  now?: number;
};

/** Best-effort telemetry; an AI event failure never blocks a report. */
export async function recordAiEvent(db: AppDatabase, input: AiEventInput): Promise<void> {
  try {
    await db.insert(aiEvents).values({
      id: randomUUID(),
      attemptId: input.attemptId,
      kind: input.kind,
      model: input.model,
      source: input.source,
      status: input.status,
      latencyMs: input.latencyMs ?? null,
      queueWaitMs: input.queueWaitMs ?? null,
      promptTokens: input.promptTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      createdAt: input.now ?? Date.now(),
    });
  } catch {
    // Telemetry must not break the user-visible report.
  }
}
