import type { NextRequest, NextResponse } from 'next/server';

import { requireProfileId } from '@/lib/api/auth';
import { apiErrorResponse, getRequestId, jsonResponse, readJson } from '@/lib/api/http';
import { assertSameOrigin } from '@/lib/api/origin';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { CreateAttemptSchema, createAttempt } from '@/lib/assessment/service';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'attempts.create' });

  try {
    assertSameOrigin(request);
    const profileId = requireProfileId(request);
    enforceRateLimit(`attempt-create:${profileId}`, 12, 60 * 60_000);
    const input = await readJson(request, CreateAttemptSchema);
    const state = await createAttempt(getDb(), {
      profileId,
      mode: input.mode,
      calmMode: input.calmMode,
    });

    log.info({ status: 201 }, 'request.completed');

    return jsonResponse(state, 201, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
