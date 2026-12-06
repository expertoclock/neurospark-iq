import { appMeta } from './schema';
import type { AppDatabase } from './factory';

export type DatabaseHealth = {
  status: 'ok' | 'error';
  writable: boolean;
  latencyMs: number;
};

const HEALTH_KEY = 'health:last-write';

export async function checkDatabaseHealth(db: AppDatabase): Promise<DatabaseHealth> {
  const startedAt = performance.now();

  try {
    const now = Date.now();
    const value = new Date(now).toISOString();

    await db
      .insert(appMeta)
      .values({
        key: HEALTH_KEY,
        value,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: {
          value,
          updatedAt: now,
        },
      });

    return {
      status: 'ok',
      writable: true,
      latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
    };
  } catch {
    return {
      status: 'error',
      writable: false,
      latencyMs: Math.max(0, Math.round(performance.now() - startedAt)),
    };
  }
}
