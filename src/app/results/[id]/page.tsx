import type { Metadata } from 'next';

import { ResultView } from '@/components/results/result-view';
import { loadAttemptForPage } from '@/lib/assessment/page-data';

export const metadata: Metadata = {
  title: 'Your result',
  description: 'The estimate, its interval, and the experimental domain snapshot.',
};

type ResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ResultPage({ params }: ResultPageProps) {
  const { id } = await params;
  const state = await loadAttemptForPage(id);

  return <ResultView attemptId={id} initialState={state} />;
}
