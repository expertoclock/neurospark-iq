import { describe, expect, it } from 'vitest';

import { createSyntheticLeaderboardEntries } from '@/lib/db/seed-data';

describe('synthetic leaderboard seed', () => {
  it('creates deterministic, uniquely identified rows', () => {
    const first = createSyntheticLeaderboardEntries({ perStratum: 2 });
    const second = createSyntheticLeaderboardEntries({ perStratum: 2 });

    expect(first).toHaveLength(4 * 3 * 2 * 6);
    expect(second).toEqual(first);
    expect(new Set(first.map((row) => row.id)).size).toBe(first.length);
    expect(first.every((row) => row.isSynthetic)).toBe(true);
    expect(first.every((row) => row.profileId === null && row.attemptId === null)).toBe(true);
  });

  it('covers every age, mode, and domain with valid scores', () => {
    const rows = createSyntheticLeaderboardEntries({ perStratum: 3 });
    const overall = rows.filter((row) => row.domain === 'overall');
    const domains = rows.filter((row) => row.domain !== 'overall');

    expect(overall).toHaveLength(4 * 3 * 3);
    expect(domains).toHaveLength(4 * 3 * 3 * 5);
    expect(new Set(domains.map((row) => row.domain))).toEqual(
      new Set(['Gf', 'Gv', 'Gq', 'Gwm', 'Gs']),
    );

    for (const row of rows) {
      expect(row.iq).toBeGreaterThanOrEqual(55);
      expect(row.iq).toBeLessThanOrEqual(160);
      expect(row.percentile).toBeGreaterThanOrEqual(0);
      expect(row.percentile).toBeLessThanOrEqual(100);
      expect(row.tier).toBeTruthy();

      if (row.domain !== 'overall') {
        expect(row.domainIndex).toBeGreaterThanOrEqual(55);
        expect(row.domainIndex).toBeLessThanOrEqual(160);
        expect(row.domainPercentile).toBeGreaterThanOrEqual(0);
        expect(row.domainPercentile).toBeLessThanOrEqual(100);
      }
    }
  });
});
