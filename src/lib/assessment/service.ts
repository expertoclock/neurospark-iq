import { randomUUID } from 'node:crypto';

import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';

import {
  AVATARS,
  AGE_GROUPS,
  AVATAR_IDS,
  type AgeGroup,
  type AvatarId,
  type TestModeId,
} from '@/lib/constants';
import type { AppDatabase } from '@/lib/db/factory';
import {
  DOMAIN_CODES,
  attemptItems,
  attempts,
  profiles,
  type Attempt,
  type AttemptItem,
  type DomainScoreMap,
  type JsonRecord,
  type NewAttemptItem,
  type Profile,
} from '@/lib/db/schema';
import {
  DEMO_NORM_SOURCE,
  DEMO_NORM_VERSION,
  ITEM_PARAMETER_VERSION,
  MODE_PLANS,
  PSYCHOMETRIC_ENGINE_VERSION,
  VALIDITY_FLAGS,
  estimateAbility,
  initialQuotas,
  scoreAssessment,
  selectNextItem,
  type DomainQuotas,
  type ScoredResponse,
  type ValidityFlag,
} from '@/lib/psychometrics';
import {
  AnswerKeySchema,
  ClientPuzzleItemSchema,
  GeneratorIdSchema,
  ItemSpecSchema,
  answerKeyEquals,
  type AnswerKey,
  type ClientPuzzleItem,
} from '@/lib/puzzles/core/contracts';
import { createRng } from '@/lib/puzzles/core/rng';
import { answerInteractionErrors, assertValidGeneratedItem } from '@/lib/puzzles/core/validate';
import { getPuzzleBank, puzzleGenerator, puzzleSolver } from '@/lib/puzzles/registry';

import { ApiError } from '@/lib/api/errors';

import { withKeyLock } from './lock';

export const TIMEOUT_GRACE_MS = 1_000;
export const DEMO_DISCLAIMER = 'Demo norms only. This is not a clinical assessment or diagnosis.';

const PROFILE_NICKNAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u;
const NicknameSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(PROFILE_NICKNAME_PATTERN, 'Use letters, numbers, spaces, hyphens, or underscores.');

export const CreateProfileSchema = z.strictObject({
  nickname: NicknameSchema.optional(),
  avatar: z.enum(AVATAR_IDS),
  ageGroup: z.enum(AGE_GROUPS),
  leaderboardOptIn: z.boolean().default(false),
});

export type CreateProfileInput = z.infer<typeof CreateProfileSchema>;

export const CreateAttemptSchema = z.strictObject({
  mode: z.enum(['quick', 'standard', 'deep']),
  calmMode: z.boolean().default(false),
});

export type CreateAttemptInput = z.infer<typeof CreateAttemptSchema>;

export const SubmitAnswerSchema = z.strictObject({
  itemId: z.string().uuid(),
  response: AnswerKeySchema,
  clientLatencyMs: z.number().int().min(0).max(600_000).optional(),
});

export type SubmitAnswerInput = z.infer<typeof SubmitAnswerSchema>;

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

const ValidityFlagsSchema = z.array(z.enum(VALIDITY_FLAGS)).max(10);

export type ProfileDto = {
  readonly id: string;
  readonly nickname: string;
  readonly avatar: AvatarId;
  readonly ageGroup: AgeGroup;
  readonly leaderboardOptIn: boolean;
  readonly createdAt: number;
};

export type AttemptSummaryDto = {
  readonly id: string;
  readonly mode: TestModeId;
  readonly status: Attempt['status'];
  readonly calmMode: boolean;
  readonly startedAt: number;
  readonly completedAt: number | null;
  readonly totalItems: number;
  readonly answeredItems: number;
};

export type ServedItemDto = {
  readonly id: string;
  readonly ordinal: number;
  readonly servedAt: number;
  readonly payload: ClientPuzzleItem;
};

