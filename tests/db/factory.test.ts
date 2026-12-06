import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  createDatabaseHandle,
  initializeDatabaseHandle,
  migrateDatabase,
  type DatabaseHandle,
} from '@/lib/db/factory';
import { checkDatabaseHealth } from '@/lib/db/health';
import { appMeta, attemptItems, attempts, profiles } from '@/lib/db/schema';

let directory: string;
let handle: DatabaseHandle;

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'neurospark-db-'));
  handle = createDatabaseHandle({ url: `file:${join(directory, 'test.db')}` });
  await initializeDatabaseHandle(handle.client);
  await migrateDatabase(handle.db);
  await migrateDatabase(handle.db);
});

beforeEach(async () => {
  await handle.db.delete(profiles);
  await handle.db.delete(appMeta);
});

afterAll(async () => {
  await handle.client.close();
  rmSync(directory, { recursive: true, force: true });
});

async function createProfileAndAttempt() {
  const now = Date.now();
  const profileId = randomUUID();
  const attemptId = randomUUID();

  await handle.db.insert(profiles).values({
    id: profileId,
    nickname: 'Nova 01',
    avatar: 'nova',
    ageGroup: 'adults',
    leaderboardOptIn: true,
    createdAt: now,
    updatedAt: now,
  });

  await handle.db.insert(attempts).values({
    id: attemptId,
    profileId,
    mode: 'quick',
    status: 'in_progress',
    calmMode: false,
    startedAt: now,
    validityFlags: [],
    createdAt: now,
    updatedAt: now,
  });

  return { profileId, attemptId, now };
}

describe('database factory', () => {
  it('enables WAL and foreign keys', async () => {
    const journal = await handle.client.execute('PRAGMA journal_mode');
    const foreignKeys = await handle.client.execute('PRAGMA foreign_keys');

    expect(String(journal.rows[0]?.['journal_mode'])).toBe('wal');
    expect(Number(foreignKeys.rows[0]?.['foreign_keys'])).toBe(1);
  });

  it('persists JSON payloads and enforces unique ordinals', async () => {
    const { attemptId, now } = await createProfileAndAttempt();
    const itemId = randomUUID();

    await handle.db.insert(attemptItems).values({
      id: itemId,
      attemptId,
      ordinal: 0,
      domain: 'Gf',
      generator: 'gf.matrix',
      generatorVersion: 1,
      seed: 'seed-1',
      difficulty: 0.2,
      discrimination: 1.1,
      payload: { scene: { cells: [] }, options: [] },
      answerKey: { correctOptionId: 'option-a' },
      solutionTrace: { steps: ['constant'] },
      servedAt: now,
      thetaBefore: 0,
      seBefore: 1,
    });

    const stored = await handle.db.select().from(attemptItems).where(eq(attemptItems.id, itemId));

    expect(stored[0]?.payload).toEqual({ scene: { cells: [] }, options: [] });
    expect(stored[0]?.answerKey).toEqual({ correctOptionId: 'option-a' });

    await expect(
      handle.db.insert(attemptItems).values({
        id: randomUUID(),
        attemptId,
        ordinal: 0,
        domain: 'Gf',
        generator: 'gf.matrix',
        generatorVersion: 1,
        seed: 'seed-2',
        difficulty: 0,
        discrimination: 1,
        payload: {},
        answerKey: {},
        servedAt: now,
        thetaBefore: 0,
        seBefore: 1,
      }),
    ).rejects.toThrow();
  });

  it('cascades profile deletion through attempts and items', async () => {
    const { profileId, attemptId, now } = await createProfileAndAttempt();

    await handle.db.insert(attemptItems).values({
      id: randomUUID(),
      attemptId,
      ordinal: 0,
      domain: 'Gv',
      generator: 'gv.rotation',
      generatorVersion: 1,
      seed: 'seed-3',
      difficulty: -0.4,
      discrimination: 1.3,
      payload: {},
      answerKey: {},
      servedAt: now,
      thetaBefore: 0,
      seBefore: 1,
    });

    await handle.db.delete(profiles).where(eq(profiles.id, profileId));

    expect(await handle.db.select().from(attempts)).toHaveLength(0);
    expect(await handle.db.select().from(attemptItems)).toHaveLength(0);
  });

  it('reports a writable database', async () => {
    const health = await checkDatabaseHealth(handle.db);

    expect(health).toMatchObject({ status: 'ok', writable: true });
    expect(health.latencyMs).toBeGreaterThanOrEqual(0);

    const meta = await handle.db.select().from(appMeta);
    expect(meta.some((row) => row.key === 'health:last-write')).toBe(true);
  });
});
