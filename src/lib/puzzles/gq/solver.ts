import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { buildNumberSequence, glyphAt, glyphKey } from './rules';
import { GqAnalysisSchema } from './schema';

export function matchingGqOptionIds(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): string[] {
  if (payload.generator !== 'gq.sequence') {
    throw new Error('Gq solver received a non-Gq payload.');
  }

  if (payload.interaction.kind !== 'choice') {
    throw new Error('Gq items must use a choice interaction.');
  }

  if (!context?.analysis) {
    throw new Error('Gq solver requires its server-side analysis.');
  }

  const analysis = GqAnalysisSchema.parse(context.analysis);
  const payloadIds = new Set(payload.interaction.options.map((option) => option.id));

  if (analysis.options.some((option) => !payloadIds.has(option.id))) {
    throw new Error('Gq analysis references an option that is not in the payload.');
  }

  if (analysis.mode === 'visual') {
    const expected = glyphKey(glyphAt(analysis.rules.rules, 4));
    return analysis.options
      .filter((option) => glyphKey(option.glyph) === expected)
      .map((option) => option.id);
  }

  const values = buildNumberSequence(analysis.rule);
  const expected = values[4];

  if (expected === undefined) {
    throw new Error('Gq number solver produced no answer.');
  }

  return analysis.options.filter((option) => option.value === expected).map((option) => option.id);
}

export const gqSolver: PuzzleSolver = {
  solve(payload, context) {
    const matches = matchingGqOptionIds(payload, context);

    if (matches.length !== 1) {
      throw new Error(`Gq rule matched ${matches.length} options; expected exactly one.`);
    }

    const optionId = matches[0];

    if (!optionId) {
      throw new Error('Gq solver selected an empty option id.');
    }

    return { kind: 'choice', optionId };
  },
};
