import { ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center px-5 py-16 text-center">
      <Logo className="size-16" />
      <div className="border-line bg-surface text-muted shadow-soft mt-8 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold tracking-[0.14em] uppercase">
        <Sparkles className="text-violet size-4" aria-hidden="true" />
        Phase 4 wiring
      </div>
      <h1 className="font-display mt-6 text-4xl font-black tracking-tight text-balance">
        Your two-tap start lands here.
      </h1>
      <p className="text-muted mt-4 max-w-md text-sm leading-relaxed">
        The avatar and age-group cards, mode picker, and calm-mode defaults are part of the game
        experience build. The foundation is ready for them.
      </p>
      <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back home
      </Link>
    </main>
  );
}
