import { getServerEnv } from '@/lib/env';

import { ApiError } from './errors';

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Accept the configured public origin and the request's own origin. The
 * browser sets Origin for mutating requests, so a cross-site form or fetch is
 * rejected even when it carries a valid profile cookie.
 */
export function isSameOrigin(request: Request, configuredOrigin: string): boolean {
  const origin = request.headers.get('origin');

  if (!origin) {
    return false;
  }

  const normalized = normalizeOrigin(origin);
  const configured = normalizeOrigin(configuredOrigin);
  const requestOrigin = normalizeOrigin(request.url);

  if (!normalized || !configured || !requestOrigin) {
    return false;
  }

  return normalized === configured || normalized === requestOrigin;
}

export function assertSameOrigin(request: Request): void {
  if (!isSameOrigin(request, getServerEnv().APP_URL)) {
    throw new ApiError(403, 'origin_rejected', 'Cross-origin request rejected.');
  }
}
