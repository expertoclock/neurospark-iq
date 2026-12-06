import { relations } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import { AGE_GROUPS } from '@/lib/constants';

export { AGE_GROUPS };

export const TEST_MODES = ['quick', 'standard', 'deep'] as const;
export const DOMAIN_CODES = ['Gf', 'Gv', 'Gq', 'Gwm', 'Gs'] as const;
export const LEADERBOARD_DOMAINS = ['overall', ...DOMAIN_CODES] as const;
export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'grandmaster'] as const;
export const ATTEMPT_STATUSES = ['in_progress', 'completed', 'abandoned'] as const;
export const VALIDITY_LEVELS = ['valid', 'caution', 'low'] as const;
export const AI_KINDS = ['report', 'hint', 'bonus', 'health'] as const;
export const AI_SOURCES = ['llm', 'template', 'none'] as const;
export const AI_STATUSES = ['ok', 'timeout', 'error', 'rate_limited', 'disabled'] as const;

export type JsonRecord = Record<string, unknown>;
export type DomainScoreEntry = {
  index: number;
  ciLow: number;
  ciHigh: number;
  percentile: number;
  items: number;
  correct: number;
};
export type DomainScoreMap = Partial<Record<(typeof DOMAIN_CODES)[number], DomainScoreEntry>>;

export const profiles = sqliteTable(
  'profiles',
  {
    id: text('id').primaryKey(),
    nickname: text('nickname').notNull(),
    avatar: text('avatar').notNull(),
    ageGroup: text('age_group', { enum: AGE_GROUPS }).notNull(),
    leaderboardOptIn: integer('leaderboard_opt_in', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('profiles_age_group_idx').on(table.ageGroup)],
);

export const attempts = sqliteTable(
  'attempts',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: TEST_MODES }).notNull(),
    status: text('status', { enum: ATTEMPT_STATUSES }).notNull().default('in_progress'),
    calmMode: integer('calm_mode', { mode: 'boolean' }).notNull().default(false),
    startedAt: integer('started_at').notNull(),
    completedAt: integer('completed_at'),
    durationMs: integer('duration_ms'),
    theta: real('theta'),
    se: real('se'),
    iq: integer('iq'),
    ciLow: integer('ci_low'),
    ciHigh: integer('ci_high'),
    percentile: real('percentile'),
    agePercentile: real('age_percentile'),
    tier: text('tier', { enum: TIERS }),
    archetype: text('archetype'),
    validity: text('validity', { enum: VALIDITY_LEVELS }),
    validityFlags: text('validity_flags', { mode: 'json' }).$type<string[]>().notNull(),
    domainScores: text('domain_scores', { mode: 'json' }).$type<DomainScoreMap>(),
    normVersion: text('norm_version'),
    engineVersion: text('engine_version'),
    itemParamsVersion: text('item_params_version'),
    reportSource: text('report_source', { enum: ['llm', 'template'] }),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('attempts_profile_started_idx').on(table.profileId, table.startedAt),
    index('attempts_status_idx').on(table.status),
    index('attempts_completed_idx').on(table.completedAt),
  ],
);

export const attemptItems = sqliteTable(
  'attempt_items',
  {
    id: text('id').primaryKey(),
    attemptId: text('attempt_id')
      .notNull()
      .references(() => attempts.id, { onDelete: 'cascade' }),
    ordinal: integer('ordinal').notNull(),
    domain: text('domain', { enum: DOMAIN_CODES }).notNull(),
    generator: text('generator').notNull(),
    generatorVersion: integer('generator_version').notNull(),
    seed: text('seed').notNull(),
    params: text('params', { mode: 'json' }).$type<JsonRecord>().notNull().default({}),
    difficulty: real('difficulty').notNull(),
    discrimination: real('discrimination').notNull(),
    payload: text('payload', { mode: 'json' }).$type<JsonRecord>().notNull(),
    answerKey: text('answer_key', { mode: 'json' }).$type<JsonRecord>().notNull(),
    solutionTrace: text('solution_trace', { mode: 'json' }).$type<JsonRecord>(),
    analysis: text('analysis', { mode: 'json' }).$type<JsonRecord>(),
    expectedSeconds: integer('expected_seconds').notNull().default(20),
    response: text('response', { mode: 'json' }).$type<JsonRecord>(),
    correct: integer('correct', { mode: 'boolean' }),
    latencyMs: integer('latency_ms'),
    serverLatencyMs: integer('server_latency_ms'),
    servedAt: integer('served_at').notNull(),
    answeredAt: integer('answered_at'),
    thetaBefore: real('theta_before').notNull(),
    seBefore: real('se_before').notNull(),
    thetaAfter: real('theta_after'),
    seAfter: real('se_after'),
  },
  (table) => [
    index('attempt_items_attempt_idx').on(table.attemptId),
    uniqueIndex('attempt_items_attempt_ordinal_uq').on(table.attemptId, table.ordinal),
  ],
);

