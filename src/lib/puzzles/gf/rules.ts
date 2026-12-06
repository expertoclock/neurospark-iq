import { canonicalize } from '@/lib/puzzles/core/canonical';
import { clamp, type Rng } from '@/lib/puzzles/core/rng';

import {
  CELL_ATTRIBUTE_VALUES,
  CellModelSchema,
  MATRIX_ATTRIBUTES,
  MatrixRuleSetSchema,
  type AttributeRule,
  type CellModel,
  type MatrixAnalysis,
  type MatrixAttribute,
  type MatrixRuleSet,
} from './schema';

export const GF_GENERATOR_VERSION = 1;

export function attributeValues(attribute: MatrixAttribute): readonly (string | number)[] {
  return CELL_ATTRIBUTE_VALUES[attribute];
}

export function getAttribute(model: CellModel, attribute: MatrixAttribute): string | number {
  return model[attribute];
}

export function setAttribute(
  model: CellModel,
  attribute: MatrixAttribute,
  value: string | number,
): CellModel {
  switch (attribute) {
    case 'shape':
      return CellModelSchema.parse({ ...model, shape: value });
    case 'count':
      return CellModelSchema.parse({ ...model, count: Number(value) });
    case 'rotation':
      return CellModelSchema.parse({ ...model, rotation: Number(value) });
    case 'fill':
      return CellModelSchema.parse({ ...model, fill: value });
    case 'size':
      return CellModelSchema.parse({ ...model, size: value });
  }
}

function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

export function valueForRule(rule: AttributeRule, row: number, column: number): string | number {
  if (rule.kind === 'constant') {
    return rule.value;
  }

  const index = modulo(row * rule.rowStep + column * rule.colStep, rule.values.length);
  const value = rule.values[index];

  if (value === undefined) {
    throw new Error('Matrix rule produced an undefined value.');
  }

  return value;
}

function ruleForAttribute(rules: readonly AttributeRule[]): Map<MatrixAttribute, AttributeRule> {
  return new Map(rules.map((rule) => [rule.attribute, rule]));
}

export function cellAt(rules: readonly AttributeRule[], row: number, column: number): CellModel {
  const byAttribute = ruleForAttribute(rules);
  const shape = valueForRule(requireRule(byAttribute, 'shape'), row, column);
  const count = valueForRule(requireRule(byAttribute, 'count'), row, column);
  const rotation = valueForRule(requireRule(byAttribute, 'rotation'), row, column);
  const fill = valueForRule(requireRule(byAttribute, 'fill'), row, column);
  const size = valueForRule(requireRule(byAttribute, 'size'), row, column);

  return CellModelSchema.parse({
    shape,
    count,
    rotation,
    fill,
    size,
  });
}

function requireRule(
  byAttribute: ReadonlyMap<MatrixAttribute, AttributeRule>,
  attribute: MatrixAttribute,
): AttributeRule {
  const rule = byAttribute.get(attribute);

  if (!rule) {
    throw new Error(`Missing rule for ${attribute}.`);
  }

  return rule;
}

export function buildMatrixCells(rules: readonly AttributeRule[]): CellModel[][] {
  return Array.from({ length: 3 }, (_, row) =>
    Array.from({ length: 3 }, (_, column) => cellAt(rules, row, column)),
  );
}

export function missingCell(ruleSet: MatrixRuleSet): CellModel {
  return cellAt(ruleSet.rules, ruleSet.missing.row, ruleSet.missing.column);
}

function distinctValueCount(rule: AttributeRule): number {
  const values = new Set<string>();

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      values.add(String(valueForRule(rule, row, column)));
    }
  }

  return values.size;
}

function sequenceRule(
  attribute: MatrixAttribute,
  rng: Rng,
): Extract<AttributeRule, { kind: 'sequence' }> {
  const values = [...attributeValues(attribute)];
  let rowStep = rng.pick([0, 1, 1, 2]);
  let colStep = rng.pick([0, 1, 1, 2]);

  if (rowStep === 0 && colStep === 0) {
    colStep = 1;
  }

  let rule: Extract<AttributeRule, { kind: 'sequence' }> = {
    kind: 'sequence',
    attribute,
    values,
    rowStep,
    colStep,
  };

  if (distinctValueCount(rule) < 2) {
    rowStep = 1;
    colStep = 1;
    rule = { ...rule, rowStep, colStep };
  }

  return rule;
}

function constantRule(
  attribute: MatrixAttribute,
  rng: Rng,
): Extract<AttributeRule, { kind: 'constant' }> {
  return {
    kind: 'constant',
    attribute,
    value: rng.pick(attributeValues(attribute)),
  };
}

export function createGfRuleSet(rng: Rng): MatrixRuleSet {
  const varyingCount = rng.int(2, 4);
  const varying = new Set(
    rng
      .shuffle([...(['shape', 'count', 'rotation', 'fill', 'size'] as const)])
      .slice(0, varyingCount),
  );
  const rules = (['shape', 'count', 'rotation', 'fill', 'size'] as const).map((attribute) =>
    varying.has(attribute) ? sequenceRule(attribute, rng) : constantRule(attribute, rng),
  );

  return MatrixRuleSetSchema.parse({
    version: 1,
    rules,
    missing: {
      row: rng.int(0, 3),
      column: rng.int(0, 3),
    },
    optionCount: 6,
  });
}

export function complexityForRuleSet(ruleSet: MatrixRuleSet): number {
  const varying = ruleSet.rules.filter((rule) => rule.kind === 'sequence').length;
  const missingWeight = (ruleSet.missing.row + ruleSet.missing.column) / 18;
  return clamp(0.18 + (varying - 2) * 0.26 + missingWeight, 0, 1);
}

export function difficultyForRuleSet(ruleSet: MatrixRuleSet): number {
  return clamp(-2.2 + 4.4 * complexityForRuleSet(ruleSet), -2.5, 2.5);
}

export function parseRuleSetFromParams(params: Record<string, unknown>): MatrixRuleSet | undefined {
  const raw = params['rule'];

  if (typeof raw !== 'string') {
    return undefined;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Matrix rule params are not valid JSON.');
  }

  return MatrixRuleSetSchema.parse(parsed);
}

export function serializeRuleSet(ruleSet: MatrixRuleSet): string {
  return JSON.stringify(ruleSet);
}

export function cellKey(cell: CellModel): string {
  return canonicalize(cell);
}

export function cellEquals(left: CellModel, right: CellModel): boolean {
  return cellKey(left) === cellKey(right);
}

export function matchingOptionIds(analysis: MatrixAnalysis, ruleSet: MatrixRuleSet): string[] {
  const expected = missingCell(ruleSet);
  return analysis.options
    .filter((option) => cellEquals(option.model, expected))
    .map((option) => option.id);
}

export function buildGfDistractors(correct: CellModel, rng: Rng, count = 5): CellModel[] {
  const used = new Set([cellKey(correct)]);
  const distractors: CellModel[] = [];
  const attributes = rng.shuffle([...MATRIX_ATTRIBUTES]);

  for (const attribute of attributes) {
    const current = getAttribute(correct, attribute);
    const alternatives = rng.shuffle(
      attributeValues(attribute).filter((value) => value !== current),
    );

    for (const alternative of alternatives) {
      const candidate = setAttribute(correct, attribute, alternative);
      const key = cellKey(candidate);

      if (!used.has(key)) {
        used.add(key);
        distractors.push(candidate);
      }

      if (distractors.length === count) {
        return distractors;
      }
    }
  }

  throw new Error('Unable to build enough unique Gf distractors.');
}
