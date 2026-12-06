import type { NextRequest, NextResponse } from 'next/server';

import { requireProfileId } from '@/lib/api/auth';
import { apiErrorResponse, getRequestId, jsonResponse } from '@/lib/api/http';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { getProfileExport } from '@/lib/assessment/service';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'profiles.me.export' });

  try {
    const profileId = requireProfileId(request);
    enforceRateLimit(`profile-export:${profileId}`, 5, 60 * 60_000);
    const data = await getProfileExport(getDb(), profileId);

    log.info({ status: 200 }, 'request.completed');

    return jsonResponse(data, 200, requestId, {
      'Content-Disposition': 'attachment; filename="neurospark-iq-export.json"',
    });
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
