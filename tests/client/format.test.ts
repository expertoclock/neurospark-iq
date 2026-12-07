import { describe, expect, it } from 'vitest';

import {
  INSTRUCTION_COPY,
  VALIDITY_COPY,
  VALIDITY_FLAG_COPY,
  ageGroupLabel,
  domainMeta,
  formatDuration,
  formatPercentileLabel,
  formatSeconds,
  formatTimestamp,
  modeMeta,
  tierLabel,
} from '@/lib/client/format';
import { INSTRUCTION_KEYS } from '@/lib/puzzles/core/contracts';
import { VALIDITY_FLAGS, VALIDITY_LEVELS } from '@/lib/psychometrics/validity';

describe('client formatting and copy', () => {
  it('formats percentile labels with correct suffixes', () => {
    expect(formatPercentileLabel(0.1)).toBe('<1 percentile');
    expect(formatPercentileLabel(11)).toBe('11th percentile');
    expect(formatPercentileLabel(12)).toBe('12th percentile');
    expect(formatPercentileLabel(13)).toBe('13th percentile');
    expect(formatPercentileLabel(21)).toBe('21st percentile');
    expect(formatPercentileLabel(22)).toBe('22nd percentile');
    expect(formatPercentileLabel(23)).toBe('23rd percentile');
    expect(formatPercentileLabel(50)).toBe('50th percentile');
    expect(formatPercentileLabel(99)).toBe('99+ percentile');
  });

  it('formats durations and timers without negative values', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(65_000)).toBe('1m 05s');
    expect(formatDuration(-10)).toBe('0s');
    expect(formatSeconds(0)).toBe('0s');
    expect(formatSeconds(999)).toBe('1s');
    expect(formatSeconds(1_000)).toBe('1s');
    expect(formatSeconds(1_500)).toBe('2s');
  });

  it('formats timestamps and age-group labels', () => {
    expect(formatTimestamp(Date.UTC(2026, 0, 2, 3, 4))).toBe('2 Jan 2026, 03:04');
    expect(ageGroupLabel('all')).toBe('All ages');
    expect(ageGroupLabel('kids')).toBe('Kids');
    expect(ageGroupLabel('adults')).toBe('Adults');
    expect(ageGroupLabel('seniors')).toBe('Seniors');
  });

  it('covers every instruction, validity level, and validity flag', () => {
    expect(Object.keys(INSTRUCTION_COPY).sort()).toEqual([...INSTRUCTION_KEYS].sort());
    expect(Object.keys(VALIDITY_COPY).sort()).toEqual([...VALIDITY_LEVELS].sort());
    expect(Object.keys(VALIDITY_FLAG_COPY).sort()).toEqual([...VALIDITY_FLAGS].sort());
  });

  it('resolves product metadata', () => {
    expect(domainMeta('Gf').label).toBe('Fluid Reasoning');
    expect(domainMeta('Gv').shortLabel).toBe('Space Scout');
    expect(modeMeta('standard').items).toBe(25);
    expect(tierLabel('gold')).toBe('Gold');
    expect(tierLabel('unknown')).toBe('Unranked');
  });
});
