/**
 * Computerized adaptive testing policy.
 *
 * The next item maximizes Fisher information near the current EAP ability
 * estimate, restricted by per-domain quotas. A seeded top-k choice adds a small
 * amount of jitter so the same ability estimate does not always expose the same
 * item. Items never repeat within an attempt.
 */

import type { TestModeId } from '@/lib/constants';
import type { BankEntry } from '@/lib/puzzles/core/bank';
import type { DomainCode } from '@/lib/puzzles/core/contracts';
import type { Rng } from '@/lib/puzzles/core/rng';

import { itemInformation } from './irt';

export type DomainQuotas = Record<DomainCode, number>;

export type TestModePlan = {
  readonly id: TestModeId;
  readonly totalItems: number;
  readonly quotas: DomainQuotas;
};

/**
 * Item counts mirror the three product modes: Quick Spark 12, Standard 25,
 * Deep Cognitive Pro 40. Every domain receives at least two items even in the
 * quick mode; domain-level estimates remain experimental.
 */
export const MODE_PLANS: Record<TestModeId, TestModePlan> = {
  quick: {
    id: 'quick',
    totalItems: 12,
    quotas: { Gf: 3, Gv: 3, Gq: 2, Gwm: 2, Gs: 2 },
  },
  standard: {
    id: 'standard',
    totalItems: 25,
    quotas: { Gf: 5, Gv: 5, Gq: 5, Gwm: 5, Gs: 5 },
  },
  deep: {
    id: 'deep',
    totalItems: 40,
    quotas: { Gf: 8, Gv: 8, Gq: 8, Gwm: 8, Gs: 8 },
  },
};

export function validateModePlans(
  plans: Readonly<Record<TestModeId, TestModePlan>> = MODE_PLANS,
): string[] {
  const errors: string[] = [];

  for (const mode of Object.keys(plans) as TestModeId[]) {
    const plan = plans[mode];
    const quotaTotal = Object.values(plan.quotas).reduce((sum, count) => sum + count, 0);

    if (quotaTotal !== plan.totalItems) {
      errors.push(`${mode}: quotas sum to ${quotaTotal}, expected ${plan.totalItems}.`);
    }

    if (Object.values(plan.quotas).some((count) => !Number.isInteger(count) || count < 1)) {
      errors.push(`${mode}: every domain quota must be a positive integer.`);
    }
  }

  return errors;
}

export function initialQuotas(mode: TestModeId): DomainQuotas {
  return { ...MODE_PLANS[mode].quotas };
}

export function decrementQuota(quotas: DomainQuotas, domain: DomainCode): DomainQuotas {
  if (quotas[domain] <= 0) {
    throw new Error(`No remaining quota for domain ${domain}.`);
  }

  return { ...quotas, [domain]: quotas[domain] - 1 };
}

export type SelectNextItemInput = {
  readonly bank: readonly BankEntry[];
  readonly theta: number;
  readonly usedItemIds: ReadonlySet<string>;
  readonly remainingQuotas: Readonly<DomainQuotas>;
  readonly rng: Rng;
  /** Number of most-informative candidates to sample from. Default 5. */
  readonly topK?: number;
};

/**
 * Return the next item, or null when no eligible item remains. The caller is
 * responsible for enforcing the mode's total item count.
 */
export function selectNextItem(input: SelectNextItemInput): BankEntry | null {
  const topK = input.topK ?? 5;

  if (!Number.isInteger(topK) || topK < 1) {
    throw new Error('Top-k must be a positive integer.');
  }

  const candidates = input.bank.filter(
    (entry) => (input.remainingQuotas[entry.domain] ?? 0) > 0 && !input.usedItemIds.has(entry.id),
  );

  if (candidates.length === 0) {
    return null;
  }

  const ranked = candidates
    .map((entry) => ({
      entry,
      information: itemInformation(input.theta, {
        a: entry.discrimination,
        b: entry.difficulty,
      }),
    }))
    .sort(
      (left, right) =>
        right.information - left.information || left.entry.id.localeCompare(right.entry.id),
    );

  const pool = ranked.slice(0, Math.min(topK, ranked.length));
  return input.rng.pick(pool).entry;
}
