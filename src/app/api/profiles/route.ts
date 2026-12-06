import type { NextRequest, NextResponse } from 'next/server';

import { getProfileCookieSecret, secureCookieFor } from '@/lib/api/auth';
import { clientKeyFromRequest } from '@/lib/api/client-key';
import { apiErrorResponse, getRequestId, jsonResponse, readJson } from '@/lib/api/http';
import { assertSameOrigin } from '@/lib/api/origin';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { createProfile, CreateProfileSchema, toProfileDto } from '@/lib/assessment/service';
import {
  PROFILE_COOKIE_NAME,
  profileCookieOptions,
  signProfileCookie,
} from '@/lib/auth/profile-cookie';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'profiles.create' });

  try {
    assertSameOrigin(request);
    enforceRateLimit('profile-create:global', 300, 10 * 60_000);
    enforceRateLimit(`profile-create:client:${clientKeyFromRequest(request)}`, 10, 10 * 60_000);

    const input = await readJson(request, CreateProfileSchema);
    const profile = await createProfile(getDb(), input);
    const response = jsonResponse({ profile: toProfileDto(profile) }, 201, requestId);

    response.cookies.set(
      PROFILE_COOKIE_NAME,
      signProfileCookie(profile.id, getProfileCookieSecret()),
      profileCookieOptions(secureCookieFor(request)),
    );

    log.info({ status: 201 }, 'request.completed');

    return response;
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
