export type ChartPoint = {
  readonly x: number;
  readonly y: number;
};

export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function normalPdf(value: number, mean = 100, sd = 15): number {
  const z = (value - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

export function bellCurvePoints(options: {
  min?: number;
  max?: number;
  mean?: number;
  sd?: number;
  width: number;
  height: number;
  padding: number;
  samples?: number;
}): readonly ChartPoint[] {
  const min = options.min ?? 40;
  const max = options.max ?? 160;
  const mean = options.mean ?? 100;
  const sd = options.sd ?? 15;
  const samples = options.samples ?? 80;
  const peak = normalPdf(mean, mean, sd);
  const innerWidth = options.width - options.padding * 2;
  const innerHeight = options.height - options.padding * 2;
  const points: ChartPoint[] = [];

  for (let index = 0; index <= samples; index += 1) {
    const value = min + ((max - min) * index) / samples;
    const x = options.padding + (innerWidth * index) / samples;
    const y =
      options.padding + innerHeight - (normalPdf(value, mean, sd) / peak) * innerHeight * 0.9;
    points.push({ x, y });
  }

  return points;
}

export function radarPoints(
  values: readonly number[],
  centerX: number,
  centerY: number,
  radius: number,
): readonly ChartPoint[] {
  return values.map((value, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / values.length;
    const distance = (clampPercent(value) / 100) * radius;

    return {
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
    };
  });
}

export function pointsAttribute(points: readonly ChartPoint[]): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}

export function pathFromPoints(points: readonly ChartPoint[]): string {
  if (points.length === 0) {
    return '';
  }

  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
}
