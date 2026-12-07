import { ArrowRight, Home, Sparkles, Trophy } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';

import { AGE_GROUPS, DOMAINS, TEST_MODES } from '@/lib/constants';
import type {
  LeaderboardAgeFilter,
  LeaderboardDomain,
  LeaderboardEntryDto,
  LeaderboardPageDto,
} from '@/lib/assessment/dto';
import { ageGroupLabel, domainMeta, formatPercentileLabel, tierLabel } from '@/lib/client/format';
import { cn } from '@/lib/utils';

import { Logo } from '@/components/brand/logo';
import { AvatarBadge } from '@/components/profile/avatar-badge';
import { buttonVariants } from '@/components/ui/button';

const MODE_TABS = TEST_MODES.map((mode) => ({ id: mode.id, label: mode.label }));
const AGE_TABS: ReadonlyArray<{ id: LeaderboardAgeFilter; label: string }> = [
  { id: 'all', label: 'All ages' },
  ...AGE_GROUPS.map((ageGroup) => ({ id: ageGroup, label: ageGroupLabel(ageGroup) })),
];
const DOMAIN_TABS: ReadonlyArray<{ id: LeaderboardDomain; label: string }> = [
  { id: 'overall', label: 'Overall' },
  ...DOMAINS.map((domain) => ({
    id: domain.code,
    label: `${domain.code} ${domain.shortLabel.split(' ')[0]}`,
  })),
];

function hrefFor(
  page: LeaderboardPageDto,
  overrides: Partial<Pick<LeaderboardPageDto, 'mode' | 'ageGroup' | 'domain'>>,
): Route {
  const params = new URLSearchParams({
    mode: overrides.mode ?? page.mode,
    ageGroup: overrides.ageGroup ?? page.ageGroup,
    domain: overrides.domain ?? page.domain,
    limit: String(page.limit),
  });

  return `/leaderboard?${params.toString()}` as Route;
}

function scoreFor(page: LeaderboardPageDto, entry: LeaderboardEntryDto): number {
  if (page.domain === 'overall') {
    return entry.iq;
  }

  return entry.domainIndex ?? entry.iq;
}

function percentileFor(page: LeaderboardPageDto, entry: LeaderboardEntryDto): number {
  if (page.domain === 'overall') {
    return entry.percentile;
  }

  return entry.domainPercentile ?? entry.percentile;
}

function scoreLabel(page: LeaderboardPageDto): string {
  return page.domain === 'overall' ? 'IQ' : domainMeta(page.domain).code;
}

function SyntheticBadge() {
  return (
    <span className="border-amber/40 bg-amber/20 rounded-full border px-2 py-0.5 text-[0.55rem] font-black tracking-[0.1em] uppercase">
      Demo
    </span>
  );
}

function PodiumCard({ page, entry }: { page: LeaderboardPageDto; entry: LeaderboardEntryDto }) {
  const rankStyles = {
    1: 'border-amber/60 bg-amber/10',
    2: 'border-line bg-surface',
    3: 'border-coral/40 bg-coral/5',
  } as const;
  const rank = entry.rank as 1 | 2 | 3;
  const score = scoreFor(page, entry);
  const percentile = percentileFor(page, entry);

  return (
    <article
      className={cn('rounded-card shadow-soft border p-4 text-center sm:p-5', rankStyles[rank])}
    >
      <div className="flex items-center justify-between">
        <span className="border-line bg-paper text-muted flex size-8 items-center justify-center rounded-full border text-xs font-black">
          {entry.rank}
        </span>
        {entry.rank === 1 ? (
          <Trophy className="text-amber size-5" aria-hidden="true" />
        ) : (
          <span className="size-5" />
        )}
      </div>
      <div className="mt-3 flex justify-center">
        <AvatarBadge avatar={entry.avatar} nickname={entry.nickname} className="size-14 text-lg" />
      </div>
      <h3 className="font-display mt-2 truncate text-lg font-black">{entry.nickname}</h3>
      <p className="text-muted mt-0.5 text-xs">{ageGroupLabel(entry.ageGroup)}</p>
      <div className="mt-3">
        <p className="font-display text-4xl font-black tabular-nums">{score}</p>
        <p className="text-muted text-[0.6rem] font-black tracking-[0.12em] uppercase">
          {scoreLabel(page)} · {formatPercentileLabel(percentile)}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        <span className="border-line bg-paper rounded-full border px-2 py-0.5 text-[0.55rem] font-black tracking-[0.08em] uppercase">
          {tierLabel(entry.tier)}
        </span>
        {entry.isSynthetic && <SyntheticBadge />}
      </div>
    </article>
  );
}

