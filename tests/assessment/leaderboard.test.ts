import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { DomainScoreMap, JsonRecord, NewLeaderboardEntry } from '@/lib/db/schema';
import { createSyntheticLeaderboardEntries } from '@/lib/db/seed-data';
import { attemptItems, attempts, leaderboardEntries, profiles } from '@/lib/db/schema';
import {
  createDatabaseHandle,
  initializeDatabaseHandle,
  migrateDatabase,
  type DatabaseHandle,
} from '@/lib/db/factory';
import {
  getLeaderboard,
  setLeaderboardOptIn,
  syncLeaderboardForCompletion,
  upsertLeaderboardRows,
} from '@/lib/assessment/leaderboard';
import { listAttemptHistory } from '@/lib/assessment/history';
import { createProfile } from '@/lib/assessment/service';

let directory: string;
let handle: DatabaseHandle;

const DOMAINS: DomainScoreMap = {
  Gf: { index: 118, ciLow: 101, ciHigh: 132, percentile: 88, items: 5, correct: 4 },
  Gv: { index: 112, ciLow: 95, ciHigh: 128, percentile: 79, items: 5, correct: 3 },
  Gq: { index: 121, ciLow: 104, ciHigh: 136, percentile: 92, items: 5, correct: 5 },
  Gwm: { index: 105, ciLow: 88, ciHigh: 122, percentile: 63, items: 5, correct: 3 },
  Gs: { index: 109, ciLow: 92, ciHigh: 126, percentile: 73, items: 5, correct: 4 },
};

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'neurospark-leaderboard-'));
  handle = createDatabaseHandle({ url: `file:${join(directory, 'test.db')}` });
  await initializeDatabaseHandle(handle.client);
  await migrateDatabase(handle.db);
});

beforeEach(async () => {
  await handle.db.delete(leaderboardEntries);
  await handle.db.delete(profiles);
});

afterAll(async () => {
  await handle.client.close();
  rmSync(directory, { recursive: true, force: true });
});

async function seedDemo(): Promise<NewLeaderboardEntry[]> {
  const rows = createSyntheticLeaderboardEntries({ perStratum: 3 });
  await handle.db.insert(leaderboardEntries).values(rows);
  return rows;
}

async function makeProfile(overrides: Partial<Parameters<typeof createProfile>[1]> = {}) {
  return createProfile(
    handle.db,
    {
      avatar: 'nova',
      ageGroup: 'adults',
      leaderboardOptIn: false,
      ...overrides,
    },
    { id: randomUUID(), now: 1_000 },
  );
}

async function insertAttempt(input: {
  profileId: string;
  status?: 'in_progress' | 'completed' | 'abandoned';
  startedAt?: number;
  iq?: number;
  percentile?: number;
  tier?: 'gold' | 'silver' | 'platinum';
  mode?: 'quick' | 'standard' | 'deep';
}): Promise<string> {
  const id = randomUUID();
  const status = input.status ?? 'completed';
  const now = input.startedAt ?? 10_000;

  await handle.db.insert(attempts).values({
    id,
    profileId: input.profileId,
    mode: input.mode ?? 'quick',
    status,
    calmMode: false,
    startedAt: now,
    completedAt: status === 'completed' ? now + 60_000 : null,
    durationMs: status === 'completed' ? 60_000 : null,
    theta: status === 'completed' ? 1.1 : null,
    se: status === 'completed' ? 0.32 : null,
    iq: status === 'completed' ? (input.iq ?? 116) : null,
    ciLow: status === 'completed' ? 99 : null,
    ciHigh: status === 'completed' ? 131 : null,
    percentile: status === 'completed' ? (input.percentile ?? 86) : null,
    agePercentile: status === 'completed' ? (input.percentile ?? 86) : null,
    tier: status === 'completed' ? (input.tier ?? 'gold') : null,
    validity: status === 'completed' ? 'valid' : null,
    validityFlags: [],
    domainScores: status === 'completed' ? DOMAINS : null,
    normVersion: 'demo-2026-12',
    engineVersion: '2pl-eap-v1',
    itemParamsVersion: 'synthetic-bank-v1',
    createdAt: now,
    updatedAt: now,
  });

  return id;
}

