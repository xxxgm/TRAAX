import type { Metadata } from 'next';
import { EatsView } from '@/components/views/Eats';

export const metadata: Metadata = { title: 'Bali Eats · TRAAX' };

export default function Page() {
  return <EatsView />;
}
