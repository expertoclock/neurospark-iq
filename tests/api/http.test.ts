import type { Logger } from 'pino';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ApiError } from '@/lib/api/errors';
import {
  apiErrorResponse,
  getRequestId,
  jsonResponse,
  noContentResponse,
  readJson,
} from '@/lib/api/http';

const schema = z.strictObject({ name: z.string().min(1) });

function jsonRequest(body: string, contentType = 'application/json'): Request {
  return new Request('http://localhost:3000/api/test', {
    method: 'POST',
    headers: { 'content-type': contentType },
    body,
  });
}

function fakeLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } as unknown as Logger;
}

describe('API request helpers', () => {
  it('parses valid JSON with the expected schema', async () => {
    await expect(readJson(jsonRequest('{"name":"Nova"}'), schema)).resolves.toEqual({
      name: 'Nova',
    });
  });

  it('rejects wrong media types, invalid JSON, invalid shapes, and oversized bodies', async () => {
    await expect(
      readJson(jsonRequest('{"name":"Nova"}', 'text/plain'), schema),
    ).rejects.toMatchObject({ status: 415, code: 'unsupported_media_type' });
    await expect(readJson(jsonRequest('{'), schema)).rejects.toMatchObject({
      status: 400,
      code: 'invalid_json',
    });
    await expect(readJson(jsonRequest('{"name":""}'), schema)).rejects.toMatchObject({
      status: 400,
      code: 'invalid_request',
    });

    const oversized = new Request('http://localhost:3000/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '70000' },
      body: '{}',
    });

    await expect(readJson(oversized, schema)).rejects.toMatchObject({
      status: 413,
      code: 'payload_too_large',
    });
  });

  it('accepts safe request ids and replaces unsafe ones', () => {
    const safe = new Request('http://localhost:3000/api/test', {
      headers: { 'x-request-id': 'req-123_abc' },
    });
    const unsafe = new Request('http://localhost:3000/api/test', {
      headers: { 'x-request-id': 'bad value with spaces' },
    });

    expect(getRequestId(safe)).toBe('req-123_abc');
    expect(getRequestId(unsafe)).not.toBe('bad value with spaces');
    expect(getRequestId(unsafe)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('returns no-store JSON and empty responses with request ids', () => {
    const json = jsonResponse({ ok: true }, 201, 'req-1');
    const empty = noContentResponse('req-2');

    expect(json.status).toBe(201);
    expect(json.headers.get('cache-control')).toBe('no-store');
    expect(json.headers.get('x-request-id')).toBe('req-1');
    expect(empty.status).toBe(204);
    expect(empty.headers.get('x-request-id')).toBe('req-2');
  });

  it('maps API and unknown errors to sanitized responses', async () => {
    const log = fakeLogger();
    const rejected = apiErrorResponse(new ApiError(403, 'origin_rejected', 'Nope.'), 'req-3', log);
    const failed = apiErrorResponse(new ApiError(500, 'internal', 'Secret details.'), 'req-4', log);
    const unknown = apiErrorResponse(new Error('raw internal message'), 'req-5', log);

    expect(rejected.status).toBe(403);
    expect(await rejected.json()).toMatchObject({
      error: { code: 'origin_rejected', message: 'Nope.' },
      requestId: 'req-3',
    });
    expect(failed.status).toBe(500);
    expect(await failed.json()).toMatchObject({
      error: { code: 'internal', message: 'Internal server error.' },
    });
    expect(unknown.status).toBe(500);
    expect(await unknown.json()).toMatchObject({
      error: { code: 'internal_error', message: 'Internal server error.' },
    });
    expect(log.error).toHaveBeenCalled();
  });
});