async function insertItem(attemptId: string, ordinal: number, answered: boolean): Promise<void> {
  await handle.db.insert(attemptItems).values({
    id: randomUUID(),
    attemptId,
    ordinal,
    domain: 'Gf',
    generator: 'gf.matrix',
    generatorVersion: 1,
    seed: `seed-${ordinal}`,
    params: {},
    difficulty: 0,
    discrimination: 1,
    payload: {} as JsonRecord,
    answerKey: {} as JsonRecord,
    servedAt: 10_000 + ordinal * 1_000,
    thetaBefore: 0,
    seBefore: 1,
    answeredAt: answered ? 11_000 + ordinal * 1_000 : null,
    correct: answered ? true : null,
  });
}

describe('leaderboard service', () => {
  it('ranks, filters, limits, and marks synthetic entries', async () => {
    await seedDemo();
    const page = await getLeaderboard(handle.db, {
      mode: 'quick',
      ageGroup: 'all',
      domain: 'overall',
      limit: 5,
    });

    expect(page.isDemo).toBe(true);
    expect(page.total).toBe(12);
    expect(page.entries).toHaveLength(5);
    expect(page.entries.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(page.entries.every((entry) => entry.isSynthetic)).toBe(true);
    expect(page.entries[0]?.iq ?? 0).toBeGreaterThanOrEqual(page.entries[4]?.iq ?? 0);

    const kids = await getLeaderboard(handle.db, {
      mode: 'quick',
      ageGroup: 'kids',
      domain: 'overall',
      limit: 25,
    });

    expect(kids.total).toBe(3);
    expect(kids.entries.every((entry) => entry.ageGroup === 'kids')).toBe(true);
  });

  it('ranks domain boards by the domain index', async () => {
    await seedDemo();
    const page = await getLeaderboard(handle.db, {
      mode: 'standard',
      ageGroup: 'all',
      domain: 'Gf',
      limit: 5,
    });

    expect(page.entries).toHaveLength(5);
    expect(page.entries.every((entry) => entry.domain === 'Gf')).toBe(true);
    expect(page.entries.every((entry) => entry.domainIndex !== null)).toBe(true);
    expect(page.entries[0]?.domainIndex ?? 0).toBeGreaterThanOrEqual(
      page.entries[4]?.domainIndex ?? 0,
    );
  });

  it('keeps only the best real entry per profile, mode, and board', async () => {
    const profile = await makeProfile({ leaderboardOptIn: true });
    const attemptId = await insertAttempt({ profileId: profile.id });
    const base = {
      profileId: profile.id,
      attemptId,
      nickname: profile.nickname,
      avatar: profile.avatar,
      ageGroup: profile.ageGroup,
      mode: 'quick' as const,
      domain: 'overall' as const,
      percentile: 95,
      tier: 'gold',
      domainIndex: null,
      domainPercentile: null,
      createdAt: 20_000,
    };

    await upsertLeaderboardRows(handle.db, [{ ...base, iq: 120 }]);
    await upsertLeaderboardRows(handle.db, [{ ...base, iq: 110 }]);

    let rows = await handle.db
      .select()
      .from(leaderboardEntries)
      .where(
        and(eq(leaderboardEntries.profileId, profile.id), eq(leaderboardEntries.mode, 'quick')),
      );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.iq).toBe(120);
    expect(rows[0]?.isSynthetic).toBe(false);

    await upsertLeaderboardRows(handle.db, [{ ...base, iq: 130 }]);
    rows = await handle.db
      .select()
      .from(leaderboardEntries)
      .where(eq(leaderboardEntries.profileId, profile.id));

    expect(rows[0]?.iq).toBe(130);
  });

  it('syncs overall and domain rows after opt-in completion', async () => {
    const profile = await makeProfile({ leaderboardOptIn: true });
    const attemptId = await insertAttempt({ profileId: profile.id });

    await syncLeaderboardForCompletion(handle.db, {
      profile,
      attemptId,
      mode: 'quick',
      fullScale: { iq: 121, percentile: 92, tier: 'platinum' },
      domains: DOMAINS,
      now: 30_000,
    });

    const rows = await handle.db
      .select()
      .from(leaderboardEntries)
      .where(eq(leaderboardEntries.profileId, profile.id));

    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.domain === 'overall')?.iq).toBe(121);
    expect(rows.find((row) => row.domain === 'Gq')?.domainIndex).toBe(121);
    expect(rows.every((row) => row.isSynthetic === false)).toBe(true);
  });

  it('does not sync when the profile is opted out or a kid', async () => {
    const optedOut = await makeProfile({ leaderboardOptIn: false });
    const optedOutAttempt = await insertAttempt({ profileId: optedOut.id });
    await syncLeaderboardForCompletion(handle.db, {
      profile: optedOut,
      attemptId: optedOutAttempt,
      mode: 'quick',
      fullScale: { iq: 130, percentile: 98, tier: 'diamond' },
      domains: DOMAINS,
      now: 30_000,
    });

    const kid = await makeProfile({ ageGroup: 'kids', leaderboardOptIn: true });
    expect(kid.leaderboardOptIn).toBe(false);
    const kidAttempt = await insertAttempt({ profileId: kid.id });
    await syncLeaderboardForCompletion(handle.db, {
      profile: kid,
      attemptId: kidAttempt,
      mode: 'quick',
      fullScale: { iq: 130, percentile: 98, tier: 'diamond' },
      domains: DOMAINS,
      now: 30_000,
    });

    expect(await handle.db.select().from(leaderboardEntries)).toHaveLength(0);
  });

  it('removes entries on opt-out and backfills the best completed attempt on opt-in', async () => {
    const profile = await makeProfile({ leaderboardOptIn: false });
    await insertAttempt({ profileId: profile.id, iq: 110, startedAt: 1_000 });
    await insertAttempt({ profileId: profile.id, iq: 126, startedAt: 2_000, mode: 'standard' });
    await insertAttempt({ profileId: profile.id, iq: 118, startedAt: 3_000, mode: 'quick' });

    const optedIn = await setLeaderboardOptIn(handle.db, profile.id, true, 40_000);
    expect(optedIn.leaderboardOptIn).toBe(true);

    const entries = await handle.db
      .select()
      .from(leaderboardEntries)
      .where(eq(leaderboardEntries.profileId, profile.id));

    expect(entries).toHaveLength(12);
    expect(entries.find((row) => row.mode === 'quick' && row.domain === 'overall')?.iq).toBe(118);
    expect(entries.find((row) => row.mode === 'standard' && row.domain === 'overall')?.iq).toBe(
      126,
    );

    await setLeaderboardOptIn(handle.db, profile.id, false, 50_000);
    expect(
      await handle.db
        .select()
        .from(leaderboardEntries)
        .where(eq(leaderboardEntries.profileId, profile.id)),
    ).toHaveLength(0);
  });

  it('rejects leaderboard opt-in for kids profiles', async () => {
    const kid = await makeProfile({ ageGroup: 'kids', leaderboardOptIn: false });

    await expect(setLeaderboardOptIn(handle.db, kid.id, true)).rejects.toMatchObject({
      status: 400,
      code: 'leaderboard_unavailable',
    });
  });
});