export type AssessmentResultDto = {
  readonly theta: number;
  readonly se: number;
  readonly iq: number;
  readonly ciLow: number;
  readonly ciHigh: number;
  readonly percentile: number;
  readonly agePercentile: number | null;
  readonly tier: NonNullable<Attempt['tier']>;
  readonly validity: NonNullable<Attempt['validity']>;
  readonly validityFlags: readonly ValidityFlag[];
  readonly domains: DomainScoreMap;
  readonly domainsExperimental: true;
  readonly norms: {
    readonly version: string;
    readonly isDemo: boolean;
    readonly source: string;
  };
  readonly engineVersion: string;
  readonly itemParameterVersion: string;
  readonly durationMs: number;
  readonly answered: number;
  readonly correct: number;
  readonly disclaimer: string;
};

export type AttemptStateDto = {
  readonly attempt: AttemptSummaryDto;
  readonly item: ServedItemDto | null;
  readonly result: AssessmentResultDto | null;
};

export type SubmitFeedback = {
  readonly accepted: true;
  readonly timedOut: boolean;
  readonly idempotent: boolean;
};

export type SubmitAnswerResultDto = AttemptStateDto & {
  readonly feedback: SubmitFeedback;
};

function defaultNickname(profileId: string, avatar: AvatarId): string {
  const label = AVATARS.find((candidate) => candidate.id === avatar)?.label ?? 'Nova';
  const suffix = 10 + (Number.parseInt(profileId.replace(/-/g, '').slice(0, 8), 16) % 90);
  return `${label} ${String(suffix).padStart(2, '0')}`;
}

export function toProfileDto(profile: Profile): ProfileDto {
  return {
    id: profile.id,
    nickname: profile.nickname,
    avatar: z.enum(AVATAR_IDS).parse(profile.avatar),
    ageGroup: profile.ageGroup,
    leaderboardOptIn: profile.leaderboardOptIn,
    createdAt: profile.createdAt,
  };
}

export async function createProfile(
  db: AppDatabase,
  input: CreateProfileInput,
  options: { now?: number; id?: string } = {},
): Promise<Profile> {
  const now = options.now ?? Date.now();
  const id = options.id ?? randomUUID();
  const trimmedNickname = input.nickname?.trim();
  const nickname =
    trimmedNickname && trimmedNickname.length > 0
      ? trimmedNickname
      : defaultNickname(id, input.avatar);
  const leaderboardOptIn = input.ageGroup === 'kids' ? false : input.leaderboardOptIn;
  const profile: Profile = {
    id,
    nickname,
    avatar: input.avatar,
    ageGroup: input.ageGroup,
    leaderboardOptIn,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(profiles).values(profile);

  return profile;
}

export async function getProfile(db: AppDatabase, profileId: string): Promise<Profile | null> {
  const rows = await db.select().from(profiles).where(eq(profiles.id, profileId)).limit(1);
  return rows[0] ?? null;
}

export async function deleteProfile(db: AppDatabase, profileId: string): Promise<void> {
  await db.delete(profiles).where(eq(profiles.id, profileId));
}

type ReadExecutor = Pick<AppDatabase, 'select'>;

async function findAttempt(
  db: ReadExecutor,
  attemptId: string,
  profileId: string,
): Promise<Attempt> {
  const rows = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.id, attemptId), eq(attempts.profileId, profileId)))
    .limit(1);
  const attempt = rows[0];

  if (!attempt) {
    throw new ApiError(404, 'not_found', 'Attempt not found.');
  }

  return attempt;
}

async function listItems(db: ReadExecutor, attemptId: string): Promise<AttemptItem[]> {
  return db
    .select()
    .from(attemptItems)
    .where(eq(attemptItems.attemptId, attemptId))
    .orderBy(asc(attemptItems.ordinal));
}

function attemptSummary(attempt: Attempt, answeredItems: number): AttemptSummaryDto {
  return {
    id: attempt.id,
    mode: attempt.mode,
    status: attempt.status,
    calmMode: attempt.calmMode,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    totalItems: MODE_PLANS[attempt.mode].totalItems,
    answeredItems,
  };
}

