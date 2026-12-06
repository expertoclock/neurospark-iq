import type { Scene, SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import type { GqGlyph, GqShape } from './schema';

const SLOT_SIZE = 16;
const SLOT_GAP = 4;
const SLOT_START = 2;
const SLOT_Y = 42;

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function radiusFor(size: GqGlyph['size']): number {
  switch (size) {
    case 'small':
      return 2.8;
    case 'medium':
      return 3.8;
    case 'large':
      return 4.8;
  }
}

function starPoints(radius: number): { x: number; y: number }[] {
  return Array.from({ length: 10 }, (_, index) => {
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    const value = index % 2 === 0 ? radius : radius * 0.45;
    return {
      x: round(Math.cos(angle) * value),
      y: round(Math.sin(angle) * value),
    };
  });
}

function polygon(radius: number, sides: number): { x: number; y: number }[] {
  return Array.from({ length: sides }, (_, index) => {
    const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
    return {
      x: round(Math.cos(angle) * radius),
      y: round(Math.sin(angle) * radius),
    };
  });
}

function shapeNode(shape: GqShape, radius: number): SceneNode {
  const fill = { color: 'violet', pattern: 'solid' } as const;
  const stroke = makeStroke('ink', 0.9);

  switch (shape) {
    case 'circle':
      return { type: 'circle', cx: 0, cy: 0, r: radius, fill, stroke };
    case 'square':
      return {
        type: 'rect',
        x: -radius * 0.85,
        y: -radius * 0.85,
        width: radius * 1.7,
        height: radius * 1.7,
        rx: 0.8,
        fill,
        stroke,
      };
    case 'triangle':
      return { type: 'polygon', points: polygon(radius * 1.05, 3), fill, stroke };
    case 'hexagon':
      return { type: 'polygon', points: polygon(radius, 6), fill, stroke };
    case 'star':
      return { type: 'polygon', points: starPoints(radius * 1.1), fill, stroke };
  }
}

function glyphNodes(glyph: GqGlyph, rotation = glyph.rotation): SceneNode[] {
  const radius = radiusFor(glyph.size);
  const offsets =
    glyph.count === 1
      ? [{ x: 0, y: 0 }]
      : glyph.count === 2
        ? [
            { x: -3.4, y: 0 },
            { x: 3.4, y: 0 },
          ]
        : [
            { x: 0, y: -3.4 },
            { x: -3.4, y: 3.4 },
            { x: 3.4, y: 3.4 },
          ];

  return offsets.map((offset) => {
    const fill = { color: 'violet', pattern: glyph.fill } as const;
    const shape = shapeNode(glyph.shape, radius);

    if (shape.type === 'circle' || shape.type === 'rect' || shape.type === 'polygon') {
      shape.fill = fill;
    }

    return {
      type: 'group',
      transform: {
        translateX: offset.x,
        translateY: offset.y,
        ...(rotation === 0 ? {} : { rotation }),
      },
      nodes: [
        shape,
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 0,
          y2: -radius * 0.65,
          stroke: makeStroke('ink', 0.8),
        },
      ],
    };
  });
}

function slotFrame(x: number, y: number, missing: boolean): SceneNode {
  return {
    type: 'rect',
    x,
    y,
    width: SLOT_SIZE,
    height: SLOT_SIZE,
    rx: 4,
    fill: missing ? solid('paper') : solid('paper', 0.5),
    stroke: missing ? makeStroke('violet', 1.2, [2, 1.5]) : makeStroke('muted', 0.8),
  };
}

function slotCenter(index: number): { x: number; y: number } {
  return {
    x: SLOT_START + index * (SLOT_SIZE + SLOT_GAP) + SLOT_SIZE / 2,
    y: SLOT_Y + SLOT_SIZE / 2,
  };
}

export function renderVisualSequence(glyphs: readonly GqGlyph[]): Scene {
  const nodes: SceneNode[] = [];
  const descriptions: string[] = [];

  for (let index = 0; index < 5; index += 1) {
    const x = SLOT_START + index * (SLOT_SIZE + SLOT_GAP);
    const missing = index === 4;
    nodes.push(slotFrame(x, SLOT_Y, missing));

    if (!missing) {
      const glyph = glyphs[index];

      if (!glyph) {
        throw new Error('Visual sequence is missing a glyph.');
      }

      const center = slotCenter(index);
      nodes.push({
        type: 'group',
        transform: {
          translateX: center.x,
          translateY: center.y,
        },
        nodes: glyphNodes(glyph),
      });
      descriptions.push(
        `Item ${index + 1}: ${glyph.fill} ${glyph.size} ${glyph.shape}, count ${glyph.count}, rotated ${glyph.rotation} degrees.`,
      );
    }
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description: `A four-item visual sequence with an empty fifth slot. ${descriptions.join(' ')} Choose the next item.`,
  };
}

export function renderGlyphOption(glyph: GqGlyph): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [
      {
        type: 'group',
        transform: {
          translateX: 50,
          translateY: 50,
        },
        nodes: glyphNodes(glyph),
      },
    ],
    description: `A ${glyph.fill} ${glyph.size} ${glyph.shape}, count ${glyph.count}, rotated ${glyph.rotation} degrees.`,
  };
}

function numberNodes(value: number, centerX: number, centerY: number): SceneNode[] {
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  const nodes: SceneNode[] = [];

  if (tens > 0) {
    const rodWidth = 1.4;
    const gap = 0.5;
    const totalWidth = tens * rodWidth + (tens - 1) * gap;
    const startX = centerX - totalWidth / 2;

    for (let index = 0; index < tens; index += 1) {
      nodes.push({
        type: 'rect',
        x: startX + index * (rodWidth + gap),
        y: centerY - 7,
        width: rodWidth,
        height: 5.2,
        rx: 0.6,
        fill: solid('cyan'),
        stroke: makeStroke('ink', 0.4),
      });
    }
  }

  if (ones > 0) {
    const columns = 3;
    const dotSpacing = 1.8;
    const rows = Math.ceil(ones / columns);
    const width = (Math.min(ones, columns) - 1) * dotSpacing;
    const height = (rows - 1) * dotSpacing;
    const startX = centerX - width / 2;
    const dotCenterY = tens > 0 ? centerY + 1.6 : centerY;
    const startY = dotCenterY - height / 2;

    for (let index = 0; index < ones; index += 1) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      nodes.push({
        type: 'circle',
        cx: startX + column * dotSpacing,
        cy: startY + row * dotSpacing,
        r: 0.62,
        fill: solid('amber'),
        stroke: makeStroke('ink', 0.3),
      });
    }
  }

  return nodes;
}

export function renderNumberSequence(values: readonly number[]): Scene {
  const nodes: SceneNode[] = [];
  const descriptions: string[] = [];

  for (let index = 0; index < 5; index += 1) {
    const x = SLOT_START + index * (SLOT_SIZE + SLOT_GAP);
    const missing = index === 4;
    nodes.push(slotFrame(x, SLOT_Y, missing));

    if (!missing) {
      const value = values[index];

      if (value === undefined) {
        throw new Error('Number sequence is missing a value.');
      }

      const center = slotCenter(index);
      nodes.push(...numberNodes(value, center.x, center.y));
      descriptions.push(`Item ${index + 1}: ${value}.`);
    }
  }

  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes,
    description: `A four-number visual sequence with an empty fifth slot. ${descriptions.join(' ')} Choose the next number block.`,
  };
}

export function renderNumberOption(value: number): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: numberNodes(value, 50, 50),
    description: `A base-10 block representation of ${value}.`,
  };
}
