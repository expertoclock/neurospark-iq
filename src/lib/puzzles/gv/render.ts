import type { Scene, SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { GvMode, GvPoint } from './schema';

function targetFrame(): SceneNode {
  return {
    type: 'rect',
    x: 8,
    y: 8,
    width: 84,
    height: 84,
    rx: 12,
    fill: solid('paper', 0.45),
    stroke: makeStroke('muted', 0.8),
  };
}

function polygon(points: readonly GvPoint[], fill: 'outline' | 'solid'): SceneNode {
  return {
    type: 'polygon',
    points: points.map((point) => ({ x: point.x, y: point.y })),
    fill: { color: 'violet', pattern: fill },
    stroke: makeStroke('ink', 1.4),
  };
}

function targetMarker(points: readonly GvPoint[]): SceneNode {
  const first = points[0];

  if (!first) {
    throw new Error('Target polygon has no vertices.');
  }

  return {
    type: 'circle',
    cx: first.x,
    cy: first.y,
    r: 2.3,
    fill: solid('coral'),
    stroke: makeStroke('paper', 0.8),
  };
}

function modeInstruction(mode: GvMode): string {
  switch (mode) {
    case 'rotation':
      return 'Find the target rotated, not mirrored.';
    case 'silhouette':
      return 'Find the silhouette that is the target rotated, not mirrored.';
    case 'mirror':
      return 'Find the mirror image of the target.';
  }
}

export function renderGvTarget(points: readonly GvPoint[], mode: GvMode): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [targetFrame(), polygon(points, 'outline'), targetMarker(points)],
    description: `A ${points.length}-sided target polygon. ${modeInstruction(mode)}`,
  };
}

export function renderGvOption(points: readonly GvPoint[]): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [polygon(points, 'solid')],
    description: `An option with a ${points.length}-sided solid polygon.`,
  };
}