function servedItemDto(item: AttemptItem): ServedItemDto {
  return {
    id: item.id,
    ordinal: item.ordinal,
    servedAt: item.servedAt,
    payload: ClientPuzzleItemSchema.parse(item.payload),
  };
}

function requiredNumber(value: number | null, label: string): number {
  if (value === null) {
    throw new ApiError(500, 'invalid_attempt', `Completed attempt is missing ${label}.`);
  }

  return value;
}

function requiredString(value: string | null, label: string): string {
  if (value === null) {
    throw new ApiError(500, 'invalid_attempt', `Completed attempt is missing ${label}.`);
  }

  return value;
}

function toResultDto(attempt: Attempt, items: readonly AttemptItem[]): AssessmentResultDto {
  if (attempt.status !== 'completed') {
    throw new ApiError(500, 'invalid_attempt', 'Attempt is not completed.');
  }

  if (!attempt.tier || !attempt.validity || !attempt.normVersion) {
    throw new ApiError(500, 'invalid_attempt', 'Completed attempt is missing score metadata.');
  }

  const parsedDomains = DomainScoreMapSchema.parse(attempt.domainScores ?? {});
  const domains: DomainScoreMap = {};

  for (const domain of DOMAIN_CODES) {
    const domainScore = parsedDomains[domain];

    if (domainScore) {
      domains[domain] = domainScore;
    }
  }

  const validityFlags = ValidityFlagsSchema.parse(attempt.validityFlags);
  const isDemo = attempt.normVersion.startsWith('demo-');

  return {
    theta: requiredNumber(attempt.theta, 'theta'),
    se: requiredNumber(attempt.se, 'se'),
    iq: requiredNumber(attempt.iq, 'iq'),
    ciLow: requiredNumber(attempt.ciLow, 'ciLow'),
    ciHigh: requiredNumber(attempt.ciHigh, 'ciHigh'),
    percentile: requiredNumber(attempt.percentile, 'percentile'),
    agePercentile: attempt.agePercentile,
    tier: attempt.tier,
    validity: attempt.validity,
    validityFlags,
    domains,
    domainsExperimental: true,
    norms: {
      version: attempt.normVersion,
      isDemo,
      source: isDemo ? DEMO_NORM_SOURCE : 'stored',
    },
    engineVersion: requiredString(attempt.engineVersion, 'engine version'),
    itemParameterVersion: requiredString(attempt.itemParamsVersion, 'item version'),
    durationMs: requiredNumber(attempt.durationMs, 'durationMs'),
    answered: items.filter((item) => item.answeredAt !== null).length,
    correct: items.filter((item) => item.correct === true).length,
    disclaimer: DEMO_DISCLAIMER,
  };
}

function buildState(attempt: Attempt, items: readonly AttemptItem[]): AttemptStateDto {
  const answeredItems = items.filter((item) => item.answeredAt !== null).length;
  const result = attempt.status === 'completed' ? toResultDto(attempt, items) : null;
  const current =
    attempt.status === 'in_progress' ? items.find((item) => item.answeredAt === null) : undefined;

  if (
    attempt.status === 'in_progress' &&
    !current &&
    answeredItems < MODE_PLANS[attempt.mode].totalItems
  ) {
    throw new ApiError(500, 'invalid_attempt', 'Attempt has no current item.');
  }

  return {
    attempt: attemptSummary(attempt, answeredItems),
    item: current ? servedItemDto(current) : null,
    result,
  };
}

function remainingQuotasFor(mode: TestModeId, items: readonly AttemptItem[]): DomainQuotas {
  const quotas = initialQuotas(mode);

  for (const item of items) {
    quotas[item.domain] = Math.max(0, quotas[item.domain] - 1);
  }

  return quotas;
}

function usedPuzzleIds(items: readonly AttemptItem[]): Set<string> {
  return new Set(items.map((item) => ClientPuzzleItemSchema.parse(item.payload).id));
}

