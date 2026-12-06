import { buildBank, entryFromSpec, type BankEntry } from '@/lib/puzzles/core/bank';
import { clamp } from '@/lib/puzzles/core/rng';

import { createCubeNetSpec, generateCubeNetItem } from './generator';

export const CUBE_NET_BANK_SIZE = 120;

export function buildCubeNetBank(count = CUBE_NET_BANK_SIZE): readonly BankEntry[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Cube-net bank size must be a positive integer.');
  }

  const entries: BankEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const seed = `gv-cube-net-bank-${String(index).padStart(4, '0')}`;
    const item = generateCubeNetItem(
      createCubeNetSpec(seed, `gv-cube-net-item-${String(index).padStart(4, '0')}`),
    );
    const complexity = item.complexity;

    entries.push(
      entryFromSpec(item.spec, {
        difficulty: clamp(-1.8 + 4.2 * complexity, -2.5, 2.5),
        discrimination: clamp(1 + 0.7 * complexity, 0.7, 2),
        complexity,
        expectedSeconds: item.expectedSeconds,
      }),
    );
  }

  return buildBank(entries);
}
