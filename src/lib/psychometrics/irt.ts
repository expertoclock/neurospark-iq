/**
 * Unidimensional two-parameter logistic (2PL) item response theory.
 *
 * P(θ) = 1 / (1 + exp(-a(θ - b)))
 *
 * Ability is estimated by expected a posteriori (EAP) on a fixed quadrature
 * grid with a normal prior. Everything here is pure and deterministic.
 */

export type IrtItemParameters = {
  readonly a: number;
  readonly b: number;
};

export type IrtResponse = IrtItemParameters & {
  readonly correct: boolean;
};

export type QuadratureOptions = {
  min?: number;
  max?: number;
  step?: number;
  priorMean?: number;
  priorSd?: number;
};

export type AbilityEstimate = {
  /** EAP ability estimate, unrounded. */
  theta: number;
  /** Posterior standard deviation, unrounded. */
  se: number;
  /** Lower bound of the 95% interval, unrounded. */
  ciLow: number;
  /** Upper bound of the 95% interval, unrounded. */
  ciHigh: number;
};

export const QUADRATURE_MIN = -4;
export const QUADRATURE_MAX = 4;
export const QUADRATURE_STEP = 0.1;
export const DEFAULT_PRIOR_MEAN = 0;
export const DEFAULT_PRIOR_SD = 1;
export const Z_95 = 1.959963984540054;

const MAX_DISCRIMINATION = 5;
const MAX_DIFFICULTY = 6;

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be finite.`);
  }
}

function assertItemParameters(item: IrtItemParameters): void {
  assertFinite(item.a, 'Item discrimination');
  assertFinite(item.b, 'Item difficulty');

  if (item.a <= 0 || item.a > MAX_DISCRIMINATION) {
    throw new Error(`Item discrimination must be in (0, ${MAX_DISCRIMINATION}].`);
  }

  if (item.b < -MAX_DIFFICULTY || item.b > MAX_DIFFICULTY) {
    throw new Error(`Item difficulty must be in [-${MAX_DIFFICULTY}, ${MAX_DIFFICULTY}].`);
  }
}

function softplus(value: number): number {
  return Math.max(value, 0) + Math.log1p(Math.exp(-Math.abs(value)));
}

/** Probability of a correct response under the 2PL model. */
export function itemProbability(theta: number, item: IrtItemParameters): number {
  assertFinite(theta, 'Ability');
  assertItemParameters(item);

  const z = item.a * (theta - item.b);

  if (z >= 0) {
    return 1 / (1 + Math.exp(-z));
  }

  const expZ = Math.exp(z);
  return expZ / (1 + expZ);
}

/** Fisher information at a given ability. */
export function itemInformation(theta: number, item: IrtItemParameters): number {
  const probability = itemProbability(theta, item);
  return item.a * item.a * probability * (1 - probability);
}

function quadraturePoints(options: QuadratureOptions): number[] {
  const min = options.min ?? QUADRATURE_MIN;
  const max = options.max ?? QUADRATURE_MAX;
  const step = options.step ?? QUADRATURE_STEP;

  assertFinite(min, 'Quadrature minimum');
  assertFinite(max, 'Quadrature maximum');
  assertFinite(step, 'Quadrature step');

  if (step <= 0) {
    throw new Error('Quadrature step must be positive.');
  }

  if (max <= min) {
    throw new Error('Quadrature maximum must be greater than the minimum.');
  }

  const count = Math.round((max - min) / step) + 1;
  const points = Array.from({ length: count }, (_, index) => min + index * step);
  const last = points[points.length - 1];

  if (last === undefined || Math.abs(last - max) > 1e-9) {
    throw new Error('Quadrature range must be evenly divisible by the step.');
  }

  return points.map((point) => Math.round(point * 1e10) / 1e10);
}

/**
 * EAP ability estimate on a fixed grid. With no responses the posterior is the
 * prior, so the result is the prior mean and standard deviation.
 */
export function estimateAbility(
  responses: readonly IrtResponse[],
  options: QuadratureOptions = {},
): AbilityEstimate {
  const points = quadraturePoints(options);
  const priorMean = options.priorMean ?? DEFAULT_PRIOR_MEAN;
  const priorSd = options.priorSd ?? DEFAULT_PRIOR_SD;

  assertFinite(priorMean, 'Prior mean');
  assertFinite(priorSd, 'Prior standard deviation');

  if (priorSd <= 0) {
    throw new Error('Prior standard deviation must be positive.');
  }

  const logPosterior = points.map((theta) => {
    let logPost = -0.5 * ((theta - priorMean) / priorSd) ** 2;

    for (const response of responses) {
      assertItemParameters(response);
      const z = response.a * (theta - response.b);
      logPost += response.correct ? -softplus(-z) : -softplus(z);
    }

    return logPost;
  });

  const maximum = Math.max(...logPosterior);
  const weights = logPosterior.map((value) => Math.exp(value - maximum));
  const total = weights.reduce((sum, weight) => sum + weight, 0);

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error('Unable to normalize the posterior distribution.');
  }

  let theta = 0;

  points.forEach((point, index) => {
    const weight = weights[index];

    if (weight === undefined) {
      throw new Error('Posterior weight is missing.');
    }

    theta += point * weight;
  });

  theta /= total;

  let variance = 0;

  points.forEach((point, index) => {
    const weight = weights[index];

    if (weight === undefined) {
      throw new Error('Posterior weight is missing.');
    }

    variance += (point - theta) ** 2 * weight;
  });

  variance = Math.max(0, variance / total);

  const se = Math.sqrt(variance);

  return {
    theta,
    se,
    ciLow: Math.max(QUADRATURE_MIN, theta - Z_95 * se),
    ciHigh: Math.min(QUADRATURE_MAX, theta + Z_95 * se),
  };
}

/**
 * Widen a confidence interval without moving the ability estimate. Used when
 * validity flags reduce confidence; θ itself is never changed.
 */
export function widenAbilityEstimate(
  estimate: AbilityEstimate,
  multiplier: number,
): AbilityEstimate {
  assertFinite(multiplier, 'Confidence multiplier');

  if (multiplier < 1) {
    throw new Error('Confidence multiplier must be at least 1.');
  }

  if (multiplier === 1) {
    return estimate;
  }

  const se = estimate.se * multiplier;

  return {
    theta: estimate.theta,
    se,
    ciLow: Math.max(QUADRATURE_MIN, estimate.theta - Z_95 * se),
    ciHigh: Math.min(QUADRATURE_MAX, estimate.theta + Z_95 * se),
  };
}
