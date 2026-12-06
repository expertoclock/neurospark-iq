import { z } from 'zod';

import {
  DOMAIN_CODES,
  GENERATOR_DOMAINS,
  ItemSpecSchema,
  type DomainCode,
  type GeneratorId,
  type ItemSpec,
} from './contracts';

export const BANK_TARGET_PER_DOMAIN = 240;
export const BANK_TARGET_TOTAL = BANK_TARGET_PER_DOMAIN * DOMAIN_CODES.length;

export const DIFFICULTY_BANDS = ['very-easy', 'easy', 'medium', 'hard', 'very-hard'] as const;
export type DifficultyBand = (typeof DIFFICULTY_BANDS)[number];

export const BankEntrySchema = ItemSpecSchema.extend({
  difficulty: z.number().min(-2.5).max(2.5),
  discrimination: z.number().min(0.7).max(2.0),
  complexity: z.number().min(0).max(1),
  expectedSeconds: z.number().int().min(1).max(600),
});

export type BankEntry = z.infer<typeof BankEntrySchema>;

export function bandForDifficulty(difficulty: number): DifficultyBand {
  if (difficulty < -1.5) {
    return 'very-easy';
  }

  if (difficulty < -0.5) {
    return 'easy';
  }

  if (difficulty <= 0.5) {
    return 'medium';
  }

  if (difficulty <= 1.5) {
    return 'hard';
  }

  return 'very-hard';
}

export function validateBank(entries: readonly BankEntry[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  entries.forEach((entry, index) => {
    const parsed = BankEntrySchema.safeParse(entry);

    if (!parsed.success) {
      errors.push(
        `Bank entry ${index} schema: ${parsed.error.issues
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('; ')}`,
      );
      return;
    }

    if (ids.has(parsed.data.id)) {
      errors.push(`Duplicate bank item id: ${parsed.data.id}`);
    }

    ids.add(parsed.data.id);

    const expectedDomain = GENERATOR_DOMAINS[parsed.data.generator];

    if (parsed.data.domain !== expectedDomain) {
      errors.push(
        `Bank item ${parsed.data.id} uses ${parsed.data.generator} in ${parsed.data.domain}; expected ${expectedDomain}.`,
      );
    }
  });

  return errors;
}

export function buildBank(entries: readonly BankEntry[]): readonly BankEntry[] {
  const errors = validateBank(entries);

  if (errors.length > 0) {
    throw new Error(`Invalid bank:\n${errors.join('\n')}`);
  }

  return [...entries].sort((left, right) => {
    if (left.domain !== right.domain) {
      return left.domain.localeCompare(right.domain);
    }

    return left.difficulty - right.difficulty;
  });
}

export function groupBankByDomain(entries: readonly BankEntry[]): Record<DomainCode, BankEntry[]> {
  const result: Record<DomainCode, BankEntry[]> = {
    Gf: [],
    Gv: [],
    Gq: [],
    Gwm: [],
    Gs: [],
  };

  for (const entry of entries) {
    result[entry.domain].push(entry);
  }

  return result;
}

export function bankCoverage(
  entries: readonly BankEntry[],
): Record<DomainCode, Record<DifficultyBand, number>> {
  const coverage: Record<DomainCode, Record<DifficultyBand, number>> = {
    Gf: { 'very-easy': 0, easy: 0, medium: 0, hard: 0, 'very-hard': 0 },
    Gv: { 'very-easy': 0, easy: 0, medium: 0, hard: 0, 'very-hard': 0 },
    Gq: { 'very-easy': 0, easy: 0, medium: 0, hard: 0, 'very-hard': 0 },
    Gwm: { 'very-easy': 0, easy: 0, medium: 0, hard: 0, 'very-hard': 0 },
    Gs: { 'very-easy': 0, easy: 0, medium: 0, hard: 0, 'very-hard': 0 },
  };

  for (const entry of entries) {
    coverage[entry.domain][bandForDifficulty(entry.difficulty)] += 1;
  }

  return coverage;
}

export function generatorDomain(generator: GeneratorId): DomainCode {
  return GENERATOR_DOMAINS[generator];
}

export function entryFromSpec(
  spec: ItemSpec,
  metadata: Pick<BankEntry, 'difficulty' | 'discrimination' | 'complexity' | 'expectedSeconds'>,
): BankEntry {
  return BankEntrySchema.parse({
    ...spec,
    ...metadata,
  });
}
