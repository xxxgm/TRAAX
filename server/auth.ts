import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { one, q } from './db';
import { HttpError, parseCookies } from './http';

export const SESSION_COOKIE = 'traax_session';
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  handle: string;
  hue: number;
  goal: string;
  level: string;
  gym: string;
  xp: number;
  avatar_v: number;
  created_at: string;
}

export const USER_COLUMNS = 'id, email, name, handle, hue, goal, level, gym, xp, avatar_v, created_at';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export function validateEmail(v: unknown): string {
  if (typeof v !== 'string') throw new HttpError(400, 'Email is required.');
  const e = v.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new HttpError(400, 'Please enter a valid email address.');
  return e;
}

export function validatePassword(v: unknown): string {
  if (typeof v !== 'string') throw new HttpError(400, 'Password is required.');
  if (v.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (v.length > 128) throw new HttpError(400, 'Password is too long.');
  if (!/[A-Za-z]/.test(v) || !/[0-9]/.test(v)) throw new HttpError(400, 'Password needs at least one letter and one number.');
  return v;
}

export function validateHandle(v: unknown): string {
  if (typeof v !== 'string') throw new HttpError(400, 'Username is required.');
  const h = v.trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9._]{3,20}$/.test(h)) throw new HttpError(400, 'Username must be 3 to 20 characters using letters, numbers, dots or underscores.');
  return h;
}

function isSecure(req: Request): boolean {
  try {
    const url = new URL(req.url);
    if (url.protocol === 'https:') return true;
    return (req.headers.get('x-forwarded-proto') ?? '').includes('https');
  } catch {
    return false;
  }
}

export function sessionCookie(req: Request, token: string): string {
  const parts = [`${SESSION_COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_DAYS * 86400}`];
  if (isSecure(req)) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(req: Request): string {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isSecure(req)) parts.push('Secure');
  return parts.join('; ');
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await q(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + ($3 || ' days')::interval)`, [hashToken(token), userId, String(SESSION_DAYS)]);
  // Opportunistic cleanup of expired sessions for this user.
  await q(`DELETE FROM sessions WHERE user_id = $1 AND expires_at < NOW()`, [userId]);
  return token;
}

export async function destroySession(req: Request): Promise<void> {
  const token = parseCookies(req.headers.get('cookie'))[SESSION_COOKIE];
  if (token) await q(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)]);
}

export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const token = parseCookies(req.headers.get('cookie'))[SESSION_COOKIE];
  if (!token || token.length > 100) return null;
  const user = await one<SessionUser>(
    `SELECT ${USER_COLUMNS.split(', ')
      .map((c) => `u.${c}`)
      .join(', ')}
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashToken(token)],
  );
  if (user) {
    // Track presence for "online mutuals", at most once a minute.
    await q(`UPDATE users SET last_seen_at = NOW() WHERE id = $1 AND last_seen_at < NOW() - INTERVAL '60 seconds'`, [user.id]);
  }
  return user;
}

export async function requireUser(req: Request): Promise<SessionUser> {
  const u = await getSessionUser(req);
  if (!u) throw new HttpError(401, 'Please sign in to continue.');
  return u;
}

const MAX_ATTEMPTS = 8;

export async function assertNotLocked(email: string): Promise<void> {
  const row = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM auth_attempts WHERE LOWER(email) = $1 AND created_at > NOW() - INTERVAL '15 minutes'`, [email]);
  if (row && Number(row.n) >= MAX_ATTEMPTS) throw new HttpError(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.');
}

export async function recordFailedAttempt(email: string): Promise<void> {
  await q(`INSERT INTO auth_attempts (email) VALUES ($1)`, [email]);
  await q(`DELETE FROM auth_attempts WHERE created_at < NOW() - INTERVAL '1 day'`);
}

export async function clearAttempts(email: string): Promise<void> {
  await q(`DELETE FROM auth_attempts WHERE LOWER(email) = $1`, [email]);
}

/**
 * TRAAX developers get a verified badge. Set TRAAX_DEVELOPERS to a comma separated list of
 * emails or usernames (for example "you@mail.com,@yourname"). Usernames cannot be changed in
 * the app, so either form is safe.
 */
const DEFAULT_DEVELOPERS: string[] = ['@gungmahesa', '@kanantachandra', '@ototbesi'];
const DEVELOPERS = new Set(
  [...DEFAULT_DEVELOPERS, ...(process.env.TRAAX_DEVELOPERS ?? '').split(',')]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

export function isDeveloper(email: string, handle: string): boolean {
  if (!DEVELOPERS.size) return false;
  return DEVELOPERS.has(email.toLowerCase()) || DEVELOPERS.has(`@${handle.toLowerCase()}`) || DEVELOPERS.has(handle.toLowerCase());
}

export function publicUser(u: SessionUser) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    handle: u.handle,
    hue: u.hue,
    goal: u.goal,
    level: u.level,
    gym: u.gym,
    xp: u.xp,
    avatarV: u.avatar_v ?? 0,
    dev: isDeveloper(u.email, u.handle),
    createdAt: u.created_at,
  };
}
