import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  PROFILE_COOKIE_MAX_AGE_SECONDS,
  PROFILE_COOKIE_NAME,
  clearedProfileCookieOptions,
  profileCookieOptions,
  signProfileCookie,
  verifyProfileCookie,
} from '@/lib/auth/profile-cookie';

const SECRET = 'test-secret-0123456789-abcdefghijklmnop';

describe('profile cookie', () => {
  it('signs and verifies a profile id', () => {
    const profileId = randomUUID();
    const cookie = signProfileCookie(profileId, SECRET);

    expect(PROFILE_COOKIE_NAME).toBe('nsiq_profile');
    expect(cookie.startsWith('v1.')).toBe(true);
    expect(verifyProfileCookie(cookie, SECRET)).toBe(profileId);
  });

  it('rejects tampered, malformed, and wrong-secret cookies', () => {
    const profileId = randomUUID();
    const cookie = signProfileCookie(profileId, SECRET);
    const parts = cookie.split('.');
    const signature = parts[2];

    if (!signature) {
      throw new Error('Expected a signature.');
    }

    const tampered = [
      parts[0],
      parts[1],
      `${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`,
    ].join('.');

    expect(verifyProfileCookie(tampered, SECRET)).toBeNull();
    expect(verifyProfileCookie(cookie, `${SECRET}-different`)).toBeNull();
    expect(verifyProfileCookie('', SECRET)).toBeNull();
    expect(verifyProfileCookie('v1.not-a-uuid.signature', SECRET)).toBeNull();
    expect(verifyProfileCookie('v2.whatever.whatever', SECRET)).toBeNull();
  });

  it('rejects short secrets and invalid profile ids', () => {
    expect(() => signProfileCookie(randomUUID(), 'short')).toThrow(/32 bytes/);
    expect(() => signProfileCookie('not-a-uuid', SECRET)).toThrow(/UUID/);
    expect(() => verifyProfileCookie('v1.x.y', 'short')).toThrow(/32 bytes/);
  });

  it('sets hardened cookie options and a clearing variant', () => {
    const options = profileCookieOptions(true);
    const cleared = clearedProfileCookieOptions(false);

    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: PROFILE_COOKIE_MAX_AGE_SECONDS,
    });
    expect(cleared.maxAge).toBe(0);
    expect(cleared.secure).toBe(false);
  });
});
