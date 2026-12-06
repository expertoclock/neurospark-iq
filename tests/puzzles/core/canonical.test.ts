import { describe, expect, it } from 'vitest';

import {
  canonicalize,
  dedupeScenes,
  hashString,
  sceneFingerprint,
  scenesEqual,
  visualHash,
} from '@/lib/puzzles/core/canonical';
import { makeCircleScene } from '../fixtures';

describe('canonical scene hashing', () => {
  it('sorts object keys and rounds numbers', () => {
    expect(canonicalize({ b: 1.23456, a: { d: 2, c: 1 } })).toBe('{"a":{"c":1,"d":2},"b":1.235}');
  });

  it('normalizes negative zero', () => {
    expect(canonicalize({ value: -0 })).toBe('{"value":0}');
  });

  it('ignores the human description in the visual fingerprint', () => {
    const left = makeCircleScene(20);
    const right = { ...left, description: 'A different sentence.' };

    expect(sceneFingerprint(left)).toBe(sceneFingerprint(right));
    expect(scenesEqual(left, right)).toBe(true);
  });

  it('changes the fingerprint when geometry changes', () => {
    expect(sceneFingerprint(makeCircleScene(20))).not.toBe(sceneFingerprint(makeCircleScene(21)));
  });

  it('deduplicates scenes without changing order', () => {
    const first = makeCircleScene(20);
    const second = makeCircleScene(30);
    const duplicate = { ...first, description: 'Duplicate with a different description.' };

    expect(dedupeScenes([first, second, duplicate])).toEqual([first, second]);
  });

  it('produces stable short hashes', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(visualHash(makeCircleScene(20))).toMatch(/^[0-9a-f]{8}$/);
  });

  it('rejects non-finite numbers', () => {
    expect(() => canonicalize({ value: Number.NaN })).toThrow();
    expect(() => canonicalize({ value: Number.POSITIVE_INFINITY })).toThrow();
  });
});
