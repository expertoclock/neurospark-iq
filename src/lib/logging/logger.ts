import 'server-only';

import pino, { type Logger } from 'pino';

import { getServerEnv } from '@/lib/env';

let logger: Logger | undefined;

export function getLogger(): Logger {
  if (!logger) {
    logger = pino({
      level: getServerEnv().LOG_LEVEL,
      base: null,
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: {
        paths: [
          'cookie',
          'authorization',
          'req.headers.cookie',
          'req.headers.authorization',
          'res.headers["set-cookie"]',
        ],
        censor: '[redacted]',
      },
    });
  }

  return logger;
}

export function resetLoggerForTests(): void {
  logger = undefined;
}
