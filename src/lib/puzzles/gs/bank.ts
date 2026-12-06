import { buildBank, entryFromSpec, type BankEntry } from '@/lib/puzzles/core/bank';
import { clamp } from '@/lib/puzzles/core/rng';

import { createGsSpec, generateGsItem } from './generator';

export const GS_BANK_SIZE = 240;

export function buildGsBank(count = GS_BANK_SIZE): readonly BankEntry[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Gs bank size must be a positive integer.');
  }

  const entries: BankEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const seed = `gs-bank-${String(index).padStart(4, '0')}`;
    const item = generateGsItem(createGsSpec(seed, `gs-item-${String(index).padStart(4, '0')}`));

    entries.push(
      entryFromSpec(item.spec, {
        difficulty: clamp(-2.2 + 4.4 * item.complexity, -2.5, 2.5),
        discrimination: clamp(1.1 + 0.5 * item.complexity, 0.7, 2),
        complexity: item.complexity,
        expectedSeconds: item.expectedSeconds,
      }),
    );
  }

  return buildBank(entries);
}
