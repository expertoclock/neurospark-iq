/**
 * Norms and IQ-scale reporting.
 *
 * v1 ships demo norms only: a fixed normal distribution with mean 100 and SD 15
 * for every age group and domain. They are explicitly labeled as demo data and
 * must not be presented as a representative or clinical norm sample.
 */

import { TIERS, type TierId } from '@/lib/constants';
import { DOMAIN_CODES } from '@/lib/puzzles/core/contracts';

export const NORM_AGE_GROUPS = ['kids', 'teens', 'adults', 'seniors'] as const;
export type NormAgeGroup = (typeof NORM_AGE_GROUPS)[number];

export const NORM_DOMAINS = ['overall', ...DOMAIN_CODES] as const;
export type NormDomain = (typeof NORM_DOMAINS)[number];

export const DEMO_NORM_VERSION = 'demo-2026-12';
export const DEMO_NORM_SOURCE = 'demo:fixed-normal-100-15';
export const DEMO_NORM_MEAN = 100;
export const DEMO_NORM_SD = 15;
export const IQ_MIN = 40;
export const IQ_MAX = 160;

export type NormSet = {
  readonly version: string;
  readonly domain: NormDomain;
  readonly ageGroup: NormAgeGroup;
  readonly mean: number;
  readonly sd: number;
  readonly isDemo: boolean;
  readonly source: string;
};

export type NormedScore = {
  readonly iq: number;
  readonly ciLow: number;
  readonly ciHigh: number;
  readonly percentile: number;
  readonly tier: TierId;
};

export function getDemoNorm(ageGroup: NormAgeGroup, domain: NormDomain): NormSet {
  if (!NORM_AGE_GROUPS.includes(ageGroup)) {
    throw new Error(`Unknown age group: ${String(ageGroup)}.`);
  }

  if (!NORM_DOMAINS.includes(domain)) {
    throw new Error(`Unknown norm domain: ${String(domain)}.`);
  }

  return {
    version: DEMO_NORM_VERSION,
    domain,
    ageGroup,
    mean: DEMO_NORM_MEAN,
    sd: DEMO_NORM_SD,
    isDemo: true,
    source: DEMO_NORM_SOURCE,
  };
}

function erf(value: number): number {
  if (value === 0) {
    return 0;
  }

  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const t = 1 / (1 + 0.3275911 * x);
  const polynomial =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const result = 1 - polynomial * Math.exp(-x * x);

  return sign * result;
}

/** Standard normal cumulative distribution function. */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) {
    throw new Error('Normal CDF input must be finite.');
  }

  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function clampPercentile(value: number): number {
  return Math.min(99.9, Math.max(0.1, Math.round(value * 10) / 10));
}

/** Percentile of the ability estimate under the standard normal prior. */
export function percentileFromTheta(theta: number): number {
  if (!Number.isFinite(theta)) {
    throw new Error('Ability must be finite.');
  }

  return clampPercentile(normalCdf(theta) * 100);
}

export function clampIq(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('IQ must be finite.');
  }

  return Math.min(IQ_MAX, Math.max(IQ_MIN, Math.round(value)));
}

export function tierForIq(iq: number): TierId {
  if (!Number.isFinite(iq)) {
    throw new Error('IQ must be finite.');
  }

  const tier = TIERS.find((candidate) => iq >= candidate.minIq && iq <= candidate.maxIq);

  if (tier) {
    return tier.id;
  }

  return iq < (TIERS[0]?.minIq ?? 55) ? 'bronze' : 'grandmaster';
}

/**
 * Convert an ability estimate and its interval into the normed IQ scale.
 * The returned integers are display values; the ability estimate itself stays
 * unrounded in storage.
 */
export function normedScore(
  theta: number,
  thetaCiLow: number,
  thetaCiHigh: number,
  norm: NormSet,
): NormedScore {
  if (!Number.isFinite(theta) || !Number.isFinite(thetaCiLow) || !Number.isFinite(thetaCiHigh)) {
    throw new Error('Ability estimates must be finite.');
  }

  if (!Number.isFinite(norm.mean) || !Number.isFinite(norm.sd) || norm.sd <= 0) {
    throw new Error('Norm mean and standard deviation must be finite, with a positive SD.');
  }

  if (thetaCiLow > thetaCiHigh) {
    throw new Error('Ability confidence interval bounds are reversed.');
  }

  if (thetaCiLow > theta || theta > thetaCiHigh) {
    throw new Error('Ability estimate must lie inside its confidence interval.');
  }

  const iq = clampIq(norm.mean + norm.sd * theta);

  return {
    iq,
    ciLow: clampIq(norm.mean + norm.sd * thetaCiLow),
    ciHigh: clampIq(norm.mean + norm.sd * thetaCiHigh),
    percentile: percentileFromTheta(theta),
    tier: tierForIq(iq),
  };
}
