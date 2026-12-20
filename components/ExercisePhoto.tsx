'use client';

import { useState } from 'react';
import { exerciseDemo } from '@/lib/exerciseDemos';
import { exercisePhoto } from '@/lib/exercisePhotos';
import type { Exercise } from '@/lib/types';
import { cx } from '@/lib/utils';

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

/** Square tile, the photo when there is one, otherwise the first letter. */
export function ExTile({ e, size = 40, className }: { e: Exercise; size?: number; className?: string }) {
  const demo = exerciseDemo(e.id);
  const src = exercisePhoto(e.id);
  const [bad, setBad] = useState(false);
  const gym = e.category === 'gym';
  if (demo && !bad)
    return (
      <span className={cx('relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white', className)} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={demo[1]} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className="h-full w-full object-contain p-[8%]" />
      </span>
    );
  return (
    <span
      className={cx('relative grid shrink-0 place-items-center overflow-hidden rounded-xl font-black', className)}
      style={{ width: size, height: size, fontSize: size * 0.34, background: gym ? 'rgba(163,230,53,.12)' : 'rgba(94,214,180,.12)', color: gym ? '#A3E635' : '#5ED6B4' }}
    >
      {src && !bad ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        e.name[0]
      )}
    </span>
  );
}
