/**
 * Validity screening.
 *
 * Flags are deliberately conservative and transparent. They never change θ;
 * they only widen confidence intervals and can downgrade the attempt's
 * validity label. Memory tasks are self-administered, so these heuristics are
 * not fraud detection.
 */

export const VALIDITY_LEVELS = ['valid', 'caution', 'low'] as const;
export type ValidityLevel = (typeof VALIDITY_LEVELS)[number];

export const VALIDITY_FLAGS = ['rushed', 'time-limit-exceeded', 'incomplete'] as const;
export type ValidityFlag = (typeof VALIDITY_FLAGS)[number];

export type ValidityResponse = {
  readonly latencyMs: number;
  readonly expectedSeconds: number;
  readonly correct: boolean;
  readonly serverLatencyMs?: number;
  readonly timeLimitMs?: number;
};

export type ValidityInput = {
  readonly responses: readonly ValidityResponse[];
  readonly expectedItems: number;
  readonly durationMs: number;
};

export type ValidityResult = {
  readonly level: ValidityLevel;
  readonly flags: readonly ValidityFlag[];
  /** Multiplier applied to the standard error; 1 means no widening. */
  readonly seMultiplier: number;
};

const RUSH_FRACTION = 0.15;
const MIN_RUSH_ITEMS = 6;
const TIME_LIMIT_GRACE_MS = 1_500;

export const VALIDITY_SE_MULTIPLIERS: Record<ValidityLevel, number> = {
  valid: 1,
  caution: 1.25,
  low: 1.5,
};

function assertNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a finite, non-negative number.`);
  }
}

export function assessValidity(input: ValidityInput): ValidityResult {
  if (!Number.isInteger(input.expectedItems) || input.expectedItems < 1) {
    throw new Error('Expected item count must be a positive integer.');
  }

  assertNonNegative(input.durationMs, 'Duration');

  if (input.responses.length > input.expectedItems) {
    throw new Error('Response count exceeds the expected item count.');
  }

  const flags: ValidityFlag[] = [];
  let expectedMs = 0;
  let totalLatencyMs = 0;
  let exceededTimeLimit = false;

  for (const response of input.responses) {
    assertNonNegative(response.latencyMs, 'Item latency');
    assertNonNegative(response.expectedSeconds, 'Expected item seconds');

    if (response.expectedSeconds <= 0) {
      throw new Error('Expected item seconds must be positive.');
    }

    if (response.serverLatencyMs !== undefined) {
      assertNonNegative(response.serverLatencyMs, 'Server latency');
    }

    if (response.timeLimitMs !== undefined) {
      assertNonNegative(response.timeLimitMs, 'Item time limit');
    }

    expectedMs += response.timeLimitMs ?? response.expectedSeconds * 1_000;
    totalLatencyMs += response.latencyMs;

    if (
      response.serverLatencyMs !== undefined &&
      response.timeLimitMs !== undefined &&
      response.serverLatencyMs > response.timeLimitMs + TIME_LIMIT_GRACE_MS
    ) {
      exceededTimeLimit = true;
    }
  }

  if (exceededTimeLimit) {
    flags.push('time-limit-exceeded');
  }

  if (input.responses.length < input.expectedItems) {
    flags.push('incomplete');
  }

  if (
    input.responses.length >= MIN_RUSH_ITEMS &&
    expectedMs > 0 &&
    totalLatencyMs < expectedMs * RUSH_FRACTION
  ) {
    flags.push('rushed');
  }

  const level: ValidityLevel = flags.some(
    (flag) => flag === 'time-limit-exceeded' || flag === 'incomplete',
  )
    ? 'low'
    : flags.length > 0
      ? 'caution'
      : 'valid';

  return {
    level,
    flags,
    seMultiplier: VALIDITY_SE_MULTIPLIERS[level],
  };
}
