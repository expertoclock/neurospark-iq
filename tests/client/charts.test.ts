import { describe, expect, it } from 'vitest';

import {
  bellCurvePoints,
  clampPercent,
  normalPdf,
  pathFromPoints,
  pointsAttribute,
  radarPoints,
} from '@/lib/client/charts';

describe('result chart geometry', () => {
  it('builds a symmetric normal curve with the peak at the mean', () => {
    const peak = normalPdf(100);
    const left = normalPdf(85);
    const right = normalPdf(115);

    expect(peak).toBeGreaterThan(left);
    expect(peak).toBeGreaterThan(right);
    expect(left).toBeCloseTo(right, 10);
    expect(normalPdf(100, 100, 15)).toBeGreaterThan(0);
  });

  it('keeps bell-curve points inside the chart bounds', () => {
    const points = bellCurvePoints({ width: 360, height: 210, padding: 28, samples: 80 });

    expect(points).toHaveLength(81);
    expect(points[0]).toMatchObject({ x: 28 });
    expect(points[80]?.x).toBe(332);
    expect(points.every((point) => point.y >= 28 && point.y <= 182)).toBe(true);
    expect(pathFromPoints(points)).toMatch(/^M 28\.00/);
    expect(pointsAttribute(points)).toContain('332.00,');
  });

  it('places the first radar point at the top and clamps percentile values', () => {
    const points = radarPoints([100, 0, 150, -20, 50], 160, 160, 100);

    expect(points).toHaveLength(5);
    expect(points[0]?.x).toBeCloseTo(160, 6);
    expect(points[0]?.y).toBeCloseTo(60, 6);
    expect(points[2]?.x).toBeLessThanOrEqual(260);
    expect(points[3]?.x).toBe(160);
    expect(points[3]?.y).toBe(160);
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent(-20)).toBe(0);
  });
});
