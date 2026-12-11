import type { Metadata } from 'next';
import { CalendarView } from '@/components/views/Calendar';

export const metadata: Metadata = { title: 'Calendar · TRAAX' };

export default function Page() {
  return <CalendarView />;
}
