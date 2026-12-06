import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { foldNet } from './fold';
import { CubeNetAnalysisSchema } from './schema';

export function matchingCubeNetOptionIds(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): string[] {
  if (payload.generator !== 'gv.cube-net') {
    throw new Error('Cube-net solver received a non-cube-net payload.');
  }

  if (payload.interaction.kind !== 'choice') {
    throw new Error('Cube-net items must use a choice interaction.');
  }

  if (!context?.analysis) {
    throw new Error('Cube-net solver requires its server-side analysis.');
  }

  const analysis = CubeNetAnalysisSchema.parse(context.analysis);
  const folded = foldNet(analysis.net);

  if (!folded) {
    throw new Error('Cube-net solver could not fold the net.');
  }

  const payloadIds = new Set(payload.interaction.options.map((option) => option.id));

  if (analysis.options.some((option) => !payloadIds.has(option.id))) {
    throw new Error('Cube-net analysis references an option not in the payload.');
  }

  return analysis.options
    .filter((option) => {
      if (option.visibleFaces.length !== 3) {
        return false;
      }

      const faces = new Set(option.visibleFaces.map((visible) => visible.face));

      if (faces.size !== 3) {
        return false;
      }

      return option.visibleFaces.every((visible) => {
        const expected = folded.faces[visible.face];
        return (
          expected !== undefined && visible.symbolId === expected.symbolId && visible.rotation === 0
        );
      });
    })
    .map((option) => option.id);
}

export const gvCubeNetSolver: PuzzleSolver = {
  solve(payload, context) {
    const matches = matchingCubeNetOptionIds(payload, context);

    if (matches.length !== 1) {
      throw new Error(`Cube-net fold matched ${matches.length} options; expected exactly one.`);
    }

    const optionId = matches[0];

    if (!optionId) {
      throw new Error('Cube-net solver selected an empty option id.');
    }

    return { kind: 'choice', optionId };
  },
};
