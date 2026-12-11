'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildDemoState, isValidState, makeUser, STORAGE_KEY } from './seed';
import type { AppState } from './types';

interface StoreValue {
  state: AppState;
  update: (fn: (draft: AppState) => void) => void;
  resetDemo: () => void;
  logout: () => void;
}

interface BootValue {
  ready: boolean;
  hasUser: boolean;
  login: (mode: 'member' | 'guest', goal: string, level: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);
const BootContext = createContext<BootValue | null>(null);

function load(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: (boot: BootValue) => ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        if (state) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        else window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Quota exceeded (large progress photos). Drop photos and retry once.
        try {
          if (state) window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, photos: {} }));
        } catch {
          /* ignore */
        }
      }
    }, 250);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, ready]);

  // keep tabs in sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setState(load());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const login = useCallback((mode: 'member' | 'guest', goal: string, level: string) => {
    setState(buildDemoState(makeUser(mode, goal, level)));
  }, []);

  const resetDemo = useCallback(() => {
    setState((prev) => buildDemoState(prev?.user ?? makeUser('guest')));
  }, []);

  const logout = useCallback(() => {
    setState(null);
  }, []);

  const boot = useMemo<BootValue>(() => ({ ready, hasUser: !!state?.user, login }), [ready, state?.user, login]);
  const value = useMemo<StoreValue | null>(() => (state ? { state, update, resetDemo, logout } : null), [state, update, resetDemo, logout]);

  return (
    <BootContext.Provider value={boot}>
      {value && value.state.user ? <StoreContext.Provider value={value}>{children}</StoreContext.Provider> : fallback(boot)}
    </BootContext.Provider>
  );
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider after onboarding');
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
