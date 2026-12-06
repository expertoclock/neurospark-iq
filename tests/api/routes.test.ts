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
import { attemptItems, profiles } from '@/lib/db/schema';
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
});