type PrepareServedItemInput = {
  readonly attemptId: string;
  readonly ordinal: number;
  readonly theta: number;
  readonly se: number;
  readonly now: number;
  readonly usedItemIds: ReadonlySet<string>;
  readonly quotas: DomainQuotas;
};

function prepareServedItem(input: PrepareServedItemInput): {
  row: NewAttemptItem;
  dto: ServedItemDto;
} {
  const entry = selectNextItem({
    bank: getPuzzleBank(),
    theta: input.theta,
    usedItemIds: input.usedItemIds,
    remainingQuotas: input.quotas,
    rng: createRng(`${input.attemptId}:selection:${input.ordinal}`),
    topK: 5,
  });

  if (!entry) {
    throw new ApiError(500, 'bank_exhausted', 'No eligible puzzle item remains.');
  }

  const generated = puzzleGenerator(entry.generator).generate(
    ItemSpecSchema.parse({
      id: entry.id,
      domain: entry.domain,
      generator: entry.generator,
      generatorVersion: entry.generatorVersion,
      seed: entry.seed,
      params: entry.params,
    }),
  );
  assertValidGeneratedItem(generated, puzzleSolver(entry.generator));
  const payload = ClientPuzzleItemSchema.parse(generated.payload);
  const row: NewAttemptItem = {
    id: randomUUID(),
    attemptId: input.attemptId,
    ordinal: input.ordinal,
    domain: generated.spec.domain,
    generator: generated.spec.generator,
    generatorVersion: generated.spec.generatorVersion,
    seed: generated.spec.seed,
    params: generated.spec.params,
    difficulty: entry.difficulty,
    discrimination: entry.discrimination,
    payload: payload as unknown as JsonRecord,
    answerKey: generated.answerKey as unknown as JsonRecord,
    solutionTrace: generated.solutionTrace as unknown as JsonRecord,
    expectedSeconds: entry.expectedSeconds,
    servedAt: input.now,
    thetaBefore: input.theta,
    seBefore: input.se,
    ...(generated.analysis ? { analysis: generated.analysis } : {}),
  };

  return {
    row,
    dto: {
      id: row.id,
      ordinal: input.ordinal,
      servedAt: input.now,
      payload,
    },
  };
}

export async function createAttempt(
  db: AppDatabase,
  input: {
    profileId: string;
    mode: TestModeId;
    calmMode: boolean;
    now?: number;
  },
): Promise<AttemptStateDto> {
  const profile = await getProfile(db, input.profileId);

  if (!profile) {
    throw new ApiError(401, 'unauthorized', 'Profile not found.');
  }

  const now = input.now ?? Date.now();
  const attemptId = randomUUID();
  const attempt: Attempt = {
    id: attemptId,
    profileId: input.profileId,
    mode: input.mode,
    status: 'in_progress',
    calmMode: input.calmMode,
    startedAt: now,
    completedAt: null,
    durationMs: null,
    theta: null,
    se: null,
    iq: null,
    ciLow: null,
    ciHigh: null,
    percentile: null,
    agePercentile: null,
    tier: null,
    archetype: null,
    validity: null,
    validityFlags: [],
    domainScores: null,
    normVersion: DEMO_NORM_VERSION,
    engineVersion: PSYCHOMETRIC_ENGINE_VERSION,
    itemParamsVersion: ITEM_PARAMETER_VERSION,
    reportSource: null,
    createdAt: now,
    updatedAt: now,
  };

  return db.transaction(async (tx) => {
    await tx.insert(attempts).values(attempt);

    const served = prepareServedItem({
      attemptId,
      ordinal: 0,
      theta: 0,
      se: 1,
      now,
      usedItemIds: new Set(),
      quotas: initialQuotas(input.mode),
    });

    await tx.insert(attemptItems).values(served.row);

    return {
      attempt: attemptSummary(attempt, 0),
      item: served.dto,
      result: null,
    };
  });
}

export async function getAttemptState(
  db: AppDatabase,
  attemptId: string,
  profileId: string,
): Promise<AttemptStateDto> {
  const attempt = await findAttempt(db, attemptId, profileId);
  const items = await listItems(db, attemptId);
  return buildState(attempt, items);
}

