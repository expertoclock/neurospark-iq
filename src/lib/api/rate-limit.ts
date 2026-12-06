import { createHash } from 'node:crypto';

import { ApiError } from './errors';

type Bucket = {
  count: number;
  resetAt: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

function hashedKey(key: string): string {
  return createHash('sha256').update(key).digest('base64url');
}

function pruneExpired(now: number): void {
  if (buckets.size < MAX_BUCKETS) {
    return;
  }

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error('Rate limit must be a positive integer.');
  }

  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error('Rate limit window must be positive.');
  }

  pruneExpired(now);

  const hashed = hashedKey(key);
  const existing = buckets.get(hashed);

  if (!existing || existing.resetAt <= now) {
    buckets.set(hashed, { count: 1, resetAt: now + windowMs });

    return {
      allowed: true,
      remaining: limit - 1,
      retryAfterSeconds: 0,
      resetAt: now + windowMs,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1_000)),
      resetAt: existing.resetAt,
    };
  }

  existing.count += 1;

  return {
    allowed: true,
    remaining: limit - existing.count,
    retryAfterSeconds: 0,
    resetAt: existing.resetAt,
  };
}

export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const result = consumeRateLimit(key, limit, windowMs, now);

  if (!result.allowed) {
    throw new ApiError(429, 'rate_limited', 'Too many requests. Try again shortly.', {
      'Retry-After': String(result.retryAfterSeconds),
    });
  }

  return result;
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
