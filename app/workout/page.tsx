import type { Metadata } from 'next';
import { WorkoutView } from '@/components/views/Workout';

export const metadata: Metadata = { title: 'Active Workout · TRAAX' };

export default function Page() {
  return <WorkoutView />;
}
