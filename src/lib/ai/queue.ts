export class AiQueueFullError extends Error {
  constructor() {
    super('The local model queue is full.');
    this.name = 'AiQueueFullError';
  }
}

export class AiTimeoutError extends Error {
  constructor() {
    super('The local model did not finish in time.');
    this.name = 'AiTimeoutError';
  }
}

type PendingTask = {
  run: () => void;
};

const queue: PendingTask[] = [];
let active = false;

const DEFAULT_TIMEOUT_MS = 40_000;
const DEFAULT_MAX_QUEUE = 8;

function next(): void {
  if (active) {
    return;
  }

  const task = queue.shift();

  if (task) {
    task.run();
  }
}

export type AiTaskResult<T> = {
  readonly value: T;
  readonly queueWaitMs: number;
};

/**
 * FIFO, single-concurrency queue for local model work. In-memory by design:
 * the app assumes one process and one local Ollama instance.
 */
export function enqueueAiTask<T>(
  task: (signal: AbortSignal) => Promise<T>,
  options: { timeoutMs?: number; maxQueue?: number; now?: () => number } = {},
): Promise<AiTaskResult<T>> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxQueue = options.maxQueue ?? DEFAULT_MAX_QUEUE;
  const now = options.now ?? Date.now;

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return Promise.reject(new Error('AI task timeout must be positive.'));
  }

  if (!Number.isInteger(maxQueue) || maxQueue < 1) {
    return Promise.reject(new Error('AI queue size must be a positive integer.'));
  }

  if (queue.length >= maxQueue) {
    return Promise.reject(new AiQueueFullError());
  }

  return new Promise((resolve, reject) => {
    const enqueuedAt = now();

    const execute = () => {
      active = true;
      const startedAt = now();
      const controller = new AbortController();
      let settled = false;

      const timeout = setTimeout(() => {
        if (settled) {
          return;
        }

        settled = true;
        controller.abort();
        reject(new AiTimeoutError());
      }, timeoutMs);

      void task(controller.signal)
        .then((value) => {
          if (settled) {
            return;
          }

          settled = true;
          clearTimeout(timeout);
          resolve({ value, queueWaitMs: Math.max(0, startedAt - enqueuedAt) });
        })
        .catch((error: unknown) => {
          if (settled) {
            return;
          }

          settled = true;
          clearTimeout(timeout);
          reject(error instanceof Error ? error : new Error('AI task failed.'));
        })
        .finally(() => {
          clearTimeout(timeout);
          active = false;
          next();
        });
    };

    const pending: PendingTask = { run: execute };
    queue.push(pending);
    next();
  });
}

export function resetAiQueueForTests(): void {
  queue.length = 0;
  active = false;
}

export function aiQueueDepth(): number {
  return queue.length + (active ? 1 : 0);
}
