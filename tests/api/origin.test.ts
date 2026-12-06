import { describe, expect, it } from 'vitest';

import { isSameOrigin } from '@/lib/api/origin';

function request(url: string, origin?: string): Request {
  const headers = new Headers();

  if (origin !== undefined) {
    headers.set('origin', origin);
  }

  return new Request(url, { method: 'POST', headers });
}

describe('origin validation', () => {
  it('accepts the request origin and the configured origin', () => {
    expect(
      isSameOrigin(
        request('https://app.example/api', 'https://app.example'),
        'https://app.example',
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        request('http://127.0.0.1:3000/api', 'http://127.0.0.1:3000'),
        'http://localhost:3000',
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        request('https://app.example/api', 'https://app.example'),
        'https://other.example',
      ),
    ).toBe(true);
  });

  it('rejects missing, cross-site, and malformed origins', () => {
    expect(isSameOrigin(request('https://app.example/api'), 'https://app.example')).toBe(false);
    expect(
      isSameOrigin(
        request('https://app.example/api', 'https://evil.example'),
        'https://app.example',
      ),
    ).toBe(false);
    expect(
      isSameOrigin(request('https://app.example/api', 'not-an-origin'), 'https://app.example'),
    ).toBe(false);
    expect(isSameOrigin(request('https://app.example/api', 'https://app.example'), 'nope')).toBe(
      false,
    );
  });
});
