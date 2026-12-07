import { randomUUID } from 'node:crypto';

import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { AGE_GROUPS, AVATAR_IDS, type AgeGroup, type TestModeId } from '@/lib/constants';
import type { AppDatabase } from '@/lib/db/factory';
import {
  DOMAIN_CODES,
  LEADERBOARD_DOMAINS,
  attempts,
  leaderboardEntries,
  profiles,
  type DomainScoreMap,
  type Profile,
} from '@/lib/db/schema';
import type { AssessmentScore } from '@/lib/psychometrics/scoring';
import { ApiError } from '@/lib/api/errors';

import type { LeaderboardDomain, LeaderboardEntryDto, LeaderboardPageDto } from './dto';

const AGE_FILTERS = ['all', ...AGE_GROUPS] as const;
const MODE_FILTERS = ['quick', 'standard', 'deep'] as const;

export const LeaderboardQuerySchema = z.object({
  mode: z.enum(MODE_FILTERS).default('standard'),
  ageGroup: z.enum(AGE_FILTERS).default('all'),
  domain: z.enum(LEADERBOARD_DOMAINS).default('overall'),
  limit: z.coerce.number().int().min(5).max(100).default(25),
});

export const UpdateProfilePreferencesSchema = z.strictObject({
  leaderboardOptIn: z.boolean(),
});

export type LeaderboardFilters = z.infer<typeof LeaderboardQuerySchema>;

type ReadExecutor = Pick<AppDatabase, 'select'>;
type WriteExecutor = Pick<AppDatabase, 'select' | 'insert' | 'delete' | 'update'>;

const DomainScoreEntrySchema = z.strictObject({
  index: z.number().min(0).max(200),
  ciLow: z.number().min(0).max(200),
  ciHigh: z.number().min(0).max(200),
  percentile: z.number().min(0).max(100),
  items: z.number().int().min(1),
  correct: z.number().int().min(0),
});

const DomainScoreMapSchema = z.object({
  Gf: DomainScoreEntrySchema.optional(),
  Gv: DomainScoreEntrySchema.optional(),
  Gq: DomainScoreEntrySchema.optional(),
  Gwm: DomainScoreEntrySchema.optional(),
  Gs: DomainScoreEntrySchema.optional(),
});

function avatarFor(value: string): (typeof AVATAR_IDS)[number] {
  return z.enum(AVATAR_IDS).catch('nova').parse(value);
}

function toEntry(row: typeof leaderboardEntries.$inferSelect, rank: number): LeaderboardEntryDto {
  return {
    rank,
    nickname: row.nickname,
    avatar: avatarFor(row.avatar),
    ageGroup: row.ageGroup,
    mode: row.mode,
    domain: row.domain,
    iq: row.iq,
    percentile: row.percentile,
    tier: row.tier,
    domainIndex: row.domainIndex,
    domainPercentile: row.domainPercentile,
    isSynthetic: row.isSynthetic,
  };
}

export async function getLeaderboard(
  db: ReadExecutor,
  filters: LeaderboardFilters,
): Promise<LeaderboardPageDto> {
  const conditions = [
    eq(leaderboardEntries.mode, filters.mode),
    eq(leaderboardEntries.domain, filters.domain),
  ];

  if (filters.ageGroup !== 'all') {
    conditions.push(eq(leaderboardEntries.ageGroup, filters.ageGroup));
  }

  const where = and(...conditions);
  const totalRows = await db.select({ count: count() }).from(leaderboardEntries).where(where);
  const valueOrder =
    filters.domain === 'overall'
      ? desc(leaderboardEntries.iq)
      : desc(leaderboardEntries.domainIndex);
  const percentileOrder =
    filters.domain === 'overall'
      ? desc(leaderboardEntries.percentile)
      : desc(leaderboardEntries.domainPercentile);
  const rows = await db
    .select()
    .from(leaderboardEntries)
    .where(where)
    .orderBy(
      valueOrder,
      percentileOrder,
      asc(leaderboardEntries.createdAt),
      asc(leaderboardEntries.nickname),
    )
    .limit(filters.limit);

  return {
    mode: filters.mode,
    ageGroup: filters.ageGroup,
    domain: filters.domain,
    limit: filters.limit,
    total: Number(totalRows[0]?.count ?? 0),
    entries: rows.map((row, index) => toEntry(row, index + 1)),
    isDemo: true,
  };
}

export type LeaderboardDraft = {
  readonly profileId: string;
  readonly attemptId: string;
  readonly nickname: string;
  readonly avatar: string;
  readonly ageGroup: AgeGroup;
  readonly mode: TestModeId;
  readonly domain: LeaderboardDomain;
  readonly iq: number;
  readonly percentile: number;
  readonly tier: string;
  readonly domainIndex: number | null;
  readonly domainPercentile: number | null;
  readonly createdAt: number;
};