function isTimeoutResponse(response: JsonRecord | null): boolean {
  return response !== null && response['kind'] === 'timeout';
}

export function isAnswerTimedOut(input: {
  calmMode: boolean;
  timeLimitMs: number | undefined;
  serverLatencyMs: number;
}): boolean {
  return (
    !input.calmMode &&
    input.timeLimitMs !== undefined &&
    input.serverLatencyMs > input.timeLimitMs + TIMEOUT_GRACE_MS
  );
}

function scoreAttempt(
  attempt: Attempt,
  items: readonly AttemptItem[],
  ageGroup: AgeGroup,
  now: number,
): {
  score: ReturnType<typeof scoreAssessment>;
  domains: DomainScoreMap;
} {
  const responses: ScoredResponse[] = [];

  for (const item of items) {
    if (item.answeredAt === null) {
      continue;
    }

    if (item.correct === null) {
      throw new ApiError(500, 'invalid_attempt', 'Answered item is missing a result.');
    }

    const payload = ClientPuzzleItemSchema.parse(item.payload);
    const serverLatencyMs = item.serverLatencyMs ?? undefined;
    const latencyMs = item.latencyMs ?? item.serverLatencyMs ?? 0;

    responses.push({
      itemId: item.id,
      domain: item.domain,
      a: item.discrimination,
      b: item.difficulty,
      correct: item.correct,
      latencyMs,
      expectedSeconds: item.expectedSeconds,
      ...(serverLatencyMs !== undefined ? { serverLatencyMs } : {}),
      ...(payload.timeLimitMs !== undefined ? { timeLimitMs: payload.timeLimitMs } : {}),
    });
  }

  const score = scoreAssessment({
    mode: attempt.mode,
    ageGroup,
    responses,
    durationMs: Math.max(0, now - attempt.startedAt),
  });
  const domains: DomainScoreMap = {};

  for (const domain of DOMAIN_CODES) {
    const domainScore = score.domains[domain];

    if (!domainScore) {
      continue;
    }

    domains[domain] = {
      index: domainScore.iq,
      ciLow: domainScore.iqCiLow,
      ciHigh: domainScore.iqCiHigh,
      percentile: domainScore.percentile,
      items: domainScore.items,
      correct: domainScore.correct,
    };
  }

  return { score, domains };
}

