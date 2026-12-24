'use client';

import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { foodPhoto, foodPhotoSet, type PhotoId } from '@/lib/foodPhotos';
import { cx } from '@/lib/utils';

/** A real photo of a dish. Small ones load a small file, large ones up to 1280 pixels. */
export function DishPhoto({ id, alt, small, eager, className }: { id: PhotoId; alt: string; small?: boolean; eager?: boolean; className?: string }) {
  const [state, setState] = useState<'wait' | 'ok' | 'bad'>('wait');
  return (
    <span className={cx('relative block overflow-hidden bg-[#121a18]', className)}>
      {state !== 'bad' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={foodPhoto(id, small ? 330 : 960)}
          srcSet={small ? undefined : foodPhotoSet(id)}
          sizes={small ? undefined : '(min-width: 1024px) 420px, 100vw'}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('ok')}
          onError={() => setState('bad')}
          className={cx('absolute inset-0 h-full w-full object-cover transition-opacity duration-500', state === 'ok' ? 'opacity-100' : 'opacity-0')}
        />
      )}
      {state === 'bad' && (
        <span className="absolute inset-0 grid place-items-center text-white/20">
          <UtensilsCrossed size={small ? 20 : 34} />
        </span>
      )}
    </span>
  );
}
