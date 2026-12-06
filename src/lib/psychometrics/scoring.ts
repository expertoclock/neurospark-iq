/**
 * Assessment scoring.
 *
 * The full-scale θ is the primary estimate and pools every scored response
 * under a single 2PL ability dimension. Domain scores are separate EAP
 * estimates from that domain's items only; they are experimental indices with
 * visible uncertainty, not independent IQs.
 */

import type { TestModeId, TierId } from '@/lib/constants';
import { DOMAIN_CODES, type DomainCode } from '@/lib/puzzles/core/contracts';

import { MODE_PLANS } from './cat';
import {
  estimateAbility,
  widenAbilityEstimate,
  type AbilityEstimate,
  type IrtResponse,
} from './irt';
import {
  DEMO_NORM_SOURCE,
  DEMO_NORM_VERSION,
  getDemoNorm,
  normedScore,
  type NormAgeGroup,
} from './norms';
import { assessValidity, type ValidityResult } from './validity';
import { ITEM_PARAMETER_VERSION, PSYCHOMETRIC_ENGINE_VERSION } from './version';

export type ScoredResponse = {
  readonly itemId: string;
  readonly domain: DomainCode;
  readonly a: number;
  readonly b: number;
  readonly correct: boolean;
  readonly latencyMs: number;
  readonly expectedSeconds: number;
  readonly serverLatencyMs?: number;
  readonly timeLimitMs?: number;
};

export type NormedEstimate = {
  /** EAP ability estimate, unrounded. */
  readonly theta: number;
  /** Posterior standard deviation, unrounded and validity-adjusted. */
  readonly se: number;
  /** 95% ability interval, unrounded. */
  readonly thetaCiLow: number;
  readonly thetaCiHigh: number;
  /** Demo-normed IQ-scale estimate and interval. Integers are display values. */
  readonly iq: number;
  readonly iqCiLow: number;
  readonly iqCiHigh: number;
  readonly percentile: number;
  readonly tier: TierId;
};

export type FullScaleScore = NormedEstimate & {
  readonly items: number;
  readonly correct: number;
};

export type DomainScore = NormedEstimate & {
  readonly domain: DomainCode;
  readonly items: number;
  readonly correct: number;
  readonly experimental: true;
};

export type AssessmentScore = {
  readonly mode: TestModeId;
  readonly ageGroup: NormAgeGroup;
  readonly fullScale: FullScaleScore;
  readonly domains: Partial<Record<DomainCode, DomainScore>>;
  readonly validity: ValidityResult;
  readonly norms: {
    readonly version: string;
    readonly isDemo: true;
    readonly source: string;
  };
  readonly engineVersion: string;
  readonly itemParameterVersion: string;
  readonly answered: number;
  readonly correct: number;
  readonly durationMs: number;
};

export type ScoreAssessmentInput = {
  readonly mode: TestModeId;
  readonly ageGroup: NormAgeGroup;
  readonly responses: readonly ScoredResponse[];
  readonly durationMs: number;
};

function toNormedEstimate(
  estimate: AbilityEstimate,
  ageGroup: NormAgeGroup,
  domain: 'overall' | DomainCode,
): NormedEstimate {
  const norm = getDemoNorm(ageGroup, domain);
  const normed = normedScore(estimate.theta, estimate.ciLow, estimate.ciHigh, norm);

  return {
    theta: estimate.theta,
    se: estimate.se,
    thetaCiLow: estimate.ciLow,
    thetaCiHigh: estimate.ciHigh,
    iq: normed.iq,
    iqCiLow: normed.ciLow,
    iqCiHigh: normed.ciHigh,
    percentile: normed.percentile,
    tier: normed.tier,
  };
}

function assertResponse(response: ScoredResponse, seenItemIds: Set<string>): void {
  if (response.itemId.length === 0) {
    throw new Error('Response item id must not be empty.');
  }

  if (seenItemIds.has(response.itemId)) {
    throw new Error(`Duplicate response for item ${response.itemId}.`);
  }

  seenItemIds.add(response.itemId);

  if (!DOMAIN_CODES.includes(response.domain)) {
    throw new Error(`Unknown response domain: ${String(response.domain)}.`);
  }

  if (!Number.isFinite(response.latencyMs) || response.latencyMs < 0) {
    throw new Error('Response latency must be finite and non-negative.');
  }

  if (!Number.isFinite(response.expectedSeconds) || response.expectedSeconds <= 0) {
    throw new Error('Expected seconds must be finite and positive.');
  }
}

export function scoreAssessment(input: ScoreAssessmentInput): AssessmentScore {
  const plan = MODE_PLANS[input.mode];

  if (!plan) {
    throw new Error(`Unknown test mode: ${String(input.mode)}.`);
  }

  if (!Number.isFinite(input.durationMs) || input.durationMs < 0) {
    throw new Error('Assessment duration must be finite and non-negative.');
  }

  if (input.responses.length > plan.totalItems) {
    throw new Error('Response count exceeds the mode item count.');
  }

  const seenItemIds = new Set<string>();

  for (const response of input.responses) {
    assertResponse(response, seenItemIds);
  }

  const validity = assessValidity({
    responses: input.responses,
    expectedItems: plan.totalItems,
    durationMs: input.durationMs,
  });
  const irtResponses: IrtResponse[] = input.responses.map((response) => ({
    a: response.a,
    b: response.b,
    correct: response.correct,
  }));
  const fullAbility = widenAbilityEstimate(estimateAbility(irtResponses), validity.seMultiplier);
  const fullScale: FullScaleScore = {
    ...toNormedEstimate(fullAbility, input.ageGroup, 'overall'),
    items: input.responses.length,
    correct: input.responses.filter((response) => response.correct).length,
  };
  const domains: Partial<Record<DomainCode, DomainScore>> = {};

  for (const domain of DOMAIN_CODES) {
    const responses = input.responses.filter((response) => response.domain === domain);

    if (responses.length === 0) {
      continue;
    }

    const domainAbility = widenAbilityEstimate(
      estimateAbility(
        responses.map((response) => ({
          a: response.a,
          b: response.b,
          correct: response.correct,
        })),
      ),
      validity.seMultiplier,
    );

    domains[domain] = {
      ...toNormedEstimate(domainAbility, input.ageGroup, domain),
      domain,
      items: responses.length,
      correct: responses.filter((response) => response.correct).length,
      experimental: true,
    };
  }

  return {
    mode: input.mode,
    ageGroup: input.ageGroup,
    fullScale,
    domains,
    validity,
    norms: {
      version: DEMO_NORM_VERSION,
      isDemo: true,
      source: DEMO_NORM_SOURCE,
    },
    engineVersion: PSYCHOMETRIC_ENGINE_VERSION,
    itemParameterVersion: ITEM_PARAMETER_VERSION,
    answered: input.responses.length,
    correct: input.responses.filter((response) => response.correct).length,
    durationMs: input.durationMs,
  };
}
