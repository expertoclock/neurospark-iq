import type { Scene, SceneNode } from '@/lib/puzzles/core/scene';
import { solid, stroke as makeStroke } from '@/lib/puzzles/core/scene';

import { BASE_GLYPHS, transformGlyphPoint } from './glyphs';
import type { GsGlyph } from './schema';

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function glyphNodes(glyph: GsGlyph, centerX: number, centerY: number, scale: number): SceneNode[] {
  return BASE_GLYPHS[glyph.base].polygons.map((polygon) => ({
    type: 'polygon',
    points: polygon.map((point) => {
      const transformed = transformGlyphPoint(point, glyph);
      return {
        x: round(centerX + transformed.x * scale),
        y: round(centerY + transformed.y * scale),
      };
    }),
    fill: solid('violet'),
    stroke: makeStroke('paper', 1),
  }));
}

function frame(): SceneNode {
  return {
    type: 'rect',
    x: 14,
    y: 14,
    width: 72,
    height: 72,
    rx: 18,
    fill: solid('paper', 0.55),
    stroke: makeStroke('muted', 0.9),
  };
}

export function renderGsTarget(glyph: GsGlyph): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: [frame(), ...glyphNodes(glyph, 50, 50, 30)],
    description: 'A target symbol. Find the exact match among the options before time runs out.',
  };
}

export function renderGsOption(glyph: GsGlyph): Scene {
  return {
    viewBox: { width: 100, height: 100 },
    background: solid('paper'),
    nodes: glyphNodes(glyph, 50, 50, 27),
    description: `A ${glyph.mirrored ? 'mirrored ' : ''}${glyph.base} symbol rotated ${glyph.rotation} degrees.`,
  };
}
