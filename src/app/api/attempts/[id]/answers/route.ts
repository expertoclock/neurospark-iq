import type { NextRequest, NextResponse } from 'next/server';

import { requireProfileId } from '@/lib/api/auth';
import { apiErrorResponse, getRequestId, jsonResponse, readJson } from '@/lib/api/http';
import { assertSameOrigin } from '@/lib/api/origin';
import { enforceRateLimit } from '@/lib/api/rate-limit';
import { SubmitAnswerSchema, submitAnswer } from '@/lib/assessment/service';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type AttemptAnswerContext = {
  params: Promise<{ id: string }>;
};

export async function POST(
  request: NextRequest,
  context: AttemptAnswerContext,
): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'attempts.answers' });

  try {
    assertSameOrigin(request);
    const profileId = requireProfileId(request);
    enforceRateLimit(`attempt-answer:${profileId}`, 120, 60_000);
    const { id } = await context.params;
    const input = await readJson(request, SubmitAnswerSchema);
    const result = await submitAnswer(getDb(), {
      attemptId: id,
      profileId,
      itemId: input.itemId,
      response: input.response,
      ...(input.clientLatencyMs !== undefined ? { clientLatencyMs: input.clientLatencyMs } : {}),
    });

    log.info(
      {
        status: 200,
        timedOut: result.feedback.timedOut,
        idempotent: result.feedback.idempotent,
      },
      'request.completed',
    );

    return jsonResponse(result, 200, requestId);
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
