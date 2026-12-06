/**
 * In-process serialization for writes to one attempt. The app is explicitly
 * single-process, so this closes the read-then-write race between duplicate
 * submissions without pretending to provide multi-replica locking.
 */
const tails = new Map<string, Promise<void>>();

export async function withKeyLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => gate);
  tails.set(key, tail);

  await previous;

  try {
    return await task();
  } finally {
    release();

    if (tails.get(key) === tail) {
      tails.delete(key);
    }
  }
}

export function resetKeyLocksForTests(): void {
  tails.clear();
}
