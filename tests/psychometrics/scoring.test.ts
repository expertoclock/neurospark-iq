import { describe, expect, it } from 'vitest';

import {
  AGE_GROUPS as DB_AGE_GROUPS,
  VALIDITY_LEVELS as DB_VALIDITY_LEVELS,
} from '@/lib/db/schema';
import type { TestModeId } from '@/lib/constants';
import { DOMAIN_CODES, type DomainCode } from '@/lib/puzzles/core/contracts';
import {
  DEMO_NORM_SOURCE,
  DEMO_NORM_VERSION,
  NORM_AGE_GROUPS,
  NORM_DOMAINS,
  getDemoNorm,
  normalCdf,
  normedScore,
  percentileFromTheta,
  tierForIq,
} from '@/lib/psychometrics/norms';
import {
  scoreAssessment,
  type AssessmentScore,
  type ScoredResponse,
} from '@/lib/psychometrics/scoring';
import { VALIDITY_LEVELS } from '@/lib/psychometrics/validity';

function makeResponses(
  options: {
    latencyMs?: number;
    correct?: boolean | ((domain: DomainCode, index: number) => boolean);
  } = {},
): ScoredResponse[] {
  const configuredCorrectness = options.correct ?? true;
  const correctness =
    typeof configuredCorrectness === 'function'
      ? configuredCorrectness
      : () => configuredCorrectness;
  const responses: ScoredResponse[] = [];
  let itemIndex = 0;

  for (const domain of DOMAIN_CODES) {
    for (let index = 0; index < 5; index += 1) {
      responses.push({
        itemId: `item-${String(itemIndex).padStart(2, '0')}`,
        domain,
        a: 1.2,
        b: 0.2,
        correct: correctness(domain, index),
        latencyMs: options.latencyMs ?? 15_000,
        expectedSeconds: 20,
      });
      itemIndex += 1;
    }
  }

  return responses;
}

function score(
  responses: readonly ScoredResponse[],
  overrides: Partial<{ mode: TestModeId; durationMs: number }> = {},
): AssessmentScore {
  return scoreAssessment({
    mode: overrides.mode ?? 'standard',
    ageGroup: 'adults',
    responses,
    durationMs: overrides.durationMs ?? 400_000,
  });
}

describe('demo norms', () => {
  it('mirrors the database age groups and validity levels', () => {
    expect([...NORM_AGE_GROUPS]).toEqual([...DB_AGE_GROUPS]);
    expect([...VALIDITY_LEVELS]).toEqual([...DB_VALIDITY_LEVELS]);
  });

  it('returns labeled demo norms for every age group and domain', () => {
    for (const ageGroup of NORM_AGE_GROUPS) {
      for (const domain of NORM_DOMAINS) {
        const norm = getDemoNorm(ageGroup, domain);

        expect(norm).toMatchObject({
          version: DEMO_NORM_VERSION,
          source: DEMO_NORM_SOURCE,
          ageGroup,
          domain,
          mean: 100,
          sd: 15,
          isDemo: true,
        });
      }
    }
  });

  it('converts ability to the IQ scale with a bounded interval', () => {
    const norm = getDemoNorm('adults', 'overall');
    const scoreAtZero = normedScore(0, -1.96, 1.96, norm);

    expect(scoreAtZero).toMatchObject({ iq: 100, ciLow: 71, ciHigh: 129, percentile: 50 });
    expect(scoreAtZero.tier).toBe('silver');
    expect(normedScore(2, 1.5, 2.5, norm).iq).toBe(130);
    expect(normedScore(-10, -10, -10, norm).iq).toBe(40);
    expect(() => normedScore(1, 0.5, 0.9, norm)).toThrow(/inside/);
    expect(() => normedScore(0, 1.5, 0.5, norm)).toThrow(/reversed/);
    expect(() => normedScore(0, -1, 1, { ...norm, sd: 0 })).toThrow(/positive SD/);
  });

  it('computes normal probabilities, percentiles, and tiers', () => {
    expect(normalCdf(0)).toBe(0.5);
    expect(normalCdf(1.959963984540054)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1.959963984540054)).toBeCloseTo(0.025, 4);
    expect(percentileFromTheta(0)).toBe(50);
    expect(percentileFromTheta(-10)).toBe(0.1);
    expect(percentileFromTheta(10)).toBe(99.9);
    expect(tierForIq(54)).toBe('bronze');
    expect(tierForIq(89)).toBe('bronze');
    expect(tierForIq(90)).toBe('silver');
    expect(tierForIq(105)).toBe('gold');
    expect(tierForIq(120)).toBe('platinum');
    expect(tierForIq(130)).toBe('diamond');
    expect(tierForIq(145)).toBe('grandmaster');
    expect(tierForIq(161)).toBe('grandmaster');
  });
});

