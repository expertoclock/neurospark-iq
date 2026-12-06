import { buildBank, entryFromSpec, type BankEntry } from '@/lib/puzzles/core/bank';
import { clamp } from '@/lib/puzzles/core/rng';

import { createGqSpec, generateGqItem } from './generator';

export const GQ_BANK_SIZE = 240;

export function buildGqBank(count = GQ_BANK_SIZE): readonly BankEntry[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Gq bank size must be a positive integer.');
  }

  const entries: BankEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const seed = `gq-bank-${String(index).padStart(4, '0')}`;
    const item = generateGqItem(
      createGqSpec(seed, undefined, `gq-item-${String(index).padStart(4, '0')}`),
    );

    entries.push(
      entryFromSpec(item.spec, {
        difficulty: clamp(-2.2 + 4.4 * item.complexity, -2.5, 2.5),
        discrimination: clamp(0.9 + 0.8 * item.complexity, 0.7, 2),
        complexity: item.complexity,
        expectedSeconds: item.expectedSeconds,
      }),
    );
  }

  return buildBank(entries);
}
