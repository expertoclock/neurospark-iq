import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetRateLimitsForTests } from '@/lib/api/rate-limit';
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
  leaderboardEntries,
  profiles,
  type DomainScoreMap,
} from '@/lib/db/schema';
import { createSyntheticLeaderboardEntries } from '@/lib/db/seed-data';
import { resetServerEnvForTests } from '@/lib/env';
import { AnswerKeySchema } from '@/lib/puzzles/core/contracts';

const holder = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock('@/lib/db/client', () => ({
  getDb: () => {
    if (!holder.db) {
      throw new Error('Test database is not ready.');
    }

    return holder.db;
  },
}));

vi.mock('@/lib/logging/logger', () => {
  const log = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };

  return {
    getLogger: () => ({
      child: () => log,
    }),
  };
});

const ORIGIN = 'http://localhost:3000';
const SECRET = 'route-test-secret-0123456789-abcdefghijkl';

let directory: string;
let handle: DatabaseHandle;

async function profileRoute() {
  return import('@/app/api/profiles/route');
}

async function attemptsRoute() {
  return import('@/app/api/attempts/route');
}

async function attemptRoute() {
  return import('@/app/api/attempts/[id]/route');
}

async function answersRoute() {
  return import('@/app/api/attempts/[id]/answers/route');
}

async function reportRoute() {
  return import('@/app/api/attempts/[id]/report/route');
}

function post(url: string, body: unknown, cookie?: string, origin = ORIGIN): NextRequest {
  const headers = new Headers({
    origin,
    'content-type': 'application/json',
  });

  if (cookie) {
    headers.set('cookie', cookie);
  }

  return new NextRequest(url, { method: 'POST', headers, body: JSON.stringify(body) });
}

function cookieFrom(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  const cookie = setCookie?.split(';')[0];

  if (!cookie) {
    throw new Error('Expected a profile cookie.');
  }

  return cookie;
}

const DOMAINS: DomainScoreMap = {
  Gf: { index: 120, ciLow: 95, ciHigh: 146, percentile: 91, items: 3, correct: 3 },
  Gv: { index: 117, ciLow: 90, ciHigh: 144, percentile: 87, items: 3, correct: 3 },
  Gq: { index: 111, ciLow: 81, ciHigh: 140, percentile: 76, items: 2, correct: 2 },
  Gwm: { index: 119, ciLow: 92, ciHigh: 146, percentile: 90, items: 2, correct: 2 },
  Gs: { index: 114, ciLow: 85, ciHigh: 142, percentile: 82, items: 2, correct: 2 },
};

async function createCompletedAttempt(profileId: string): Promise<string> {
  const attemptId = `attempt-${profileId}`;

  await handle.db.insert(attempts).values({
    id: attemptId,
    profileId,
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

  return attemptId;
}

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'neurospark-routes-'));
  handle = createDatabaseHandle({ url: `file:${join(directory, 'test.db')}` });
  await initializeDatabaseHandle(handle.client);
  await migrateDatabase(handle.db);
  holder.db = handle.db;
  process.env.APP_SECRET = SECRET;
  process.env.APP_URL = ORIGIN;
  resetServerEnvForTests();
});

beforeEach(async () => {
  await handle.db.delete(aiEvents);
  await handle.db.delete(leaderboardEntries);
  await handle.db.delete(profiles);
  resetRateLimitsForTests();
});

afterAll(async () => {
  await handle.client.close();
  rmSync(directory, { recursive: true, force: true });
});

