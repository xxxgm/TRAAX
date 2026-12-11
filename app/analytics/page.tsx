import type { Metadata } from 'next';
import { AnalyticsView } from '@/components/views/Analytics';

export const metadata: Metadata = { title: 'Analytics · TRAAX' };

export default function Page() {
  return <AnalyticsView />;
}
