'use client';

import { RotateCcw } from 'lucide-react';
import { useEffect } from 'react';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <Logo className="size-16" />
      <p className="text-coral mt-8 font-mono text-xs font-bold tracking-[0.18em] uppercase">
        Something slipped
      </p>
      <h1 className="font-display mt-3 text-4xl font-black tracking-tight text-balance">
        We couldn’t finish that puzzle.
      </h1>
      <p className="text-muted mt-4 max-w-sm text-sm leading-relaxed">
        Your progress is safe. Try the last step again.
      </p>
      <Button variant="secondary" size="lg" onClick={reset}>
        <RotateCcw className="size-4" aria-hidden="true" />
        Try again
      </Button>
    </main>
  );
}
