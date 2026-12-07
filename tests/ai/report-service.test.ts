import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { resetAiQueueForTests } from '@/lib/ai/queue';
import { generateReportForAttempt, type ReportEngine } from '@/lib/ai/report-service';
import { templateReport } from '@/lib/ai/report';
import { AiReportSchema } from '@/lib/ai/schema';
import { createProfile } from '@/lib/assessment/service';
import {
  createDatabaseHandle,
  initializeDatabaseHandle,
  migrateDatabase,
  type DatabaseHandle,
} from '@/lib/db/factory';
import {
  aiEvents,
  attemptItems,
  attempts,
  profiles,
  type DomainScoreMap,
  type JsonRecord,
} from '@/lib/db/schema';

let directory: string;
let handle: DatabaseHandle;

const DOMAINS: DomainScoreMap = {
  Gf: { index: 130, ciLow: 112, ciHigh: 143, percentile: 95, items: 5, correct: 5 },
  Gv: { index: 90, ciLow: 72, ciHigh: 108, percentile: 25, items: 5, correct: 2 },
  Gq: { index: 115, ciLow: 96, ciHigh: 132, percentile: 84, items: 5, correct: 4 },
  Gwm: { index: 105, ciLow: 88, ciHigh: 121, percentile: 63, items: 5, correct: 3 },
  Gs: { index: 110, ciLow: 92, ciHigh: 126, percentile: 75, items: 5, correct: 4 },
};

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'neurospark-ai-'));
  handle = createDatabaseHandle({ url: `file:${join(directory, 'test.db')}` });
  await initializeDatabaseHandle(handle.client);
  await migrateDatabase(handle.db);
});

beforeEach(async () => {
  resetAiQueueForTests();
  await handle.db.delete(aiEvents);
  await handle.db.delete(profiles);
});

afterAll(async () => {
  await handle.client.close();
  rmSync(directory, { recursive: true, force: true });
});

async function completedAttempt(): Promise<{ profileId: string; attemptId: string }> {
  const profile = await createProfile(
    handle.db,
    { avatar: 'nova', ageGroup: 'adults', leaderboardOptIn: false },
    { id: randomUUID(), now: 1_000 },
  );
  const attemptId = randomUUID();

  await handle.db.insert(attempts).values({
    id: attemptId,
    profileId: profile.id,
    mode: 'quick',
    status: 'completed',
    calmMode: false,
    startedAt: 10_000,
    completedAt: 70_000,
    durationMs: 60_000,
    theta: 1.2,
    se: 0.31,
    iq: 118,
    ciLow: 105,
    ciHigh: 130,
    percentile: 88,
    agePercentile: 88,
    tier: 'gold',
    validity: 'valid',
    validityFlags: [],
    domainScores: DOMAINS,
    normVersion: 'demo-2026-12',
    engineVersion: '2pl-eap-v1',
    itemParamsVersion: 'synthetic-bank-v1',
    createdAt: 10_000,
    updatedAt: 70_000,
  });
  await handle.db.insert(attemptItems).values({
    id: randomUUID(),
    attemptId,
    ordinal: 0,
    domain: 'Gf',
    generator: 'gf.matrix',
    generatorVersion: 1,
    seed: 'report-seed',
    params: {},
    difficulty: 0,
    discrimination: 1,
    payload: {} as JsonRecord,
    answerKey: {} as JsonRecord,
    servedAt: 10_000,
    thetaBefore: 0,
    seBefore: 1,
    answeredAt: 12_000,
    correct: true,
  });

  return { profileId: profile.id, attemptId };
}

async function eventsFor(attemptId: string) {
  return handle.db.select().from(aiEvents).where(eq(aiEvents.attemptId, attemptId));
}

