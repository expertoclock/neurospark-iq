import { beforeEach, describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/errors';
import { consumeRateLimit, enforceRateLimit, resetRateLimitsForTests } from '@/lib/api/rate-limit';

describe('in-memory rate limiting', () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it('allows requests up to the limit and then rejects', () => {
    const now = 1_000_000;

    expect(consumeRateLimit('profile', 2, 60_000, now)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(consumeRateLimit('profile', 2, 60_000, now)).toMatchObject({
      allowed: true,
      remaining: 0,
    });
    expect(consumeRateLimit('profile', 2, 60_000, now)).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
  });

  it('resets after the window and isolates keys', () => {
    const now = 1_000_000;

    consumeRateLimit('a', 1, 1_000, now);
    expect(consumeRateLimit('a', 1, 1_000, now + 1)).toMatchObject({ allowed: false });
    expect(consumeRateLimit('a', 1, 1_000, now + 1_000)).toMatchObject({ allowed: true });
    expect(consumeRateLimit('b', 1, 1_000, now)).toMatchObject({ allowed: true });
  });

  it('throws a 429 with Retry-After when enforced', () => {
    const now = 1_000_000;

    enforceRateLimit('answer', 1, 30_000, now);

    try {
      enforceRateLimit('answer', 1, 30_000, now);
      throw new Error('Expected rate limit failure.');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 429,
        code: 'rate_limited',
        headers: { 'Retry-After': '30' },
      });
    }
  });

  it('validates configuration', () => {
    expect(() => consumeRateLimit('x', 0, 1_000)).toThrow(/positive integer/);
    expect(() => consumeRateLimit('x', 1, 0)).toThrow(/window/);
  });
});
