'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { findExercise } from '@/lib/exercises';
import { downsample, flatten } from '@/lib/gps';
import { useStore } from '@/lib/store';
import type { LiveStatus } from '@/lib/types';

/** Publishes the current session so mutuals see "training now", partners stay in sync and GPS activities can be followed live. */
export function LiveBroadcaster() {
  const { state } = useStore();
  const a = state.active;
  const done = a ? a.entries.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0) : 0;
  const total = a ? a.entries.reduce((x, e) => x + e.sets.length, 0) : 0;
  const current = a?.entries.find((e) => e.sets.some((s) => !s.done)) ?? a?.entries[a.entries.length - 1];
  const gpsEntry = a?.entries.find((e) => e.cardio?.segments?.some((s) => s.length > 0) || (e.cardio?.tracking && findExercise(e.exerciseId, state.customExercises).track === 'gps'));
  const payload = a
    ? {
        title: a.title,
        activity: current ? findExercise(current.exerciseId, state.customExercises).name : a.title,
        progress: total ? Math.round((done / total) * 100) : 0,
        restEndsAt: state.rest.endsAt,
        partnerId: a.together ? a.partnerId : null,
      }
    : null;
  const key = payload ? JSON.stringify(payload) : '';
  const gpsRef = useRef<unknown>(null);
  const c = gpsEntry?.cardio;
  gpsRef.current =
    gpsEntry && c
      ? {
          label: findExercise(gpsEntry.exerciseId, state.customExercises).name,
          points: downsample(flatten(c.segments), 300),
          distanceKm: c.distanceKm,
          movingSec: c.durationSec,
          startedAt: c.tracking ? c.startedAt : null,
          tracking: c.tracking,
        }
      : null;
  const gpsLive = !!c?.tracking;
  const wasLive = useRef(false);

  useEffect(() => {
    if (!key) {
      if (wasLive.current) {
        wasLive.current = false;
        void api('DELETE', '/api/live').catch(() => undefined);
      }
      return;
    }
    wasLive.current = true;
    const send = () => void api('PUT', '/api/live', { ...JSON.parse(key), gps: gpsRef.current }).catch(() => undefined);
    const t0 = window.setTimeout(send, 600);
    const t = window.setInterval(send, gpsLive ? 10_000 : 45_000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(t);
    };
  }, [key, gpsLive]);

  return null;
}

/** Polls a mutual's live session while Workout Together is on. */
export function usePartnerLive(partnerId: string | null, enabled: boolean) {
  const [live, setLive] = useState<LiveStatus | null>(null);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);
  useEffect(() => {
    if (!partnerId || !enabled) {
      setLive(null);
      return;
    }
    let alive = true;
    const poll = async () => {
      try {
        const r = await api<{ live: LiveStatus | null; lastSeenAt: string | null }>('GET', `/api/live/${partnerId}`);
        if (alive) {
          setLive(r.live);
          setLastSeenAt(r.lastSeenAt);
        }
      } catch {
        if (alive) setLive(null);
      }
    };
    void poll();
    const t = window.setInterval(poll, 8000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [partnerId, enabled]);
  return { live, lastSeenAt };
}
