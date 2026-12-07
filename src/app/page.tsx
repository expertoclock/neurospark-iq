import { ArrowRight, Blocks, Brain, Gauge, ShieldCheck, Sparkles, Timer } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { buttonVariants } from '@/components/ui/button';
import { DOMAINS, SITE, TEST_MODES } from '@/lib/constants';
import { cn } from '@/lib/utils';

const matrixCells = [
  { shape: 'triangle', fill: 'violet', rotation: 0 },
  { shape: 'triangle', fill: 'cyan', rotation: 90 },
  { shape: 'triangle', fill: 'coral', rotation: 180 },
  { shape: 'square', fill: 'cyan', rotation: 0 },
  { shape: 'square', fill: 'coral', rotation: 90 },
  { shape: 'square', fill: 'violet', rotation: 180 },
  { shape: 'circle', fill: 'coral', rotation: 0 },
  { shape: 'circle', fill: 'violet', rotation: 90 },
  { shape: 'missing', fill: 'none', rotation: 0 },
] as const;

const accentBackgrounds = {
  violet: 'bg-violet',
  cyan: 'bg-cyan',
  coral: 'bg-coral',
  amber: 'bg-amber',
  lime: 'bg-lime',
} as const;

const accentFills = {
  violet: 'fill-violet',
  cyan: 'fill-cyan',
  coral: 'fill-coral',
  amber: 'fill-amber',
  lime: 'fill-lime',
} as const;

function MatrixMark({ shape, fill, rotation }: (typeof matrixCells)[number]) {
  if (shape === 'missing') {
    return (
      <div className="border-violet/50 bg-violet/5 flex size-full items-center justify-center rounded-[1.15rem] border-2 border-dashed">
        <Sparkles className="text-violet size-7" aria-hidden="true" />
      </div>
    );
  }

  const fillClass = accentFills[fill];

  return (
    <div className="border-line/80 bg-paper/70 flex size-full items-center justify-center rounded-[1.15rem] border">
      <svg
        viewBox="0 0 48 48"
        className="size-9"
        aria-hidden="true"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        {shape === 'triangle' && <path d="M24 6 43 40H5L24 6Z" className={fillClass} />}
        {shape === 'square' && (
          <rect x="7" y="7" width="34" height="34" rx="5" className={fillClass} />
        )}
        {shape === 'circle' && <circle cx="24" cy="24" r="18" className={fillClass} />}
      </svg>
    </div>
  );
}

