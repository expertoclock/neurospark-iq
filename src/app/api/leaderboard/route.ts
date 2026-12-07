import type { NextRequest } from 'next/server';

import { clientKeyFromRequest } from '@/lib/api/client-key';
import { ApiError } from '@/lib/api/errors';
import { apiErrorResponse, getRequestId, jsonResponse } from '@/lib/api/http';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { LeaderboardQuerySchema, getLeaderboard } from '@/lib/assessment/leaderboard';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest): Promise<Response> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'leaderboard.get' });

  try {
    enforceRateLimit(`leaderboard:${clientKeyFromRequest(request)}`, 120, 60_000);
    const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = LeaderboardQuerySchema.safeParse(raw);

    if (!parsed.success) {
      throw new ApiError(
        400,
        'invalid_request',
        parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; '),
      );
    }

    const page = await getLeaderboard(getDb(), parsed.data);

    log.info({ status: 200 }, 'request.completed');

    return jsonResponse(page, 200, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
