import { buildBank, type BankEntry } from '@/lib/puzzles/core/bank';
import {
  GENERATOR_DOMAINS,
  type GeneratorId,
  type PuzzleGenerator,
  type PuzzleSolver,
} from '@/lib/puzzles/core/contracts';
import { buildGfBank, gfGenerator, gfSolver } from '@/lib/puzzles/gf';
import { buildGqBank, gqGenerator, gqSolver } from '@/lib/puzzles/gq';
import { buildGsBank, gsGenerator, gsSolver } from '@/lib/puzzles/gs';
import { buildGvBank, gvMirrorGenerator, gvRotationGenerator, gvSolver } from '@/lib/puzzles/gv';
import { buildCubeNetBank, gvCubeNetGenerator, gvCubeNetSolver } from '@/lib/puzzles/gv/cube-net';
import { buildGwmBank, gwmNbackGenerator, gwmSpanGenerator, gwmSolver } from '@/lib/puzzles/gwm';

export const PUZZLE_GENERATORS = {
  'gf.matrix': gfGenerator,
  'gv.rotation': gvRotationGenerator,
  'gv.mirror': gvMirrorGenerator,
  'gv.cube-net': gvCubeNetGenerator,
  'gq.sequence': gqGenerator,
  'gwm.span': gwmSpanGenerator,
  'gwm.nback': gwmNbackGenerator,
  'gs.match': gsGenerator,
} as const satisfies Record<GeneratorId, PuzzleGenerator>;

export const PUZZLE_SOLVERS = {
  'gf.matrix': gfSolver,
  'gv.rotation': gvSolver,
  'gv.mirror': gvSolver,
  'gv.cube-net': gvCubeNetSolver,
  'gq.sequence': gqSolver,
  'gwm.span': gwmSolver,
  'gwm.nback': gwmSolver,
  'gs.match': gsSolver,
} as const satisfies Record<GeneratorId, PuzzleSolver>;

export function puzzleGenerator(id: GeneratorId): PuzzleGenerator {
  return PUZZLE_GENERATORS[id];
}

export function puzzleSolver(id: GeneratorId): PuzzleSolver {
  return PUZZLE_SOLVERS[id];
}

let cachedBank: readonly BankEntry[] | undefined;

/**
 * The full in-memory item bank. Building all domains is intentionally lazy and
 * then cached for the lifetime of the single app process.
 */
export function getPuzzleBank(): readonly BankEntry[] {
  if (!cachedBank) {
    const entries = [
      ...buildGfBank(),
      ...buildGvBank(),
      ...buildCubeNetBank(),
      ...buildGqBank(),
      ...buildGwmBank(),
      ...buildGsBank(),
    ];
    const ids = new Set(entries.map((entry) => entry.id));

    if (ids.size !== entries.length) {
      throw new Error('Puzzle bank contains duplicate item ids.');
    }

    for (const entry of entries) {
      if (entry.domain !== GENERATOR_DOMAINS[entry.generator]) {
        throw new Error(`Puzzle bank item ${entry.id} has a mismatched domain.`);
      }
    }

    cachedBank = buildBank(entries);
  }

  return cachedBank;
}

export function resetPuzzleBankForTests(): void {
  cachedBank = undefined;
}
