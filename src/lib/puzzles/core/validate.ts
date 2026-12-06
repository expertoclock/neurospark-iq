import {
  AnswerKeySchema,
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  answerKeyEquals,
  type AnswerKey,
  type ClientPuzzleItem,
  type GeneratedPuzzleItem,
  type PuzzleSolver,
} from './contracts';
import { sceneFingerprint } from './canonical';

export type ValidationResult =
  | { ok: true }
  | {
      ok: false;
      errors: string[];
    };

const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'answerKey',
  'answer_key',
  'correctOptionId',
  'correctSequence',
  'solutionTrace',
  'difficulty',
  'discrimination',
  'seed',
  'theta',
  'iq',
]);

function collectForbiddenKeys(value: unknown, path: string, errors: string[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectForbiddenKeys(item, `${path}[${index}]`, errors);
    });
    return;
  }

  if (!value || typeof value !== 'object') {
    return;
  }

  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_PAYLOAD_KEYS.has(key)) {
      errors.push(`Forbidden client payload key at ${path}.${key}`);
    }

    collectForbiddenKeys(child, `${path}.${key}`, errors);
  }
}

function validateAnswerForInteraction(
  payload: ClientPuzzleItem,
  answer: AnswerKey,
  errors: string[],
): void {
  errors.push(...answerInteractionErrors(payload, answer));
}

/**
 * Validate a submitted answer against the interaction it belongs to. This is
 * used by the assessment API to reject malformed responses before grading.
 */
export function answerInteractionErrors(payload: ClientPuzzleItem, answer: AnswerKey): string[] {
  const errors: string[] = [];
  const interaction = payload.interaction;

  if (interaction.kind === 'choice' || interaction.kind === 'speed') {
    const ids = new Set(interaction.options.map((option) => option.id));

    if (ids.size !== interaction.options.length) {
      errors.push('Option IDs must be unique.');
    }

    const fingerprints = new Set(
      interaction.options.map((option) => sceneFingerprint(option.scene)),
    );

    if (fingerprints.size !== interaction.options.length) {
      errors.push('Options must be visually unique.');
    }

    if (answer.kind !== 'choice') {
      errors.push(`Expected a choice answer for ${interaction.kind} interaction.`);
      return errors;
    }

    if (!ids.has(answer.optionId)) {
      errors.push('Answer option ID does not exist in the interaction.');
    }

    return errors;
  }

  if (interaction.kind === 'sequence') {
    const tileIds = new Set(interaction.tiles.map((tile) => tile.id));

    if (tileIds.size !== interaction.tiles.length) {
      errors.push('Sequence tile IDs must be unique.');
    }

    if (interaction.stimulusTileIds.length !== interaction.sequenceLength) {
      errors.push('Stimulus sequence length does not match sequenceLength.');
    }

    if (interaction.stimulusTileIds.some((tileId) => !tileIds.has(tileId))) {
      errors.push('Stimulus sequence references an unknown tile.');
    }

    if (answer.kind !== 'sequence') {
      errors.push('Expected a sequence answer.');
      return errors;
    }

    if (answer.tileIds.length !== interaction.sequenceLength) {
      errors.push('Sequence answer length does not match sequenceLength.');
    }

    if (answer.tileIds.some((tileId) => !tileIds.has(tileId))) {
      errors.push('Sequence answer references an unknown tile.');
    }

    return errors;
  }

  if (interaction.kind === 'nback') {
    if (answer.kind !== 'nback') {
      errors.push('Expected an n-back answer.');
      return errors;
    }

    if (answer.responses.length !== interaction.trials.length) {
      errors.push('N-back response count does not match the trial count.');
    }
  }

  return errors;
}

export function validateGeneratedItem(
  item: GeneratedPuzzleItem,
  solver: PuzzleSolver,
): ValidationResult {
  const parsed = GeneratedPuzzleItemSchema.safeParse(item);

  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `Generated item schema: ${issue.path.join('.')}: ${issue.message}`,
      ),
    };
  }

  const generated = parsed.data;
  const payload = ClientPuzzleItemSchema.parse(generated.payload);
  const errors: string[] = [];

  if (generated.spec.id !== payload.id) {
    errors.push('Spec id does not match payload id.');
  }

  if (generated.spec.domain !== payload.domain) {
    errors.push('Spec domain does not match payload domain.');
  }

  if (generated.spec.generator !== payload.generator) {
    errors.push('Spec generator does not match payload generator.');
  }

  collectForbiddenKeys(payload, 'payload', errors);

  let solved: AnswerKey;

  try {
    solved = solver.solve(payload, {
      spec: generated.spec,
      ...(generated.analysis ? { analysis: generated.analysis } : {}),
    });
  } catch (error) {
    return {
      ok: false,
      errors: [`Independent solver failed: ${error instanceof Error ? error.message : 'unknown'}`],
    };
  }

  const solvedParsed = AnswerKeySchema.safeParse(solved);

  if (!solvedParsed.success) {
    errors.push('Independent solver returned an invalid answer key.');
  } else if (!answerKeyEquals(generated.answerKey, solvedParsed.data)) {
    errors.push('Independent solver answer does not match the stored answer key.');
  }

  validateAnswerForInteraction(payload, generated.answerKey, errors);

  if (generated.solutionTrace.steps.length === 0) {
    errors.push('Solution trace must contain at least one step.');
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

export function assertValidGeneratedItem(item: GeneratedPuzzleItem, solver: PuzzleSolver): void {
  const result = validateGeneratedItem(item, solver);

  if (!result.ok) {
    throw new Error(`Invalid puzzle item:\n${result.errors.join('\n')}`);
  }
}

export function clientPayloadSafetyErrors(payload: ClientPuzzleItem): string[] {
  const errors: string[] = [];
  collectForbiddenKeys(payload, 'payload', errors);
  return errors;
}
