import type { Metadata } from 'next';

import { HistoryView } from '@/components/history/history-view';
import { loadHistoryForPage } from '@/lib/assessment/page-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your runs',
  description: 'Stored attempts, estimates, intervals, and validity notes.',
};

export default async function HistoryPage() {
  const data = await loadHistoryForPage();

  return <HistoryView data={data} />;
}