export async function upsertLeaderboardRows(
  db: WriteExecutor,
  rows: readonly LeaderboardDraft[],
): Promise<void> {
  for (const row of rows) {
    await db
      .insert(leaderboardEntries)
      .values({
        id: randomUUID(),
        profileId: row.profileId,
        attemptId: row.attemptId,
        nickname: row.nickname,
        avatar: row.avatar,
        ageGroup: row.ageGroup,
        mode: row.mode,
        domain: row.domain,
        iq: row.iq,
        percentile: row.percentile,
        tier: row.tier as (typeof leaderboardEntries.$inferInsert)['tier'],
        domainIndex: row.domainIndex,
        domainPercentile: row.domainPercentile,
        isSynthetic: false,
        createdAt: row.createdAt,
      })
      .onConflictDoUpdate({
        target: [leaderboardEntries.profileId, leaderboardEntries.mode, leaderboardEntries.domain],
        set: {
          nickname: row.nickname,
          avatar: row.avatar,
          ageGroup: row.ageGroup,
          iq: row.iq,
          percentile: row.percentile,
          tier: row.tier as (typeof leaderboardEntries.$inferInsert)['tier'],
          domainIndex: row.domainIndex,
          domainPercentile: row.domainPercentile,
          attemptId: row.attemptId,
          isSynthetic: false,
          createdAt: row.createdAt,
        },
        setWhere:
          row.domain === 'overall'
            ? sql`${leaderboardEntries.iq} < ${row.iq}`
            : sql`${leaderboardEntries.domainIndex} < ${row.domainIndex ?? -1}`,
      });
  }
}

function buildDrafts(input: {
  profile: Profile;
  attemptId: string;
  mode: TestModeId;
  iq: number;
  percentile: number;
  tier: string;
  domains: DomainScoreMap;
  now: number;
}): LeaderboardDraft[] {
  const base = {
    profileId: input.profile.id,
    attemptId: input.attemptId,
    nickname: input.profile.nickname,
    avatar: input.profile.avatar,
    ageGroup: input.profile.ageGroup,
    mode: input.mode,
    iq: input.iq,
    percentile: input.percentile,
    tier: input.tier,
    createdAt: input.now,
  };
  const drafts: LeaderboardDraft[] = [
    {
      ...base,
      domain: 'overall',
      domainIndex: null,
      domainPercentile: null,
    },
  ];

  for (const domain of DOMAIN_CODES) {
    const domainScore = input.domains[domain];

    if (domainScore) {
      drafts.push({
        ...base,
        domain,
        domainIndex: domainScore.index,
        domainPercentile: domainScore.percentile,
      });
    }
  }

  return drafts;
}

export async function syncLeaderboardForCompletion(
  db: WriteExecutor,
  input: {
    profile: Profile;
    attemptId: string;
    mode: TestModeId;
    fullScale: Pick<AssessmentScore['fullScale'], 'iq' | 'percentile' | 'tier'>;
    domains: DomainScoreMap;
    now: number;
  },
): Promise<void> {
  if (!input.profile.leaderboardOptIn || input.profile.ageGroup === 'kids') {
    return;
  }

  const drafts = buildDrafts({
    profile: input.profile,
    attemptId: input.attemptId,
    mode: input.mode,
    iq: input.fullScale.iq,
    percentile: input.fullScale.percentile,
    tier: input.fullScale.tier,
    domains: input.domains,
    now: input.now,
  });

  await upsertLeaderboardRows(db, drafts);
}

async function backfillLeaderboard(
  db: WriteExecutor,
  profile: Profile,
  now: number,
): Promise<void> {
  if (!profile.leaderboardOptIn || profile.ageGroup === 'kids') {
    return;
  }

  const rows = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.profileId, profile.id), eq(attempts.status, 'completed')))
    .orderBy(desc(attempts.iq));
  const bestByMode = new Map<TestModeId, (typeof rows)[number]>();

  for (const row of rows) {
    if (row.iq === null || row.percentile === null || row.tier === null) {
      continue;
    }

    if (!bestByMode.has(row.mode)) {
      bestByMode.set(row.mode, row);
    }
  }

  for (const attempt of bestByMode.values()) {
    if (attempt.iq === null || attempt.percentile === null || attempt.tier === null) {
      continue;
    }

    const parsedDomains = DomainScoreMapSchema.parse(attempt.domainScores ?? {});
    const domains: DomainScoreMap = {};

    for (const domain of DOMAIN_CODES) {
      const domainScore = parsedDomains[domain];

      if (domainScore) {
        domains[domain] = domainScore;
      }
    }

    const drafts = buildDrafts({
      profile,
      attemptId: attempt.id,
      mode: attempt.mode,
      iq: attempt.iq,
      percentile: attempt.percentile,
      tier: attempt.tier,
      domains,
      now,
    });

    await upsertLeaderboardRows(db, drafts);
  }
}

export async function setLeaderboardOptIn(
  db: WriteExecutor & Pick<AppDatabase, 'transaction'>,
  profileId: string,
  leaderboardOptIn: boolean,
  now = Date.now(),
): Promise<Profile> {
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
    const profile = rows[0];

    if (!profile) {
      throw new ApiError(401, 'unauthorized', 'Profile not found.');
    }

    if (leaderboardOptIn && profile.ageGroup === 'kids') {
      throw new ApiError(400, 'leaderboard_unavailable', 'Kids profiles keep the leaderboard off.');
    }

    const updated: Profile = {
      ...profile,
      leaderboardOptIn,
      updatedAt: now,
    };

    await tx
      .update(profiles)
      .set({ leaderboardOptIn, updatedAt: now })
      .where(eq(profiles.id, profileId));

    if (leaderboardOptIn) {
      await backfillLeaderboard(tx, updated, now);
    } else {
      await tx.delete(leaderboardEntries).where(eq(leaderboardEntries.profileId, profileId));
    }

    return updated;
  });
}