describe('assessment API routes', () => {
  it('creates a profile, starts an attempt, serves items, and deletes the profile', async () => {
    const profilesRoute = await profileRoute();
    const create = await profilesRoute.POST(
      post('http://localhost:3000/api/profiles', {
        nickname: 'Route Test',
        avatar: 'nova',
        ageGroup: 'adults',
        leaderboardOptIn: false,
      }),
    );
    const createBody = (await create.json()) as { profile: { id: string; nickname: string } };
    const cookie = cookieFrom(create);

    expect(create.status).toBe(201);
    expect(createBody.profile.nickname).toBe('Route Test');
    expect(create.headers.get('set-cookie')).toContain('HttpOnly');
    expect(create.headers.get('set-cookie')).toContain('SameSite=lax');

    const attempts = await attemptsRoute();
    const attemptResponse = await attempts.POST(
      post('http://localhost:3000/api/attempts', { mode: 'quick' }, cookie),
    );
    const state = (await attemptResponse.json()) as {
      attempt: { id: string; status: string; answeredItems: number };
      item: { id: string; payload: { id: string } };
      result: null;
    };

    expect(attemptResponse.status).toBe(201);
    expect(state.attempt.status).toBe('in_progress');
    expect(state.item.id).toBeTruthy();
    expect(JSON.stringify(state)).not.toContain('answerKey');

    const currentRows = await handle.db
      .select()
      .from(attemptItems)
      .where(eq(attemptItems.id, state.item.id));
    const current = currentRows[0];

    if (!current) {
      throw new Error('Expected a stored item.');
    }

    const answers = await answersRoute();
    const answerResponse = await answers.POST(
      post(
        `http://localhost:3000/api/attempts/${state.attempt.id}/answers`,
        {
          itemId: state.item.id,
          response: AnswerKeySchema.parse(current.answerKey),
          clientLatencyMs: 900,
        },
        cookie,
      ),
      { params: Promise.resolve({ id: state.attempt.id }) },
    );
    const answered = (await answerResponse.json()) as {
      attempt: { answeredItems: number };
      item: { id: string };
      feedback: { accepted: boolean; idempotent: boolean };
    };

    expect(answerResponse.status).toBe(200);
    expect(answered.attempt.answeredItems).toBe(1);
    expect(answered.item.id).not.toBe(state.item.id);
    expect(answered.feedback).toEqual({ accepted: true, timedOut: false, idempotent: false });

    const detailRoute = await attemptRoute();
    const detailResponse = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/attempts/${state.attempt.id}`, {
        headers: { cookie },
      }),
      { params: Promise.resolve({ id: state.attempt.id }) },
    );

    expect(detailResponse.status).toBe(200);
    expect(JSON.stringify(await detailResponse.json())).not.toContain('answerKey');

    const historyResponse = await attempts.GET(
      new NextRequest('http://localhost:3000/api/attempts', {
        headers: { cookie },
      }),
    );
    const history = (await historyResponse.json()) as {
      attempts: Array<{ id: string; status: string }>;
    };

    expect(historyResponse.status).toBe(200);
    expect(history.attempts).toHaveLength(1);
    expect(history.attempts[0]?.id).toBe(state.attempt.id);
    expect(JSON.stringify(history)).not.toContain('answerKey');

    const patchResponse = await (
      await import('@/app/api/profiles/me/route')
    ).PATCH(
      new NextRequest('http://localhost:3000/api/profiles/me', {
        method: 'PATCH',
        headers: { origin: ORIGIN, 'content-type': 'application/json', cookie },
        body: JSON.stringify({ leaderboardOptIn: true }),
      }),
    );
    const patched = (await patchResponse.json()) as { profile: { leaderboardOptIn: boolean } };

    expect(patchResponse.status).toBe(200);
    expect(patched.profile.leaderboardOptIn).toBe(true);

    const meRoute = await import('@/app/api/profiles/me/route');
    const deleteResponse = await meRoute.DELETE(
      new NextRequest('http://localhost:3000/api/profiles/me', {
        method: 'DELETE',
        headers: { origin: ORIGIN, cookie },
      }),
    );

    expect(deleteResponse.status).toBe(204);
    expect(deleteResponse.headers.get('set-cookie')).toContain('Max-Age=0');

    const unauthorized = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/attempts/${state.attempt.id}`, {
        headers: { cookie },
      }),
      { params: Promise.resolve({ id: state.attempt.id }) },
    );

    expect(unauthorized.status).toBe(404);
  });

  it('rejects missing sessions and cross-origin mutations', async () => {
    const attempts = await attemptsRoute();
    const missingSession = await attempts.POST(
      post('http://localhost:3000/api/attempts', { mode: 'quick' }),
    );

    expect(missingSession.status).toBe(401);

    const profileRouteModule = await profileRoute();
    const crossOrigin = await profileRouteModule.POST(
      post(
        'http://localhost:3000/api/profiles',
        { avatar: 'nova', ageGroup: 'adults', leaderboardOptIn: false },
        undefined,
        'https://evil.example',
      ),
    );

    expect(crossOrigin.status).toBe(403);
    expect(await handle.db.select().from(profiles)).toHaveLength(0);
  });

  it('serves a filtered public leaderboard', async () => {
    await handle.db
      .insert(leaderboardEntries)
      .values(createSyntheticLeaderboardEntries({ perStratum: 2 }));
    const leaderboard = await import('@/app/api/leaderboard/route');
    const response = await leaderboard.GET(
      new NextRequest(
        'http://localhost:3000/api/leaderboard?mode=quick&ageGroup=all&domain=overall&limit=5',
      ),
    );
    const body = (await response.json()) as {
      isDemo: boolean;
      total: number;
      entries: Array<{ rank: number; isSynthetic: boolean }>;
    };

    expect(response.status).toBe(200);
    expect(body.isDemo).toBe(true);
    expect(body.total).toBe(8);
    expect(body.entries).toHaveLength(5);
    expect(body.entries.every((entry) => entry.isSynthetic)).toBe(true);
    expect(body.entries.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('serves a template coach report only to the owning profile', async () => {
    const profilesRoute = await profileRoute();
    const create = await profilesRoute.POST(
      post('http://localhost:3000/api/profiles', {
        avatar: 'nova',
        ageGroup: 'adults',
        leaderboardOptIn: false,
      }),
    );
    const { profile } = (await create.json()) as { profile: { id: string } };
    const cookie = cookieFrom(create);
    const attemptId = await createCompletedAttempt(profile.id);
    const report = await reportRoute();
    const context = { params: Promise.resolve({ id: attemptId }) };

    const crossOrigin = await report.POST(
      post(
        `http://localhost:3000/api/attempts/${attemptId}/report`,
        { fallback: true },
        cookie,
        'https://evil.example',
      ),
      context,
    );
    expect(crossOrigin.status).toBe(403);

    const missingSession = await report.POST(
      post(`http://localhost:3000/api/attempts/${attemptId}/report`, { fallback: true }),
      context,
    );
    expect(missingSession.status).toBe(401);

    const otherCreate = await profilesRoute.POST(
      post('http://localhost:3000/api/profiles', {
        avatar: 'orbit',
        ageGroup: 'adults',
        leaderboardOptIn: false,
      }),
    );
    const otherCookie = cookieFrom(otherCreate);
    const foreign = await report.POST(
      post(
        `http://localhost:3000/api/attempts/${attemptId}/report`,
        { fallback: true },
        otherCookie,
      ),
      context,
    );
    expect(foreign.status).toBe(404);

    const response = await report.POST(
      post(`http://localhost:3000/api/attempts/${attemptId}/report`, { fallback: true }, cookie),
      context,
    );
    const body = JSON.parse(await response.text()) as {
      source: string;
      disclaimer: string;
      summary: string;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('x-report-source')).toBe('template');
    expect(body.source).toBe('template');
    expect(body.disclaimer).toBe('Demo norms; not a clinical assessment.');
    expect(body.summary).toContain('IQ 118');

    const events = await handle.db.select().from(aiEvents);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ source: 'template', status: 'disabled' });
  });

  it('returns the template after the report rate limit is exhausted', async () => {
    const profilesRoute = await profileRoute();
    const create = await profilesRoute.POST(
      post('http://localhost:3000/api/profiles', {
        avatar: 'ripple',
        ageGroup: 'adults',
        leaderboardOptIn: false,
      }),
    );
    const { profile } = (await create.json()) as { profile: { id: string } };
    const cookie = cookieFrom(create);
    const attemptId = await createCompletedAttempt(profile.id);
    const report = await reportRoute();
    const context = { params: Promise.resolve({ id: attemptId }) };

    for (let request = 0; request < 11; request += 1) {
      const response = await report.POST(
        post(`http://localhost:3000/api/attempts/${attemptId}/report`, { fallback: true }, cookie),
        context,
      );
      const body = JSON.parse(await response.text()) as { source: string };

      expect(response.status).toBe(200);
      expect(body.source).toBe('template');
    }

    const events = await handle.db.select().from(aiEvents);
    const statuses = events.map((event) => event.status).sort();

    expect(statuses.filter((status) => status === 'disabled')).toHaveLength(10);
    expect(statuses.filter((status) => status === 'rate_limited')).toHaveLength(1);
  });
});
