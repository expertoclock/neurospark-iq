import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import * as schema from './schema';

export type AppDatabase = LibSQLDatabase<typeof schema>;

export type DatabaseHandle = {
  client: Client;
  db: AppDatabase;
};

type CreateDatabaseOptions = {
  url: string;
  authToken?: string;
};

function ensureLocalDirectory(url: string): void {
  if (!url.startsWith('file:')) {
    return;
  }

  const filePath = url.slice('file:'.length);
  const directory = dirname(filePath);

  if (directory && directory !== '.') {
    mkdirSync(directory, { recursive: true });
  }
}

export function createDatabaseHandle({ url, authToken }: CreateDatabaseOptions): DatabaseHandle {
  ensureLocalDirectory(url);

  const client = authToken ? createClient({ url, authToken }) : createClient({ url });
  const db = drizzle({ client, schema });

  return { client, db };
}

export async function initializeDatabaseHandle(client: Client): Promise<void> {
  await client.execute('PRAGMA journal_mode = WAL');
  await client.execute('PRAGMA busy_timeout = 5000');
  await client.execute('PRAGMA foreign_keys = ON');
  await client.execute('PRAGMA synchronous = NORMAL');
}

export async function migrateDatabase(
  db: AppDatabase,
  migrationsFolder = './drizzle',
): Promise<void> {
  await migrate(db, { migrationsFolder });
}
