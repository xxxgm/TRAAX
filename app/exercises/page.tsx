import type { Metadata } from 'next';
import { ExercisesView } from '@/components/views/Exercises';

export const metadata: Metadata = { title: 'Exercises A–Z · TRAAX' };

export default function Page() {
  return <ExercisesView />;
}
