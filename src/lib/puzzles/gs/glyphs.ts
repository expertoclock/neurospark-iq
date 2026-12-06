import type { GsGlyph } from './schema';

export type GlyphPoint = {
  x: number;
  y: number;
};

export type BaseGlyph = {
  polygons: GlyphPoint[][];
};

const ARROW: BaseGlyph = {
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

const CORNER: BaseGlyph = {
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

const TEE: BaseGlyph = {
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

const BOLT: BaseGlyph = {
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

const FLAG: BaseGlyph = {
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

const STEP: BaseGlyph = {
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

export const BASE_GLYPHS: Record<GsGlyph['base'], BaseGlyph> = {
  arrow: ARROW,
  corner: CORNER,
  tee: TEE,
  bolt: BOLT,
  flag: FLAG,
  step: STEP,
};

export function transformGlyphPoint(point: GlyphPoint, glyph: GsGlyph): GlyphPoint {
  const mirrored = glyph.mirrored ? -point.x : point.x;
  const radians = (glyph.rotation * Math.PI) / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);

  return {
    x: mirrored * cosine - point.y * sine,
    y: mirrored * sine + point.y * cosine,
  };
}

export function allGlyphVariants(base: GsGlyph['base']): GsGlyph[] {
  const variants: GsGlyph[] = [];

  for (const rotation of [0, 90, 180, 270] as const) {
    for (const mirrored of [false, true]) {
      variants.push({ base, rotation, mirrored });
    }
  }

  return variants;
}