function HeroMatrix() {
  return (
    <div className="relative" aria-hidden="true">
      <div className="bg-violet/10 absolute -inset-6 -z-10 rounded-[3rem] blur-2xl" />
      <div className="border-line/80 bg-surface/90 shadow-lift rotate-1 rounded-[2.4rem] border p-4 backdrop-blur sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="bg-coral size-2.5 rounded-full" />
            <span className="bg-amber size-2.5 rounded-full" />
            <span className="bg-lime size-2.5 rounded-full" />
          </div>
          <span className="border-line bg-paper text-muted rounded-full border px-3 py-1 text-[0.65rem] font-bold tracking-[0.16em] uppercase">
            Matrix 07
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {matrixCells.map((cell, index) => (
            <div key={`${cell.shape}-${index}`} className="aspect-square">
              <MatrixMark {...cell} />
            </div>
          ))}
        </div>
        <div className="border-line/80 bg-paper/80 mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Brain className="text-violet size-4" aria-hidden="true" />
            <span>Find the missing rule</span>
          </div>
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="bg-violet h-2 w-6 rounded-full" />
            <span className="bg-line h-2 w-2 rounded-full" />
            <span className="bg-line h-2 w-2 rounded-full" />
          </div>
        </div>
      </div>
      <div className="border-line bg-surface shadow-soft absolute -bottom-10 left-5 rotate-[-4deg] rounded-2xl border px-4 py-3 sm:-bottom-8 sm:left-8">
        <p className="text-muted text-[0.65rem] font-bold tracking-[0.16em] uppercase">Adaptive</p>
        <p className="text-sm font-bold">Difficulty follows you</p>
      </div>
      <div className="border-line bg-surface shadow-soft absolute -top-5 -right-2 rotate-3 rounded-2xl border px-4 py-3 sm:-right-5">
        <p className="text-muted text-[0.65rem] font-bold tracking-[0.16em] uppercase">Calm mode</p>
        <p className="text-sm font-bold">No clock pressure</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-dvh">
      <header className="safe-top mx-auto flex w-full max-w-6xl items-center justify-between px-5 pb-4 sm:px-8">
        <Link href="/" className="flex items-center gap-3 rounded-2xl" aria-label={SITE.name}>
          <Logo className="size-11" />
          <span className="font-display text-xl font-bold tracking-tight">{SITE.name}</span>
        </Link>
        <nav className="text-muted hidden items-center gap-6 text-sm font-semibold sm:flex">
          <a className="hover:text-ink transition-colors" href="#how-it-works">
            How it works
          </a>
          <Link className="hover:text-ink transition-colors" href="/leaderboard">
            Leaderboard
          </Link>
          <a className="hover:text-ink transition-colors" href="#science">
            Science
          </a>
        </nav>
        <Link
          href="/onboarding"
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'sm' }),
            'hidden sm:inline-flex',
          )}
        >
          Start assessment
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8">
        <section className="grid items-center gap-14 pt-10 pb-20 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pt-24 lg:pb-28">
          <div className="max-w-2xl">
            <div className="border-line bg-surface text-muted shadow-soft mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold tracking-[0.12em] uppercase">
              <Sparkles className="text-violet size-3.5" aria-hidden="true" />
              Visual cognitive assessment
            </div>
            <h1 className="font-display text-5xl leading-[0.95] font-black tracking-[-0.04em] text-balance sm:text-6xl lg:text-7xl">
              Think in
              <span className="text-violet relative mx-2 inline-block">
                pictures
                <svg
                  className="absolute -bottom-2 left-0 w-full"
                  viewBox="0 0 200 12"
                  aria-hidden="true"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 9c50-7 100-8 196-3"
                    fill="none"
                    stroke="var(--color-amber)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              not paragraphs.
            </h1>
            <p className="text-muted mt-7 max-w-xl text-lg leading-relaxed text-pretty sm:text-xl">
              Five visual domains. Adaptive difficulty. A calm, game-like assessment that meets you
              where you are.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/onboarding" className={buttonVariants({ size: 'xl' })}>
                Start in 2 taps
                <ArrowRight className="size-5" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className={buttonVariants({ variant: 'secondary', size: 'xl' })}
              >
                See how it works
              </a>
            </div>
            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-3 text-center sm:gap-4">
              {[
                ['5', 'visual domains'],
                ['3', 'test lengths'],
                ['100%', 'visual-first'],
              ].map(([value, label]) => (
                <div key={label} className="border-line bg-surface/70 rounded-2xl border px-2 py-3">
                  <dt className="font-display text-2xl font-black">{value}</dt>
                  <dd className="text-muted mt-1 text-[0.65rem] font-bold tracking-[0.12em] uppercase">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <HeroMatrix />
        </section>

        <section id="how-it-works" className="border-line scroll-mt-8 border-t pt-16 pb-20">
          <div className="max-w-2xl">
            <p className="text-violet text-xs font-bold tracking-[0.18em] uppercase">
              How it works
            </p>
            <h2 className="font-display mt-3 text-3xl font-black tracking-tight text-balance sm:text-4xl">
              No essays. No trick questions. Just shapes that reveal how you reason.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Gauge,
                title: 'It adapts',
                body: 'Every answer updates your ability estimate. The next puzzle is chosen to be informative, not punishing.',
              },
              {
                icon: Blocks,
                title: 'It stays visual',
                body: 'Every scored item is a generated SVG puzzle with one mathematically verified answer.',
              },
              {
                icon: ShieldCheck,
                title: 'It stays private',
                body: 'No login. No email. A local AI coach is optional and always has a template fallback.',
              },
            ].map(({ icon: Icon, title, body }) => (
              <article
                key={title}
                className="rounded-card border-line bg-surface/80 shadow-soft border p-6"
              >
                <div className="bg-violet/10 text-violet mb-5 flex size-12 items-center justify-center rounded-2xl">
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <h3 className="font-display text-xl font-bold">{title}</h3>
                <p className="text-muted mt-2 text-sm leading-relaxed">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-line border-t pt-16 pb-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-cyan text-xs font-bold tracking-[0.18em] uppercase">
                Five domains
              </p>
              <h2 className="font-display mt-3 text-3xl font-black tracking-tight text-balance sm:text-4xl">
                A wider view of how you think.
              </h2>
            </div>
            <p className="text-muted max-w-sm text-sm leading-relaxed">
              Fluid reasoning, spatial processing, pattern logic, working memory, and speed — each
              measured with visual tasks.
            </p>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DOMAINS.map((domain, index) => (
              <article
                key={domain.code}
                className="group rounded-card border-line bg-surface/80 shadow-soft border p-5 transition-transform hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className={`size-3 rounded-full ${accentBackgrounds[domain.accent]}`} />
                  <span className="text-muted font-mono text-xs font-bold">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <p className="text-muted mt-8 font-mono text-[0.65rem] font-bold tracking-[0.14em] uppercase">
                  {domain.code}
                </p>
                <h3 className="font-display mt-1 text-lg font-bold">{domain.shortLabel}</h3>
                <p className="text-muted mt-2 text-sm leading-relaxed">{domain.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-line border-t pt-16 pb-20">
          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-amber text-xs font-bold tracking-[0.18em] uppercase">
                Pick your pace
              </p>
              <h2 className="font-display mt-3 text-3xl font-black tracking-tight text-balance sm:text-4xl">
                Four minutes or a full cognitive profile.
              </h2>
              <p className="text-muted mt-4 max-w-md text-sm leading-relaxed">
                Every mode is adaptive. Calm mode removes the clock for kids and anyone who wants a
                quieter run.
              </p>
            </div>
            <div className="grid gap-3">
              {TEST_MODES.map((mode) => (
                <div
                  key={mode.id}
                  className="border-line bg-surface/80 shadow-soft flex items-center justify-between gap-4 rounded-2xl border px-5 py-4"
                >
                  <div>
                    <p className="font-display text-lg font-bold">{mode.label}</p>
                    <p className="text-muted text-sm">{mode.description}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-2xl font-black">
                      {mode.minutes}
                      <span className="text-sm">m</span>
                    </p>
                    <p className="text-muted text-[0.65rem] font-bold tracking-[0.12em] uppercase">
                      {mode.items} items
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="science"
          className="border-line bg-ink text-paper shadow-lift scroll-mt-8 rounded-[2.5rem] border p-7 sm:p-10"
        >
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <p className="text-lime text-xs font-bold tracking-[0.18em] uppercase">
                Scientific transparency
              </p>
              <h2 className="font-display mt-3 text-3xl font-black tracking-tight text-balance sm:text-4xl">
                A serious estimate, not a clinical diagnosis.
              </h2>
              <p className="text-paper/70 mt-4 max-w-xl text-sm leading-relaxed">
                The scoring engine uses a 2-parameter item response model, adaptive item selection,
                and honest confidence intervals. Version 1 ships with clearly labeled demo norms. It
                is not a substitute for a WAIS/WISC assessment and must not be used for medical,
                educational, or employment decisions.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: Timer, label: 'Adaptive', value: 'IRT 2PL' },
                { icon: Brain, label: 'Built from', value: 'CHC theory' },
                { icon: ShieldCheck, label: 'Scoring', value: 'Deterministic' },
                { icon: Sparkles, label: 'AI coach', value: 'Local & optional' },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Icon className="text-lime size-5" aria-hidden="true" />
                  <p className="text-paper/50 mt-4 text-[0.65rem] font-bold tracking-[0.12em] uppercase">
                    {label}
                  </p>
                  <p className="font-display mt-1 text-lg font-bold">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col items-center gap-6 py-20 text-center">
          <Logo className="size-14" />
          <h2 className="font-display max-w-xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
            Ready to see how you think?
          </h2>
          <p className="text-muted max-w-md text-sm leading-relaxed">
            Start with a quick spark. No account, no email, no pressure.
          </p>
          <Link href="/onboarding" className={buttonVariants({ size: 'xl' })}>
            Start now
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="border-line border-t">
        <div className="text-muted mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-8 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {new Date().getFullYear()} {SITE.name}. Built for curiosity, not diagnosis.
          </p>
          <p>
            Demo norms · Not a clinical assessment ·{' '}
            <Link className="hover:text-ink underline underline-offset-4" href="/leaderboard">
              Leaderboard
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
