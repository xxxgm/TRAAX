import { createHash, randomInt } from 'node:crypto';
import { requireUser, validateEmail, type SessionUser } from './auth';
import { one, q, type Queryable } from './db';
import { HttpError, json, readJson, str } from './http';
import { mailReady, sendMail } from './mail';
import { INVITE_SUBJECT, inviteHtml, inviteText } from '../lib/betaInvite';

type RouteFn = (method: string, path: string, handler: (req: Request, params: string[]) => Promise<Response>) => void;
type Notify = (userId: string, kind: 'system', text: string, from: string | null) => Promise<void>;

/**
 * The people who may read the beta answers and hand out invites. Set TRAAX_OWNERS to a comma
 * separated list of emails or usernames to change it.
 */
const OWNERS = new Set(
  (process.env.TRAAX_OWNERS || '@gungmahesa')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

export function isOwner(email: string, handle: string): boolean {
  return OWNERS.has(email.toLowerCase()) || OWNERS.has(`@${handle.toLowerCase()}`);
}

async function requireOwner(req: Request): Promise<SessionUser> {
  const u = await requireUser(req);
  if (!isOwner(u.email, u.handle)) throw new HttpError(403, 'This page is only for the owner of TRAAX.');
  return u;
}

// ---------------------------------------------------------------- invite codes
/** No 0, 1, I, L, O or U, so a code read out loud or copied by hand stays clear. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE = 8;

function newCode(): string {
  let s = '';
  for (let i = 0; i < CODE; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

export function cleanCode(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return s.length === CODE ? s : '';
}

/** True while a new account needs an invite. The first account of an empty database never does. */
export async function inviteOnly(): Promise<boolean> {
  const row = await one<{ open: boolean; any: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM app_kv WHERE key = 'signup' AND value = 'open') AS open, EXISTS (SELECT 1 FROM users) AS any`,
  );
  return !!row && row.any && !row.open;
}

/** Marks a code as used by this account. Runs inside the sign up transaction, so two people can never share one. */
export async function claimInvite(code: string, userId: string, c: Queryable): Promise<void> {
  const row = code ? await one(`UPDATE beta_invites SET used_at = NOW(), used_by = $2 WHERE code = $1 AND used_at IS NULL RETURNING code`, [code, userId], c) : null;
  if (!row) throw new HttpError(403, code ? 'This invite was already used or has ended.' : 'TRAAX is invite only until launch. Open the link from your invite email.');
}

async function createInvite(applicationId: string | null, label: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const row = await one<{ code: string }>(`INSERT INTO beta_invites (code, application_id, label) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING code`, [newCode(), applicationId, label]);
    if (row) return row.code;
    if (applicationId) {
      const had = await one<{ code: string }>(`SELECT code FROM beta_invites WHERE application_id = $1`, [applicationId]);
      if (had) return had.code;
    }
  }
  throw new HttpError(500, 'Could not make an invite. Please try again.');
}

// ---------------------------------------------------------------- the public form
const PER_HOUR = 25;

/** A whole campus can share one address, so the limit only stops a script. The address itself is never stored. */
async function assertCalm(req: Request): Promise<void> {
  const ip = (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for') ?? 'local').split(',')[0]!.trim();
  const key = `beta:${createHash('sha256').update(`${ip}|${new Date().toISOString().slice(0, 10)}`).digest('hex').slice(0, 24)}`;
  const row = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM auth_attempts WHERE LOWER(email) = $1 AND created_at > NOW() - INTERVAL '1 hour'`, [key]);
  if (row && Number(row.n) >= PER_HOUR) throw new HttpError(429, 'Too many answers from this network. Please try again in an hour.');
  await q(`INSERT INTO auth_attempts (email) VALUES ($1)`, [key]);
  await q(`DELETE FROM auth_attempts WHERE created_at < NOW() - INTERVAL '1 day'`);
}

