import { NextResponse } from 'next/server';

import { checkLlmHealth, type LlmHealth } from '@/lib/ai/health';
import { getDb } from '@/lib/db/client';
import { checkDatabaseHealth, type DatabaseHealth } from '@/lib/db/health';
import { getServerEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function llmHealth(): Promise<LlmHealth> {
  try {
    const env = getServerEnv();

    return await checkLlmHealth({
      enabled: env.LLM_ENABLED,
      baseUrl: env.OLLAMA_BASE_URL,
      model: env.LLM_MODEL,
    });
  } catch {
    return { status: 'degraded-fallback' };
  }
}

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

  const llm = await llmHealth();
  const healthy = database.status === 'ok';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'error',
      app: 'neurospark-iq',
      checks: {
        web: { status: 'ok' },
        db: database,
        llm,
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
