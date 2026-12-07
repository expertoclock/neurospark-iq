import type { Metadata } from 'next';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { PlayRunner } from '@/components/puzzle/play-runner';
import { loadAttemptForPage } from '@/lib/assessment/page-data';

export const metadata: Metadata = {
  title: 'Assessment',
  description: 'Solve visual puzzles while the deterministic engine estimates your ability.',
};

type PlayPageProps = {
  params: Promise<{ id: string }>;
};

export default async function PlayPage({ params }: PlayPageProps) {
  const { id } = await params;
  const state = await loadAttemptForPage(id);

  if (state.attempt.status === 'completed' || state.result) {
    redirect(`/results/${id}` as Route);
  }

  return <PlayRunner attemptId={id} initialState={state} />;
}
