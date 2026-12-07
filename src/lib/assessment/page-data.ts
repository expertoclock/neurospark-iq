import 'server-only';

import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { ApiError } from '@/lib/api/errors';
import type { AttemptHistoryDto, AttemptStateDto } from '@/lib/assessment/dto';
import { listAttemptHistory } from '@/lib/assessment/history';
import { getAttemptState, getProfile, toProfileDto } from '@/lib/assessment/service';
import { PROFILE_COOKIE_NAME, verifyProfileCookie } from '@/lib/auth/profile-cookie';
import { getDb } from '@/lib/db/client';
import { getServerEnv } from '@/lib/env';

async function profileIdForPage(): Promise<string> {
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

  return profileId;
}

/**
 * Server-component loaders for the play/result/history pages. The API remains
 * the only mutation path; these read the same owned rows directly for first
 * paint.
 */
export async function loadAttemptForPage(attemptId: string): Promise<AttemptStateDto> {
  const profileId = await profileIdForPage();

  try {
    return await getAttemptState(getDb(), attemptId, profileId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }

    throw error;
  }
}

export async function loadHistoryForPage(): Promise<AttemptHistoryDto> {
  const profileId = await profileIdForPage();
  const db = getDb();
  const profile = await getProfile(db, profileId);

  if (!profile) {
    redirect('/onboarding');
  }

  return {
    profile: toProfileDto(profile),
    attempts: await listAttemptHistory(db, profileId),
  };
}
