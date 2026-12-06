import { describe, expect, it } from 'vitest';

import {
  BANK_TARGET_TOTAL,
  bandForDifficulty,
  bankCoverage,
  buildBank,
  entryFromSpec,
  generatorDomain,
  groupBankByDomain,
  validateBank,
} from '@/lib/puzzles/core/bank';
import { makeBankEntry, makeSpec } from '../fixtures';

describe('puzzle bank metadata', () => {
  it('maps generators to their domains', () => {
    expect(generatorDomain('gf.matrix')).toBe('Gf');
    expect(generatorDomain('gv.cube-net')).toBe('Gv');
    expect(generatorDomain('gwm.nback')).toBe('Gwm');
    expect(generatorDomain('gs.match')).toBe('Gs');
  });

  it('bands difficulty consistently', () => {
    expect(bandForDifficulty(-2)).toBe('very-easy');
    expect(bandForDifficulty(-1)).toBe('easy');
    expect(bandForDifficulty(0)).toBe('medium');
    expect(bandForDifficulty(1)).toBe('hard');
    expect(bandForDifficulty(2)).toBe('very-hard');
  });

  it('builds, sorts, groups, and counts coverage', () => {
    const entries = [
      makeBankEntry({ id: 'gf-1', difficulty: 0.9 }),
      makeBankEntry({ id: 'gv-1', domain: 'Gv', generator: 'gv.rotation', difficulty: -1.2 }),
      makeBankEntry({ id: 'gq-1', domain: 'Gq', generator: 'gq.sequence', difficulty: 0.1 }),
      makeBankEntry({ id: 'gwm-1', domain: 'Gwm', generator: 'gwm.span', difficulty: 1.8 }),
      makeBankEntry({ id: 'gs-1', domain: 'Gs', generator: 'gs.match', difficulty: -2 }),
    ];

    const bank = buildBank(entries);
    const grouped = groupBankByDomain(bank);
    const coverage = bankCoverage(bank);

    expect(bank).toHaveLength(5);
    expect(grouped.Gf).toHaveLength(1);
    expect(coverage.Gf.hard).toBe(1);
    expect(coverage.Gv.easy).toBe(1);
    expect(coverage.Gs['very-easy']).toBe(1);
    expect(BANK_TARGET_TOTAL).toBe(1200);
  });

  it('rejects duplicate ids and domain mismatches', () => {
    const duplicate = [
      makeBankEntry({ id: 'same' }),
      makeBankEntry({ id: 'same', difficulty: 0.8 }),
    ];
    const mismatch = [makeBankEntry({ id: 'bad-domain', domain: 'Gv' })];

    expect(validateBank(duplicate).join(' ')).toContain('Duplicate');
    expect(validateBank(mismatch).join(' ')).toContain('expected');
    expect(() => buildBank(duplicate)).toThrow();
  });

  it('creates an entry from a spec', () => {
    const entry = entryFromSpec(makeSpec({ id: 'spec-entry' }), {
      difficulty: 0,
      discrimination: 1,
      complexity: 0.2,
      expectedSeconds: 18,
    });

    expect(entry.id).toBe('spec-entry');
    expect(entry.domain).toBe('Gf');
  });
});
