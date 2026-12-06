import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { nbackResponses } from './rules';
import { GwmAnalysisSchema } from './schema';

export function solveGwmAnswer(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): { kind: 'sequence'; tileIds: string[] } | { kind: 'nback'; responses: boolean[] } {
  if (!context?.analysis) {
    throw new Error('Gwm solver requires its server-side analysis.');
  }

  const analysis = GwmAnalysisSchema.parse(context.analysis);

  if (analysis.mode === 'span') {
    if (payload.interaction.kind !== 'sequence') {
      throw new Error('Gwm span solver expects a sequence interaction.');
    }

    if (
      payload.interaction.stimulusTileIds.length !== analysis.sequence.length ||
      payload.interaction.stimulusTileIds.some(
        (tileId, index) => tileId !== analysis.sequence[index],
      )
    ) {
      throw new Error('Gwm span stimulus does not match the analysis sequence.');
    }

    return { kind: 'sequence', tileIds: analysis.sequence };
  }

  if (payload.interaction.kind !== 'nback') {
    throw new Error('Gwm N-back solver expects an N-back interaction.');
  }

  if (payload.interaction.trials.length !== analysis.symbols.length) {
    throw new Error('Gwm N-back trial count does not match the analysis symbols.');
  }

  return {
    kind: 'nback',
    responses: nbackResponses(analysis.symbols, analysis.n),
  };
}

export const gwmSolver: PuzzleSolver = {
  solve(payload, context) {
    return solveGwmAnswer(payload, context);
  },
};
