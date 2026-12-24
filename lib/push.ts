import { api } from './api';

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

// keepalive lets the request finish when the person leaves TRAAX right after starting a rest
export const armRestPush = (endsAt: number, lang: string) => api('POST', '/api/push/rest', { endsAt, lang }, { keepalive: true }).catch(() => undefined);
export const cancelRestPush = () => api('DELETE', '/api/push/rest').catch(() => undefined);
/** Sends a test after a few seconds, so there is time to lock the phone. */
export const testPush = (lang: string) => api('POST', '/api/push/test', { lang }, { keepalive: true });
