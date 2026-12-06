import { eq } from 'drizzle-orm';

import { createDatabaseHandle, initializeDatabaseHandle } from '../src/lib/db/factory';
import { appMeta, leaderboardEntries } from '../src/lib/db/schema';
import { createSyntheticLeaderboardEntries } from '../src/lib/db/seed-data';

const SEED_VERSION = 'demo-v1';

function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }

  return result;
}

async function main(): Promise<void> {
  if (process.env.SEED_DEMO_DATA === 'false') {
    process.stdout.write('Demo seed disabled by SEED_DEMO_DATA=false.\n');
    return;
  }

  const url = process.env.DATABASE_URL ?? 'file:./data/neurospark.db';
  const authToken = process.env.DATABASE_AUTH_TOKEN;
  const handle = createDatabaseHandle({ url, ...(authToken ? { authToken } : {}) });
  const rows = createSyntheticLeaderboardEntries();

  try {
    await initializeDatabaseHandle(handle.client);

    await handle.db.transaction(async (tx) => {
      await tx.delete(leaderboardEntries).where(eq(leaderboardEntries.isSynthetic, true));

      for (const chunk of chunks(rows, 100)) {
        await tx.insert(leaderboardEntries).values(chunk);
      }

      const now = Date.now();
      await tx
        .insert(appMeta)
        .values({
          key: 'seed:demo',
          value: `${SEED_VERSION}:${rows.length}`,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: appMeta.key,
          set: {
            value: `${SEED_VERSION}:${rows.length}`,
            updatedAt: now,
          },
        });
    });

    process.stdout.write(`Seeded ${rows.length} synthetic leaderboard rows (${SEED_VERSION}).\n`);
  } finally {
    await handle.client.close();
  }
}

main().catch((error: unknown) => {
  console.error('Demo seed failed', error);
  process.exitCode = 1;
});
