import { describe, expect, it } from 'vitest';

import type { BankEntry } from '@/lib/puzzles/core/bank';
import type { DomainCode, GeneratorId } from '@/lib/puzzles/core/contracts';
import { createRng } from '@/lib/puzzles/core/rng';
import {
  MODE_PLANS,
  decrementQuota,
  initialQuotas,
  selectNextItem,
  validateModePlans,
  type DomainQuotas,
} from '@/lib/psychometrics/cat';
import { estimateAbility, itemInformation, itemProbability } from '@/lib/psychometrics/irt';

const GENERATOR_BY_DOMAIN: Record<DomainCode, GeneratorId> = {
  Gf: 'gf.matrix',
  Gv: 'gv.rotation',
  Gq: 'gq.sequence',
  Gwm: 'gwm.span',
  Gs: 'gs.match',
};

function entry(
  id: string,
  domain: DomainCode,
  difficulty: number,
  discrimination = 1.2,
): BankEntry {
  return {
    id,
    domain,
    generator: GENERATOR_BY_DOMAIN[domain],
    generatorVersion: 1,
    seed: id,
    params: {},
    difficulty,
    discrimination,
    complexity: 0.5,
    expectedSeconds: 20,
  };
}

function domainBank(domain: DomainCode, count: number): BankEntry[] {
  return Array.from({ length: count }, (_, index) =>
    entry(
      `${domain}-${String(index).padStart(3, '0')}`,
      domain,
      -2.4 + (4.8 * index) / Math.max(1, count - 1),
    ),
  );
}

function zeroQuotas(): DomainQuotas {
  return { Gf: 0, Gv: 0, Gq: 0, Gwm: 0, Gs: 0 };
}

describe('adaptive item selection', () => {
  it('uses mode plans whose quotas sum to the item count', () => {
    expect(validateModePlans()).toEqual([]);
    expect(MODE_PLANS.quick.totalItems).toBe(12);
    expect(MODE_PLANS.standard.totalItems).toBe(25);
    expect(MODE_PLANS.deep.totalItems).toBe(40);
    expect(Object.values(MODE_PLANS.quick.quotas).reduce((sum, count) => sum + count, 0)).toBe(12);
  });

  it('returns independent quota copies', () => {
    const quotas = initialQuotas('quick');
    const decremented = decrementQuota(quotas, 'Gf');

    expect(quotas.Gf).toBe(3);
    expect(decremented.Gf).toBe(2);
    expect(decremented.Gv).toBe(quotas.Gv);
    expect(() => decrementQuota(zeroQuotas(), 'Gf')).toThrow(/quota/);
  });

  it('picks the most informative item when top-k is one', () => {
    const bank = domainBank('Gf', 21);
    const selected = selectNextItem({
      bank,
      theta: 0,
      usedItemIds: new Set(),
      remainingQuotas: { ...zeroQuotas(), Gf: 1 },
      rng: createRng('cat-best'),
      topK: 1,
    });

    expect(selected?.id).toBe('Gf-010');
  });

  it('samples only from the top five informative candidates', () => {
    const bank = domainBank('Gf', 40);
    const selected = selectNextItem({
      bank,
      theta: 0.8,
      usedItemIds: new Set(),
      remainingQuotas: { ...zeroQuotas(), Gf: 1 },
      rng: createRng('cat-topk'),
      topK: 5,
    });

    if (!selected) {
      throw new Error('Expected a selected item.');
    }

    const ranked = bank
      .map((candidate) => ({
        id: candidate.id,
        information: itemInformation(0.8, {
          a: candidate.discrimination,
          b: candidate.difficulty,
        }),
      }))
      .sort(
        (left, right) => right.information - left.information || left.id.localeCompare(right.id),
      );

    expect(ranked.slice(0, 5).map((candidate) => candidate.id)).toContain(selected.id);
  });

  it('is deterministic for a fixed seed and never repeats items', () => {
    const bank = [...domainBank('Gq', 12), ...domainBank('Gs', 12)];
    const first = selectNextItem({
      bank,
      theta: 0,
      usedItemIds: new Set(),
      remainingQuotas: { ...zeroQuotas(), Gq: 2, Gs: 2 },
      rng: createRng('cat-deterministic'),
    });
    const second = selectNextItem({
      bank,
      theta: 0,
      usedItemIds: new Set(),
      remainingQuotas: { ...zeroQuotas(), Gq: 2, Gs: 2 },
      rng: createRng('cat-deterministic'),
    });
    expect(second?.id).toBe(first?.id);
    const used = new Set<string>();

    if (!first) {
      throw new Error('Expected a selected item.');
    }

    used.add(first.id);
    const next = selectNextItem({
      bank,
      theta: 0,
      usedItemIds: used,
      remainingQuotas: { ...zeroQuotas(), Gq: 2, Gs: 2 },
      rng: createRng('cat-next'),
    });

    expect(next?.id).not.toBe(first.id);
  });

  it('respects domain quotas and returns null when exhausted', () => {
    const bank = [...domainBank('Gv', 10), ...domainBank('Gs', 10)];
    const quotas = { ...zeroQuotas(), Gv: 1 };
    const used = new Set<string>();
    const selected = selectNextItem({
      bank,
      theta: 0,
      usedItemIds: used,
      remainingQuotas: quotas,
      rng: createRng('cat-quota'),
    });

    expect(selected?.domain).toBe('Gv');

    if (!selected) {
      throw new Error('Expected a selected item.');
    }

    used.add(selected.id);

    expect(
      selectNextItem({
        bank,
        theta: 0,
        usedItemIds: used,
        remainingQuotas: zeroQuotas(),
        rng: createRng('cat-exhausted'),
      }),
    ).toBeNull();
  });

  it('completes a 25-item session with exact quotas and acceptable recovery', () => {
    const bank = (['Gf', 'Gv', 'Gq', 'Gwm', 'Gs'] as const).flatMap((domain) =>
      domainBank(domain, 40),
    );
    const trueTheta = 0.7;
    const rng = createRng('cat-session');
    const used = new Set<string>();
    const counts: Record<DomainCode, number> = { Gf: 0, Gv: 0, Gq: 0, Gwm: 0, Gs: 0 };
    let quotas = initialQuotas('standard');
    let theta = 0;
    const responses = [];

    for (let ordinal = 0; ordinal < MODE_PLANS.standard.totalItems; ordinal += 1) {
      const selected = selectNextItem({
        bank,
        theta,
        usedItemIds: used,
        remainingQuotas: quotas,
        rng,
      });

      if (!selected) {
        throw new Error(`No item selected at ordinal ${ordinal}.`);
      }

      used.add(selected.id);
      counts[selected.domain] += 1;
      quotas = decrementQuota(quotas, selected.domain);
      responses.push({
        a: selected.discrimination,
        b: selected.difficulty,
        correct:
          rng.next() <
          itemProbability(trueTheta, {
            a: selected.discrimination,
            b: selected.difficulty,
          }),
      });
      theta = estimateAbility(responses).theta;
    }

    expect(used.size).toBe(25);
    expect(counts).toEqual({ Gf: 5, Gv: 5, Gq: 5, Gwm: 5, Gs: 5 });
    expect(Object.values(quotas).every((quota) => quota === 0)).toBe(true);
    expect(Math.abs(theta - trueTheta)).toBeLessThan(0.5);
    expect(estimateAbility(responses).se).toBeLessThan(0.5);
  });
});
