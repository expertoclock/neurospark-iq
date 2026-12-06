import { randomUUID } from 'node:crypto';

import type { Logger } from 'pino';
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';

import { ApiError } from './errors';

const MAX_BODY_BYTES = 64 * 1024;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

export function getRequestId(request: Request): string {
  const supplied = request.headers.get('x-request-id');

  if (supplied && REQUEST_ID_PATTERN.test(supplied)) {
    return supplied;
  }

  return randomUUID();
}

async function readBody(request: Request, maxBytes: number): Promise<string> {
  if (!request.body) {
    return '';
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      if (!value) {
        continue;
      }

      total += value.byteLength;

      if (total > maxBytes) {
        await reader.cancel();
        throw new ApiError(413, 'payload_too_large', 'Request body is too large.');
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(bytes);
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const contentType = request.headers.get('content-type') ?? '';

  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw new ApiError(415, 'unsupported_media_type', 'Expected an application/json body.');
  }

  const contentLength = request.headers.get('content-length');

  if (contentLength !== null) {
    const bytes = Number(contentLength);

    if (!Number.isFinite(bytes) || bytes < 0 || bytes > MAX_BODY_BYTES) {
      throw new ApiError(413, 'payload_too_large', 'Request body is too large.');
    }
  }

  const text = await readBody(request, MAX_BODY_BYTES);
  let body: unknown;

  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body is not valid JSON.');
  }

  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');

    throw new ApiError(400, 'invalid_request', details);
  }

  return parsed.data;
}

export function jsonResponse(
  body: unknown,
  status: number,
  requestId: string,
  headers: Readonly<Record<string, string>> = {},
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
      ...headers,
    },
  });
}

export function noContentResponse(
  requestId: string,
  headers: Readonly<Record<string, string>> = {},
): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
      ...headers,
    },
  });
}

export function apiErrorResponse(error: unknown, requestId: string, log: Logger): NextResponse {
  if (error instanceof ApiError) {
    if (error.status >= 500) {
      log.error({ status: error.status, code: error.code }, 'request.failed');
    } else {
      log.warn({ status: error.status, code: error.code }, 'request.rejected');
    }

    return jsonResponse(
      {
        error: {
          code: error.code,
          message: error.status >= 500 ? 'Internal server error.' : error.message,
        },
        requestId,
      },
      error.status,
      requestId,
      error.headers ?? {},
    );
  }

  log.error({ err: error }, 'request.failed');

  return jsonResponse(
    {
      error: {
        code: 'internal_error',
        message: 'Internal server error.',
      },
      requestId,
    },
    500,
    requestId,
  );
}
