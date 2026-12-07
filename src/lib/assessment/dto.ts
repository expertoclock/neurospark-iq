import type { AgeGroup, AvatarId, TestModeId, TierId } from '@/lib/constants';
import type { DomainCode } from '@/lib/puzzles/core/contracts';
import type { ClientPuzzleItem } from '@/lib/puzzles/core/contracts';
import type { ValidityFlag, ValidityLevel } from '@/lib/psychometrics/validity';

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
  readonly status: 'in_progress' | 'completed' | 'abandoned';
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

export type DomainScoreDto = {
  readonly index: number;
  readonly ciLow: number;
  readonly ciHigh: number;
  readonly percentile: number;
  readonly items: number;
  readonly correct: number;
};

export type AssessmentResultDto = {
  readonly theta: number;
  readonly se: number;
  readonly iq: number;
  readonly ciLow: number;
  readonly ciHigh: number;
  readonly percentile: number;
  readonly agePercentile: number | null;
  readonly tier: TierId;
  readonly validity: ValidityLevel;
  readonly validityFlags: readonly ValidityFlag[];
  readonly domains: Partial<Record<DomainCode, DomainScoreDto>>;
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

export type LeaderboardDomain = 'overall' | DomainCode;
export type LeaderboardAgeFilter = 'all' | AgeGroup;

export type LeaderboardEntryDto = {
  readonly rank: number;
  readonly nickname: string;
  readonly avatar: AvatarId;
  readonly ageGroup: AgeGroup;
  readonly mode: TestModeId;
  readonly domain: LeaderboardDomain;
  readonly iq: number;
  readonly percentile: number;
  readonly tier: TierId;
  readonly domainIndex: number | null;
  readonly domainPercentile: number | null;
  readonly isSynthetic: boolean;
};

export type LeaderboardPageDto = {
  readonly mode: TestModeId;
  readonly ageGroup: LeaderboardAgeFilter;
  readonly domain: LeaderboardDomain;
  readonly limit: number;
  readonly total: number;
  readonly entries: readonly LeaderboardEntryDto[];
  readonly isDemo: true;
};

export type AttemptHistoryItemDto = {
  readonly id: string;
  readonly mode: TestModeId;
  readonly status: 'in_progress' | 'completed' | 'abandoned';
  readonly startedAt: number;
  readonly completedAt: number | null;
  readonly durationMs: number | null;
  readonly iq: number | null;
  readonly percentile: number | null;
  readonly ciLow: number | null;
  readonly ciHigh: number | null;
  readonly tier: TierId | null;
  readonly validity: ValidityLevel | null;
  readonly validityFlags: readonly ValidityFlag[];
  readonly theta: number | null;
  readonly se: number | null;
  readonly answeredItems: number;
  readonly totalItems: number;
};

export type AttemptHistoryDto = {
  readonly profile: ProfileDto;
  readonly attempts: readonly AttemptHistoryItemDto[];
};

export type UpdateProfilePreferencesInput = {
  readonly leaderboardOptIn: boolean;
};
