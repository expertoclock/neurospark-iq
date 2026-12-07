import type {
  AssessmentResultDto,
  AttemptHistoryDto,
  AttemptStateDto,
  LeaderboardAgeFilter,
  LeaderboardDomain,
  LeaderboardPageDto,
  ProfileDto,
  SubmitAnswerResultDto,
  UpdateProfilePreferencesInput,
} from '@/lib/assessment/dto';
import type { AgeGroup, AvatarId, TestModeId } from '@/lib/constants';
import type { AnswerKey } from '@/lib/puzzles/core/contracts';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;

  constructor(status: number, code: string, message: string, requestId: string | null) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

type ErrorBody = {
  error?: { code?: string; message?: string };
  requestId?: string;
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = null;

  if (text.length > 0) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiClientError(
        response.status,
        'invalid_response',
        'The server returned invalid JSON.',
        null,
      );
    }
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ErrorBody;
    throw new ApiClientError(
      response.status,
      errorBody.error?.code ?? 'request_failed',
      errorBody.error?.message ?? 'The request failed.',
      errorBody.requestId ?? response.headers.get('x-request-id'),
    );
  }

  return body as T;
}

export type CreateProfileRequest = {
  readonly nickname?: string;
  readonly avatar: AvatarId;
  readonly ageGroup: AgeGroup;
  readonly leaderboardOptIn: boolean;
};

export async function createProfile(input: CreateProfileRequest): Promise<ProfileDto> {
  const body = await request<{ profile: ProfileDto }>('/api/profiles', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return body.profile;
}

export async function getProfile(): Promise<ProfileDto | null> {
  try {
    const body = await request<{ profile: ProfileDto }>('/api/profiles/me');
    return body.profile;
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }

    throw error;
  }
}

export async function createAttempt(input: {
  mode: TestModeId;
  calmMode: boolean;
}): Promise<AttemptStateDto> {
  return request<AttemptStateDto>('/api/attempts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getAttempt(attemptId: string): Promise<AttemptStateDto> {
  return request<AttemptStateDto>(`/api/attempts/${encodeURIComponent(attemptId)}`);
}

export async function submitAnswer(input: {
  attemptId: string;
  itemId: string;
  response: AnswerKey;
  clientLatencyMs?: number;
}): Promise<SubmitAnswerResultDto> {
  return request<SubmitAnswerResultDto>(
    `/api/attempts/${encodeURIComponent(input.attemptId)}/answers`,
    {
      method: 'POST',
      body: JSON.stringify({
        itemId: input.itemId,
        response: input.response,
        ...(input.clientLatencyMs !== undefined ? { clientLatencyMs: input.clientLatencyMs } : {}),
      }),
    },
  );
}

export async function deleteProfile(): Promise<void> {
  await request<void>('/api/profiles/me', { method: 'DELETE' });
}

export async function updateProfilePreferences(
  input: UpdateProfilePreferencesInput,
): Promise<ProfileDto> {
  const body = await request<{ profile: ProfileDto }>('/api/profiles/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

  return body.profile;
}

export async function getHistory(): Promise<AttemptHistoryDto> {
  return request<AttemptHistoryDto>('/api/attempts');
}

export async function getLeaderboard(filters: {
  mode: TestModeId;
  ageGroup: LeaderboardAgeFilter;
  domain: LeaderboardDomain;
  limit?: number;
}): Promise<LeaderboardPageDto> {
  const params = new URLSearchParams({
    mode: filters.mode,
    ageGroup: filters.ageGroup,
    domain: filters.domain,
  });

  if (filters.limit !== undefined) {
    params.set('limit', String(filters.limit));
  }

  return request<LeaderboardPageDto>(`/api/leaderboard?${params.toString()}`);
}

export const PROFILE_EXPORT_URL = '/api/profiles/me/export';

export type { AssessmentResultDto, AttemptStateDto, ProfileDto, SubmitAnswerResultDto };
