'use client';

import { useEffect, useRef, useState } from 'react';

import { formatSeconds } from '@/lib/client/format';
import { cn } from '@/lib/utils';

export function SpeedTimer({
  servedAt,
  timeLimitMs,
  onExpire,
}: {
  servedAt: number;
  timeLimitMs: number;
  onExpire: () => void;
}) {
  const [remainingMs, setRemainingMs] = useState(timeLimitMs);
  const expireRef = useRef(onExpire);
  const expiredRef = useRef(false);

  useEffect(() => {
    expireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredRef.current = false;

    const tick = () => {
      const next = Math.max(0, timeLimitMs - (Date.now() - servedAt));
      setRemainingMs(next);

      if (next <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        expireRef.current();
      }
    };

    tick();
    const timer = window.setInterval(tick, 200);

    return () => window.clearInterval(timer);
  }, [servedAt, timeLimitMs]);

  const ratio = Math.max(0, Math.min(1, remainingMs / timeLimitMs));
  const tone = ratio > 0.5 ? 'bg-violet' : ratio > 0.25 ? 'bg-amber' : 'bg-coral';

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="text-muted mb-1.5 flex items-center justify-between text-xs font-bold tracking-[0.12em] uppercase">
        <span>Time left</span>
        <span
          role="timer"
          aria-label={`${formatSeconds(remainingMs)} remaining`}
          className="text-sm font-black normal-case tabular-nums"
        >
          {formatSeconds(remainingMs)}
        </span>
      </div>
      <div className="bg-line/70 h-2 overflow-hidden rounded-full" aria-hidden="true">
        <div
          className={cn(
            'h-full rounded-full transition-[width,background-color] duration-200',
            tone,
          )}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}
