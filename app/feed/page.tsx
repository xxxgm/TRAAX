import type { Metadata } from 'next';
import { FeedView } from '@/components/views/Feed';

export const metadata: Metadata = { title: 'Social Feed · TRAAX' };

export default function Page() {
  return <FeedView />;
}
