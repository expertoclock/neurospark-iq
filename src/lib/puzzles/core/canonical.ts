import type { Scene } from './scene';

function roundNumber(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Cannot canonicalize a non-finite number.');
  }

  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function normalize(value: unknown): unknown {
  if (typeof value === 'number') {
    return roundNumber(value);
  }

  if (Array.isArray(value)) {
    return value.map(normalize);
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};

    for (const key of Object.keys(record).sort()) {
      const item = record[key];

      if (item !== undefined) {
        result[key] = normalize(item);
      }
    }

    return result;
  }

  return value;
}

export function canonicalize(value: unknown): string {
  return JSON.stringify(normalize(value));
}

export function sceneFingerprint(scene: Scene): string {
  return canonicalize({
    viewBox: scene.viewBox,
    background: scene.background,
    nodes: scene.nodes,
  });
}

export function hashString(input: string): string {
  let hash = 0x811c9dc5;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function visualHash(scene: Scene): string {
  return hashString(sceneFingerprint(scene));
}

export function dedupeScenes(scenes: readonly Scene[]): Scene[] {
  const seen = new Set<string>();
  const result: Scene[] = [];

  for (const scene of scenes) {
    const fingerprint = sceneFingerprint(scene);

    if (!seen.has(fingerprint)) {
      seen.add(fingerprint);
      result.push(scene);
    }
  }

  return result;
}

export function scenesEqual(left: Scene, right: Scene): boolean {
  return sceneFingerprint(left) === sceneFingerprint(right);
}
