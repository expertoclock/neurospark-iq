import { createHmac, timingSafeEqual } from 'node:crypto';

import { z } from 'zod';

export const PROFILE_COOKIE_NAME = 'nsiq_profile';
export const PROFILE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const PROFILE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COOKIE_VERSION = 'v1';
const MIN_SECRET_BYTES = 32;
const ProfileIdSchema = z.string().regex(PROFILE_ID_PATTERN);

function assertSecret(secret: string): void {
  if (Buffer.byteLength(secret, 'utf8') < MIN_SECRET_BYTES) {
    throw new Error(`APP_SECRET must be at least ${MIN_SECRET_BYTES} bytes.`);
  }
}

function signatureFor(profileId: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`${COOKIE_VERSION}:profile:${profileId}`)
    .digest('base64url');
}

export function signProfileCookie(profileId: string, secret: string): string {
  assertSecret(secret);

  if (!ProfileIdSchema.safeParse(profileId).success) {
    throw new Error('Profile id must be a UUID.');
  }

  return `${COOKIE_VERSION}.${profileId}.${signatureFor(profileId, secret)}`;
}

/** Return the signed profile id, or null for a malformed or tampered cookie. */
export function verifyProfileCookie(value: string, secret: string): string | null {
  assertSecret(secret);

  const parts = value.split('.');

  if (parts.length !== 3) {
    return null;
  }

  const [version, profileId, signature] = parts;

  if (version !== COOKIE_VERSION || !profileId || !signature) {
    return null;
  }

  if (!ProfileIdSchema.safeParse(profileId).success) {
    return null;
  }

  const expected = Buffer.from(signatureFor(profileId, secret), 'base64url');
  const received = Buffer.from(signature, 'base64url');

  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  return profileId;
}

export type ProfileCookieOptions = {
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
  priority: 'high';
};

export function profileCookieOptions(secure: boolean): ProfileCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: PROFILE_COOKIE_MAX_AGE_SECONDS,
    priority: 'high',
  };
}

export function clearedProfileCookieOptions(secure: boolean): ProfileCookieOptions {
  return {
    ...profileCookieOptions(secure),
    maxAge: 0,
  };
}
