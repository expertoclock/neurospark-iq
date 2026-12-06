import { buildBank, entryFromSpec, type BankEntry } from '@/lib/puzzles/core/bank';
import { clamp } from '@/lib/puzzles/core/rng';

import { createGfSpec, generateGfItem } from './generator';

export const GF_BANK_SIZE = 240;

export function buildGfBank(count = GF_BANK_SIZE): readonly BankEntry[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Gf bank size must be a positive integer.');
  }

  const entries: BankEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const seed = `gf-bank-${String(index).padStart(4, '0')}`;
    const item = generateGfItem(createGfSpec(seed, `gf-item-${String(index).padStart(4, '0')}`));
    const complexity = item.complexity;

    entries.push(
      entryFromSpec(item.spec, {
        difficulty: clamp(-2.2 + 4.4 * complexity, -2.5, 2.5),
        discrimination: clamp(0.9 + 0.8 * complexity, 0.7, 2),
        complexity,
        expectedSeconds: item.expectedSeconds,
      }),
    );
  }

  return buildBank(entries);
}
