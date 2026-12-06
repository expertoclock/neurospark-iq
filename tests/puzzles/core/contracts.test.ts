import { describe, expect, it } from 'vitest';

import {
  AnswerKeySchema,
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  toClientItem,
} from '@/lib/puzzles/core/contracts';
import { makeChoicePayload, makeGenerated } from '../fixtures';

describe('puzzle contracts', () => {
  it('accepts a valid client payload', () => {
    expect(ClientPuzzleItemSchema.safeParse(makeChoicePayload()).success).toBe(true);
  });

  it('rejects answer material in a client payload', () => {
    const payload = { ...makeChoicePayload(), answerKey: { kind: 'choice', optionId: 'a' } };

    expect(ClientPuzzleItemSchema.safeParse(payload).success).toBe(false);
  });

  it('rejects unknown scene fill tokens', () => {
    const payload = makeChoicePayload();
    const mutated = {
      ...payload,
      scene: {
        ...payload.scene,
        nodes: [
          {
            type: 'circle',
            cx: 50,
            cy: 50,
            r: 20,
            fill: { color: '#ff0000', pattern: 'solid' },
          },
        ],
      },
    };

    expect(ClientPuzzleItemSchema.safeParse(mutated).success).toBe(false);
  });

  it('validates answer key variants', () => {
    expect(AnswerKeySchema.safeParse({ kind: 'choice', optionId: 'option-a' }).success).toBe(true);
    expect(
      AnswerKeySchema.safeParse({ kind: 'sequence', tileIds: ['tile-1', 'tile-2'] }).success,
    ).toBe(true);
    expect(AnswerKeySchema.safeParse({ kind: 'nback', responses: [true, false] }).success).toBe(
      true,
    );
    expect(AnswerKeySchema.safeParse({ kind: 'nback', responses: [1, 0] }).success).toBe(false);
  });

  it('strips nothing from a valid generated item', () => {
    const generated = makeGenerated();
    const client = toClientItem(generated);

    expect(client).toEqual(generated.payload);
    expect(GeneratedPuzzleItemSchema.safeParse(generated).success).toBe(true);
  });

  it('requires a non-empty seed and positive generator version', () => {
    expect(ItemSpecSchema.safeParse({ ...makeGenerated().spec, seed: '' }).success).toBe(false);
    expect(ItemSpecSchema.safeParse({ ...makeGenerated().spec, generatorVersion: 0 }).success).toBe(
      false,
    );
  });
});
