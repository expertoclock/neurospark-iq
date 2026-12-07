import { performance } from 'node:perf_hooks';

import type { GeneratorId, ItemSpec } from '../src/lib/puzzles/core/contracts';
import { getPuzzleBank, puzzleGenerator } from '../src/lib/puzzles/registry';

const requestedIterations = Number(process.env.PUZZLE_BENCH_ITERATIONS ?? '3');
const iterations =
  Number.isInteger(requestedIterations) && requestedIterations > 0 ? requestedIterations : 3;

type GeneratorSamples = {
  readonly generator: GeneratorId;
  readonly samples: number[];
};

function toSpec(entry: {
  id: string;
  domain: ItemSpec['domain'];
  generator: ItemSpec['generator'];
  generatorVersion: number;
  seed: string;
  params: ItemSpec['params'];
}): ItemSpec {
  return {
    id: entry.id,
    domain: entry.domain,
    generator: entry.generator,
    generatorVersion: entry.generatorVersion,
    seed: entry.seed,
    params: entry.params,
  };
}
function percentile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) {
    return 0;
  }

  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));

  return sorted[index] ?? 0;
}

const bank = getPuzzleBank();
const samples = new Map<GeneratorId, number[]>();

for (const entry of bank) {
  if (!samples.has(entry.generator)) {
    samples.set(entry.generator, []);
  }
}

// Warm up each generator before recording; the first item pays module/JIT cost.
for (const entry of bank.slice(0, Math.min(200, bank.length))) {
  puzzleGenerator(entry.generator).generate(toSpec(entry));
}

for (let round = 0; round < iterations; round += 1) {
  for (const entry of bank) {
    const generator = puzzleGenerator(entry.generator);
    const startedAt = performance.now();
    generator.generate(toSpec(entry));
    const elapsed = performance.now() - startedAt;
    samples.get(entry.generator)?.push(elapsed);
  }
}

const rows = [...samples.entries()]
  .map(([generator, values]): GeneratorSamples => ({ generator, samples: values }))
  .sort((left, right) => left.generator.localeCompare(right.generator))
  .map(({ generator, samples: values }) => {
    const sorted = [...values].sort((left, right) => left - right);

    return {
      generator,
      items: sorted.length,
      p50: `${percentile(sorted, 0.5).toFixed(2)} ms`,
      p95: `${percentile(sorted, 0.95).toFixed(2)} ms`,
      p99: `${percentile(sorted, 0.99).toFixed(2)} ms`,
      max: `${(sorted.at(-1) ?? 0).toFixed(2)} ms`,
    };
  });

process.stdout.write(
  `Puzzle generation benchmark: ${iterations} round(s) over ${bank.length} bank items.\n`,
);
process.stdout.write('generator\titems\tp50\tp95\tp99\tmax\n');

for (const row of rows) {
  process.stdout.write(
    [row.generator, row.items, row.p50, row.p95, row.p99, row.max].join('\t') + '\n',
  );
}
