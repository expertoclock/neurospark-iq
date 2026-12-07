'use client';

import { useObject } from '@ai-sdk/react';
import { Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { AiReportSchema, type AiReport } from '@/lib/ai/schema';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';

function sourceLabel(source: AiReport['source']): string {
  return source === 'llm' ? 'Local AI' : 'Offline summary';
}

export function ReportCard({ attemptId }: { attemptId: string }) {
  const { object, submit, isLoading, error } = useObject({
    api: `/api/attempts/${encodeURIComponent(attemptId)}/report`,
    schema: AiReportSchema,
    credentials: 'same-origin',
  });
  const fallbackSent = useRef(false);

  useEffect(() => {
    if (error && !fallbackSent.current) {
      fallbackSent.current = true;
      submit({ fallback: true });
    }
  }, [error, submit]);

  const request = () => {
    fallbackSent.current = false;
    submit({});
  };

  const requestFallback = () => {
    fallbackSent.current = true;
    submit({ fallback: true });
  };

  const report = object as Partial<AiReport> | undefined;

  return (
    <section
      aria-labelledby="coach-title"
      className="border-line bg-surface shadow-soft rounded-card mt-4 border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="bg-violet/10 text-violet flex size-10 shrink-0 items-center justify-center rounded-2xl">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="coach-title" className="font-display text-xl font-black tracking-tight">
              Coach note
            </h2>
            <p className="text-muted mt-0.5 text-xs leading-relaxed">
              A short reflection from the optional local model. The offline summary always works.
            </p>
          </div>
        </div>
        {report?.source && (
          <span
            className={cn(
              'rounded-full border px-2.5 py-1 text-[0.6rem] font-black tracking-[0.08em] uppercase',
              report.source === 'llm'
                ? 'border-violet/40 bg-violet/10 text-violet'
                : 'border-line bg-paper text-muted',
            )}
          >
            {sourceLabel(report.source)}
          </span>
        )}
      </div>

      {!report && !isLoading && (
        <div className="mt-4">
          <p className="text-muted text-sm leading-relaxed">
            Generate a concise, non-clinical reflection on your estimate, strongest index, and one
            next step.
          </p>
          <Button className="mt-3" onClick={request} size="lg">
            <Sparkles className="size-4" aria-hidden="true" />
            Get coach note
          </Button>
        </div>
      )}

      {isLoading && (
        <div className="text-muted mt-4 flex items-center gap-3 text-sm" aria-live="polite">
          <Loader2 className="text-violet size-5 animate-spin" aria-hidden="true" />
          <span>{report?.headline ? 'Writing the note…' : 'Reading your scores…'}</span>
        </div>
      )}

      {(report?.headline || report?.summary) && (
        <div className="mt-4" aria-live="polite">
          {report.headline && (
            <h3 className="font-display text-2xl font-black tracking-tight">{report.headline}</h3>
          )}
          {report.summary && (
            <p className="text-ink mt-2 text-sm leading-relaxed">{report.summary}</p>
          )}
          {report.strengths && report.strengths.length > 0 && (
            <ul className="text-muted mt-3 list-inside list-disc space-y-1 text-xs leading-relaxed">
              {report.strengths.map((strength, index) => (
                <li key={`${strength}-${index}`}>{strength}</li>
              ))}
            </ul>
          )}
          {(report.focus || report.practice) && (
            <div className="border-line mt-3 grid gap-2 border-t pt-3 sm:grid-cols-2">
              {report.focus && (
                <div>
                  <p className="text-[0.65rem] font-black tracking-[0.12em] uppercase">Watch</p>
                  <p className="text-muted mt-1 text-xs leading-relaxed">{report.focus}</p>
                </div>
              )}
              {report.practice && (
                <div>
                  <p className="text-[0.65rem] font-black tracking-[0.12em] uppercase">Try next</p>
                  <p className="text-muted mt-1 text-xs leading-relaxed">{report.practice}</p>
                </div>
              )}
            </div>
          )}
          {report.disclaimer && (
            <p className="text-muted mt-3 text-[0.65rem] leading-relaxed">{report.disclaimer}</p>
          )}
        </div>
      )}

      {error && !isLoading && (
        <div className="border-coral/40 bg-coral/10 mt-4 rounded-2xl border p-3" role="alert">
          <p className="text-sm font-semibold">
            The local coach did not answer. The offline summary is still available.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={requestFallback}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Offline summary
            </Button>
            <Button size="sm" variant="ghost" onClick={request}>
              Try the coach again
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
