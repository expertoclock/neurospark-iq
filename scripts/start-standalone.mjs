import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const env = { ...process.env };

if (!env.DATABASE_URL) {
  env.DATABASE_URL = `file:${resolve(root, 'data', 'neurospark.db')}`;
} else if (env.DATABASE_URL.startsWith('file:') && !env.DATABASE_URL.startsWith('file:/')) {
  const filePath = env.DATABASE_URL.slice('file:'.length);

  if (filePath !== ':memory:') {
    env.DATABASE_URL = `file:${resolve(root, filePath)}`;
  }
}

const child = spawn(process.execPath, [resolve(root, '.next', 'standalone', 'server.js')], {
  cwd: root,
  env,
  stdio: 'inherit',
});

child.on('error', (error) => {
  console.error('Failed to start standalone server', error);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal);
  });
}
