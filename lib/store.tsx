'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui';
import { api, ApiError } from './api';
import { emptyPersonal, emptySocial, normalizePersonal, pickPersonal, toSocial, type SocialDto } from './seed';
import { publicStats } from './stats';
import type { AppState, PersonalData, UserProfile } from './types';

export type SyncStatus = 'synced' | 'saving' | 'offline' | 'error';

interface StoreValue {
  state: AppState;
  update: (fn: (draft: AppState) => void) => void;
  refreshSocial: () => Promise<void>;
  setUser: (u: UserProfile) => void;
  setPhoto: (kind: 'before' | 'after', dataUrl: string | null) => Promise<void>;
  clearTrainingData: () => void;
  logout: () => Promise<void>;
  sync: SyncStatus;
}

export interface RegisterInput {
  name: string;
  handle: string;
  email: string;
  password: string;
  goal: string;
  level: string;
  /** Code from an invite link, needed while sign up is invite only. */
  invite?: string;
}

interface BootValue {
  ready: boolean;
  signedIn: boolean;
  register: (input: RegisterInput) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);
const BootContext = createContext<BootValue | null>(null);

interface DataResponse {
  user: UserProfile;
  data: unknown;
  revision: number;
  photos: { before?: string; after?: string };
}

function compose(res: DataResponse): AppState {
  return {
    version: 1,
    user: res.user,
    ...normalizePersonal(res.data),
    ...emptySocial(),
    photos: res.photos ?? {},
    lastSummaryId: null,
  };
}

