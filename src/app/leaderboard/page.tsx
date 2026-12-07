import type { Metadata } from 'next';

import { LeaderboardView } from '@/components/leaderboard/leaderboard-view';
import { LeaderboardQuerySchema, getLeaderboard } from '@/lib/assessment/leaderboard';
import { getDb } from '@/lib/db/client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Leaderboard',
  description: 'Demo-cohort rankings for overall IQ and experimental domain indices.',
};

type LeaderboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LeaderboardPage({ searchParams }: LeaderboardPageProps) {
  const params = await searchParams;
  const raw = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = LeaderboardQuerySchema.safeParse(raw);
  const filters = parsed.success ? parsed.data : LeaderboardQuerySchema.parse({});
  const page = await getLeaderboard(getDb(), filters);

  return <LeaderboardView page={page} />;
}
