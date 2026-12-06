import type { NextRequest, NextResponse } from 'next/server';

import { requireProfileId } from '@/lib/api/auth';
import { apiErrorResponse, getRequestId, jsonResponse } from '@/lib/api/http';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { getAttemptState } from '@/lib/assessment/service';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type AttemptRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  context: AttemptRouteContext,
): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'attempts.get' });

  try {
    const profileId = requireProfileId(request);
    enforceRateLimit(`attempt-read:${profileId}`, 240, 60_000);
    const { id } = await context.params;
    const state = await getAttemptState(getDb(), id, profileId);

    log.info({ status: 200 }, 'request.completed');

    return jsonResponse(state, 200, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