export function StoreProvider({ children, fallback, splash }: { children: ReactNode; fallback: (boot: BootValue) => ReactNode; splash?: (done: boolean) => ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncStatus>('synced');
  const toastRef = useRef<((msg: string) => void) | null>(null);
  const setToast = useCallback((fn: (msg: string) => void) => {
    toastRef.current = fn;
  }, []);

  // --- sync bookkeeping (refs so the save loop never reads stale values)
  const revision = useRef(0);
  const savedJson = useRef('');
  const latest = useRef<AppState | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<number | null>(null);
  latest.current = state;

  const load = useCallback(async () => {
    const res = await api<DataResponse>('GET', '/api/data');
    const s = compose(res);
    revision.current = res.revision;
    savedJson.current = JSON.stringify(pickPersonal(s));
    setState(s);
    return s;
  }, []);

  const refreshSocial = useCallback(async () => {
    try {
      const dto = await api<SocialDto>('GET', '/api/social');
      const social = toSocial(dto);
      setState((prev) => (prev ? { ...prev, ...social } : prev));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState(null);
    }
  }, []);

  // Boot: ask the server who we are.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sess = await api<{ signedIn: boolean }>('GET', '/api/auth/session');
        if (!sess.signedIn) {
          if (alive) setState(null);
          return;
        }
        await load();
        if (alive) void refreshSocial();
      } catch {
        if (alive) setState(null);
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [load, refreshSocial]);

  const flush = useCallback(async () => {
    const s = latest.current;
    if (!s || inFlight.current) return;
    const personal = pickPersonal(s);
    const body = JSON.stringify(personal);
    if (body === savedJson.current) {
      setSync('synced');
      return;
    }
    inFlight.current = true;
    setSync('saving');
    try {
      const res = await api<{ revision: number }>('PUT', '/api/data', {
        data: personal,
        revision: revision.current,
        stats: publicStats(personal.workouts, new Date(), s.user.handle),
        xp: personal.xp,
      });
      revision.current = res.revision;
      savedJson.current = body;
      setSync('synced');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        // Another device saved first: adopt the server copy.
        const b = e.body as { data: unknown; revision: number };
        const fresh = normalizePersonal(b.data);
        revision.current = b.revision;
        savedJson.current = JSON.stringify(fresh);
        setState((prev) => (prev ? { ...prev, ...fresh } : prev));
        setSync('synced');
        toastRef.current?.('Your data was updated from another device.');
      } else if (e instanceof ApiError && e.status === 401) {
        setState(null);
      } else {
        setSync(e instanceof ApiError && e.status === 0 ? 'offline' : 'error');
        window.setTimeout(() => void flush(), 5000);
      }
    } finally {
      inFlight.current = false;
      // Changes made while saving get their own round.
      const s2 = latest.current;
      if (s2 && JSON.stringify(pickPersonal(s2)) !== savedJson.current && !timer.current) {
        timer.current = window.setTimeout(() => {
          timer.current = null;
          void flush();
        }, 400);
      }
    }
  }, []);

  // Debounced save whenever personal data changes.
  useEffect(() => {
    if (!state || !ready) return;
    if (JSON.stringify(pickPersonal(state)) === savedJson.current) return;
    setSync('saving');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void flush();
    }, 700);
  }, [state, ready, flush]);

  // Save right away when the tab is hidden or closed.
  useEffect(() => {
    const onHide = () => {
      const s = latest.current;
      if (!s) return;
      const personal = pickPersonal(s);
      const body = JSON.stringify(personal);
      if (body === savedJson.current || inFlight.current) return;
      const payload = JSON.stringify({ data: personal, revision: revision.current, stats: publicStats(personal.workouts, new Date(), s.user.handle), xp: personal.xp });
      try {
        void fetch('/api/data', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: payload, keepalive: payload.length < 60_000, credentials: 'same-origin' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j: { revision?: number } | null) => {
            if (j?.revision) {
              revision.current = j.revision;
              savedJson.current = body;
            }
          })
          .catch(() => undefined);
      } catch {
        /* ignore */
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') onHide();
      else void refreshSocial();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refreshSocial]);

  // Keep the social feed fresh while signed in.
  const signedIn = !!state;
  useEffect(() => {
    if (!signedIn) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshSocial();
    }, 60_000);
    return () => window.clearInterval(t);
  }, [signedIn, refreshSocial]);

  const update = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const setUser = useCallback((u: UserProfile) => setState((prev) => (prev ? { ...prev, user: u } : prev)), []);

  const setPhoto = useCallback(async (kind: 'before' | 'after', dataUrl: string | null) => {
    await api('PUT', '/api/photos', { kind, dataUrl });
    setState((prev) => {
      if (!prev) return prev;
      const photos = { ...prev.photos };
      if (dataUrl) photos[kind] = dataUrl;
      else delete photos[kind];
      return { ...prev, photos };
    });
  }, []);

  const clearTrainingData = useCallback(() => {
    setState((prev) => (prev ? { ...prev, ...emptyPersonal(), settings: prev.settings } : prev));
  }, []);

  const logout = useCallback(async () => {
    await flush().catch(() => undefined);
    try {
      await api('POST', '/api/auth/logout');
    } catch {
      /* the cookie is cleared server side when reachable */
    }
    revision.current = 0;
    savedJson.current = '';
    setState(null);
  }, [flush]);

  const register = useCallback(
    async (input: RegisterInput) => {
      await api('POST', '/api/auth/register', input);
      await load();
      void refreshSocial();
    },
    [load, refreshSocial],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      await api('POST', '/api/auth/login', { email, password });
      await load();
      void refreshSocial();
    },
    [load, refreshSocial],
  );

  const boot = useMemo<BootValue>(() => ({ ready, signedIn, register, login }), [ready, signedIn, register, login]);
  const value = useMemo<StoreValue | null>(
    () => (state ? { state, update, refreshSocial, setUser, setPhoto, clearTrainingData, logout, sync } : null),
    [state, update, refreshSocial, setUser, setPhoto, clearTrainingData, logout, sync],
  );

  return (
    <BootContext.Provider value={boot}>
      <ToastBridge onReady={setToast} />
      {value ? <StoreContext.Provider value={value}>{children}</StoreContext.Provider> : fallback(boot)}
      {splash?.(ready && (!!value || !signedIn))}
    </BootContext.Provider>
  );
}

/** Lets the store raise toasts through the shared toast provider. */
function ToastBridge({ onReady }: { onReady: (fn: (msg: string) => void) => void }) {
  const toast = useToast();
  useEffect(() => onReady((m) => toast(m, 'cyan')), [toast, onReady]);
  return null;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider after sign in');
  return v;
}

export function useBoot(): BootValue {
  const v = useContext(BootContext);
  if (!v) throw new Error('useBoot must be used inside StoreProvider');
  return v;
}

/** Re-render on an interval and return the current timestamp. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export type { PersonalData };
