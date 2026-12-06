import 'server-only';

import { getServerEnv } from '@/lib/env';

import {
  createDatabaseHandle,
  initializeDatabaseHandle,
  type AppDatabase,
  type DatabaseHandle,
} from './factory';

let handle: DatabaseHandle | undefined;

function getHandle(): DatabaseHandle {
  if (!handle) {
    const env = getServerEnv();
    handle = createDatabaseHandle({
      url: env.DATABASE_URL,
      ...(env.DATABASE_AUTH_TOKEN ? { authToken: env.DATABASE_AUTH_TOKEN } : {}),
    });
  }

  return handle;
}

export function getDb(): AppDatabase {
  return getHandle().db;
}

export function getDbClient(): DatabaseHandle['client'] {
  return getHandle().client;
}

export async function initializeDatabase(): Promise<void> {
  await initializeDatabaseHandle(getHandle().client);
}

export async function closeDatabase(): Promise<void> {
  if (handle) {
    await handle.client.close();
    handle = undefined;
  }
}