function FilterTabs({
  label,
  active,
  tabs,
  page,
  field,
}: {
  label: string;
  active: string;
  tabs: ReadonlyArray<{ id: string; label: string }>;
  page: LeaderboardPageDto;
  field: 'mode' | 'ageGroup' | 'domain';
}) {
  return (
    <div>
      <p className="text-muted text-[0.6rem] font-black tracking-[0.14em] uppercase">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5" role="navigation" aria-label={label}>
        {tabs.map((tab) => {
          const selected = active === tab.id;
          const overrides =
            field === 'mode'
              ? { mode: tab.id as LeaderboardPageDto['mode'] }
              : field === 'ageGroup'
                ? { ageGroup: tab.id as LeaderboardAgeFilter }
                : { domain: tab.id as LeaderboardDomain };

          return (
            <Link
              key={tab.id}
              href={hrefFor(page, overrides)}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold transition-colors',
                selected
                  ? 'border-violet bg-violet text-white'
                  : 'border-line bg-surface text-muted hover:border-violet/40 hover:text-ink',
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function LeaderboardView({ page }: { page: LeaderboardPageDto }) {
  const podium = page.entries.slice(0, 3);
  const rest = page.entries.slice(3);
  const scoreTitle = scoreLabel(page);

  return (
    <div className="bg-paper text-ink min-h-dvh">
      <header className="safe-top mx-auto flex w-full max-w-4xl items-center justify-between px-4 pb-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="NeuroSpark IQ home">
          <Logo className="size-10" />
          <span className="font-display hidden text-lg font-black tracking-tight sm:block">
            NeuroSpark
          </span>
        </Link>
        <nav className="flex items-center gap-3 text-sm font-bold">
          <Link
            href="/history"
            className="text-muted hover:text-ink inline-flex min-h-11 items-center gap-1.5"
          >
            My runs
          </Link>
          <Link href="/onboarding" className={buttonVariants({ size: 'sm' })}>
            Play
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 pb-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-violet text-xs font-black tracking-[0.16em] uppercase">
              Demo cohort
            </p>
            <h1 className="font-display mt-1 text-4xl font-black tracking-tight text-balance sm:text-5xl">
              The leaderboard
            </h1>
            <p className="text-muted mt-2 max-w-xl text-sm leading-relaxed">
              Rankings against the seeded demo cohort. Synthetic entries are marked; real entries
              appear only after an opt-in attempt.
            </p>
          </div>
          <span className="border-amber/40 bg-amber/20 rounded-full border px-3 py-1.5 text-[0.6rem] font-black tracking-[0.1em] uppercase">
            Demo norms
          </span>
        </div>

        <section className="border-line bg-surface shadow-soft rounded-card mt-5 border p-4 sm:p-5">
          <div className="grid gap-3">
            <FilterTabs label="Mode" active={page.mode} tabs={MODE_TABS} page={page} field="mode" />
            <FilterTabs
              label="Age"
              active={page.ageGroup}
              tabs={AGE_TABS}
              page={page}
              field="ageGroup"
            />
            <FilterTabs
              label="Board"
              active={page.domain}
              tabs={DOMAIN_TABS}
              page={page}
              field="domain"
            />
          </div>
        </section>

        <div className="text-muted mt-3 flex items-center justify-between gap-3 text-xs">
          <span>
            Top {page.entries.length} of {page.total} entries
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="text-violet size-3.5" aria-hidden="true" />
            {scoreTitle} board
          </span>
        </div>

        {page.entries.length === 0 ? (
          <div className="border-line bg-surface rounded-card mt-4 border p-8 text-center">
            <Trophy className="text-muted mx-auto size-8" aria-hidden="true" />
            <h2 className="font-display mt-3 text-xl font-black">No entries yet</h2>
            <p className="text-muted mt-1 text-sm">
              Take an assessment and opt in to start this board.
            </p>
            <Link
              href="/onboarding"
              className={cn(buttonVariants({ size: 'lg' }), 'mt-4 inline-flex')}
            >
              Start assessment
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {podium.map((entry) => (
                <PodiumCard key={`${entry.rank}-${entry.nickname}`} page={page} entry={entry} />
              ))}
            </div>

            {rest.length > 0 && (
              <section
                aria-label="Remaining rankings"
                className="border-line bg-surface rounded-card mt-4 overflow-hidden border"
              >
                <ul className="divide-line divide-y">
                  {rest.map((entry) => (
                    <li
                      key={`${entry.rank}-${entry.nickname}`}
                      className="flex items-center gap-3 px-4 py-3 sm:px-5"
                    >
                      <span className="text-muted w-6 text-sm font-black tabular-nums">
                        {entry.rank}
                      </span>
                      <AvatarBadge
                        avatar={entry.avatar}
                        nickname={entry.nickname}
                        className="size-9 text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black">{entry.nickname}</p>
                        <p className="text-muted text-[0.7rem]">
                          {ageGroupLabel(entry.ageGroup)} · {tierLabel(entry.tier)}
                          {entry.isSynthetic && ' · demo'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-black tabular-nums">
                          {scoreFor(page, entry)}
                        </p>
                        <p className="text-muted text-[0.65rem]">
                          {formatPercentileLabel(percentileFor(page, entry))}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <section className="border-line bg-surface rounded-card mt-4 border p-4 text-xs leading-relaxed">
          <p className="font-black">How ranking works</p>
          <p className="text-muted mt-1">
            Overall boards rank the full-scale IQ estimate. Domain boards rank the experimental
            domain index. Ties break on percentile, then earlier entry. Real entries keep the best
            score per mode and board.
          </p>
        </section>

        <div className="text-muted mt-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <Link
            href="/"
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            <Home className="size-4" aria-hidden="true" />
            Home
          </Link>
          <Link
            href="/history"
            className="hover:text-ink inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            My runs
          </Link>
          <span>Demo norms · not a real population sample</span>
        </div>
      </main>
    </div>
  );
}