describe('attempt history', () => {
  it('returns owned attempts newest first with answered counts', async () => {
    const profile = await makeProfile();
    const older = await insertAttempt({ profileId: profile.id, startedAt: 1_000, iq: 108 });
    const newer = await insertAttempt({
      profileId: profile.id,
      startedAt: 2_000,
      status: 'in_progress',
    });

    await insertItem(older, 0, true);
    await insertItem(older, 1, true);
    await insertItem(newer, 0, true);
    await insertItem(newer, 1, false);

    const history = await listAttemptHistory(handle.db, profile.id);

    expect(history).toHaveLength(2);
    expect(history[0]?.id).toBe(newer);
    expect(history[0]).toMatchObject({
      status: 'in_progress',
      answeredItems: 1,
      totalItems: 12,
    });
    expect(history[1]).toMatchObject({
      id: older,
      status: 'completed',
      iq: 108,
      answeredItems: 2,
      totalItems: 12,
    });
    expect(history[1]?.validityFlags).toEqual([]);
  });

  it('does not expose another profile history', async () => {
    const owner = await makeProfile();
    const other = await makeProfile({ avatar: 'orbit' });
    await insertAttempt({ profileId: owner.id });

    expect(await listAttemptHistory(handle.db, other.id)).toEqual([]);
  });

  it('rejects invalid limits', async () => {
    const profile = await makeProfile();
    await expect(listAttemptHistory(handle.db, profile.id, 0)).rejects.toThrow(/limit/);
    await expect(listAttemptHistory(handle.db, profile.id, 101)).rejects.toThrow(/limit/);
  });
});
