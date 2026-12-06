import {
  ClientPuzzleItemSchema,
  GeneratedPuzzleItemSchema,
  ItemSpecSchema,
  type GeneratedPuzzleItem,
  type ItemSpec,
  type PuzzleGenerator,
} from '@/lib/puzzles/core/contracts';
import { createRng } from '@/lib/puzzles/core/rng';

import { renderMatrixScene, renderOptionScene } from './render';
import {
  GF_GENERATOR_VERSION,
  buildGfDistractors,
  buildMatrixCells,
  cellEquals,
  complexityForRuleSet,
  createGfRuleSet,
  missingCell,
  parseRuleSetFromParams,
  serializeRuleSet,
} from './rules';
import {
  MatrixAnalysisSchema,
  type AttributeRule,
  type CellModel,
  type MatrixAnalysis,
  type MatrixRuleSet,
} from './schema';

export function createGfSpec(seed: string, id = `gf-${seed}`): ItemSpec {
  return ItemSpecSchema.parse({
    id,
    domain: 'Gf',
    generator: 'gf.matrix',
    generatorVersion: GF_GENERATOR_VERSION,
    seed,
    params: {},
  });
}

function ruleDescription(rule: AttributeRule): {
  code: string;
  label: string;
  detail: string;
} {
  if (rule.kind === 'constant') {
    return {
      code: `rule.${rule.attribute}.constant`,
      label: `${capitalize(rule.attribute)} stays constant`,
      detail: `Every cell uses ${String(rule.value)} for ${rule.attribute}.`,
    };
  }

  return {
    code: `rule.${rule.attribute}.sequence`,
    label: `${capitalize(rule.attribute)} follows a sequence`,
    detail: `Values ${rule.values.map(String).join(', ')} advance by row ${rule.rowStep} and column ${rule.colStep}.`,
  };
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value[0]?.toUpperCase() ?? ''}${value.slice(1)}`;
}

function gridWithMissing(
  cells: readonly (readonly CellModel[])[],
  missing: MatrixRuleSet['missing'],
): MatrixAnalysis['visible'] {
  const visible: MatrixAnalysis['visible'] = [];

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      if (row === missing.row && column === missing.column) {
        continue;
      }

      const model = cells[row]?.[column];

      if (!model) {
        throw new Error('Matrix cell is missing from the grid.');
      }

      visible.push({ row, column, model });
    }
  }

  return visible;
}

export function generateGfItem(inputSpec: ItemSpec): GeneratedPuzzleItem {
  if (inputSpec.generator !== 'gf.matrix' || inputSpec.domain !== 'Gf') {
    throw new Error('Gf generator received a non-Gf item spec.');
  }

  const rng = createRng(`${inputSpec.seed}:gf.matrix:${inputSpec.generatorVersion}`);
  const ruleSet = parseRuleSetFromParams(inputSpec.params) ?? createGfRuleSet(rng);
  const spec = ItemSpecSchema.parse({
    ...inputSpec,
    params: {
      ...inputSpec.params,
      rule: serializeRuleSet(ruleSet),
      optionCount: ruleSet.optionCount,
    },
  });
  const cells = buildMatrixCells(ruleSet.rules);
  const correctModel = missingCell(ruleSet);
  const distractors = buildGfDistractors(correctModel, rng);
  const shuffledModels = rng.shuffle([correctModel, ...distractors]);
  const options = shuffledModels.map((model, index) => ({
    id: `option-${index + 1}`,
    model,
    scene: renderOptionScene(model, index + 1),
  }));
  const correctOption = options.find((option) => cellEquals(option.model, correctModel));

  if (!correctOption) {
    throw new Error('Gf generator lost the correct option during shuffle.');
  }

  const payload = ClientPuzzleItemSchema.parse({
    id: spec.id,
    domain: 'Gf',
    generator: 'gf.matrix',
    instructions: 'matrix.find-missing',
    scene: renderMatrixScene(cells, ruleSet.missing),
    interaction: {
      kind: 'choice',
      options: options.map((option) => ({
        id: option.id,
        scene: option.scene,
      })),
    },
  });

  const analysis = MatrixAnalysisSchema.parse({
    visible: gridWithMissing(cells, ruleSet.missing),
    missing: ruleSet.missing,
    options: options.map((option) => ({
      id: option.id,
      model: option.model,
    })),
  });

  const steps = ruleSet.rules.map(ruleDescription);
  const complexity = complexityForRuleSet(ruleSet);
  const varyingAttributes = ruleSet.rules.filter((rule) => rule.kind === 'sequence').length;

  return GeneratedPuzzleItemSchema.parse({
    spec,
    payload,
    answerKey: {
      kind: 'choice',
      optionId: correctOption.id,
    },
    solutionTrace: {
      steps,
      ruleLabels: ruleSet.rules.map((rule) => `${rule.attribute}:${rule.kind}`),
    },
    complexity,
    expectedSeconds: 22 + varyingAttributes * 6,
    analysis,
  });
}

export const gfGenerator: PuzzleGenerator = {
  id: 'gf.matrix',
  version: GF_GENERATOR_VERSION,
  domain: 'Gf',
  generate: generateGfItem,
};
