import { canonicalize } from '@/lib/puzzles/core/canonical';
import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { GsAnalysisSchema } from './schema';

function glyphKey(glyph: unknown): string {
  return canonicalize(glyph);
}

export function matchingGsOptionIds(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): string[] {
  if (payload.generator !== 'gs.match') {
    throw new Error('Gs solver received a non-Gs payload.');
  }

  if (payload.interaction.kind !== 'speed') {
    throw new Error('Gs items must use a speed interaction.');
  }

  if (!context?.analysis) {
    throw new Error('Gs solver requires its server-side analysis.');
  }

  const analysis = GsAnalysisSchema.parse(context.analysis);
  const payloadIds = new Set(payload.interaction.options.map((option) => option.id));

  if (analysis.options.some((option) => !payloadIds.has(option.id))) {
    throw new Error('Gs analysis references an option that is not in the payload.');
  }

  const expected = glyphKey(analysis.target);
  return analysis.options
    .filter((option) => glyphKey(option.glyph) === expected)
    .map((option) => option.id);
}

export const gsSolver: PuzzleSolver = {
  solve(payload, context) {
    const matches = matchingGsOptionIds(payload, context);

    if (matches.length !== 1) {
      throw new Error(`Gs match found ${matches.length} options; expected exactly one.`);
    }

    const optionId = matches[0];

    if (!optionId) {
      throw new Error('Gs solver selected an empty option id.');
    }

    return { kind: 'choice', optionId };
  },
};
