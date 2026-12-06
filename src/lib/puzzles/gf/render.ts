import type { Fill, Scene, SceneNode, Stroke } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { CellModel, MatrixFill, MatrixShape, MatrixSize } from './schema';

const CELL_SIZE = 26;
const CELL_GAP = 4;
const GRID_START = 7;
const CELL_CENTER = CELL_SIZE / 2;
const SHAPE_RADIUS: Record<MatrixSize, number> = {
  small: 3.8,
  medium: 5.2,
  large: 6.4,
};
const COUNT_POSITIONS: Record<1 | 2 | 3, ReadonlyArray<{ x: number; y: number }>> = {
  1: [{ x: 0, y: 0 }],
  2: [
    { x: -6, y: 0 },
    { x: 6, y: 0 },
  ],
  3: [
    { x: 0, y: -6 },
    { x: -6, y: 6 },
    { x: 6, y: 6 },
  ],
};

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function shapeFill(fill: MatrixFill): Fill {
  return { color: 'violet', pattern: fill };
}

function shapeStroke(): Stroke {
  return makeStroke('ink', 1.2);
}

function starPoints(radius: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  const inner = radius * 0.45;

  for (let index = 0; index < 10; index += 1) {
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    const value = index % 2 === 0 ? radius : inner;
    points.push({
      x: round(Math.cos(angle) * value),
      y: round(Math.sin(angle) * value),
    });
  }

  return points;
}

function regularPolygon(radius: number, sides: number): { x: number; y: number }[] {
  return Array.from({ length: sides }, (_, index) => {
    const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
    return {
      x: round(Math.cos(angle) * radius),
      y: round(Math.sin(angle) * radius),
    };
  });
}

function shapeNode(shape: MatrixShape, size: MatrixSize): SceneNode {
  const radius = SHAPE_RADIUS[size];
  const fill = shapeFill('solid');

  switch (shape) {
    case 'circle':
      return {
        type: 'circle',
        cx: 0,
        cy: 0,
        r: radius,
        fill,
        stroke: shapeStroke(),
      };
    case 'square':
      return {
        type: 'rect',
        x: -radius * 0.85,
        y: -radius * 0.85,
        width: radius * 1.7,
        height: radius * 1.7,
        rx: 1,
        fill,
        stroke: shapeStroke(),
      };
    case 'triangle':
      return {
        type: 'polygon',
        points: regularPolygon(radius * 1.08, 3),
        fill,
        stroke: shapeStroke(),
      };
    case 'hexagon':
      return {
        type: 'polygon',
        points: regularPolygon(radius, 6),
        fill,
        stroke: shapeStroke(),
      };
    case 'star':
      return {
        type: 'polygon',
        points: starPoints(radius * 1.12),
        fill,
        stroke: shapeStroke(),
      };
  }
}

function orientationMarker(size: MatrixSize): SceneNode {
  const radius = SHAPE_RADIUS[size];

  return {
    type: 'line',
    x1: 0,
    y1: 0,
    x2: 0,
    y2: -radius * 0.7,
    stroke: makeStroke('ink', 1),
  };
}

function renderShape(model: CellModel): SceneNode {
  const fill = shapeFill(model.fill);
  const shape = shapeNode(model.shape, model.size);

  if (shape.type === 'circle' || shape.type === 'rect' || shape.type === 'polygon') {
    shape.fill = fill;
  }

  return {
    type: 'group',
    nodes: [shape, orientationMarker(model.size)],
    ...(model.rotation === 0
      ? {}
      : {
          transform: {
            rotation: model.rotation,
          },
        }),
  };
}

function renderCellShapes(model: CellModel): SceneNode[] {
  return COUNT_POSITIONS[model.count].map((position) => ({
    type: 'group',
    transform: {
      translateX: position.x,
      translateY: position.y,
    },
    nodes: [renderShape(model)],
  }));
}

function cellFrame(x: number, y: number, missing: boolean): SceneNode {
  return {
    type: 'rect',
    x,
    y,
    width: CELL_SIZE,
    height: CELL_SIZE,
    rx: 5,
    fill: missing ? solid('paper') : solid('paper', 0.45),
    stroke: missing ? makeStroke('violet', 1.6, [3, 2]) : makeStroke('muted', 0.8),
  };
}

function cellCenter(row: number, column: number): { x: number; y: number } {
  return {
    x: GRID_START + column * (CELL_SIZE + CELL_GAP) + CELL_CENTER,
    y: GRID_START + row * (CELL_SIZE + CELL_GAP) + CELL_CENTER,
  };
}

export function describeCell(model: CellModel): string {
  return `${model.fill} ${model.size} ${model.shape}, count ${model.count}, rotated ${model.rotation} degrees`;
}

function compactCellDescription(model: CellModel): string {
  return `${model.fill} ${model.size} ${model.shape} x${model.count} r${model.rotation}`;
}

export function matrixDescription(
  cells: readonly (readonly CellModel[])[],
  missing: { row: number; column: number },
): string {
  const rows = cells.map((row, index) => {
    const descriptions = row.map((cell, column) =>
      index === missing.row && column === missing.column ? 'empty' : compactCellDescription(cell),
    );

    return `Row ${index + 1}: ${descriptions.join('; ')}.`;
  });

  return `A 3 by 3 visual matrix. ${rows.join(' ')} The cell at row ${missing.row + 1}, column ${missing.column + 1} is empty.`;
}

export function renderMatrixScene(
  cells: readonly (readonly CellModel[])[],
  missing: { row: number; column: number },
): Scene {
  const nodes: SceneNode[] = [];

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const x = GRID_START + column * (CELL_SIZE + CELL_GAP);
      const y = GRID_START + row * (CELL_SIZE + CELL_GAP);
      const isMissing = row === missing.row && column === missing.column;

      nodes.push(cellFrame(x, y, isMissing));

      if (!isMissing) {
        const cell = cells[row]?.[column];

        if (!cell) {
          throw new Error('Matrix cell is missing from the grid.');
        }

        const center = cellCenter(row, column);

        nodes.push({
          type: 'group',
          transform: {
            translateX: center.x,
            translateY: center.y,
          },
          nodes: renderCellShapes(cell),
        });
      } else {
        const center = cellCenter(row, column);

        nodes.push({
          type: 'circle',
          cx: center.x,
          cy: center.y,
          r: 2,
          fill: solid('violet', 0.5),
        });
      }
    }
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description: matrixDescription(cells, missing),
  };
}

export function renderOptionScene(model: CellModel, optionNumber: number): Scene {
  const center = 50;

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [
      {
        type: 'group',
        transform: {
          translateX: center,
          translateY: center,
        },
        nodes: renderCellShapes(model),
      },
    ],
    description: `Option ${optionNumber}: ${describeCell(model)}.`,
  };
}
