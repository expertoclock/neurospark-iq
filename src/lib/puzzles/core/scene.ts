import { z } from 'zod';

export const COLOR_TOKENS = [
  'ink',
  'paper',
  'muted',
  'violet',
  'cyan',
  'coral',
  'amber',
  'lime',
] as const;

export const FILL_PATTERNS = ['solid', 'outline', 'hatch', 'dots', 'cross'] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];
export type FillPattern = (typeof FILL_PATTERNS)[number];

export type Stroke = {
  color: ColorToken;
  width: number;
  dash?: number[] | undefined;
};

export type Fill = {
  color: ColorToken;
  pattern: FillPattern;
  opacity?: number | undefined;
};

export type Point = {
  x: number;
  y: number;
};

export type Transform = {
  translateX?: number | undefined;
  translateY?: number | undefined;
  rotation?: number | undefined;
  scaleX?: number | undefined;
  scaleY?: number | undefined;
};

type NodeBase = {
  id?: string | undefined;
  transform?: Transform | undefined;
  opacity?: number | undefined;
};

export type GroupNode = NodeBase & {
  type: 'group';
  nodes: SceneNode[];
};

export type RectNode = NodeBase & {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number | undefined;
  fill?: Fill | undefined;
  stroke?: Stroke | undefined;
};

export type CircleNode = NodeBase & {
  type: 'circle';
  cx: number;
  cy: number;
  r: number;
  fill?: Fill | undefined;
  stroke?: Stroke | undefined;
};

export type PolygonNode = NodeBase & {
  type: 'polygon';
  points: Point[];
  fill?: Fill | undefined;
  stroke?: Stroke | undefined;
};

export type LineNode = NodeBase & {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: Stroke;
};

export type SceneNode = GroupNode | RectNode | CircleNode | PolygonNode | LineNode;

export type Scene = {
  viewBox: {
    width: number;
    height: number;
  };
  background?: Fill | undefined;
  nodes: SceneNode[];
  description: string;
};

const colorTokenSchema = z.enum(COLOR_TOKENS);
const fillPatternSchema = z.enum(FILL_PATTERNS);

const strokeSchema = z.strictObject({
  color: colorTokenSchema,
  width: z.number().min(0).max(16),
  dash: z.array(z.number().min(0).max(24)).max(4).optional(),
});

const fillSchema = z.strictObject({
  color: colorTokenSchema,
  pattern: fillPatternSchema,
  opacity: z.number().min(0).max(1).optional(),
});

const pointSchema = z.strictObject({
  x: z.number().min(-1000).max(1000),
  y: z.number().min(-1000).max(1000),
});

const transformSchema = z.strictObject({
  translateX: z.number().min(-1000).max(1000).optional(),
  translateY: z.number().min(-1000).max(1000).optional(),
  rotation: z.number().min(-720).max(720).optional(),
  scaleX: z.number().min(0.1).max(4).optional(),
  scaleY: z.number().min(0.1).max(4).optional(),
});

const nodeBase = {
  id: z.string().min(1).max(64).optional(),
  transform: transformSchema.optional(),
  opacity: z.number().min(0).max(1).optional(),
};

export const sceneNodeSchema: z.ZodType<SceneNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('group'),
      ...nodeBase,
      nodes: z.array(sceneNodeSchema).min(1).max(64),
    }),
    z.strictObject({
      type: z.literal('rect'),
      ...nodeBase,
      x: z.number().min(-1000).max(1000),
      y: z.number().min(-1000).max(1000),
      width: z.number().min(0).max(2000),
      height: z.number().min(0).max(2000),
      rx: z.number().min(0).max(500).optional(),
      fill: fillSchema.optional(),
      stroke: strokeSchema.optional(),
    }),
    z.strictObject({
      type: z.literal('circle'),
      ...nodeBase,
      cx: z.number().min(-1000).max(1000),
      cy: z.number().min(-1000).max(1000),
      r: z.number().min(0).max(1000),
      fill: fillSchema.optional(),
      stroke: strokeSchema.optional(),
    }),
    z.strictObject({
      type: z.literal('polygon'),
      ...nodeBase,
      points: z.array(pointSchema).min(3).max(64),
      fill: fillSchema.optional(),
      stroke: strokeSchema.optional(),
    }),
    z.strictObject({
      type: z.literal('line'),
      ...nodeBase,
      x1: z.number().min(-1000).max(1000),
      y1: z.number().min(-1000).max(1000),
      x2: z.number().min(-1000).max(1000),
      y2: z.number().min(-1000).max(1000),
      stroke: strokeSchema,
    }),
  ]),
);

export const SceneSchema: z.ZodType<Scene> = z.strictObject({
  viewBox: z.strictObject({
    width: z.number().min(1).max(2000),
    height: z.number().min(1).max(2000),
  }),
  background: fillSchema.optional(),
  nodes: z.array(sceneNodeSchema).min(1).max(256),
  description: z.string().min(1).max(500),
});

export function parseScene(input: unknown): Scene {
  return SceneSchema.parse(input);
}

export function solid(color: ColorToken, opacity?: number): Fill {
  return opacity === undefined ? { color, pattern: 'solid' } : { color, pattern: 'solid', opacity };
}

export function outline(color: ColorToken): Fill {
  return { color, pattern: 'outline' };
}

export function stroke(color: ColorToken, width = 1.5, dash?: number[]): Stroke {
  return dash === undefined ? { color, width } : { color, width, dash };
}
