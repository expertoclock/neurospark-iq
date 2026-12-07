import { beforeEach, describe, expect, it } from 'vitest';

import {
  AiQueueFullError,
  AiTimeoutError,
  aiQueueDepth,
  enqueueAiTask,
  resetAiQueueForTests,
} from '@/lib/ai/queue';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('local AI queue', () => {
  beforeEach(() => {
    resetAiQueueForTests();
  });

  it('runs tasks in FIFO order with single concurrency', async () => {
    const events: string[] = [];
    let active = 0;
    let peak = 0;

    const task = (id: number, delay: number) => async () => {
      active += 1;
      peak = Math.max(peak, active);
      events.push(`start-${id}`);
      await sleep(delay);
      events.push(`end-${id}`);
      active -= 1;
      return id;
    };

    const [first, second] = await Promise.all([
      enqueueAiTask(task(1, 30)),
      enqueueAiTask(task(2, 10)),
    ]);

    expect(first.value).toBe(1);
    expect(second.value).toBe(2);
    expect(peak).toBe(1);
    expect(events).toEqual(['start-1', 'end-1', 'start-2', 'end-2']);
    expect(second.queueWaitMs).toBeGreaterThanOrEqual(10);
  });

  it('rejects when the waiting queue is full', async () => {
    const first = enqueueAiTask(() => sleep(40).then(() => 'first'), { maxQueue: 1 });
    const second = enqueueAiTask(() => Promise.resolve('second'), { maxQueue: 1 });

    await expect(
      enqueueAiTask(() => Promise.resolve('third'), { maxQueue: 1 }),
    ).rejects.toBeInstanceOf(AiQueueFullError);

    await expect(first).resolves.toMatchObject({ value: 'first' });
    await expect(second).resolves.toMatchObject({ value: 'second' });
    expect(aiQueueDepth()).toBe(0);
  });

  it('aborts and rejects a task that exceeds its timeout', async () => {
    const task = (signal: AbortSignal) =>
      new Promise<string>((_, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      });

    await expect(enqueueAiTask(task, { timeoutMs: 20 })).rejects.toBeInstanceOf(AiTimeoutError);
    await sleep(30);
    expect(aiQueueDepth()).toBe(0);
  });

  it('isolates a timed-out task before starting the next one', async () => {
    const events: string[] = [];
    const slow = (signal: AbortSignal) =>
      new Promise<string>((_, reject) => {
        events.push('slow-start');
        signal.addEventListener('abort', () => {
          events.push('slow-abort');
          reject(new Error('aborted'));
        });
      });
    const fast = () => {
      events.push('fast-start');
      return Promise.resolve('fast');
    };

    const slowResult = enqueueAiTask(slow, { timeoutMs: 20 });
    const fastResult = enqueueAiTask(fast, { timeoutMs: 100 });

    await expect(slowResult).rejects.toBeInstanceOf(AiTimeoutError);
    await expect(fastResult).resolves.toMatchObject({ value: 'fast' });
    expect(events).toEqual(['slow-start', 'slow-abort', 'fast-start']);
  });

  it('validates timeout and queue-size configuration', async () => {
    await expect(enqueueAiTask(() => Promise.resolve(1), { timeoutMs: 0 })).rejects.toThrow(
      /timeout/,
    );
    await expect(enqueueAiTask(() => Promise.resolve(1), { maxQueue: 0 })).rejects.toThrow(/queue/);
  });
});
