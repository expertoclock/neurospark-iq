import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).default('file:./data/neurospark.db'),
  DATABASE_AUTH_TOKEN: z.string().min(1).optional(),
  APP_SECRET: z.string().min(32).optional(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  LLM_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  LLM_MODEL: z.string().min(1).default('lfm3:1.7b'),
  OLLAMA_BASE_URL: z.string().url().default('http://127.0.0.1:11434'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SEED_DEMO_DATA: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cached) {
    return cached;
  }

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment: ${details}`);
  }

  cached = result.data;
  return cached;
}

export function resetServerEnvForTests(): void {
  cached = undefined;
}