export async function submitAnswer(
  db: AppDatabase,
  input: {
    attemptId: string;
    profileId: string;
    itemId: string;
    response: AnswerKey;
    clientLatencyMs?: number;
    now?: number;
  },
): Promise<SubmitAnswerResultDto> {
  return withKeyLock(`attempt:${input.attemptId}`, () =>
    db.transaction(async (tx) => {
      const attempt = await findAttempt(tx, input.attemptId, input.profileId);
      const items = await listItems(tx, input.attemptId);
      const item = items.find((candidate) => candidate.id === input.itemId);

      if (!item) {
        throw new ApiError(404, 'not_found', 'Item not found in this attempt.');
      }

      if (attempt.status === 'completed') {
        return {
          ...buildState(attempt, items),
          feedback: {
            accepted: true,
            timedOut: isTimeoutResponse(item.response),
            idempotent: true,
          },
        };
      }

      if (attempt.status !== 'in_progress') {
        throw new ApiError(409, 'attempt_closed', 'Attempt is no longer accepting answers.');
      }

      if (item.answeredAt !== null) {
        return {
          ...buildState(attempt, items),
          feedback: {
            accepted: true,
            timedOut: isTimeoutResponse(item.response),
            idempotent: true,
          },
        };
      }

      const current = items.find((candidate) => candidate.answeredAt === null);

      if (!current || current.id !== item.id) {
        throw new ApiError(409, 'out_of_order', 'This is not the current item.');
      }

      const now = input.now ?? Date.now();
      const payload = ClientPuzzleItemSchema.parse(item.payload);
      const serverLatencyMs = Math.max(0, now - item.servedAt);
      const timedOut = isAnswerTimedOut({
        calmMode: attempt.calmMode,
        timeLimitMs: payload.timeLimitMs,
        serverLatencyMs,
      });
      let correct = false;
      let storedResponse: JsonRecord = { kind: 'timeout' };

      if (!timedOut) {
        const errors = answerInteractionErrors(payload, input.response);

        if (errors.length > 0) {
          throw new ApiError(400, 'invalid_response', errors.join(' '));
        }

        if (!item.analysis) {
          throw new ApiError(500, 'invalid_attempt', 'Item is missing its server analysis.');
        }

        const generator = GeneratorIdSchema.parse(item.generator);
        const spec = ItemSpecSchema.parse({
          id: payload.id,
          domain: item.domain,
          generator,
          generatorVersion: item.generatorVersion,
          seed: item.seed,
          params: item.params,
        });
        const solved = puzzleSolver(generator).solve(payload, {
          spec,
          analysis: item.analysis,
        });
        const storedAnswerKey = AnswerKeySchema.parse(item.answerKey);

        if (!answerKeyEquals(solved, storedAnswerKey)) {
          throw new ApiError(500, 'invalid_attempt', 'Stored answer key failed verification.');
        }

        correct = answerKeyEquals(solved, input.response);
        storedResponse = input.response as unknown as JsonRecord;
      }

      const answeredBefore = items.filter(
        (candidate) => candidate.answeredAt !== null && candidate.id !== item.id,
      );

      for (const answered of answeredBefore) {
        if (answered.correct === null) {
          throw new ApiError(500, 'invalid_attempt', 'Answered item is missing a result.');
        }
      }

      const ability = estimateAbility([
        ...answeredBefore.map((answered) => ({
          a: answered.discrimination,
          b: answered.difficulty,
          correct: answered.correct === true,
        })),
        { a: item.discrimination, b: item.difficulty, correct },
      ]);
      const clientLatencyMs =
        input.clientLatencyMs === undefined
          ? serverLatencyMs
          : Math.min(input.clientLatencyMs, serverLatencyMs);
      const updatedItem: AttemptItem = {
        ...item,
        response: storedResponse,
        correct,
        latencyMs: clientLatencyMs,
        serverLatencyMs,
        answeredAt: now,
        thetaAfter: ability.theta,
        seAfter: ability.se,
      };
      const updatedItems = items.map((candidate) =>
        candidate.id === item.id ? updatedItem : candidate,
      );

      await tx
        .update(attemptItems)
        .set({
          response: storedResponse,
          correct,
          latencyMs: clientLatencyMs,
          serverLatencyMs,
          answeredAt: now,
          thetaAfter: ability.theta,
          seAfter: ability.se,
        })
        .where(eq(attemptItems.id, item.id));

      const answeredItems = answeredBefore.length + 1;
      const feedback: SubmitFeedback = {
        accepted: true,
        timedOut,
        idempotent: false,
      };

      if (answeredItems >= MODE_PLANS[attempt.mode].totalItems) {
        const profileRows = await tx
          .select({ ageGroup: profiles.ageGroup })
          .from(profiles)
          .where(eq(profiles.id, attempt.profileId))
          .limit(1);
        const profile = profileRows[0];

        if (!profile) {
          throw new ApiError(500, 'invalid_attempt', 'Attempt profile is missing.');
        }

        const { score, domains } = scoreAttempt(attempt, updatedItems, profile.ageGroup, now);
        const completedAttempt: Attempt = {
          ...attempt,
          status: 'completed',
          completedAt: now,
          durationMs: Math.max(0, now - attempt.startedAt),
          theta: score.fullScale.theta,
          se: score.fullScale.se,
          iq: score.fullScale.iq,
          ciLow: score.fullScale.iqCiLow,
          ciHigh: score.fullScale.iqCiHigh,
          percentile: score.fullScale.percentile,
          agePercentile: score.fullScale.percentile,
          tier: score.fullScale.tier,
          validity: score.validity.level,
          validityFlags: [...score.validity.flags],
          domainScores: domains,
          normVersion: score.norms.version,
          engineVersion: score.engineVersion,
          itemParamsVersion: score.itemParameterVersion,
          updatedAt: now,
        };

        await tx
          .update(attempts)
          .set({
            status: completedAttempt.status,
            completedAt: completedAttempt.completedAt,
            durationMs: completedAttempt.durationMs,
            theta: completedAttempt.theta,
            se: completedAttempt.se,
            iq: completedAttempt.iq,
            ciLow: completedAttempt.ciLow,
            ciHigh: completedAttempt.ciHigh,
            percentile: completedAttempt.percentile,
            agePercentile: completedAttempt.agePercentile,
            tier: completedAttempt.tier,
            validity: completedAttempt.validity,
            validityFlags: completedAttempt.validityFlags,
            domainScores: completedAttempt.domainScores,
            normVersion: completedAttempt.normVersion,
            engineVersion: completedAttempt.engineVersion,
            itemParamsVersion: completedAttempt.itemParamsVersion,
            updatedAt: completedAttempt.updatedAt,
          })
          .where(eq(attempts.id, attempt.id));

        return {
          ...buildState(completedAttempt, updatedItems),
          feedback,
        };
      }

      const served = prepareServedItem({
        attemptId: attempt.id,
        ordinal: item.ordinal + 1,
        theta: ability.theta,
        se: ability.se,
        now,
        usedItemIds: usedPuzzleIds(updatedItems),
        quotas: remainingQuotasFor(attempt.mode, updatedItems),
      });
      const updatedAttempt: Attempt = { ...attempt, updatedAt: now };

      await tx.insert(attemptItems).values(served.row);
      await tx.update(attempts).set({ updatedAt: now }).where(eq(attempts.id, attempt.id));

      return {
        attempt: attemptSummary(updatedAttempt, answeredItems),
        item: served.dto,
        result: null,
        feedback,
      };
    }),
  );
}

