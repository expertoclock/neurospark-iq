import { rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

const port = '3100';
const baseUrl = `http://127.0.0.1:${port}`;
const databaseUrl = 'file:./data/e2e.db';
const env = {
  ...process.env,
  APP_SECRET: 'e2e-test-secret-0123456789-abcdefghijkl',
  APP_URL: baseUrl,
  DATABASE_URL: databaseUrl,
  LLM_ENABLED: 'false',
  LOG_LEVEL: 'warn',
  NEXT_TELEMETRY_DISABLED: '1',
  SEED_DEMO_DATA: 'true',
};

for (const suffix of ['', '-shm', '-wal']) {
  rmSync(`data/e2e.db${suffix}`, { force: true });
}

function run(command, args) {
  const result = spawnSync(command, args, {
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with status ${result.status}`);
  }
}

run('pnpm', ['db:migrate']);
run('pnpm', ['db:seed']);

const child = spawn('pnpm', ['exec', 'next', 'dev', '-p', port], {
  env,
  stdio: 'inherit',
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  child.kill(signal);
  setTimeout(() => {
    child.kill('SIGKILL');
    process.exit(0);
  }, 1_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
