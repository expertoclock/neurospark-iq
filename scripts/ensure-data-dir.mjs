import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const url = process.env.DATABASE_URL ?? 'file:./data/neurospark.db';

if (url.startsWith('file:')) {
  const filePath = url.slice('file:'.length);
  const directory = dirname(filePath);

  if (directory && directory !== '.') {
    mkdirSync(directory, { recursive: true });
  }
}