describe('assessment scoring', () => {
  it('produces a higher full-scale estimate for perfect performance', () => {
    const strong = score(makeResponses({ correct: true }));
    const weak = score(makeResponses({ correct: false }));

    expect(strong.fullScale.theta).toBeGreaterThan(0.8);
    expect(strong.fullScale.iq).toBeGreaterThan(112);
    expect(strong.fullScale.percentile).toBeGreaterThan(75);
    expect(weak.fullScale.theta).toBeLessThan(-0.8);
    expect(weak.fullScale.iq).toBeLessThan(88);
    expect(weak.fullScale.percentile).toBeLessThan(25);
  });

  it('reports all five domain indices as experimental', () => {
    const result = score(makeResponses({ correct: true }));

    expect(Object.keys(result.domains).sort()).toEqual([...DOMAIN_CODES].sort());

    for (const domain of DOMAIN_CODES) {
      const domainScore = result.domains[domain];

      if (!domainScore) {
        throw new Error(`Missing domain score for ${domain}.`);
      }

      expect(domainScore.experimental).toBe(true);
      expect(domainScore.domain).toBe(domain);
      expect(domainScore.items).toBe(5);
      expect(domainScore.correct).toBe(5);
      expect(domainScore.thetaCiLow).toBeLessThan(domainScore.theta);
      expect(domainScore.thetaCiHigh).toBeGreaterThan(domainScore.theta);
      expect(domainScore.iqCiLow).toBeLessThanOrEqual(domainScore.iq);
      expect(domainScore.iqCiHigh).toBeGreaterThanOrEqual(domainScore.iq);
    }
  });

  it('stores demo norm and engine versions with the result', () => {
    const result = score(makeResponses({ correct: true }));

    expect(result.norms).toEqual({
      version: DEMO_NORM_VERSION,
      isDemo: true,
      source: DEMO_NORM_SOURCE,
    });
    expect(result.engineVersion).toBe('2pl-eap-v1');
    expect(result.itemParameterVersion).toBe('synthetic-bank-v1');
    expect(result.answered).toBe(25);
    expect(result.correct).toBe(25);
    expect(result.durationMs).toBe(400_000);
  });

  it('widens confidence for rushed responses without changing theta', () => {
    const rushed = score(makeResponses({ correct: true, latencyMs: 100 }), { durationMs: 3_000 });
    const normal = score(makeResponses({ correct: true }), { durationMs: 400_000 });

    expect(rushed.validity.level).toBe('caution');
    expect(rushed.validity.flags).toContain('rushed');
    expect(rushed.validity.seMultiplier).toBe(1.25);
    expect(rushed.fullScale.theta).toBe(normal.fullScale.theta);
    expect(rushed.fullScale.iq).toBe(normal.fullScale.iq);
    expect(rushed.fullScale.se).toBeGreaterThan(normal.fullScale.se);
    expect(rushed.fullScale.thetaCiHigh - rushed.fullScale.thetaCiLow).toBeGreaterThan(
      normal.fullScale.thetaCiHigh - normal.fullScale.thetaCiLow,
    );
  });

  it('marks server time-limit overruns as low validity without changing theta', () => {
    const normal = score(makeResponses({ correct: true }));
    const responses = makeResponses({ correct: true });
    const first = responses[0];

    if (!first) {
      throw new Error('Expected a response.');
    }

    responses[0] = { ...first, serverLatencyMs: 14_500, timeLimitMs: 12_000 };

    const flagged = score(responses);

    expect(flagged.validity.level).toBe('low');
    expect(flagged.validity.flags).toContain('time-limit-exceeded');
    expect(flagged.validity.seMultiplier).toBe(1.5);
    expect(flagged.fullScale.theta).toBe(normal.fullScale.theta);
    expect(flagged.fullScale.se).toBeGreaterThan(normal.fullScale.se);
  });

  it('marks incomplete attempts as low validity', () => {
    const incomplete = score(makeResponses({ correct: true }).slice(0, 20));

    expect(incomplete.validity.level).toBe('low');
    expect(incomplete.validity.flags).toContain('incomplete');
    expect(incomplete.answered).toBe(20);
  });

  it('is deterministic for identical inputs', () => {
    const responses = makeResponses({
      correct: (domain, index) => (domain === 'Gv' ? index % 2 === 0 : index < 3),
    });

    expect(score(responses)).toEqual(score(responses));
  });

  it('rejects duplicate, oversized, and malformed submissions', () => {
    const duplicate = makeResponses({ correct: true }).map((response, index) =>
      index === 1 ? { ...response, itemId: 'item-00' } : response,
    );
    const tooMany = [...makeResponses({ correct: true }), ...makeResponses({ correct: true })];
    const negativeLatency = makeResponses({ correct: true }).map((response, index) =>
      index === 0 ? { ...response, latencyMs: -1 } : response,
    );

    expect(() => score(duplicate)).toThrow(/Duplicate/);
    expect(() => score(tooMany)).toThrow(/exceeds/);
    expect(() => score(negativeLatency)).toThrow(/latency/);
    expect(() =>
      scoreAssessment({
        mode: 'turbo' as unknown as TestModeId,
        ageGroup: 'adults',
        responses: [],
        durationMs: 0,
      }),
    ).toThrow(/Unknown test mode/);
  });
});
