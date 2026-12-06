import type { Rng } from '@/lib/puzzles/core/rng';

import { GvPointSchema, type GvPoint } from './schema';

const CENTER = 50;
const MATCH_TOLERANCE = 0.9;
const ROTATION_ANGLES = [45, 90, 135, 180, 225, 270, 315] as const;

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

export function rotatePoint(point: GvPoint, angleDegrees: number): GvPoint {
  const radians = (angleDegrees * Math.PI) / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const x = point.x - CENTER;
  const y = point.y - CENTER;

  return GvPointSchema.parse({
    x: round(CENTER + x * cosine - y * sine),
    y: round(CENTER + x * sine + y * cosine),
  });
}

export function rotatePoints(points: readonly GvPoint[], angleDegrees: number): GvPoint[] {
  return points.map((point) => rotatePoint(point, angleDegrees));
}

export function mirrorPoints(points: readonly GvPoint[]): GvPoint[] {
  return points.map((point) =>
    GvPointSchema.parse({
      x: round(100 - point.x),
      y: point.y,
    }),
  );
}

function centroid(points: readonly GvPoint[]): GvPoint {
  const total = points.reduce(
    (accumulator, point) => ({
      x: accumulator.x + point.x,
      y: accumulator.y + point.y,
    }),
    { x: 0, y: 0 },
  );

  return {
    x: total.x / points.length,
    y: total.y / points.length,
  };
}

function centerOnOrigin(points: readonly GvPoint[]): GvPoint[] {
  const center = centroid(points);

  return points.map((point) => ({
    x: point.x - center.x,
    y: point.y - center.y,
  }));
}

function rotateOriginPoint(point: GvPoint, angleRadians: number): GvPoint {
  const cosine = Math.cos(angleRadians);
  const sine = Math.sin(angleRadians);

  return {
    x: point.x * cosine - point.y * sine,
    y: point.x * sine + point.y * cosine,
  };
}

function pointsMatch(left: readonly GvPoint[], right: readonly GvPoint[], shift: number): boolean {
  const count = left.length;

  if (count !== right.length || count === 0) {
    return false;
  }

  const first = left[0];
  const shifted = right[mod(shift, count)];

  if (!first || !shifted) {
    return false;
  }

  const angle = Math.atan2(shifted.y, shifted.x) - Math.atan2(first.y, first.x);

  for (let index = 0; index < count; index += 1) {
    const point = left[index];
    const target = right[mod(index + shift, count)];

    if (!point || !target) {
      return false;
    }

    const rotated = rotateOriginPoint(point, angle);
    const distance = Math.hypot(rotated.x - target.x, rotated.y - target.y);

    if (distance > MATCH_TOLERANCE) {
      return false;
    }
  }

  return true;
}

function matchesAnyShift(
  target: readonly GvPoint[],
  candidate: readonly GvPoint[],
  shifts: readonly number[],
): boolean {
  if (target.length !== candidate.length) {
    return false;
  }

  const centeredTarget = centerOnOrigin(target);
  const centeredCandidate = centerOnOrigin(candidate);

  return shifts.some((shift) => pointsMatch(centeredTarget, centeredCandidate, shift));
}

export function isRotationalCongruent(
  target: readonly GvPoint[],
  candidate: readonly GvPoint[],
): boolean {
  return matchesAnyShift(
    target,
    candidate,
    Array.from({ length: target.length }, (_, index) => index),
  );
}

export function isMirrorCongruent(
  target: readonly GvPoint[],
  candidate: readonly GvPoint[],
): boolean {
  return isRotationalCongruent(centerOnOrigin(mirrorPoints(target)), centerOnOrigin(candidate));
}

export function hasRotationalSymmetry(points: readonly GvPoint[]): boolean {
  return matchesAnyShift(
    points,
    points,
    Array.from({ length: Math.max(0, points.length - 1) }, (_, index) => index + 1),
  );
}

export function hasMirrorSymmetry(points: readonly GvPoint[]): boolean {
  return isMirrorCongruent(points, points);
}

function minimumPairDistance(points: readonly GvPoint[]): number {
  let minimum = Number.POSITIVE_INFINITY;

  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      const first = points[left];
      const second = points[right];

      if (!first || !second) {
        continue;
      }

      minimum = Math.min(minimum, Math.hypot(first.x - second.x, first.y - second.y));
    }
  }

  return minimum;
}

export function createChiralPolygon(rng: Rng): GvPoint[] {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const vertexCount = rng.int(6, 10);
    const step = (Math.PI * 2) / vertexCount;
    const points: GvPoint[] = [];

    for (let index = 0; index < vertexCount; index += 1) {
      const angle = step * index + (rng.next() - 0.5) * 0.18;
      const radius = rng.int(21, 39);
      points.push(
        GvPointSchema.parse({
          x: round(CENTER + Math.cos(angle) * radius),
          y: round(CENTER + Math.sin(angle) * radius),
        }),
      );
    }

    if (minimumPairDistance(points) < 5) {
      continue;
    }

    if (hasRotationalSymmetry(points) || hasMirrorSymmetry(points)) {
      continue;
    }

    return points;
  }

  throw new Error('Unable to generate a chiral polygon.');
}

export function rotationAngles(): readonly number[] {
  return ROTATION_ANGLES;
}

export function polygonFingerprint(points: readonly GvPoint[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(';');
}
