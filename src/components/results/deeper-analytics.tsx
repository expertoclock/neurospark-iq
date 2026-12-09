'use client';

import type { AssessmentResultDto } from '@/lib/assessment/dto';
import {
  bellCurvePoints,
  normalPdf,
  pathFromPoints,
  pointsAttribute,
  radarPoints,
} from '@/lib/client/charts';
import { domainMeta, formatPercentileLabel } from '@/lib/client/format';
import { DOMAIN_CODES } from '@/lib/puzzles/core/contracts';

const IQ_MIN = 40;
const IQ_MAX = 160;
const BELL_WIDTH = 360;
const BELL_HEIGHT = 210;
const BELL_PADDING = 28;
const RADAR_SIZE = 320;
const RADAR_CENTER = RADAR_SIZE / 2;
const RADAR_RADIUS = 100;

function IqBellCurve({ result }: { result: AssessmentResultDto }) {
  const points = bellCurvePoints({
    width: BELL_WIDTH,
    height: BELL_HEIGHT,
    padding: BELL_PADDING,
    samples: 100,
  });
  const innerWidth = BELL_WIDTH - BELL_PADDING * 2;
  const baseline = BELL_HEIGHT - BELL_PADDING;
  const ciStart = Math.max(
    0,
    Math.round(((result.ciLow - IQ_MIN) / (IQ_MAX - IQ_MIN)) * (points.length - 1)),
  );
  const ciEnd = Math.min(
    points.length - 1,
    Math.round(((result.ciHigh - IQ_MIN) / (IQ_MAX - IQ_MIN)) * (points.length - 1)),
  );
  const ciPoints = points.slice(ciStart, ciEnd + 1);
  const first = ciPoints[0];
  const last = ciPoints[ciPoints.length - 1];
  const areaPath =
    first && last
      ? `${pathFromPoints(ciPoints)} L ${last.x.toFixed(2)} ${baseline} L ${first.x.toFixed(2)} ${baseline} Z`
      : '';
  const markerX = Math.min(
    BELL_WIDTH - BELL_PADDING,
    Math.max(BELL_PADDING, BELL_PADDING + (innerWidth * (result.iq - IQ_MIN)) / (IQ_MAX - IQ_MIN)),
  );
  const markerY =
    baseline - (normalPdf(result.iq) / normalPdf(100)) * (BELL_HEIGHT - BELL_PADDING * 2) * 0.9;
  const ticks = [40, 70, 100, 130, 160];

  return (
    <div>
      <svg
        viewBox={`0 0 ${BELL_WIDTH} ${BELL_HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-labelledby="iq-chart-title"
        aria-describedby="iq-chart-desc"
      >
        <title id="iq-chart-title">IQ estimate distribution</title>
        <desc id="iq-chart-desc">
          Illustrative demo-norm curve centered at 100 with a standard deviation of 15. The shaded
          band is the 95% interval from {result.ciLow} to {result.ciHigh}; the estimate is{' '}
          {result.iq}.
        </desc>
        <line
          x1={BELL_PADDING}
          x2={BELL_WIDTH - BELL_PADDING}
          y1={baseline}
          y2={baseline}
          stroke="var(--color-line)"
          strokeWidth={1.5}
        />
        {areaPath && <path d={areaPath} fill="var(--color-violet)" fillOpacity={0.18} />}
        <path
          d={pathFromPoints(points)}
          fill="none"
          stroke="var(--color-violet)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <line
          x1={markerX}
          x2={markerX}
          y1={baseline}
          y2={markerY}
          stroke="var(--color-violet-strong)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
        <circle
          cx={markerX}
          cy={markerY}
          r={4.5}
          fill="var(--color-violet-strong)"
          stroke="var(--color-paper)"
          strokeWidth={2}
        />
        {ticks.map((tick) => {
          const x = BELL_PADDING + (innerWidth * (tick - IQ_MIN)) / (IQ_MAX - IQ_MIN);

          return (
            <text
              key={tick}
              x={x}
              y={BELL_HEIGHT - 7}
              textAnchor="middle"
              fill="var(--color-muted)"
              fontSize={10}
              fontWeight={700}
            >
              {tick}
            </text>
          );
        })}
      </svg>
      <p className="text-muted mt-2 text-[0.7rem] leading-relaxed">
        Illustrative demo-norm curve, mean 100, SD 15. The shaded band is your 95% interval.
      </p>
    </div>
  );
}

function DomainRadar({ result }: { result: AssessmentResultDto }) {
  const domains = DOMAIN_CODES.map((code) => ({
    code,
    domain: result.domains[code],
    meta: domainMeta(code),
  })).filter((entry) => entry.domain);
  const values = domains.map((entry) => entry.domain?.percentile ?? 0);
  const dataPoints = radarPoints(values, RADAR_CENTER, RADAR_CENTER, RADAR_RADIUS);
  const rings = [25, 50, 75, 100].map((ring) =>
    pointsAttribute(
      radarPoints(
        values.map(() => ring),
        RADAR_CENTER,
        RADAR_CENTER,
        RADAR_RADIUS,
      ),
    ),
  );
  const axes = radarPoints(
    values.map(() => 100),
    RADAR_CENTER,
    RADAR_CENTER,
    RADAR_RADIUS,
  );
  const description = domains
    .map((entry) => `${entry.meta.label}: ${formatPercentileLabel(entry.domain?.percentile ?? 0)}`)
    .join('; ');

  return (
    <div>
      <svg
        viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
        className="h-auto w-full"
        role="img"
        aria-labelledby="radar-chart-title"
        aria-describedby="radar-chart-desc"
      >
        <title id="radar-chart-title">Five-domain percentile profile</title>
        <desc id="radar-chart-desc">{description}. Experimental indices.</desc>
        {rings.map((ring, index) => (
          <polygon
            key={`ring-${index}`}
            points={ring}
            fill="none"
            stroke="var(--color-line)"
            strokeWidth={1}
          />
        ))}
        {axes.map((point) => (
          <line
            key={`axis-${point.x.toFixed(2)}-${point.y.toFixed(2)}`}
            x1={RADAR_CENTER}
            y1={RADAR_CENTER}
            x2={point.x}
            y2={point.y}
            stroke="var(--color-line)"
            strokeWidth={1}
          />
        ))}
        <polygon
          points={pointsAttribute(dataPoints)}
          fill="var(--color-violet)"
          fillOpacity={0.2}
          stroke="var(--color-violet)"
          strokeWidth={2}
        />
        {dataPoints.map((point, index) => (
          <circle
            key={`dot-${index}`}
            cx={point.x}
            cy={point.y}
            r={4}
            fill="var(--color-violet-strong)"
            stroke="var(--color-paper)"
            strokeWidth={2}
          />
        ))}
        {axes.map((point, index) => {
          const labelX = RADAR_CENTER + (point.x - RADAR_CENTER) * 1.26;
          const labelY = RADAR_CENTER + (point.y - RADAR_CENTER) * 1.26;
          const anchor =
            labelX < RADAR_CENTER - 4 ? 'end' : labelX > RADAR_CENTER + 4 ? 'start' : 'middle';
          const entry = domains[index];

          return (
            <text
              key={`label-${entry?.code ?? index}`}
              x={labelX}
              y={labelY}
              textAnchor={anchor}
              dominantBaseline="middle"
              fill="var(--color-muted)"
              fontSize={11}
              fontWeight={800}
            >
              {entry?.code ?? ''}
            </text>
          );
        })}
      </svg>
      <p className="text-muted mt-2 text-[0.7rem] leading-relaxed">
        Percentile profile. Domain indices are experimental, not five independent IQs.
      </p>
    </div>
  );
}

export function DeeperAnalytics({ result }: { result: AssessmentResultDto }) {
  return (
    <section aria-labelledby="deeper-title" className="mt-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="deeper-title" className="font-display text-xl font-black tracking-tight">
            Deeper look
          </h2>
          <p className="text-muted mt-1 text-xs leading-relaxed">
            The estimate in context, plus the five-domain percentile profile.
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <article className="border-line bg-surface shadow-soft rounded-card border p-5">
          <h3 className="font-display text-base font-black">Where the estimate sits</h3>
          <div className="mt-2">
            <IqBellCurve result={result} />
          </div>
        </article>
        <article className="border-line bg-surface shadow-soft rounded-card border p-5">
          <h3 className="font-display text-base font-black">Domain profile</h3>
          <div className="mt-2">
            <DomainRadar result={result} />
          </div>
        </article>
      </div>
    </section>
  );
}
