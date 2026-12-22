'use client';

import { useState } from 'react';
import { exercisePhoto } from '@/lib/exercisePhotos';
import type { Exercise } from '@/lib/types';
import { cx } from '@/lib/utils';
import { ExerciseIcon } from './ExerciseIcon';

/** Real photo of a cardio or sport activity. Renders nothing when there is none or it fails. */
export function ExPhoto({ e, className }: { e: Pick<Exercise, 'id' | 'name'>; className?: string }) {
  const src = exercisePhoto(e.id);
  const [bad, setBad] = useState(false);
  if (!src || bad) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={e.name} loading="lazy" decoding="async" onError={() => setBad(true)} className={cx('h-full w-full object-cover', className)} />
  );
}

export function hasPhoto(id: string) {
  return !!exercisePhoto(id);
}

/** Square tile with the pictogram of the exercise. */
export function ExTile({ e, size = 40, className }: { e: Exercise; size?: number; className?: string }) {
  return (
    <span className={cx('grid shrink-0 place-items-center overflow-hidden rounded-xl bg-lime/10 text-lime', className)} style={{ width: size, height: size }}>
      <ExerciseIcon e={e} size={Math.round(size * 0.72)} />
    </span>
  );
}
