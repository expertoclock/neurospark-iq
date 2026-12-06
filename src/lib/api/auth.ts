import type { NextRequest } from 'next/server';

import { PROFILE_COOKIE_NAME, verifyProfileCookie } from '@/lib/auth/profile-cookie';
import { getServerEnv } from '@/lib/env';

import { ApiError } from './errors';

export function getProfileCookieSecret(): string {
  const secret = getServerEnv().APP_SECRET;

  if (!secret) {
    throw new ApiError(500, 'server_configuration', 'Profile signing is not configured.');
  }

  return secret;
}

export function requireProfileId(request: NextRequest): string {
  const raw = request.cookies.get(PROFILE_COOKIE_NAME)?.value;

  if (!raw) {
    throw new ApiError(401, 'unauthorized', 'No profile session.');
  }

  const profileId = verifyProfileCookie(raw, getProfileCookieSecret());

  if (!profileId) {
    throw new ApiError(401, 'unauthorized', 'Invalid profile session.');
  }

  return profileId;
}

export function secureCookieFor(request: NextRequest): boolean {
  const configured = new URL(getServerEnv().APP_URL);
  const requestUrl = new URL(request.url);

  return configured.protocol === 'https:' || requestUrl.protocol === 'https:';
}