interface AnswerRow {
  id: string;
  name: string;
  email: string;
  reason: string;
  used: boolean;
  app: string;
  status: 'new' | 'accepted' | 'declined';
  created_at: string;
  code: string | null;
  used_at: string | null;
  sent_at: string | null;
  handle: string | null;
}

export function registerBeta(route: RouteFn, { notify }: { notify: Notify }) {
  route('POST', '/api/beta/apply', async (req) => {
    const b = await readJson(req, 8 * 1024);
    // people never see this field, only scripts fill it in
    if (typeof b.website === 'string' && b.website) return json({ ok: true }, 201);
    const name = str(b.name, 'Name', 1, 80);
    const email = validateEmail(b.email);
    const reason = str(b.reason, 'Reason', 1, 600);
    if (b.used !== 'yes' && b.used !== 'no') throw new HttpError(400, 'Tell us if you used a similar app before.');
    const used = b.used === 'yes';
    const app = used ? str(b.app, 'App name', 1, 120) : '';
    await assertCalm(req);
    // sending the form twice updates the first answer until it has been decided
    const row = await one<{ fresh: boolean }>(
      `INSERT INTO beta_applications (name, email, reason, used, app) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, reason = EXCLUDED.reason, used = EXCLUDED.used, app = EXCLUDED.app
         WHERE beta_applications.status = 'new'
       RETURNING (xmax = 0) AS fresh`,
      [name, email, reason, used, app],
    );
    if (row?.fresh) {
      const owners = await q<{ id: string }>(`SELECT id FROM users WHERE LOWER(email) = ANY($1) OR '@' || LOWER(handle) = ANY($1)`, [[...OWNERS]]);
      for (const o of owners) await notify(o.id, 'system', `${name} wants to be a beta tester.`, null).catch(() => undefined);
    }
    return json({ ok: true }, 201);
  });

  route('GET', '/api/beta/invite', async (req) => {
    const code = cleanCode(new URL(req.url).searchParams.get('code'));
    const locked = await inviteOnly();
    const row = code ? await one<{ used: boolean }>(`SELECT used_at IS NOT NULL AS used FROM beta_invites WHERE code = $1`, [code]) : null;
    return json({ open: !locked, ok: !!row && !row.used });
  });

  // -------------------------------------------------------------- owner only
  route('GET', '/api/beta/answers', async (req) => {
    await requireOwner(req);
    const rows = await q<AnswerRow>(
      `SELECT a.id, a.name, a.email, a.reason, a.used, a.app, a.status, a.created_at, i.code, i.used_at, i.sent_at, u.handle
         FROM beta_applications a LEFT JOIN beta_invites i ON i.application_id = a.id LEFT JOIN users u ON u.id = i.used_by
        ORDER BY a.created_at DESC LIMIT 1000`,
    );
    const links = await q<{ code: string; label: string; created_at: string; used_at: string | null; handle: string | null }>(
      `SELECT i.code, i.label, i.created_at, i.used_at, u.handle FROM beta_invites i LEFT JOIN users u ON u.id = i.used_by
        WHERE i.application_id IS NULL ORDER BY i.created_at DESC LIMIT 200`,
    );
    return json({
      open: !(await inviteOnly()),
      mail: mailReady(),
      answers: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, reason: r.reason, used: r.used, app: r.app, status: r.status, at: r.created_at, code: r.code, sentAt: r.sent_at, joinedAt: r.used_at, handle: r.handle })),
      links: links.map((l) => ({ code: l.code, label: l.label, at: l.created_at, joinedAt: l.used_at, handle: l.handle })),
    });
  });

  route('POST', '/api/beta/answers/:id/accept', async (req, [id]) => {
    await requireOwner(req);
    const a = await one<{ name: string }>(`UPDATE beta_applications SET status = 'accepted' WHERE id = $1 RETURNING name`, [id]);
    if (!a) throw new HttpError(404, 'That answer no longer exists.');
    return json({ code: await createInvite(id!, a.name) });
  });

  route('POST', '/api/beta/answers/:id/send', async (req, [id]) => {
    await requireOwner(req);
    const again = (await readJson(req)).again === true;
    if (!mailReady()) throw new HttpError(503, 'Email is not set up yet. Copy the message and send it yourself.');
    // one statement takes the turn, so a double tap or a second tab cannot send the same invite twice
    const row = await one<{ code: string; name: string; email: string }>(
      `UPDATE beta_invites i SET sending_at = NOW() FROM beta_applications a
        WHERE a.id = $1 AND i.application_id = a.id AND a.status = 'accepted' AND i.used_at IS NULL
          AND (i.sending_at IS NULL OR i.sending_at < NOW() - INTERVAL '90 seconds') AND (i.sent_at IS NULL OR $2)
        RETURNING i.code, a.name, a.email`,
      [id, again],
    );
    if (!row) {
      const now = await one<{ used_at: string | null; sending_at: string | null; sent_at: string | null }>(`SELECT used_at, sending_at, sent_at FROM beta_invites WHERE application_id = $1`, [id]);
      if (!now) throw new HttpError(404, 'Accept this answer first.');
      throw new HttpError(409, now.used_at ? 'This person already joined TRAAX.' : now.sending_at ? 'This email is already on its way.' : 'This invite was already sent.');
    }
    const at = new URL(req.url);
    const site = /^(localhost|127\.0\.0\.1)$/.test(at.hostname) ? at.origin : 'https://traax.vercel.app';
    const link = `${site}/?invite=${row.code}`;
    try {
      await sendMail({ to: row.email, subject: INVITE_SUBJECT, text: inviteText(row.name, link), html: inviteHtml(row.name, link) });
    } catch (e) {
      await q(`UPDATE beta_invites SET sending_at = NULL WHERE code = $1`, [row.code]);
      throw e;
    }
    await q(`UPDATE beta_invites SET sent_at = NOW(), sending_at = NULL WHERE code = $1`, [row.code]);
    return json({ ok: true });
  });

  // "Not now" and "Undo" both take back an invite that nobody has used yet
  for (const [path, status] of [
    ['decline', 'declined'],
    ['reset', 'new'],
  ] as const) {
    route('POST', `/api/beta/answers/:id/${path}`, async (req, [id]) => {
      await requireOwner(req);
      if (await one(`SELECT 1 FROM beta_invites WHERE application_id = $1 AND used_at IS NOT NULL`, [id])) throw new HttpError(409, 'This person already joined TRAAX.');
      await q(`DELETE FROM beta_invites WHERE application_id = $1 AND used_at IS NULL`, [id]);
      await q(`UPDATE beta_applications SET status = $2 WHERE id = $1`, [id, status]);
      return json({ ok: true });
    });
  }

  route('DELETE', '/api/beta/answers/:id', async (req, [id]) => {
    await requireOwner(req);
    await q(`DELETE FROM beta_applications WHERE id = $1`, [id]);
    return json({ ok: true });
  });

  route('POST', '/api/beta/links', async (req) => {
    await requireOwner(req);
    const b = await readJson(req);
    return json({ code: await createInvite(null, str(b.label, 'Name', 1, 60)) }, 201);
  });

  route('DELETE', '/api/beta/links/([0-9a-zA-Z]{8})', async (req, [code]) => {
    await requireOwner(req);
    await q(`DELETE FROM beta_invites WHERE code = $1 AND application_id IS NULL AND used_at IS NULL`, [cleanCode(code)]);
    return json({ ok: true });
  });

  route('PUT', '/api/beta/signup', async (req) => {
    await requireOwner(req);
    const b = await readJson(req);
    if (typeof b.open !== 'boolean') throw new HttpError(400, 'Invalid value.');
    await q(`INSERT INTO app_kv (key, value) VALUES ('signup', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [b.open ? 'open' : 'invite']);
    return json({ open: b.open });
  });
}
