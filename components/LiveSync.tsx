'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { findExercise } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { LiveStatus } from '@/lib/types';

/** Publishes the current session so mutuals see "training now" and partners stay in sync. */
export function LiveBroadcaster() {
  const { state } = useStore();
  const a = state.active;
  const done = a ? a.entries.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0) : 0;
  const total = a ? a.entries.reduce((x, e) => x + e.sets.length, 0) : 0;
  const current = a?.entries.find((e) => e.sets.some((s) => !s.done)) ?? a?.entries[a.entries.length - 1];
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
    const send = () => void api('PUT', '/api/live', JSON.parse(key)).catch(() => undefined);
    const t0 = window.setTimeout(send, 600);
    const t = window.setInterval(send, 20_000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(t);
    };
  }, [key]);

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
    const t = window.setInterval(poll, 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [partnerId, enabled]);
  return { live, lastSeenAt };
}
