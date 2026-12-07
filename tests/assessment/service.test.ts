import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { resetKeyLocksForTests } from '@/lib/assessment/lock';
import {
  CreateAttemptSchema,
  CreateProfileSchema,
  SubmitAnswerSchema,
  createAttempt,
  createProfile,
  deleteProfile,
  getAttemptState,
  getProfile,
  getProfileExport,
  isAnswerTimedOut,
  submitAnswer,
  type AttemptStateDto,
  type CreateProfileInput,
  type SubmitAnswerResultDto,
} from '@/lib/assessment/service';
import {
  createDatabaseHandle,
  initializeDatabaseHandle,
  migrateDatabase,
  type DatabaseHandle,
} from '@/lib/db/factory';
import {
  attemptItems,
  attempts,
  leaderboardEntries,
  profiles,
  type AttemptItem,
  type JsonRecord,
} from '@/lib/db/schema';
import {
  DOMAIN_CODES,
  AnswerKeySchema,
  ClientPuzzleItemSchema,
  type AnswerKey,
  type ClientPuzzleItem,
} from '@/lib/puzzles/core/contracts';

let directory: string;
let handle: DatabaseHandle;

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'neurospark-assessment-'));
  handle = createDatabaseHandle({ url: `file:${join(directory, 'test.db')}` });
  await initializeDatabaseHandle(handle.client);
  await migrateDatabase(handle.db);
});

beforeEach(async () => {
  await handle.db.delete(profiles);
  resetKeyLocksForTests();
});

afterAll(async () => {
  await handle.client.close();
  rmSync(directory, { recursive: true, force: true });
});

function profileInput(overrides: Partial<CreateProfileInput> = {}): CreateProfileInput {
  return {
    avatar: 'nova',
    ageGroup: 'adults',
    leaderboardOptIn: false,
    ...overrides,
  };
}

async function makeProfile(overrides: Partial<CreateProfileInput> = {}) {
  return createProfile(handle.db, profileInput(overrides), { id: randomUUID(), now: 1_000 });
}

async function startAttempt(profileId: string, calmMode = false): Promise<AttemptStateDto> {
  return createAttempt(handle.db, { profileId, mode: 'quick', calmMode, now: 10_000 });
}

async function itemRow(itemId: string): Promise<AttemptItem> {
  const rows = await handle.db.select().from(attemptItems).where(eq(attemptItems.id, itemId));
  const row = rows[0];

  if (!row) {
    throw new Error('Expected an attempt item.');
  }

  return row;
}

function answerKeyFor(row: AttemptItem): AnswerKey {
  return AnswerKeySchema.parse(row.answerKey);
}

function wrongAnswer(payload: ClientPuzzleItem, correct: AnswerKey): AnswerKey {
  if (payload.interaction.kind === 'choice' || payload.interaction.kind === 'speed') {
    if (correct.kind !== 'choice') {
      throw new Error('Expected a choice answer.');
    }

    const option = payload.interaction.options.find(
      (candidate) => candidate.id !== correct.optionId,
    );

    if (!option) {
      throw new Error('Expected a distractor option.');
    }

    return { kind: 'choice', optionId: option.id };
  }

  if (payload.interaction.kind === 'sequence') {
    if (correct.kind !== 'sequence') {
      throw new Error('Expected a sequence answer.');
    }

    const [first, ...rest] = correct.tileIds;

    if (!first) {
      throw new Error('Expected a sequence.');
    }

    return { kind: 'sequence', tileIds: [...rest, first] };
  }

  if (payload.interaction.kind === 'nback') {
    if (correct.kind !== 'nback') {
      throw new Error('Expected an N-back answer.');
    }

    return {
      kind: 'nback',
      responses: correct.responses.map((response, index) => (index === 0 ? !response : response)),
    };
  }

  throw new Error('Unsupported interaction.');
}

function expectSanitized(value: unknown): void {
  const json = JSON.stringify(value);

  for (const key of [
    'answerKey',
    'answer_key',
    'analysis',
    'solutionTrace',
    'difficulty',
    'discrimination',
    'seed',
    'theta',
  ]) {
    expect(json).not.toContain(key);
  }
}

