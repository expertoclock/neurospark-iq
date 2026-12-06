import { describe, expect, it } from 'vitest';

import { AVATARS, DOMAINS, TEST_MODES, TIERS } from '@/lib/constants';

describe('product constants', () => {
  it('defines the five CHC-aligned domains exactly once', () => {
    expect(DOMAINS.map((domain) => domain.code)).toEqual(['Gf', 'Gv', 'Gq', 'Gwm', 'Gs']);
    expect(new Set(DOMAINS.map((domain) => domain.code)).size).toBe(5);
  });

  it('defines the three assessment modes', () => {
    expect(TEST_MODES.map((mode) => mode.id)).toEqual(['quick', 'standard', 'deep']);
    expect(TEST_MODES.find((mode) => mode.id === 'standard')?.items).toBe(25);
  });

  it('keeps tier bands contiguous and clamped', () => {
    expect(TIERS[0]?.minIq).toBe(55);
    expect(TIERS.at(-1)?.maxIq).toBe(160);

    for (let index = 1; index < TIERS.length; index += 1) {
      const previous = TIERS[index - 1];
      const current = TIERS[index];

      expect(previous).toBeDefined();
      expect(current).toBeDefined();
      expect(current?.minIq).toBe((previous?.maxIq ?? 0) + 1);
    }
  });

  it('keeps avatar ids unique', () => {
    expect(new Set(AVATARS.map((avatar) => avatar.id)).size).toBe(AVATARS.length);
  });
});
