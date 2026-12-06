import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET(): NextResponse {
  return NextResponse.json(
    {
      status: 'ok',
      app: 'neurospark-iq',
      checks: {
        web: { status: 'ok' },
        db: { status: 'not-configured' },
        llm: { status: 'not-configured' },
      },
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
