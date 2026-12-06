export type Rng = {
  readonly seed: string;
  next(): number;
  int(minInclusive: number, maxExclusive: number): number;
  bool(probability?: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  fork(label: string): Rng;
};

const UINT32_MAX = 0xffffffff;

export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function createRng(seed: string | number): Rng {
  const seedString = String(seed);
  const initialState = typeof seed === 'number' ? seed >>> 0 : hashSeed(seedString);
  const random = mulberry32(initialState);

  const rng: Rng = {
    seed: seedString,

    next() {
      return random();
    },

    int(minInclusive, maxExclusive) {
      if (!Number.isInteger(minInclusive) || !Number.isInteger(maxExclusive)) {
        throw new Error('RNG bounds must be integers.');
      }

      if (maxExclusive <= minInclusive) {
        throw new Error('RNG upper bound must be greater than lower bound.');
      }

      return minInclusive + Math.floor(random() * (maxExclusive - minInclusive));
    },

    bool(probability = 0.5) {
      if (probability < 0 || probability > 1) {
        throw new Error('RNG probability must be between 0 and 1.');
      }

      return random() < probability;
    },

    pick<T>(items: readonly T[]): T {
      if (items.length === 0) {
        throw new Error('Cannot pick from an empty list.');
      }

      const value = items[rng.int(0, items.length)];

      if (value === undefined) {
        throw new Error('RNG selected an undefined item.');
      }

      return value;
    },

    shuffle<T>(items: readonly T[]): T[] {
      const result = [...items];

      for (let index = result.length - 1; index > 0; index -= 1) {
        const swapIndex = rng.int(0, index + 1);
        const current = result[index];
        const swapped = result[swapIndex];

        if (current === undefined || swapped === undefined) {
          throw new Error('RNG shuffle encountered an undefined item.');
        }

        result[index] = swapped;
        result[swapIndex] = current;
      }

      return result;
    },

    fork(label) {
      return createRng(`${seedString}:${label}`);
    },
  };

  return rng;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampInteger(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function isUint32(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= UINT32_MAX;
}
