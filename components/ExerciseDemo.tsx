'use client';

import { useEffect, useState } from 'react';
import { exerciseDemo } from '@/lib/exerciseDemos';
import type { Exercise } from '@/lib/types';
import { cx } from '@/lib/utils';

/** True when the exercise has its own start and end illustration. */
export const hasDemo = (id: string) => exerciseDemo(id) !== null;

/**
 * The movement shown on a white card, switching between the start and the end position
 * so it reads like a short loop. Every exercise with a demo has its own drawing.
 */
export function ExerciseDemo({ ex, className, small = false, still = false }: { ex: Exercise; className?: string; small?: boolean; still?: boolean }) {
  const frames = exerciseDemo(ex.id);
  const [b, setB] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
  }, []);
  useEffect(() => {
    if (!frames || still || reduced) return;
    // hold each position a little, like the lift itself
    const t = window.setInterval(() => setB((v) => !v), 1150);
    return () => window.clearInterval(t);
  }, [frames, still, reduced]);
  if (!frames) return null;
  return (
    <div className={cx('relative overflow-hidden bg-white', small ? 'rounded-xl' : 'rounded-[22px]', className)}>
      <div className={cx('relative w-full', small ? 'aspect-square' : 'aspect-[16/10]')}>
        {frames.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt={i === 0 ? `${ex.name}, start position` : `${ex.name}, end position`}
            loading="lazy"
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain p-[6%] transition-opacity duration-500 ease-in-out"
            style={{ opacity: (i === 1) === b ? 1 : 0 }}
          />
        ))}
      </div>
      {!small && (
        <div className="pointer-events-none absolute bottom-2 left-3 flex gap-1" aria-hidden>
          <span className={cx('h-1.5 rounded-full transition-all duration-500', b ? 'w-1.5 bg-slate-300' : 'w-5 bg-slate-800')} />
          <span className={cx('h-1.5 rounded-full transition-all duration-500', b ? 'w-5 bg-slate-800' : 'w-1.5 bg-slate-300')} />
        </div>
      )}
    </div>
  );
}

/** The licenses of the pictures ask for a source, so it stands quietly under the picture itself. */
export function PictureSource({ className }: { className?: string }) {
  return (
    <a href="/exercises/CREDITS.txt" target="_blank" rel="noopener noreferrer" className={cx('text-[11px] leading-none text-white/30 hover:text-white/60', className)}>
      Picture source
    </a>
  );
}
