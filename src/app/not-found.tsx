import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <Logo className="size-16" />
      <p className="text-violet mt-8 font-mono text-xs font-bold tracking-[0.18em] uppercase">
        404 · Missing tile
      </p>
      <h1 className="font-display mt-3 text-4xl font-black tracking-tight text-balance">
        This puzzle piece isn’t here.
      </h1>
      <p className="text-muted mt-4 max-w-sm text-sm leading-relaxed">
        The page may have moved, or the link may be incomplete.
      </p>
      <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back home
      </Link>
    </main>
  );
}
