import type { Scene, SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { FaceFrame, Vec3 } from './fold';
import { CUBE_VISIBLE_FACES, type CubeVisibleFace, type FaceNormal, type NetCell } from './schema';
import { SYMBOL_SHAPES, rotateSymbolPoint, symbolNodes } from './symbols';

const CUBE_SCALE = 26;
const PROJECTION_X = Math.cos(Math.PI / 6);
const PROJECTION_Y = Math.sin(Math.PI / 6);

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function project(point: Vec3): { x: number; y: number } {
  return {
    x: round(50 + (point.x - point.z) * PROJECTION_X * CUBE_SCALE),
    y: round(50 + ((point.x + point.z) * PROJECTION_Y - point.y) * CUBE_SCALE),
  };
}

function add(left: Vec3, right: Vec3): Vec3 {
  return {
    x: left.x + right.x,
    y: left.y + right.y,
    z: left.z + right.z,
  };
}

function scale(vector: Vec3, amount: number): Vec3 {
  return {
    x: vector.x * amount,
    y: vector.y * amount,
    z: vector.z * amount,
  };
}

function faceCorner(frame: FaceFrame): Vec3 {
  return scale(frame.normal, 0.5);
}

function facePolygon(frame: FaceFrame): SceneNode {
  const center = faceCorner(frame);
  const corners = [
    add(add(center, scale(frame.right, -0.5)), scale(frame.down, -0.5)),
    add(add(center, scale(frame.right, 0.5)), scale(frame.down, -0.5)),
    add(add(center, scale(frame.right, 0.5)), scale(frame.down, 0.5)),
    add(add(center, scale(frame.right, -0.5)), scale(frame.down, 0.5)),
  ];

  const shade =
    frame.face === 'z+' ? solid('paper', 0.7) : solid('muted', frame.face === 'y+' ? 0.18 : 0.28);

  return {
    type: 'polygon',
    points: corners.map(project),
    fill: shade,
    stroke: makeStroke('ink', 1.1),
  };
}

function symbolPolygons(
  symbolId: CubeVisibleFace['symbolId'],
  frame: FaceFrame,
  rotation: CubeVisibleFace['rotation'],
): SceneNode[] {
  const center = faceCorner(frame);

  return SYMBOL_SHAPES[symbolId].polygons.map((polygon) => ({
    type: 'polygon',
    points: polygon.map((point) => {
      const rotated = rotateSymbolPoint(point, rotation);
      const point3d = add(
        add(center, scale(frame.right, rotated.x * 0.85)),
        scale(frame.down, rotated.y * 0.85),
      );
      return project(point3d);
    }),
    fill: solid('coral'),
    stroke: makeStroke('paper', 0.7),
  }));
}

function faceStateMap(visibleFaces: readonly CubeVisibleFace[]): Map<FaceNormal, CubeVisibleFace> {
  return new Map(visibleFaces.map((face) => [face.face, face]));
}

function cubeFromFaces(
  faces: Record<FaceNormal, FaceFrame>,
  visibleFaces: readonly CubeVisibleFace[],
): Scene {
  const states = faceStateMap(visibleFaces);
  const nodes: SceneNode[] = [];

  for (const face of ['y+', 'x+', 'z+'] as const) {
    const frame = faces[face];
    const state = states.get(face);

    if (!frame || !state) {
      continue;
    }

    nodes.push(facePolygon(frame));
    nodes.push(...symbolPolygons(state.symbolId, frame, state.rotation));
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description: 'A folded cube showing three faces with oriented symbols.',
  };
}

export function renderCubeOption(
  faces: Record<FaceNormal, FaceFrame>,
  visibleFaces: readonly CubeVisibleFace[],
): Scene {
  return cubeFromFaces(faces, visibleFaces);
}

export function renderCubeNet(cells: readonly NetCell[]): Scene {
  const columns = Math.max(...cells.map((cell) => cell.column)) + 1;
  const rows = Math.max(...cells.map((cell) => cell.row)) + 1;
  const cellSize = Math.min(16, 76 / Math.max(columns, rows));
  const gap = 2;
  const width = columns * cellSize + (columns - 1) * gap;
  const height = rows * cellSize + (rows - 1) * gap;
  const startX = (100 - width) / 2;
  const startY = (100 - height) / 2;
  const nodes: SceneNode[] = [];

  for (const cell of cells) {
    const x = startX + cell.column * (cellSize + gap);
    const y = startY + cell.row * (cellSize + gap);

    nodes.push({
      type: 'rect',
      x,
      y,
      width: cellSize,
      height: cellSize,
      rx: 2,
      fill: solid('paper', 0.55),
      stroke: makeStroke('muted', 1),
    });
    nodes.push(...symbolNodes(cell.symbolId, x + cellSize / 2, y + cellSize / 2, cellSize * 0.55));
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description:
      'A six-square cube net. Each square carries a different oriented symbol. Fold it mentally and choose the cube it makes.',
  };
}

export const CUBE_NET_VISIBLE_FACES = CUBE_VISIBLE_FACES;
