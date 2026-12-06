import { buildBank, entryFromSpec, type BankEntry } from '@/lib/puzzles/core/bank';
import { clamp } from '@/lib/puzzles/core/rng';

import { createGwmSpec, generateGwmItem } from './generator';

export const GWM_BANK_SIZE = 240;

export function buildGwmBank(count = GWM_BANK_SIZE): readonly BankEntry[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Gwm bank size must be a positive integer.');
  }

  const entries: BankEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const generator = index % 2 === 0 ? 'gwm.span' : 'gwm.nback';
    const seed = `gwm-bank-${String(index).padStart(4, '0')}`;
    const item = generateGwmItem(
      createGwmSpec(seed, generator, `gwm-item-${String(index).padStart(4, '0')}`),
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
