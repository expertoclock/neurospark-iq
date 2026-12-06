import type { SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { CubeSymbolId, SymbolRotation } from './schema';

export type SymbolPoint = {
  x: number;
  y: number;
};

export type SymbolShape = {
  polygons: SymbolPoint[][];
  lines?: Array<[SymbolPoint, SymbolPoint]>;
};

const ARROW: SymbolShape = {
  polygons: [
    [
      { x: -0.35, y: 0.3 },
      { x: 0, y: -0.35 },
      { x: 0.35, y: 0.3 },
      { x: 0.1, y: 0.15 },
      { x: 0.1, y: 0.35 },
      { x: -0.1, y: 0.35 },
      { x: -0.1, y: 0.15 },
    ],
  ],
};

const CORNER: SymbolShape = {
  polygons: [
    [
      { x: -0.35, y: -0.35 },
      { x: 0.35, y: -0.35 },
      { x: 0.35, y: -0.15 },
      { x: -0.15, y: -0.15 },
      { x: -0.15, y: 0.35 },
      { x: -0.35, y: 0.35 },
    ],
  ],
};

const TEE: SymbolShape = {
  polygons: [
    [
      { x: -0.35, y: -0.35 },
      { x: 0.35, y: -0.35 },
      { x: 0.35, y: -0.15 },
      { x: 0.1, y: -0.15 },
      { x: 0.1, y: 0.35 },
      { x: -0.1, y: 0.35 },
      { x: -0.1, y: -0.15 },
      { x: -0.35, y: -0.15 },
    ],
  ],
};

const BOLT: SymbolShape = {
  polygons: [
    [
      { x: -0.35, y: -0.35 },
      { x: 0.05, y: -0.35 },
      { x: 0.2, y: -0.05 },
      { x: 0.35, y: -0.05 },
      { x: 0.05, y: 0.35 },
      { x: -0.25, y: 0.05 },
      { x: -0.1, y: 0.05 },
      { x: -0.25, y: -0.15 },
    ],
  ],
};

const FLAG: SymbolShape = {
  polygons: [
    [
      { x: -0.3, y: -0.35 },
      { x: -0.15, y: -0.35 },
      { x: -0.15, y: 0.35 },
      { x: -0.3, y: 0.35 },
    ],
    [
      { x: -0.15, y: -0.35 },
      { x: 0.35, y: -0.1 },
      { x: -0.15, y: 0.1 },
    ],
  ],
};

const STEP: SymbolShape = {
  polygons: [
    [
      { x: -0.35, y: 0.35 },
      { x: -0.35, y: 0.05 },
      { x: -0.05, y: 0.05 },
      { x: -0.05, y: -0.25 },
      { x: 0.35, y: -0.25 },
      { x: 0.35, y: 0.35 },
    ],
  ],
};

export const SYMBOL_SHAPES: Record<CubeSymbolId, SymbolShape> = {
  arrow: ARROW,
  corner: CORNER,
  tee: TEE,
  bolt: BOLT,
  flag: FLAG,
  step: STEP,
};

export function rotateSymbolPoint(point: SymbolPoint, rotation: SymbolRotation): SymbolPoint {
  const radians = (rotation * Math.PI) / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);

  return {
    x: point.x * cosine - point.y * sine,
    y: point.x * sine + point.y * cosine,
  };
}

export function symbolNodes(
  symbolId: CubeSymbolId,
  centerX: number,
  centerY: number,
  scale: number,
  rotation: SymbolRotation = 0,
): SceneNode[] {
  const shape = SYMBOL_SHAPES[symbolId];
  const map = (point: SymbolPoint): SymbolPoint => {
    const rotated = rotateSymbolPoint(point, rotation);
    return {
      x: centerX + rotated.x * scale,
      y: centerY + rotated.y * scale,
    };
  };

  const nodes: SceneNode[] = shape.polygons.map((polygon) => ({
    type: 'polygon',
    points: polygon.map(map),
    fill: solid('coral'),
    stroke: makeStroke('paper', 0.8),
  }));

  for (const [from, to] of shape.lines ?? []) {
    const start = map(from);
    const end = map(to);

    nodes.push({
      type: 'line',
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      stroke: makeStroke('coral', 2),
    });
  }

  return nodes;
}
