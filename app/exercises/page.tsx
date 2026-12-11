import type { Metadata } from 'next';
import { ExercisesView } from '@/components/views/Exercises';

export const metadata: Metadata = { title: 'Exercises A to Z · TRAAX' };

export default function Page() {
  return <ExercisesView />;
}
