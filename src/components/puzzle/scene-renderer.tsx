'use client';

import { useId, type ReactNode } from 'react';

import type { ColorToken, Fill, Scene, SceneNode, Stroke } from '@/lib/puzzles/core/scene';
import { cn } from '@/lib/utils';

const COLOR_VAR: Record<ColorToken, string> = {
  ink: 'var(--color-ink)',
  paper: 'var(--color-paper)',
  muted: 'var(--color-muted)',
  violet: 'var(--color-violet)',
  cyan: 'var(--color-cyan)',
  coral: 'var(--color-coral)',
  amber: 'var(--color-amber)',
  lime: 'var(--color-lime)',
};

type Paint = {
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  strokeLinecap?: 'round';
  strokeLinejoin?: 'round';
};

function patternId(prefix: string, fill: Fill): string {
  return `${prefix}-${fill.color}-${fill.pattern}`;
}

function paintFor(fill: Fill | undefined, stroke: Stroke | undefined, prefix: string): Paint {
  const paint: Paint = {};

  if (fill) {
    if (fill.pattern === 'outline') {
      paint.fill = 'none';
    } else if (fill.pattern === 'solid') {
      paint.fill = COLOR_VAR[fill.color];
    } else {
      paint.fill = `url(#${patternId(prefix, fill)})`;
    }

    if (fill.opacity !== undefined) {
      paint.fillOpacity = fill.opacity;
    }
  }

  const effectiveStroke =
    stroke ?? (fill?.pattern === 'outline' ? { color: fill.color, width: 1.3 } : undefined);

  if (effectiveStroke) {
    paint.stroke = COLOR_VAR[effectiveStroke.color];
    paint.strokeWidth = effectiveStroke.width;
    paint.strokeLinecap = 'round';
    paint.strokeLinejoin = 'round';

    if (effectiveStroke.dash && effectiveStroke.dash.length > 0) {
      paint.strokeDasharray = effectiveStroke.dash.join(' ');
    }
  }

  return paint;
}

function transformFor(node: SceneNode): string | undefined {
  const transform = node.transform;

  if (!transform) {
    return undefined;
  }

  const parts: string[] = [];

  if (transform.translateX !== undefined || transform.translateY !== undefined) {
    parts.push(`translate(${transform.translateX ?? 0} ${transform.translateY ?? 0})`);
  }

  if (transform.rotation !== undefined && transform.rotation !== 0) {
    parts.push(`rotate(${transform.rotation})`);
  }

  if (transform.scaleX !== undefined || transform.scaleY !== undefined) {
    parts.push(`scale(${transform.scaleX ?? 1} ${transform.scaleY ?? 1})`);
  }

  return parts.length > 0 ? parts.join(' ') : undefined;
}

function PatternDefs({ fills, prefix }: { fills: readonly Fill[]; prefix: string }) {
  return (
    <defs>
      {fills.map((fill) => {
        const id = patternId(prefix, fill);
        const color = COLOR_VAR[fill.color];

        return (
          <pattern key={id} id={id} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill={color} opacity="0.08" />
            {fill.pattern === 'hatch' && (
              <path
                d="M-1 1 1 -1 M0 4 4 0 M3 5 5 3"
                fill="none"
                stroke={color}
                strokeWidth="0.55"
                strokeLinecap="round"
              />
            )}
            {fill.pattern === 'dots' && (
              <>
                <circle cx="1" cy="1" r="0.62" fill={color} />
                <circle cx="3" cy="3" r="0.62" fill={color} />
              </>
            )}
            {fill.pattern === 'cross' && (
              <path
                d="M0 0 4 4 M4 0 0 4"
                fill="none"
                stroke={color}
                strokeWidth="0.5"
                strokeLinecap="round"
              />
            )}
          </pattern>
        );
      })}
    </defs>
  );
}

function collectFills(nodes: readonly SceneNode[], fills: Map<string, Fill>): void {
  for (const node of nodes) {
    if (node.type === 'group') {
      collectFills(node.nodes, fills);
      continue;
    }

    if (
      'fill' in node &&
      node.fill &&
      node.fill.pattern !== 'solid' &&
      node.fill.pattern !== 'outline'
    ) {
      fills.set(`${node.fill.color}:${node.fill.pattern}`, node.fill);
    }
  }
}

function renderNode(node: SceneNode, key: string, prefix: string): ReactNode {
  const fill = 'fill' in node ? node.fill : undefined;
  const strokeValue = 'stroke' in node ? node.stroke : undefined;
  const paint = paintFor(fill, strokeValue, prefix);
  const transform = transformFor(node);
  const common = {
    ...(transform ? { transform } : {}),
    ...(node.opacity !== undefined ? { opacity: node.opacity } : {}),
  };

  switch (node.type) {
    case 'group':
      return (
        <g key={key} {...common}>
          {node.nodes.map((child, index) => renderNode(child, `${key}-${index}`, prefix))}
        </g>
      );
    case 'rect':
      return (
        <rect
          key={key}
          {...common}
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rx={node.rx}
          {...paint}
        />
      );
    case 'circle':
      return <circle key={key} {...common} cx={node.cx} cy={node.cy} r={node.r} {...paint} />;
    case 'polygon':
      return (
        <polygon
          key={key}
          {...common}
          points={node.points.map((point) => `${point.x},${point.y}`).join(' ')}
          {...paint}
        />
      );
    case 'line':
      return (
        <line
          key={key}
          {...common}
          x1={node.x1}
          y1={node.y1}
          x2={node.x2}
          y2={node.y2}
          {...paint}
        />
      );
  }
}

export function SceneRenderer({
  scene,
  className,
  zoom = 1,
  crop,
}: {
  scene: Scene;
  className?: string;
  zoom?: number;
  crop?: { x: number; y: number; width: number; height: number };
}) {
  const rawId = useId();
  const prefix = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeZoom = Math.max(1, zoom);
  const viewWidth = scene.viewBox.width / safeZoom;
  const viewHeight = scene.viewBox.height / safeZoom;
  const viewX = (scene.viewBox.width - viewWidth) / 2;
  const viewY = (scene.viewBox.height - viewHeight) / 2;
  const viewBox = crop ?? { x: viewX, y: viewY, width: viewWidth, height: viewHeight };
  const fills = new Map<string, Fill>();
  collectFills(scene.nodes, fills);

  if (
    scene.background &&
    scene.background.pattern !== 'solid' &&
    scene.background.pattern !== 'outline'
  ) {
    fills.set(`${scene.background.color}:${scene.background.pattern}`, scene.background);
  }

  const patternFills = [...fills.values()];
  const backgroundPaint = scene.background
    ? paintFor(scene.background, undefined, prefix)
    : undefined;

  return (
    <svg
      viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
      role="img"
      className={cn('block h-full w-full', className)}
      preserveAspectRatio="xMidYMid meet"
    >
      <title>{scene.description}</title>
      <desc>{scene.description}</desc>
      <PatternDefs fills={patternFills} prefix={prefix} />
      {backgroundPaint && (
        <rect
          x="0"
          y="0"
          width={scene.viewBox.width}
          height={scene.viewBox.height}
          {...backgroundPaint}
        />
      )}
      {scene.nodes.map((node, index) => renderNode(node, node.id ?? `node-${index}`, prefix))}
    </svg>
  );
}
