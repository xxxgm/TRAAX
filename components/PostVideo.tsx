'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Post } from '@/lib/types';
import { RunOverlay, PhotoMark } from './DualCamera';

/**
 * A video on a feed post. It plays muted while it is on screen, like a social feed, and a tap
 * turns the sound on. A run shows its distance, pace and time on top, like the run photo.
 */
export function PostVideo({ post }: { post: Post }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const v = post.video!;
  const ratio = v.w && v.h ? Math.max(0.56, Math.min(1.25, v.w / v.h)) : 4 / 5;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio > 0.6) void el.play().catch(() => undefined);
        else el.pause();
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const src = `/api/posts/${post.id}/video?v=${v.v}`;
  const run = post.distanceKm ? { distanceKm: post.distanceKm, durationSec: post.durationSec ?? post.durationMin * 60, route: post.route } : null;
  return (
    <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: String(ratio) }}>
      <video
        ref={ref}
        src={src}
        poster={`/api/posts/${post.id}/video/poster?v=${v.v}`}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-cover"
        onClick={(e) => {
          e.stopPropagation();
          setMuted((m) => !m);
        }}
      />
      {run && <RunOverlay run={run} />}
      <PhotoMark />
      <button
        onClick={(e) => {
          e.stopPropagation();
          setMuted((m) => !m);
        }}
        className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur"
        aria-label={muted ? 'Turn sound on' : 'Mute'}
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
    </div>
  );
}
