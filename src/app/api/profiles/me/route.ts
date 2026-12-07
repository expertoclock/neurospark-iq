import type { NextRequest, NextResponse } from 'next/server';

import { requireProfileId, secureCookieFor } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/errors';
import {
  apiErrorResponse,
  getRequestId,
  jsonResponse,
  noContentResponse,
  readJson,
} from '@/lib/api/http';
import { assertSameOrigin } from '@/lib/api/origin';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { UpdateProfilePreferencesSchema, setLeaderboardOptIn } from '@/lib/assessment/leaderboard';
import { deleteProfile, getProfile, toProfileDto } from '@/lib/assessment/service';
import { PROFILE_COOKIE_NAME, clearedProfileCookieOptions } from '@/lib/auth/profile-cookie';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'profiles.me' });

  try {
    const profileId = requireProfileId(request);
    enforceRateLimit(`profile-read:${profileId}`, 120, 60_000);
    const profile = await getProfile(getDb(), profileId);

    if (!profile) {
      throw new ApiError(401, 'unauthorized', 'Profile session no longer exists.');
    }

    log.info({ status: 200 }, 'request.completed');

    return jsonResponse({ profile: toProfileDto(profile) }, 200, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'profiles.me.update' });

  try {
    assertSameOrigin(request);
    const profileId = requireProfileId(request);
    enforceRateLimit(`profile-update:${profileId}`, 30, 60 * 60_000);
    const input = await readJson(request, UpdateProfilePreferencesSchema);
    const profile = await setLeaderboardOptIn(getDb(), profileId, input.leaderboardOptIn);

    log.info({ status: 200 }, 'request.completed');

    return jsonResponse({ profile: toProfileDto(profile) }, 200, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'profiles.me.delete' });

  try {
    assertSameOrigin(request);
    const profileId = requireProfileId(request);
    enforceRateLimit(`profile-delete:${profileId}`, 3, 60 * 60_000);
    await deleteProfile(getDb(), profileId);

    const response = noContentResponse(requestId);
    response.cookies.set(
      PROFILE_COOKIE_NAME,
      '',
      clearedProfileCookieOptions(secureCookieFor(request)),
    );

    log.info({ status: 204 }, 'request.completed');

    return response;
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