describe('AI report service', () => {
  it('returns the deterministic template for a forced fallback and records it', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { forceFallback: true, fallbackStatus: 'rate_limited', modelId: 'test-model' },
    );
    const events = await eventsFor(attemptId);

    expect(AiReportSchema.parse(result.report)).toEqual(result.report);
    expect(result.report.source).toBe('template');
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: 'report',
      model: 'test-model',
      source: 'template',
      status: 'rate_limited',
    });
  });

  it('returns a model report and records token usage', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const engine: ReportEngine = async (input) => {
      const base = templateReport(input);

      return {
        report: {
          ...base,
          summary: 'A balanced snapshot with a clear strongest index.',
          strengths: ['Fluid Reasoning was the strongest index.'],
          focus: 'Pattern & Sequence is the lowest index.',
          practice: 'Try a short visual warm-up.',
          source: 'llm',
        },
        promptTokens: 120,
        completionTokens: 80,
      };
    };
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine, modelId: 'test-model', timeoutMs: 1_000 },
    );
    const events = await eventsFor(attemptId);

    expect(result.report.source).toBe('llm');
    expect(events[0]).toMatchObject({
      source: 'llm',
      status: 'ok',
      promptTokens: 120,
      completionTokens: 80,
    });
    expect(events[0]?.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('falls back when the model invents or alters a score', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const engine: ReportEngine = async (input) => {
      const base = templateReport(input);

      return {
        report: {
          ...base,
          summary: 'A balanced snapshot with a clear strongest index.',
          strengths: ['Fluid Reasoning was the strongest index.'],
          focus: 'Pattern & Sequence is the lowest index.',
          practice: 'Try a short visual warm-up.',
          source: 'llm',
        },
      };
    };
    const safeResult = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine, modelId: 'test-model', timeoutMs: 1_000 },
    );

    expect(safeResult.report.source).toBe('llm');

    const unsafeEngine: ReportEngine = async (reportInput) => {
      const base = templateReport(reportInput);

      return {
        report: {
          ...base,
          summary: 'Your Working Memory index is 118 at the 88.7th percentile.',
          strengths: ['Fluid Reasoning was the strongest index.'],
          focus: 'Pattern & Sequence is the lowest index.',
          practice: 'Try a short visual warm-up.',
          source: 'llm',
        },
      };
    };
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine: unsafeEngine, modelId: 'test-model', timeoutMs: 1_000 },
    );
    const events = await eventsFor(attemptId);

    expect(result.report.source).toBe('template');
    expect(events.at(-1)).toMatchObject({ source: 'template', status: 'error' });
  });

  it('falls back when the model fails', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const engine: ReportEngine = async () => {
      throw new Error('model exploded');
    };
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine, modelId: 'test-model', timeoutMs: 1_000 },
    );
    const events = await eventsFor(attemptId);

    expect(result.report.source).toBe('template');
    expect(events[0]).toMatchObject({ source: 'template', status: 'error' });
  });

  it('falls back when the model times out', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const engine: ReportEngine = (_, signal) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine, modelId: 'test-model', timeoutMs: 20 },
    );
    const events = await eventsFor(attemptId);

    expect(result.report.source).toBe('template');
    expect(events[0]).toMatchObject({ source: 'template', status: 'timeout' });
  });

  it('reports disabled AI as a template', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const result = await generateReportForAttempt(
      handle.db,
      { attemptId, profileId },
      { engine: null, modelId: 'test-model' },
    );
    const events = await eventsFor(attemptId);

    expect(result.report.source).toBe('template');
    expect(events[0]).toMatchObject({ source: 'template', status: 'disabled' });
  });

  it('rejects reports for in-progress or foreign attempts', async () => {
    const { profileId, attemptId } = await completedAttempt();
    const other = await createProfile(
      handle.db,
      { avatar: 'orbit', ageGroup: 'adults', leaderboardOptIn: false },
      { id: randomUUID(), now: 2_000 },
    );

    await handle.db
      .update(attempts)
      .set({ status: 'in_progress', completedAt: null, iq: null })
      .where(eq(attempts.id, attemptId));
    const scene = {
      viewBox: { width: 100, height: 100 },
      nodes: [{ type: 'circle' as const, cx: 50, cy: 50, r: 10 }],
      description: 'A test scene.',
    };
    await handle.db.insert(attemptItems).values({
      id: randomUUID(),
      attemptId,
      ordinal: 1,
      domain: 'Gv',
      generator: 'gv.rotation',
      generatorVersion: 1,
      seed: 'report-seed-2',
      params: {},
      difficulty: 0,
      discrimination: 1,
      payload: {
        id: 'payload-2',
        domain: 'Gv',
        generator: 'gv.rotation',
        instructions: 'rotation.find-match',
        scene,
        interaction: {
          kind: 'choice',
          options: [
            { id: 'a', scene },
            { id: 'b', scene },
          ],
        },
      } as JsonRecord,
      answerKey: { kind: 'choice', optionId: 'a' } as JsonRecord,
      servedAt: 70_000,
      thetaBefore: 1.2,
      seBefore: 0.31,
    });

    await expect(
      generateReportForAttempt(handle.db, { attemptId, profileId }, { forceFallback: true }),
    ).rejects.toMatchObject({ status: 409, code: 'attempt_incomplete' });

    await expect(
      generateReportForAttempt(
        handle.db,
        { attemptId, profileId: other.id },
        { forceFallback: true },
      ),
    ).rejects.toMatchObject({ status: 404, code: 'not_found' });
  });
});
