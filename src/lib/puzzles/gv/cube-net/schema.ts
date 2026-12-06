import { z } from 'zod';

export const CUBE_SYMBOLS = ['arrow', 'corner', 'tee', 'bolt', 'flag', 'step'] as const;
export type CubeSymbolId = (typeof CUBE_SYMBOLS)[number];

export const FACE_NORMALS = ['x+', 'x-', 'y+', 'y-', 'z+', 'z-'] as const;
export type FaceNormal = (typeof FACE_NORMALS)[number];

export const CUBE_VISIBLE_FACES = ['z+', 'x+', 'y+'] as const;
export type CubeVisibleFaceSide = (typeof CUBE_VISIBLE_FACES)[number];

export const CubeSymbolIdSchema = z.enum(CUBE_SYMBOLS);
export const FaceNormalSchema = z.enum(FACE_NORMALS);
export const SymbolRotationSchema = z.union([
  z.literal(0),
  z.literal(90),
  z.literal(180),
  z.literal(270),
]);

export type SymbolRotation = z.infer<typeof SymbolRotationSchema>;

export const NetCellSchema = z.strictObject({
  column: z.number().int().min(0).max(8),
  row: z.number().int().min(0).max(8),
  symbolId: CubeSymbolIdSchema,
});

export type NetCell = z.infer<typeof NetCellSchema>;

export const CubeVisibleFaceSchema = z.strictObject({
  face: FaceNormalSchema,
  symbolId: CubeSymbolIdSchema,
  rotation: SymbolRotationSchema,
});

export type CubeVisibleFace = z.infer<typeof CubeVisibleFaceSchema>;

export const CubeNetOptionSchema = z.strictObject({
  id: z.string().min(1).max(80),
  visibleFaces: z.array(CubeVisibleFaceSchema).length(3),
});

export type CubeNetOption = z.infer<typeof CubeNetOptionSchema>;

export const CubeNetAnalysisSchema = z.strictObject({
  net: z.array(NetCellSchema).length(6),
  options: z.array(CubeNetOptionSchema).length(6),
});

export type CubeNetAnalysis = z.infer<typeof CubeNetAnalysisSchema>;
