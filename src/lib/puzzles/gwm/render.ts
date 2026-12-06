import type { Scene, SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { GwmSymbol } from './schema';
import type { SpanGrid } from './rules';

const SYMBOL_COLORS: Record<GwmSymbol, 'violet' | 'cyan' | 'coral' | 'amber' | 'lime'> = {
  circle: 'violet',
  triangle: 'cyan',
  square: 'coral',
  hexagon: 'amber',
  star: 'lime',
};

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function symbolShape(symbol: GwmSymbol, centerX: number, centerY: number): SceneNode {
  const color = SYMBOL_COLORS[symbol];
  const fill = solid(color);
  const stroke = makeStroke('ink', 1.2);

  switch (symbol) {
    case 'circle':
      return { type: 'circle', cx: centerX, cy: centerY, r: 11, fill, stroke };
    case 'square':
      return {
        type: 'rect',
        x: centerX - 10,
        y: centerY - 10,
        width: 20,
        height: 20,
        rx: 3,
        fill,
        stroke,
      };
    case 'triangle':
      return {
        type: 'polygon',
        points: [
          { x: centerX, y: centerY - 12 },
          { x: centerX + 11, y: centerY + 9 },
          { x: centerX - 11, y: centerY + 9 },
        ],
        fill,
        stroke,
      };
    case 'hexagon':
      return {
        type: 'polygon',
        points: Array.from({ length: 6 }, (_, index) => {
          const angle = (Math.PI / 3) * index;
          return {
            x: round(centerX + Math.cos(angle) * 11),
            y: round(centerY + Math.sin(angle) * 11),
          };
        }),
        fill,
        stroke,
      };
    case 'star':
      return {
        type: 'polygon',
        points: Array.from({ length: 10 }, (_, index) => {
          const angle = (Math.PI / 5) * index - Math.PI / 2;
          const radius = index % 2 === 0 ? 12 : 5;
          return {
            x: round(centerX + Math.cos(angle) * radius),
            y: round(centerY + Math.sin(angle) * radius),
          };
        }),
        fill,
        stroke,
      };
  }
}

function frame(): SceneNode {
  return {
    type: 'rect',
    x: 6,
    y: 6,
    width: 88,
    height: 88,
    rx: 16,
    fill: solid('paper', 0.5),
    stroke: makeStroke('muted', 0.9),
  };
}

export function renderSpanPrompt(grid: SpanGrid): Scene {
  const cellSize = Math.min(22, 76 / Math.max(grid.columns, grid.rows));
  const gap = 2;
  const width = grid.columns * cellSize + (grid.columns - 1) * gap;
  const height = grid.rows * cellSize + (grid.rows - 1) * gap;
  const startX = (100 - width) / 2;
  const startY = (100 - height) / 2;
  const nodes: SceneNode[] = [frame()];

  for (const tile of grid.tiles) {
    nodes.push({
      type: 'rect',
      x: startX + tile.column * (cellSize + gap),
      y: startY + tile.row * (cellSize + gap),
      width: cellSize,
      height: cellSize,
      rx: 4,
      fill: solid('paper', 0.65),
      stroke: makeStroke('muted', 0.8),
    });
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description: `A ${grid.columns} by ${grid.rows} tile grid for a glowing sequence recall task.`,
  };
}

export function renderNbackPrompt(): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [
      frame(),
      {
        type: 'circle',
        cx: 50,
        cy: 50,
        r: 4,
        fill: solid('muted', 0.35),
      },
    ],
    description: 'A visual N-back task. Respond match or no-match as the symbols appear.',
  };
}

export function renderNbackTrial(symbol: GwmSymbol): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [symbolShape(symbol, 50, 50)],
    description: `A ${symbol} symbol.`,
  };
}
