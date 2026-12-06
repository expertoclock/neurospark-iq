import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createClient } from '@libsql/client';

const url = process.env.DATABASE_URL;

if (!url || !url.startsWith('file:')) {
  throw new Error('backup-db only supports a local file: DATABASE_URL');
}

const databasePath = url.slice('file:'.length);
const backupDirectory = join(dirname(databasePath), 'backups');
mkdirSync(backupDirectory, { recursive: true });

const timestamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const backupPath = join(backupDirectory, `neurospark-${timestamp}.db`);
const escapedPath = backupPath.replaceAll("'", "''");
const client = createClient({ url });

try {
  await client.execute(`VACUUM INTO '${escapedPath}'`);
} finally {
  client.close();
}

process.stdout.write(`${backupPath}\n`);
