import { createOllama } from 'ai-sdk-ollama';

import { getServerEnv } from '@/lib/env';

let provider: ReturnType<typeof createOllama> | undefined;

export function getReportModel(): {
  model: ReturnType<ReturnType<typeof createOllama>>;
  modelId: string;
} | null {
  const env = getServerEnv();

  if (!env.LLM_ENABLED) {
    return null;
  }

  provider ??= createOllama({ baseURL: env.OLLAMA_BASE_URL });

  return {
    model: provider(env.LLM_MODEL, {
      think: false,
      structuredOutputs: true,
      options: {
        num_ctx: 2_048,
        num_thread: 2,
        num_predict: 320,
        temperature: 0.3,
        top_k: 20,
        repeat_penalty: 1.1,
      },
    }),
    modelId: env.LLM_MODEL,
  };
}

export function resetReportModelForTests(): void {
  provider = undefined;
}
