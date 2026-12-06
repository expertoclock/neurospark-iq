import { describe, expect, it } from 'vitest';

import { createRng } from '@/lib/puzzles/core/rng';
import {
  QUADRATURE_MAX,
  QUADRATURE_MIN,
  estimateAbility,
  itemInformation,
  itemProbability,
  widenAbilityEstimate,
  type IrtItemParameters,
  type IrtResponse,
} from '@/lib/psychometrics/irt';

function spreadItems(count: number, discrimination = 1.2): IrtItemParameters[] {
  return Array.from({ length: count }, (_, index) => ({
    a: discrimination,
    b: -2 + (4 * index) / Math.max(1, count - 1),
  }));
}

function simulate(
  trueTheta: number,
  items: readonly IrtItemParameters[],
  seed: string,
): IrtResponse[] {
  const rng = createRng(seed);

  return items.map((item) => ({
    ...item,
    correct: rng.next() < itemProbability(trueTheta, item),
  }));
}

describe('2PL item response theory', () => {
  it('matches known probabilities and information values', () => {
    expect(itemProbability(0, { a: 1.5, b: 0 })).toBeCloseTo(0.5, 12);
    expect(itemProbability(1, { a: 1, b: 1 })).toBeCloseTo(0.5, 12);
    expect(itemProbability(-1, { a: 2, b: 0 })).toBeCloseTo(1 / (1 + Math.exp(2)), 12);
    expect(itemInformation(0, { a: 1.5, b: 0 })).toBeCloseTo(1.5 ** 2 * 0.25, 12);
    expect(itemInformation(0, { a: 1.5, b: 0 })).toBeGreaterThan(
      itemInformation(2, { a: 1.5, b: 0 }),
    );
  });

  it('returns the prior when no responses exist', () => {
    const estimate = estimateAbility([]);

    expect(estimate.theta).toBeCloseTo(0, 10);
    expect(estimate.se).toBeGreaterThan(0.99);
    expect(estimate.se).toBeLessThanOrEqual(1);
    expect(estimate.ciLow).toBeCloseTo(-1.96, 2);
    expect(estimate.ciHigh).toBeCloseTo(1.96, 2);
  });

  it('recovers a known ability from simulated responses', () => {
    const trueTheta = 1.1;
    const estimate = estimateAbility(simulate(trueTheta, spreadItems(80, 1.4), 'irt-recovery'));

    expect(Math.abs(estimate.theta - trueTheta)).toBeLessThan(0.35);
    expect(estimate.se).toBeLessThan(0.35);
    expect(estimate.ciLow).toBeLessThan(estimate.theta);
    expect(estimate.ciHigh).toBeGreaterThan(estimate.theta);
  });

  it('shrinks standard error as evidence accumulates', () => {
    const responses = simulate(0.6, spreadItems(80), 'irt-shrink');
    const small = estimateAbility(responses.slice(0, 10));
    const medium = estimateAbility(responses.slice(0, 30));
    const large = estimateAbility(responses.slice(0, 60));

    expect(medium.se).toBeLessThan(small.se);
    expect(large.se).toBeLessThan(medium.se);
  });

  it('keeps extreme response patterns finite and bounded', () => {
    const items = spreadItems(50);
    const perfect = estimateAbility(items.map((item) => ({ ...item, correct: true })));
    const zero = estimateAbility(items.map((item) => ({ ...item, correct: false })));

    for (const estimate of [perfect, zero]) {
      expect(Number.isFinite(estimate.theta)).toBe(true);
      expect(Number.isFinite(estimate.se)).toBe(true);
      expect(estimate.theta).toBeGreaterThanOrEqual(QUADRATURE_MIN);
      expect(estimate.theta).toBeLessThanOrEqual(QUADRATURE_MAX);
      expect(estimate.ciLow).toBeGreaterThanOrEqual(QUADRATURE_MIN);
      expect(estimate.ciHigh).toBeLessThanOrEqual(QUADRATURE_MAX);
      expect(estimate.ciLow).toBeLessThanOrEqual(estimate.theta);
      expect(estimate.ciHigh).toBeGreaterThanOrEqual(estimate.theta);
    }

    expect(perfect.theta).toBeGreaterThan(0);
    expect(zero.theta).toBeLessThan(0);
  });

  it('widens confidence without moving the estimate', () => {
    const estimate = estimateAbility(simulate(0.4, spreadItems(40), 'irt-widen'));
    const widened = widenAbilityEstimate(estimate, 1.5);

    expect(widened.theta).toBe(estimate.theta);
    expect(widened.se).toBeCloseTo(estimate.se * 1.5, 12);
    expect(widened.ciLow).toBeLessThan(estimate.ciLow);
    expect(widened.ciHigh).toBeGreaterThan(estimate.ciHigh);
    expect(widenAbilityEstimate(estimate, 1)).toBe(estimate);
    expect(() => widenAbilityEstimate(estimate, 0.9)).toThrow(/at least 1/);
  });

  it('rejects invalid item parameters', () => {
    expect(() => itemProbability(0, { a: 0, b: 0 })).toThrow(/discrimination/);
    expect(() => itemProbability(0, { a: 1, b: 7 })).toThrow(/difficulty/);
    expect(() => estimateAbility([{ a: Number.NaN, b: 0, correct: true }])).toThrow(/finite/);
    expect(() => estimateAbility([], { priorSd: 0 })).toThrow(/Prior standard deviation/);
  });
});