describe('assessment service', () => {
  it('serves a sanitized first item and stores server-only grading data', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    expect(state.attempt).toMatchObject({
      mode: 'quick',
      status: 'in_progress',
      totalItems: 12,
      answeredItems: 0,
      calmMode: false,
    });
    expect(ClientPuzzleItemSchema.safeParse(state.item.payload).success).toBe(true);
    expectSanitized(state);

    const row = await itemRow(state.item.id);

    expect(row.answerKey).toBeTruthy();
    expect(row.analysis).not.toBeNull();
    expect(row.expectedSeconds).toBeGreaterThan(0);
    expect(row.seed.length).toBeGreaterThan(0);
    expect(state.item.payload.id.length).toBeGreaterThan(0);
  });

  it('completes a twelve-item attempt with full-scale and domain scores', async () => {
    const profile = await makeProfile();
    let state = await startAttempt(profile.id);
    let now = 20_000;
    let completed: SubmitAnswerResultDto | undefined;

    for (let index = 0; index < 12; index += 1) {
      const item = state.item;

      if (!item) {
        throw new Error(`Missing item at ordinal ${index}.`);
      }

      const row = await itemRow(item.id);
      now += 5_000;

      const result = await submitAnswer(handle.db, {
        attemptId: state.attempt.id,
        profileId: profile.id,
        itemId: item.id,
        response: answerKeyFor(row),
        now,
      });

      if (index < 11) {
        expect(result.result).toBeNull();
        expect(result.item).not.toBeNull();
        expect(result.attempt.answeredItems).toBe(index + 1);
        state = { attempt: result.attempt, item: result.item, result: null };
      } else {
        completed = result;
      }
    }

    if (!completed?.result) {
      throw new Error('Expected a completed result.');
    }

    expect(completed.attempt).toMatchObject({
      status: 'completed',
      totalItems: 12,
      answeredItems: 12,
    });
    expect(completed.item).toBeNull();
    expect(completed.result.iq).toBeGreaterThan(100);
    expect(completed.result.percentile).toBeGreaterThan(50);
    expect(completed.result.validity).toBe('valid');
    expect(completed.result.validityFlags).toEqual([]);
    expect(completed.result.norms).toMatchObject({ version: 'demo-2026-12', isDemo: true });
    expect(completed.result.engineVersion).toBe('2pl-eap-v1');
    expect(completed.result.itemParameterVersion).toBe('synthetic-bank-v1');
    expect(completed.result.answered).toBe(12);
    expect(completed.result.correct).toBe(12);
    expect(Object.keys(completed.result.domains).sort()).toEqual([...DOMAIN_CODES].sort());
    expect(completed.result.domainsExperimental).toBe(true);
    const completedJson = JSON.stringify(completed);

    for (const key of [
      'answerKey',
      'answer_key',
      'analysis',
      'solutionTrace',
      'difficulty',
      'discrimination',
      'seed',
    ]) {
      expect(completedJson).not.toContain(key);
    }

    const attemptRows = await handle.db
      .select()
      .from(attempts)
      .where(eq(attempts.id, completed.attempt.id));
    const attempt = attemptRows[0];

    expect(attempt).toMatchObject({
      status: 'completed',
      engineVersion: '2pl-eap-v1',
      itemParamsVersion: 'synthetic-bank-v1',
      normVersion: 'demo-2026-12',
      validity: 'valid',
    });
    expect(attempt?.iq).toBeGreaterThan(100);
    expect(attempt?.domainScores).not.toBeNull();
  });

  it('writes opt-in leaderboard rows when the attempt completes', async () => {
    const profile = await makeProfile({ leaderboardOptIn: true });
    let state = await startAttempt(profile.id);
    let now = 20_000;
    let completed: SubmitAnswerResultDto | undefined;

    for (let index = 0; index < 12; index += 1) {
      const item = state.item;

      if (!item) {
        throw new Error(`Missing item at ordinal ${index}.`);
      }

      const row = await itemRow(item.id);
      now += 5_000;
      const result = await submitAnswer(handle.db, {
        attemptId: state.attempt.id,
        profileId: profile.id,
        itemId: item.id,
        response: answerKeyFor(row),
        now,
      });

      if (index < 11) {
        state = { attempt: result.attempt, item: result.item, result: null };
      } else {
        completed = result;
      }
    }

    if (!completed?.result) {
      throw new Error('Expected a completed result.');
    }

    const rows = await handle.db
      .select()
      .from(leaderboardEntries)
      .where(eq(leaderboardEntries.profileId, profile.id));
    const overall = rows.find((row) => row.domain === 'overall');

    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((row) => row.domain))).toEqual(new Set(['overall', ...DOMAIN_CODES]));
    expect(overall?.iq).toBe(completed.result.iq);
    expect(overall?.isSynthetic).toBe(false);
    expect(rows.every((row) => row.mode === 'quick')).toBe(true);

    const exported = await getProfileExport(handle.db, profile.id);
    expect(exported.leaderboard).toHaveLength(6);
  });

  it('returns the stored next state for a replayed answer without advancing', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    const row = await itemRow(state.item.id);
    const response = answerKeyFor(row);
    const first = await submitAnswer(handle.db, {
      attemptId: state.attempt.id,
      profileId: profile.id,
      itemId: state.item.id,
      response,
      now: 15_000,
    });
    const replay = await submitAnswer(handle.db, {
      attemptId: state.attempt.id,
      profileId: profile.id,
      itemId: state.item.id,
      response,
      now: 20_000,
    });
    const rows = await handle.db
      .select()
      .from(attemptItems)
      .where(eq(attemptItems.attemptId, state.attempt.id));

    expect(replay.feedback).toMatchObject({ accepted: true, idempotent: true, timedOut: false });
    expect(replay.item?.id).toBe(first.item?.id);
    expect(replay.attempt.answeredItems).toBe(1);
    expect(rows).toHaveLength(2);
  });

  it('serializes concurrent duplicate submissions', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    const row = await itemRow(state.item.id);
    const response = answerKeyFor(row);
    const submission = {
      attemptId: state.attempt.id,
      profileId: profile.id,
      itemId: state.item.id,
      response,
      now: 15_000,
    };
    const results = await Promise.all([
      submitAnswer(handle.db, submission),
      submitAnswer(handle.db, submission),
    ]);
    const rows = await handle.db
      .select()
      .from(attemptItems)
      .where(eq(attemptItems.attemptId, state.attempt.id));

    expect(results.map((result) => result.feedback.idempotent).sort()).toEqual([false, true]);
    expect(results.every((result) => result.attempt.answeredItems === 1)).toBe(true);
    expect(new Set(results.map((result) => result.item?.id)).size).toBe(1);
    expect(rows).toHaveLength(2);
  });

  it('enforces attempt ownership', async () => {
    const owner = await makeProfile();
    const stranger = await makeProfile({ avatar: 'orbit' });
    const state = await startAttempt(owner.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    await expect(getAttemptState(handle.db, state.attempt.id, stranger.id)).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(
      submitAnswer(handle.db, {
        attemptId: state.attempt.id,
        profileId: stranger.id,
        itemId: state.item.id,
        response: { kind: 'choice', optionId: 'option-1' },
        now: 15_000,
      }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('grades a wrong answer without exposing correctness during the test', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    const row = await itemRow(state.item.id);
    const result = await submitAnswer(handle.db, {
      attemptId: state.attempt.id,
      profileId: profile.id,
      itemId: state.item.id,
      response: wrongAnswer(state.item.payload, answerKeyFor(row)),
      now: 15_000,
    });
    const updated = await itemRow(state.item.id);

    expect(result.feedback).toMatchObject({ accepted: true, idempotent: false });
    expect(result.result).toBeNull();
    expect('correct' in result).toBe(false);
    expect('correct' in result.feedback).toBe(false);
    expect(updated.correct).toBe(false);
  });

  it('rejects a response with the wrong interaction shape', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    await expect(
      submitAnswer(handle.db, {
        attemptId: state.attempt.id,
        profileId: profile.id,
        itemId: state.item.id,
        response: { kind: 'nback', responses: [true] },
        now: 15_000,
      }),
    ).rejects.toMatchObject({ code: 'invalid_response' });

    const row = await itemRow(state.item.id);
    expect(row.answeredAt).toBeNull();
  });

  it('records a late timed answer as a timeout, but not in calm mode', async () => {
    const profile = await makeProfile();
    const timed = await startAttempt(profile.id);

    if (!timed.item) {
      throw new Error('Expected a served item.');
    }

    const timedRow = await itemRow(timed.item.id);
    const timedPayload: ClientPuzzleItem = { ...timed.item.payload, timeLimitMs: 1_000 };

    await handle.db
      .update(attemptItems)
      .set({ payload: timedPayload as unknown as JsonRecord, servedAt: 10_000 })
      .where(eq(attemptItems.id, timed.item.id));

    const timedResult = await submitAnswer(handle.db, {
      attemptId: timed.attempt.id,
      profileId: profile.id,
      itemId: timed.item.id,
      response: answerKeyFor(timedRow),
      now: 20_000,
    });
    const storedTimeout = await itemRow(timed.item.id);

    expect(timedResult.feedback.timedOut).toBe(true);
    expect(storedTimeout.correct).toBe(false);
    expect(storedTimeout.response).toEqual({ kind: 'timeout' });

    const calm = await startAttempt(profile.id, true);

    if (!calm.item) {
      throw new Error('Expected a calm-mode item.');
    }

    const calmRow = await itemRow(calm.item.id);
    const calmPayload: ClientPuzzleItem = { ...calm.item.payload, timeLimitMs: 1_000 };

    await handle.db
      .update(attemptItems)
      .set({ payload: calmPayload as unknown as JsonRecord, servedAt: 10_000 })
      .where(eq(attemptItems.id, calm.item.id));

    const calmResult = await submitAnswer(handle.db, {
      attemptId: calm.attempt.id,
      profileId: profile.id,
      itemId: calm.item.id,
      response: answerKeyFor(calmRow),
      now: 20_000,
    });
    const storedCalm = await itemRow(calm.item.id);

    expect(calmResult.feedback.timedOut).toBe(false);
    expect(storedCalm.correct).toBe(true);
  });

  it('exports and deletes a profile without answer material', async () => {
    const profile = await makeProfile();
    const state = await startAttempt(profile.id);

    if (!state.item) {
      throw new Error('Expected a served item.');
    }

    const row = await itemRow(state.item.id);

    await submitAnswer(handle.db, {
      attemptId: state.attempt.id,
      profileId: profile.id,
      itemId: state.item.id,
      response: answerKeyFor(row),
      now: 15_000,
    });

    const exported = await getProfileExport(handle.db, profile.id, { now: 30_000 });
    const json = JSON.stringify(exported);

    expect(exported.profile.id).toBe(profile.id);
    expect(exported.attempts).toHaveLength(1);
    expect(exported.attempts[0]?.items).toHaveLength(2);
    expect(json).not.toContain('answerKey');
    expect(json).not.toContain('analysis');

    await deleteProfile(handle.db, profile.id);

    expect(await getProfile(handle.db, profile.id)).toBeNull();
    expect(await handle.db.select().from(attempts)).toHaveLength(0);
    expect(await handle.db.select().from(attemptItems)).toHaveLength(0);
  });

  it('defaults kids to leaderboard-off and validates request shapes', async () => {
    const profile = await makeProfile({
      ageGroup: 'kids',
      leaderboardOptIn: true,
      nickname: '  Star Kid  ',
    });

    expect(profile).toMatchObject({
      nickname: 'Star Kid',
      ageGroup: 'kids',
      leaderboardOptIn: false,
    });

    const defaulted = await makeProfile({ nickname: undefined, avatar: 'orbit' });
    expect(defaulted.nickname.startsWith('Orbit ')).toBe(true);

    expect(
      CreateProfileSchema.safeParse({
        nickname: '<script>',
        avatar: 'nova',
        ageGroup: 'adults',
      }).success,
    ).toBe(false);
    expect(CreateAttemptSchema.parse({ mode: 'quick' })).toMatchObject({ calmMode: false });
    expect(
      SubmitAnswerSchema.safeParse({
        itemId: 'not-a-uuid',
        response: { kind: 'choice', optionId: 'option-1' },
      }).success,
    ).toBe(false);
  });

  it('applies the timeout grace period only to timed, non-calm items', () => {
    expect(
      isAnswerTimedOut({ calmMode: false, timeLimitMs: 12_000, serverLatencyMs: 13_000 }),
    ).toBe(false);
    expect(
      isAnswerTimedOut({ calmMode: false, timeLimitMs: 12_000, serverLatencyMs: 13_001 }),
    ).toBe(true);
    expect(isAnswerTimedOut({ calmMode: true, timeLimitMs: 12_000, serverLatencyMs: 30_000 })).toBe(
      false,
    );
    expect(
      isAnswerTimedOut({ calmMode: false, timeLimitMs: undefined, serverLatencyMs: 30_000 }),
    ).toBe(false);
  });
});
