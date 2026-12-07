import { z } from 'zod';

export const LLM_HEALTH_STATUSES = [
  'ready',
  'model-missing',
  'degraded-fallback',
  'not-configured',
] as const;

export type LlmHealthStatus = (typeof LLM_HEALTH_STATUSES)[number];

export type LlmHealth = {
  readonly status: LlmHealthStatus;
};

const tagsSchema = z.object({
  models: z.array(
    z.object({
      name: z.string().min(1),
      model: z.string().min(1).optional(),
    }),
  ),
});

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function normalizedModel(name: string): string {
  return name.replace(/:latest$/, '');
}

/**
 * Lightweight readiness probe for the optional local model. It never blocks
 * report generation and never turns the web health check into a 503.
 */
export async function checkLlmHealth(options: {
  enabled: boolean;
  baseUrl: string;
  model: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}): Promise<LlmHealth> {
  if (!options.enabled) {
    return { status: 'not-configured' };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/+$/, '');

  try {
    const response = await fetchImpl(`${baseUrl}/api/tags`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? 1_000),
    });

    if (!response.ok) {
      return { status: 'degraded-fallback' };
    }

    const parsed = tagsSchema.safeParse(await response.json());

    if (!parsed.success) {
      return { status: 'degraded-fallback' };
    }

    const wanted = normalizedModel(options.model);
    const installed = parsed.data.models.some(
      (entry) =>
        normalizedModel(entry.name) === wanted ||
        (entry.model !== undefined && normalizedModel(entry.model) === wanted),
    );

    return { status: installed ? 'ready' : 'model-missing' };
  } catch {
    return { status: 'degraded-fallback' };
  }
}
