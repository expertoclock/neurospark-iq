import { NextResponse } from 'next/server';

import { getDb } from '@/lib/db/client';
import { checkDatabaseHealth, type DatabaseHealth } from '@/lib/db/health';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  let database: DatabaseHealth;

  try {
    database = await checkDatabaseHealth(getDb());
  } catch {
    database = {
      status: 'error',
      writable: false,
      latencyMs: 0,
    };
  }

  const healthy = database.status === 'ok';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'error',
      app: 'neurospark-iq',
      checks: {
        web: { status: 'ok' },
        db: database,
        llm: { status: 'not-configured' },
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