export type ProfileExport = {
  readonly exportedAt: string;
  readonly profile: ProfileDto;
  readonly attempts: Array<{
    id: string;
    mode: TestModeId;
    status: Attempt['status'];
    startedAt: number;
    completedAt: number | null;
    result: AssessmentResultDto | null;
    items: Array<{
      id: string;
      ordinal: number;
      domain: AttemptItem['domain'];
      generator: string;
      servedAt: number;
      answeredAt: number | null;
      correct: boolean | null;
      latencyMs: number | null;
      serverLatencyMs: number | null;
      response: JsonRecord | null;
    }>;
  }>;
};

export async function getProfileExport(
  db: AppDatabase,
  profileId: string,
  options: { now?: number } = {},
): Promise<ProfileExport> {
  const profile = await getProfile(db, profileId);

  if (!profile) {
    throw new ApiError(401, 'unauthorized', 'Profile not found.');
  }

  const attemptRows = await db
    .select()
    .from(attempts)
    .where(eq(attempts.profileId, profileId))
    .orderBy(desc(attempts.startedAt));
  const exportedAttempts: ProfileExport['attempts'] = [];

  for (const attempt of attemptRows) {
    const items = await listItems(db, attempt.id);
    exportedAttempts.push({
      id: attempt.id,
      mode: attempt.mode,
      status: attempt.status,
      startedAt: attempt.startedAt,
      completedAt: attempt.completedAt,
      result: attempt.status === 'completed' ? toResultDto(attempt, items) : null,
      items: items.map((item) => ({
        id: item.id,
        ordinal: item.ordinal,
        domain: item.domain,
        generator: item.generator,
        servedAt: item.servedAt,
        answeredAt: item.answeredAt,
        correct: item.correct,
        latencyMs: item.latencyMs,
        serverLatencyMs: item.serverLatencyMs,
        response: item.response,
      })),
    });
  }

  return {
    exportedAt: new Date(options.now ?? Date.now()).toISOString(),
    profile: toProfileDto(profile),
    attempts: exportedAttempts,
  };
}
