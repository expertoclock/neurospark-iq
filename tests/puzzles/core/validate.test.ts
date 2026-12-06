import { describe, expect, it } from 'vitest';

import {
  assertValidGeneratedItem,
  clientPayloadSafetyErrors,
  validateGeneratedItem,
} from '@/lib/puzzles/core/validate';
import type { PuzzleSolver } from '@/lib/puzzles/core/contracts';
import {
  makeChoicePayload,
  makeGenerated,
  makeNbackGenerated,
  makeSequenceGenerated,
  radiusSolver,
  wrongRadiusSolver,
} from '../fixtures';

const sequenceSolver: PuzzleSolver = {
  solve() {
    return { kind: 'sequence', tileIds: ['tile-1', 'tile-5', 'tile-9', 'tile-3'] };
  },
};

const nbackSolver: PuzzleSolver = {
  solve() {
    return { kind: 'nback', responses: [false, true, true] };
  },
};

describe('generated item validation', () => {
  it('accepts a correct choice item', () => {
    expect(validateGeneratedItem(makeGenerated(), radiusSolver)).toEqual({ ok: true });
  });

  it('accepts valid sequence and n-back items', () => {
    expect(validateGeneratedItem(makeSequenceGenerated(), sequenceSolver)).toEqual({ ok: true });
    expect(validateGeneratedItem(makeNbackGenerated(), nbackSolver)).toEqual({ ok: true });
  });

  it('rejects a solver disagreement', () => {
    const result = validateGeneratedItem(makeGenerated(), wrongRadiusSolver);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join(' ')).toContain('does not match');
    }
  });

  it('rejects visually duplicate options', () => {
    const generated = makeGenerated();
    const payload = makeChoicePayload();
    const interaction = payload.interaction;

    if (interaction.kind !== 'choice') {
      throw new Error('Fixture must be a choice interaction.');
    }

    const [first, second, third] = interaction.options;

    if (!first || !second || !third) {
      throw new Error('Fixture must contain three options.');
    }

    const duplicate = {
      ...generated,
      payload: {
        ...payload,
        interaction: {
          ...interaction,
          options: [first, second, { ...third, scene: second.scene }],
        },
      },
    };

    const result = validateGeneratedItem(duplicate, radiusSolver);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join(' ')).toContain('visually unique');
    }
  });

  it('rejects an answer that points outside the options', () => {
    const generated = makeGenerated({ answerKey: { kind: 'choice', optionId: 'missing' } });
    const result = validateGeneratedItem(generated, radiusSolver);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join(' ')).toContain('does not exist');
    }
  });

  it('throws from the assertion helper', () => {
    expect(() => assertValidGeneratedItem(makeGenerated(), wrongRadiusSolver)).toThrow();
  });

  it('finds forbidden client keys', () => {
    const payload = { ...makeChoicePayload(), seed: 'leak' };
    const errors = clientPayloadSafetyErrors(payload);

    expect(errors.join(' ')).toContain('Forbidden client payload key');
  });
});
