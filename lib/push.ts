import { api } from './api';
import { readLang } from './i18n';

/**
 * Push notifications for the rest timer. On iPhone they work once TRAAX is added to the
 * Home Screen (Share, Add to Home Screen) and opened from there, iOS 16.4 or newer.
 */
export type PushSupport = 'ok' | 'needs-install' | 'unsupported' | 'denied';

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios && !standalone ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}

function b64ToBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return reg;
}

/** Asks for permission and subscribes this device. Call it from a tap. */
export async function enablePush(): Promise<boolean> {
  if (pushSupport() !== 'ok') return false;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  const reg = await registration();
  const { key } = await api<{ key: string }>('GET', '/api/push/key');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) as BufferSource });
  await api('POST', '/api/push/subscribe', { subscription: sub.toJSON() });
  synced = Promise.resolve(true);
  return true;
}

/**
 * The setting follows the account, the permission belongs to one device. This tells whether
 * this device gets the notification, and renews its subscription when it may.
 */
let synced: Promise<boolean> | null = null;
export function syncPush(): Promise<boolean> {
  synced ??= (async () => {
    if (pushSupport() !== 'ok' || Notification.permission !== 'granted') return false;
    return enablePush();
  })().catch(() => false);
  return synced;
}

export async function disablePush() {
  synced = null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await api('DELETE', '/api/push/subscribe', { endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
  } catch {
    /* already off */
  }
}

/** The rest that should ring, and the one the server confirmed. */
let wanted = 0;
let armed = 0;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const setArmed = (v: number) => {
  armed = v;
  listeners.forEach((fn) => fn());
};
/** The end time of the rest the server will ring for, 0 when there is none. */
export const armedRest = {
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  get: () => armed,
};

// keepalive lets the request finish when the person leaves TRAAX right after starting a rest
const send = (endsAt: number, lang: string) => api<{ armed: boolean }>('POST', '/api/push/rest', { endsAt, lang }, { keepalive: true });

/** Asks the server to ring at the end of a rest. A gym often has a poor signal, so it tries again. */
export function armRestPush(endsAt: number, lang: string) {
  wanted = endsAt;
  queue = queue.then(async () => {
    for (let i = 0; i < 5 && wanted === endsAt && endsAt > Date.now(); i++) {
      try {
        let r = await send(endsAt, lang);
        // the server lost this phone, sign it up again
        if (!r.armed && (await enablePush().catch(() => false))) r = await send(endsAt, lang);
        if (r.armed) setArmed(endsAt);
        return;
      } catch {
        await new Promise((res) => setTimeout(res, 1200 * (i + 1)));
      }
    }
  });
}

export function cancelRestPush() {
  if (!wanted) return;
  wanted = 0;
  setArmed(0);
  queue = queue.then(() => (wanted ? undefined : api('DELETE', '/api/push/rest', undefined, { keepalive: true }).then(() => undefined, () => undefined)));
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    // last chance before the phone pauses the page
    if (document.visibilityState === 'hidden' && wanted > Date.now() && armed !== wanted) void send(wanted, readLang()).catch(() => undefined);
  });

/** Sends a test after a few seconds, so there is time to lock the phone. */
export const testPush = (lang: string) => api('POST', '/api/push/test', { lang }, { keepalive: true });
