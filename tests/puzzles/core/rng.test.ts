import { describe, expect, it } from 'vitest';

import { createRng, hashSeed, isUint32 } from '@/lib/puzzles/core/rng';

describe('seeded RNG', () => {
  it('produces the same sequence for the same seed', () => {
    const left = createRng('matrix-seed-1');
    const right = createRng('matrix-seed-1');

    expect(Array.from({ length: 12 }, () => left.next())).toEqual(
      Array.from({ length: 12 }, () => right.next()),
    );
  });

  it('produces a different sequence for a different seed', () => {
    const left = Array.from({ length: 8 }, () => createRng('matrix-seed-1').next());
    const right = Array.from({ length: 8 }, () => createRng('matrix-seed-2').next());

    expect(left).not.toEqual(right);
  });

  it('stays inside integer bounds', () => {
    const rng = createRng('bounds');

    for (let index = 0; index < 200; index += 1) {
      const value = rng.int(3, 7);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThan(7);
    }
  });

  it('shuffles without losing or duplicating values', () => {
    const rng = createRng('shuffle');
    const source = [1, 2, 3, 4, 5];
    const shuffled = rng.shuffle(source);

    expect([...shuffled].sort((left, right) => left - right)).toEqual(source);
    expect(source).toEqual([1, 2, 3, 4, 5]);
  });

  it('forks deterministically and distinctly', () => {
    const left = createRng('root').fork('left');
    const right = createRng('root').fork('left');
    const other = createRng('root').fork('right');

    expect(left.next()).toBe(right.next());
    expect(left.next()).not.toBe(other.next());
  });

  it('hashes seeds as unsigned 32-bit values', () => {
    expect(isUint32(hashSeed('abc'))).toBe(true);
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });

  it('rejects invalid bounds and empty picks', () => {
    const rng = createRng('invalid');

    expect(() => rng.int(2, 2)).toThrow();
    expect(() => rng.pick([])).toThrow();
  });
});
