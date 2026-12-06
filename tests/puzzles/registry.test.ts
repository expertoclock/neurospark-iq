import { describe, expect, it } from 'vitest';

import { GENERATOR_DOMAINS, GENERATOR_IDS } from '@/lib/puzzles/core/contracts';
import {
  getPuzzleBank,
  puzzleGenerator,
  puzzleSolver,
  resetPuzzleBankForTests,
} from '@/lib/puzzles/registry';

describe('puzzle registry and bank', () => {
  it('maps every generator to a generator and solver', () => {
    for (const generator of GENERATOR_IDS) {
      expect(puzzleGenerator(generator).id).toBe(generator);
      expect(typeof puzzleSolver(generator).solve).toBe('function');
    }
  });

  it('builds the complete 1,320-item bank once and caches it', () => {
    resetPuzzleBankForTests();
    const bank = getPuzzleBank();

    expect(bank).toHaveLength(1_320);
    expect(getPuzzleBank()).toBe(bank);
    expect(new Set(bank.map((entry) => entry.id)).size).toBe(bank.length);
  });

  it('keeps every bank item in its generator domain', () => {
    for (const entry of getPuzzleBank()) {
      expect(entry.domain).toBe(GENERATOR_DOMAINS[entry.generator]);
      expect(entry.difficulty).toBeGreaterThanOrEqual(-2.5);
      expect(entry.difficulty).toBeLessThanOrEqual(2.5);
      expect(entry.discrimination).toBeGreaterThan(0);
    }
  });
});
