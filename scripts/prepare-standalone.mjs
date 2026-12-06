import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const standalone = join(root, '.next', 'standalone');

if (!existsSync(join(standalone, 'server.js'))) {
  console.error('Standalone output not found. Run `pnpm build` first.');
  process.exit(1);
}

const assets = [
  [join(root, 'public'), join(standalone, 'public')],
  [join(root, '.next', 'static'), join(standalone, '.next', 'static')],
];

for (const [source, target] of assets) {
  if (!existsSync(source)) {
    continue;
  }

  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

console.error('Standalone assets prepared.');
