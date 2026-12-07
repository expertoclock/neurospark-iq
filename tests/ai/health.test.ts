import { describe, expect, it, vi } from 'vitest';

import { checkLlmHealth } from '@/lib/ai/health';

function tagsResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('LLM health', () => {
  it('reports not-configured when the model is disabled', async () => {
    const fetchImpl = vi.fn();

    await expect(
      checkLlmHealth({
        enabled: false,
        baseUrl: 'http://ollama:11434',
        model: 'lfm3:1.7b',
        fetchImpl,
      }),
    ).resolves.toEqual({ status: 'not-configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reports ready when the configured model is installed', async () => {
    const fetchImpl = vi.fn(async () =>
      tagsResponse({ models: [{ name: 'other:1b' }, { name: 'lfm3:1.7b' }] }),
    );

    await expect(
      checkLlmHealth({
        enabled: true,
        baseUrl: 'http://ollama:11434/',
        model: 'lfm3:1.7b',
        fetchImpl,
      }),
    ).resolves.toEqual({ status: 'ready' });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://ollama:11434/api/tags',
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('matches the implicit latest tag', async () => {
    const fetchImpl = vi.fn(async () => tagsResponse({ models: [{ name: 'lfm3:1.7b:latest' }] }));

    await expect(
      checkLlmHealth({
        enabled: true,
        baseUrl: 'http://ollama:11434',
        model: 'lfm3:1.7b',
        fetchImpl,
      }),
    ).resolves.toEqual({ status: 'ready' });
  });

  it('reports model-missing when Ollama is reachable without the model', async () => {
    const fetchImpl = vi.fn(async () => tagsResponse({ models: [{ name: 'other:1b' }] }));

    await expect(
      checkLlmHealth({
        enabled: true,
        baseUrl: 'http://ollama:11434',
        model: 'lfm3:1.7b',
        fetchImpl,
      }),
    ).resolves.toEqual({ status: 'model-missing' });
  });

  it('degrades on network, HTTP, and schema failures', async () => {
    const cases = [
      vi.fn(async () => {
        throw new Error('offline');
      }),
      vi.fn(async () => tagsResponse({ error: 'boom' }, 500)),
      vi.fn(async () => tagsResponse({ models: 'nope' })),
    ];

    for (const fetchImpl of cases) {
      await expect(
        checkLlmHealth({
          enabled: true,
          baseUrl: 'http://ollama:11434',
          model: 'lfm3:1.7b',
          fetchImpl,
        }),
      ).resolves.toEqual({ status: 'degraded-fallback' });
    }
  });
});