export const leaderboardEntries = sqliteTable(
  'leaderboard_entries',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id').references(() => profiles.id, { onDelete: 'cascade' }),
    attemptId: text('attempt_id').references(() => attempts.id, { onDelete: 'cascade' }),
    nickname: text('nickname').notNull(),
    avatar: text('avatar').notNull(),
    ageGroup: text('age_group', { enum: AGE_GROUPS }).notNull(),
    mode: text('mode', { enum: TEST_MODES }).notNull(),
    domain: text('domain', { enum: LEADERBOARD_DOMAINS }).notNull().default('overall'),
    iq: integer('iq').notNull(),
    percentile: real('percentile').notNull(),
    tier: text('tier', { enum: TIERS }).notNull(),
    domainIndex: integer('domain_index'),
    domainPercentile: real('domain_percentile'),
    isSynthetic: integer('is_synthetic', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('leaderboard_global_rank_idx').on(table.mode, table.domain, table.iq),
    index('leaderboard_age_rank_idx').on(table.mode, table.ageGroup, table.domain, table.iq),
    index('leaderboard_domain_rank_idx').on(table.domain, table.domainIndex),
    index('leaderboard_synthetic_idx').on(table.isSynthetic),
    uniqueIndex('leaderboard_profile_mode_domain_uq').on(table.profileId, table.mode, table.domain),
  ],
);

export const normSets = sqliteTable(
  'norm_sets',
  {
    id: text('id').primaryKey(),
    version: text('version').notNull(),
    domain: text('domain', { enum: LEADERBOARD_DOMAINS }).notNull(),
    ageGroup: text('age_group', { enum: AGE_GROUPS }).notNull(),
    mean: real('mean').notNull(),
    sd: real('sd').notNull(),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(true),
    source: text('source').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('norm_sets_version_domain_age_uq').on(table.version, table.domain, table.ageGroup),
  ],
);

export const aiEvents = sqliteTable(
  'ai_events',
  {
    id: text('id').primaryKey(),
    attemptId: text('attempt_id').references(() => attempts.id, { onDelete: 'set null' }),
    kind: text('kind', { enum: AI_KINDS }).notNull(),
    model: text('model'),
    source: text('source', { enum: AI_SOURCES }).notNull(),
    status: text('status', { enum: AI_STATUSES }).notNull(),
    latencyMs: integer('latency_ms'),
    queueWaitMs: integer('queue_wait_ms'),
    promptTokens: integer('prompt_tokens'),
    completionTokens: integer('completion_tokens'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('ai_events_attempt_idx').on(table.attemptId),
    index('ai_events_created_idx').on(table.createdAt),
  ],
);

export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  attempts: many(attempts),
  leaderboardEntries: many(leaderboardEntries),
}));

export const attemptsRelations = relations(attempts, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [attempts.profileId],
    references: [profiles.id],
  }),
  items: many(attemptItems),
  leaderboardEntries: many(leaderboardEntries),
}));

export const attemptItemsRelations = relations(attemptItems, ({ one }) => ({
  attempt: one(attempts, {
    fields: [attemptItems.attemptId],
    references: [attempts.id],
  }),
}));

export const leaderboardEntriesRelations = relations(leaderboardEntries, ({ one }) => ({
  profile: one(profiles, {
    fields: [leaderboardEntries.profileId],
    references: [profiles.id],
  }),
  attempt: one(attempts, {
    fields: [leaderboardEntries.attemptId],
    references: [attempts.id],
  }),
}));

export const aiEventsRelations = relations(aiEvents, ({ one }) => ({
  attempt: one(attempts, {
    fields: [aiEvents.attemptId],
    references: [attempts.id],
  }),
}));

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Attempt = typeof attempts.$inferSelect;
export type NewAttempt = typeof attempts.$inferInsert;
export type AttemptItem = typeof attemptItems.$inferSelect;
export type NewAttemptItem = typeof attemptItems.$inferInsert;
export type LeaderboardEntry = typeof leaderboardEntries.$inferSelect;
export type NewLeaderboardEntry = typeof leaderboardEntries.$inferInsert;
export type NormSet = typeof normSets.$inferSelect;
export type NewNormSet = typeof normSets.$inferInsert;
export type AiEvent = typeof aiEvents.$inferSelect;
export type NewAiEvent = typeof aiEvents.$inferInsert;
