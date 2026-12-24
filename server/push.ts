import { randomBytes } from 'node:crypto';
import { after } from 'next/server';
import webpush from 'web-push';
import { requireUser } from './auth';
import { one, q } from './db';
import { HttpError, json, readJson } from './http';

type RouteFn = (method: string, path: string, handler: (req: Request, params: string[]) => Promise<Response>) => void;

/**
 * Web Push for the rest timer. When the phone is locked the page is paused and cannot
 * ring, so the server sends a notification at the end of the rest instead. A notification
 * plays the system sound on top of Spotify or Apple Music, it never stops them.
 *
 * The VAPID keys are made once and kept in the database, so no secret has to be set up.
 */
let vapid: { publicKey: string; privateKey: string; relay: string } | null = null;

async function keys() {
  if (vapid) return vapid;
  const rows = await q<{ key: string; value: string }>(`SELECT key, value FROM app_kv WHERE key IN ('vapid_public', 'vapid_private', 'push_relay')`);
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (!m.vapid_public || !m.vapid_private || !m.push_relay) {
    const k = webpush.generateVAPIDKeys();
    const relay = randomBytes(24).toString('hex');
    // first writer wins, a parallel request reads the same keys back
    await q(`INSERT INTO app_kv (key, value) VALUES ('vapid_public', $1), ('vapid_private', $2), ('push_relay', $3) ON CONFLICT (key) DO NOTHING`, [k.publicKey, k.privateKey, relay]);
    return keys();
  }
  vapid = { publicKey: m.vapid_public, privateKey: m.vapid_private, relay: m.push_relay };
  return vapid;
}

async function sendTo(userId: string, payload: Record<string, unknown>) {
  const k = await keys();
  const subs = await q<{ endpoint: string; p256dh: string; auth: string }>(`SELECT endpoint, p256dh, auth FROM push_subs WHERE user_id = $1`, [userId]);
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
          vapidDetails: { subject: 'mailto:hello@traax.app', publicKey: k.publicKey, privateKey: k.privateKey },
          TTL: 120,
          urgency: 'high',
          topic: 'rest',
        });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // the phone dropped this subscription, forget it
        if (code === 404 || code === 410) await q(`DELETE FROM push_subs WHERE endpoint = $1`, [s.endpoint]);
      }
    }),
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** One function run waits at most this long, a longer rest hands over to a fresh run. */
const HOP_MS = 240_000;
/** TRAAX on screen rings itself and calls the push off, this leaves it the time to do so. */
const GRACE_MS = 1500;

type Lang = 'en' | 'id';
const langOf = (v: unknown): Lang => (v === 'id' ? 'id' : 'en');
const TEXT = {
  en: { rest: ['Rest is over', 'Time for your next set.'], test: ['TRAAX notifications are on', 'You will get a ping like this when your rest ends.'] },
  id: { rest: ['Istirahat selesai', 'Waktunya set berikutnya.'], test: ['Notifikasi TRAAX sudah aktif', 'Kamu akan dapat notifikasi seperti ini saat istirahat selesai.'] },
};

function schedule(origin: string, userId: string, token: string, fireAt: number, lang: Lang) {
  after(async () => {
    const wait = fireAt - Date.now();
    if (wait > HOP_MS) {
      await sleep(HOP_MS);
      const k = await keys();
      await fetch(`${origin}/api/push/rest/relay`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-traax-relay': k.relay }, body: JSON.stringify({ userId, token, lang }) }).catch(() => undefined);
      return;
    }
    if (wait > 0) await sleep(wait);
    const row = await one<{ token: string }>(`DELETE FROM rest_push WHERE user_id = $1 AND token = $2 RETURNING token`, [userId, token]);
    if (!row) return; // the rest was stopped, paused or replaced
    const [title, body] = TEXT[lang].rest;
    await sendTo(userId, { kind: 'rest', title, body, url: '/workout' });
  });
}

export function registerPush(route: RouteFn) {
  route('GET', '/api/push/key', async () => json({ key: (await keys()).publicKey }));

  route('POST', '/api/push/subscribe', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const sub = b.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
    const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint : '';
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) throw new HttpError(400, 'Invalid push subscription.');
    const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh : '';
    const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth : '';
    if (!p256dh || !auth) throw new HttpError(400, 'Invalid push subscription.');
    await q(
      `INSERT INTO push_subs (endpoint, user_id, p256dh, auth) VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [endpoint, u.id, p256dh, auth],
    );
    return json({ ok: true });
  });

  route('DELETE', '/api/push/subscribe', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    if (typeof b.endpoint === 'string') await q(`DELETE FROM push_subs WHERE endpoint = $1 AND user_id = $2`, [b.endpoint, u.id]);
    else await q(`DELETE FROM push_subs WHERE user_id = $1`, [u.id]);
    return json({ ok: true });
  });

  /** Arms the "rest is over" push for the current timer. Calling again replaces it. */
  route('POST', '/api/push/rest', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const endsAt = Number(b.endsAt);
    const now = Date.now();
    if (!Number.isFinite(endsAt) || endsAt < now - 5000 || endsAt > now + 31 * 60_000) throw new HttpError(400, 'Rest must end within 30 minutes.');
    const subs = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM push_subs WHERE user_id = $1`, [u.id]);
    if (!Number(subs?.n ?? 0)) return json({ armed: false });
    const token = randomBytes(12).toString('hex');
    await q(
      `INSERT INTO rest_push (user_id, fire_at, token) VALUES ($1, to_timestamp($2 / 1000.0), $3)
       ON CONFLICT (user_id) DO UPDATE SET fire_at = EXCLUDED.fire_at, token = EXCLUDED.token`,
      [u.id, endsAt + GRACE_MS, token],
    );
    schedule(new URL(req.url).origin, u.id, token, endsAt + GRACE_MS, langOf(b.lang));
    return json({ armed: true });
  });

  route('DELETE', '/api/push/rest', async (req) => {
    const u = await requireUser(req);
    await q(`DELETE FROM rest_push WHERE user_id = $1`, [u.id]);
    return json({ ok: true });
  });

  /** A run that waited the longest it may hands the rest over to a new run. */
  route('POST', '/api/push/rest/relay', async (req) => {
    const k = await keys();
    if (req.headers.get('x-traax-relay') !== k.relay) throw new HttpError(403, 'Forbidden.');
    const b = await readJson(req);
    const userId = String(b.userId ?? '');
    const token = String(b.token ?? '');
    const row = await one<{ fire_at: string }>(`SELECT fire_at FROM rest_push WHERE user_id = $1 AND token = $2`, [userId, token]);
    if (row) schedule(new URL(req.url).origin, userId, token, new Date(row.fire_at).getTime(), langOf(b.lang));
    return json({ ok: true });
  });

  /** A test push a few seconds later, so people can lock the phone and hear whether it arrives. */
  route('POST', '/api/push/test', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const [title, body] = TEXT[langOf(b.lang)].test;
    after(async () => {
      await sleep(6000);
      await sendTo(u.id, { kind: 'test', title, body, url: '/workout' });
    });
    return json({ ok: true });
  });
}
