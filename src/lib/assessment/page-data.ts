import 'server-only';

import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { ApiError } from '@/lib/api/errors';
import type { AttemptStateDto } from '@/lib/assessment/dto';
import { getAttemptState } from '@/lib/assessment/service';
import { PROFILE_COOKIE_NAME, verifyProfileCookie } from '@/lib/auth/profile-cookie';
import { getDb } from '@/lib/db/client';
import { getServerEnv } from '@/lib/env';

/**
 * Server-component loader for the play/result pages. The API remains the only
 * mutation path; this reads the same owned attempt directly for first paint.
 */
export async function loadAttemptForPage(attemptId: string): Promise<AttemptStateDto> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PROFILE_COOKIE_NAME)?.value;
  const secret = getServerEnv().APP_SECRET;

  if (!raw || !secret) {
    redirect('/onboarding');
  }

  const profileId = verifyProfileCookie(raw, secret);

  if (!profileId) {
    redirect('/onboarding');
  }

  try {
    return await getAttemptState(getDb(), attemptId, profileId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }
}
