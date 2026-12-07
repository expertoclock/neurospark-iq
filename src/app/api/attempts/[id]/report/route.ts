import { createTextStreamResponse } from 'ai';
import type { NextRequest } from 'next/server';

import { requireProfileId } from '@/lib/api/auth';
import { apiErrorResponse, getRequestId, readJson } from '@/lib/api/http';
import { assertSameOrigin } from '@/lib/api/origin';
import { consumeRateLimit } from '@/lib/api/rate-limit';
import { generateReportForAttempt } from '@/lib/ai/report-service';
import { ReportRequestSchema } from '@/lib/ai/schema';
import { getDb } from '@/lib/db/client';
import { getLogger } from '@/lib/logging/logger';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 45;

type ReportRouteContext = {
  params: Promise<{ id: string }>;
};

function textStream(value: unknown): ReadableStream<string> {
  return new ReadableStream<string>({
    start(controller) {
      controller.enqueue(JSON.stringify(value));
      controller.close();
    },
  });
}

export async function POST(request: NextRequest, context: ReportRouteContext): Promise<Response> {
  const requestId = getRequestId(request);
  const log = getLogger().child({ requestId, route: 'attempts.report' });

  try {
    assertSameOrigin(request);
    const profileId = requireProfileId(request);
    const { id } = await context.params;
    const body = await readJson(request, ReportRequestSchema);
    const rate = consumeRateLimit(`report:${profileId}`, 10, 60 * 60_000);
    const forceFallback = body.fallback === true || !rate.allowed;
    const { report } = await generateReportForAttempt(
      getDb(),
      { attemptId: id, profileId },
      {
        ...(forceFallback ? { forceFallback: true } : {}),
        ...(!rate.allowed ? { fallbackStatus: 'rate_limited' as const } : {}),
      },
    );

    log.info({ status: 200, source: report.source }, 'request.completed');

    return createTextStreamResponse({
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId,
        'X-Report-Source': report.source,
      },
      stream: textStream(report),
    });
  } catch (error) {
    return apiErrorResponse(error, requestId, log);
  }
}
