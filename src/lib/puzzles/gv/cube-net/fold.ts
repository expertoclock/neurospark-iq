import type { Rng } from '@/lib/puzzles/core/rng';

import { CUBE_SYMBOLS, type CubeSymbolId, type FaceNormal, type NetCell } from './schema';

export type Vec3 = {
  x: number;
  y: number;
  z: number;
};

export type FaceFrame = {
  face: FaceNormal;
  normal: Vec3;
  right: Vec3;
  down: Vec3;
  cell: NetCell;
  symbolId: CubeSymbolId;
};

export type FoldedNet = {
  cells: NetCell[];
  faces: Record<FaceNormal, FaceFrame>;
};

const FACE_ORDER: FaceNormal[] = ['z+', 'z-', 'x+', 'x-', 'y+', 'y-'];

function cellKey(cell: Pick<NetCell, 'column' | 'row'>): string {
  return `${cell.column},${cell.row}`;
}

function negate(vector: Vec3): Vec3 {
  return {
    x: -vector.x,
    y: -vector.y,
    z: -vector.z,
  };
}

function faceNormal(vector: Vec3): FaceNormal {
  for (const face of FACE_ORDER) {
    if (
      normalVector(face).x === vector.x &&
      normalVector(face).y === vector.y &&
      normalVector(face).z === vector.z
    ) {
      return face;
    }
  }

  throw new Error('Invalid cube face normal.');
}

export function normalVector(face: FaceNormal): Vec3 {
  switch (face) {
    case 'x+':
      return { x: 1, y: 0, z: 0 };
    case 'x-':
      return { x: -1, y: 0, z: 0 };
    case 'y+':
      return { x: 0, y: 1, z: 0 };
    case 'y-':
      return { x: 0, y: -1, z: 0 };
    case 'z+':
      return { x: 0, y: 0, z: 1 };
    case 'z-':
      return { x: 0, y: 0, z: -1 };
  }
}

const DIRECTIONS = [
  { column: 1, row: 0, kind: 'east' },
  { column: -1, row: 0, kind: 'west' },
  { column: 0, row: 1, kind: 'south' },
  { column: 0, row: -1, kind: 'north' },
] as const;

type Frame = {
  normal: Vec3;
  right: Vec3;
  down: Vec3;
};

function moveFrame(frame: Frame, kind: (typeof DIRECTIONS)[number]['kind']): Frame {
  switch (kind) {
    case 'east':
      return {
        normal: frame.right,
        right: negate(frame.normal),
        down: frame.down,
      };
    case 'west':
      return {
        normal: negate(frame.right),
        right: frame.normal,
        down: frame.down,
      };
    case 'south':
      return {
        normal: frame.down,
        right: frame.right,
        down: negate(frame.normal),
      };
    case 'north':
      return {
        normal: negate(frame.down),
        right: frame.right,
        down: frame.normal,
      };
  }
}

export function foldNet(cells: readonly NetCell[]): FoldedNet | null {
  if (cells.length !== 6) {
    return null;
  }

  const byKey = new Map(cells.map((cell) => [cellKey(cell), cell]));
  const first = [...cells].sort((left, right) =>
    left.row === right.row ? left.column - right.column : left.row - right.row,
  )[0];

  if (!first) {
    return null;
  }

  const frames = new Map<string, Frame>();
  const faceFrames = new Map<FaceNormal, FaceFrame>();
  const queue: NetCell[] = [first];
  const startFrame: Frame = {
    normal: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 },
    down: { x: 0, y: -1, z: 0 },
  };

  frames.set(cellKey(first), startFrame);

  while (queue.length > 0) {
    const current = queue.shift();

    if (!current) {
      break;
    }

    const currentFrame = frames.get(cellKey(current));

    if (!currentFrame) {
      return null;
    }

    const face = faceNormal(currentFrame.normal);

    if (faceFrames.has(face)) {
      return null;
    }

    faceFrames.set(face, {
      face,
      normal: currentFrame.normal,
      right: currentFrame.right,
      down: currentFrame.down,
      cell: current,
      symbolId: current.symbolId,
    });

    for (const direction of DIRECTIONS) {
      const neighbor = byKey.get(
        `${current.column + direction.column},${current.row + direction.row}`,
      );

      if (!neighbor) {
        continue;
      }

      const nextFrame = moveFrame(currentFrame, direction.kind);
      const existing = frames.get(cellKey(neighbor));

      if (existing) {
        if (
          existing.normal.x !== nextFrame.normal.x ||
          existing.normal.y !== nextFrame.normal.y ||
          existing.normal.z !== nextFrame.normal.z
        ) {
          return null;
        }

        continue;
      }

      frames.set(cellKey(neighbor), nextFrame);
      queue.push(neighbor);
    }
  }

  if (faceFrames.size !== 6 || frames.size !== 6) {
    return null;
  }

  const faces = {} as Record<FaceNormal, FaceFrame>;

  for (const face of FACE_ORDER) {
    const frame = faceFrames.get(face);

    if (!frame) {
      return null;
    }

    faces[face] = frame;
  }

  return {
    cells: [...cells],
    faces,
  };
}

function edgeCount(cells: readonly NetCell[]): number {
  let edges = 0;

  for (const cell of cells) {
    for (const direction of DIRECTIONS) {
      if (direction.column < 0 || direction.row < 0) {
        continue;
      }

      if (
        cells.some(
          (other) =>
            other.column === cell.column + direction.column &&
            other.row === cell.row + direction.row,
        )
      ) {
        edges += 1;
      }
    }
  }

  return edges;
}

function normalizeCells(
  cells: readonly { column: number; row: number }[],
): { column: number; row: number }[] {
  const minColumn = Math.min(...cells.map((cell) => cell.column));
  const minRow = Math.min(...cells.map((cell) => cell.row));

  return cells.map((cell) => ({
    column: cell.column - minColumn,
    row: cell.row - minRow,
  }));
}

function growTree(rng: Rng): { column: number; row: number }[] {
  const cells: { column: number; row: number }[] = [{ column: 0, row: 0 }];

  while (cells.length < 6) {
    const base = rng.pick(cells);
    const direction = rng.pick(DIRECTIONS);
    const candidate = {
      column: base.column + direction.column,
      row: base.row + direction.row,
    };

    if (!cells.some((cell) => cell.column === candidate.column && cell.row === candidate.row)) {
      cells.push(candidate);
    }
  }

  return cells;
}

export function createCubeNet(rng: Rng): { cells: NetCell[]; fold: FoldedNet } {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const raw = growTree(rng);

    if (edgeCount(raw.map((cell) => ({ ...cell, symbolId: 'arrow' }))) !== 5) {
      continue;
    }

    const normalized = normalizeCells(raw);
    const symbols = rng.shuffle(CUBE_SYMBOLS);
    const cells: NetCell[] = normalized.map((cell, index) => {
      const symbolId = symbols[index];

      if (!symbolId) {
        throw new Error('Missing cube symbol.');
      }

      return {
        ...cell,
        symbolId,
      };
    });
    const fold = foldNet(cells);

    if (fold) {
      return { cells, fold };
    }
  }

  throw new Error('Unable to generate a valid cube net.');
}
