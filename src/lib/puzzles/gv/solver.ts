import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { isMirrorCongruent, isRotationalCongruent } from './geometry';
import { GvAnalysisSchema } from './schema';

export function matchingGvOptionIds(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): string[] {
  if (payload.generator !== 'gv.rotation' && payload.generator !== 'gv.mirror') {
    throw new Error('Gv solver received a non-Gv payload.');
  }

  if (payload.interaction.kind !== 'choice') {
    throw new Error('Gv items must use a choice interaction.');
  }

  if (!context?.analysis) {
    throw new Error('Gv solver requires its server-side analysis.');
  }

  const analysis = GvAnalysisSchema.parse(context.analysis);
  const payloadIds = new Set(payload.interaction.options.map((option) => option.id));

  if (analysis.options.some((option) => !payloadIds.has(option.id))) {
    throw new Error('Gv analysis references an option that is not in the payload.');
  }

  const matches =
    analysis.mode === 'mirror'
      ? analysis.options.filter((option) => isMirrorCongruent(analysis.target, option.points))
      : analysis.options.filter((option) => isRotationalCongruent(analysis.target, option.points));

  return matches.map((option) => option.id);
}

export const gvSolver: PuzzleSolver = {
  solve(payload, context) {
    const matches = matchingGvOptionIds(payload, context);

    if (matches.length !== 1) {
      throw new Error(`Gv rule matched ${matches.length} options; expected exactly one.`);
    }

    const optionId = matches[0];

    if (!optionId) {
      throw new Error('Gv solver selected an empty option id.');
    }

    return { kind: 'choice', optionId };
  },
};
