import { rmSync } from 'node:fs';
import { join } from 'node:path';

const standalone = join(process.cwd(), '.next', 'standalone');
const files = ['.env', '.env.local', '.env.production', '.env.production.local'];

for (const file of files) {
  rmSync(join(standalone, file), { force: true });
}
