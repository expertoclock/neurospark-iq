import type { ClientPuzzleItem, PuzzleSolver, SolverContext } from '@/lib/puzzles/core/contracts';

import { matchingOptionIds, parseRuleSetFromParams } from './rules';
import { MatrixAnalysisSchema } from './schema';

export function matchingGfOptionIds(
  payload: ClientPuzzleItem,
  context: SolverContext | undefined,
): string[] {
  if (payload.generator !== 'gf.matrix') {
    throw new Error('Gf solver received a non-Gf payload.');
  }

  if (payload.interaction.kind !== 'choice') {
    throw new Error('Gf items must use a choice interaction.');
  }

  if (!context) {
    throw new Error('Gf solver requires its server-side context.');
  }

  const ruleSet = parseRuleSetFromParams(context.spec.params);

  if (!ruleSet) {
    throw new Error('Gf solver could not find a serialized rule set.');
  }

  const analysis = MatrixAnalysisSchema.parse(context.analysis);

  if (
    analysis.missing.row !== ruleSet.missing.row ||
    analysis.missing.column !== ruleSet.missing.column
  ) {
    throw new Error('Gf analysis missing cell does not match the rule set.');
  }

  const payloadIds = new Set(payload.interaction.options.map((option) => option.id));

  if (analysis.options.some((option) => !payloadIds.has(option.id))) {
    throw new Error('Gf analysis references an option that is not in the payload.');
  }

  return matchingOptionIds(analysis, ruleSet);
}

export const gfSolver: PuzzleSolver = {
  solve(payload, context) {
    const matches = matchingGfOptionIds(payload, context);

    if (matches.length !== 1) {
      throw new Error(`Gf rule matched ${matches.length} options; expected exactly one.`);
    }

    const optionId = matches[0];

    if (!optionId) {
      throw new Error('Gf solver selected an empty option id.');
    }

    return { kind: 'choice', optionId };
  },
};
