import {
  assertNotLocked,
  clearAttempts,
  clearCookie,
  createSession,
  destroySession,
  hashPassword,
  isDeveloper,
  publicUser,
  recordFailedAttempt,
  requireUser,
  getSessionUser,
  sessionCookie,
  USER_COLUMNS,
  validateEmail,
  validateHandle,
  validatePassword,
  verifyPassword,
  type SessionUser,
} from './auth';
import { claimInvite, cleanCode, inviteOnly, isOwner, registerBeta } from './beta';
import { dmUnread, registerChat } from './chat';
import { registerPostVideo } from './postVideo';
import { registerPush } from './push';
import { one, q, tx } from './db';
import { HttpError, int, json, optStr, readJson, str, uuid } from './http';

type Handler = (req: Request, params: string[]) => Promise<Response>;
interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

const UUIDP = '([0-9a-fA-F-]{36})';
const routes: Route[] = [];
function route(method: string, path: string, handler: Handler) {
  routes.push({ method, pattern: new RegExp(`^${path.replace(/:id/g, UUIDP)}$`), handler });
}

const GOALS = ['Muscle Gain', 'Strength', 'Endurance', 'Fat Loss & Fitness'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const KINDS = ['run', 'padel', 'gym'];

function hueFor(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

async function notify(userId: string, kind: 'mutual' | 'pr' | 'invite' | 'system', text: string, from: string | null) {
  await q(`INSERT INTO notifications (user_id, kind, text, from_user) VALUES ($1, $2, $3, $4)`, [userId, kind, text.slice(0, 280), from]);
}

async function isMutual(a: string, b: string): Promise<boolean> {
  const row = await one(
    `SELECT 1 FROM follows f1 JOIN follows f2 ON f2.follower_id = f1.followee_id AND f2.followee_id = f1.follower_id
      WHERE f1.follower_id = $1 AND f1.followee_id = $2`,
    [a, b],
  );
  return !!row;
}

// ---------------------------------------------------------------- auth
route('POST', '/api/auth/register', async (req) => {
  const b = await readJson(req);
  const locked = await inviteOnly();
  const invite = cleanCode(b.invite);
  if (locked && !invite) throw new HttpError(403, 'TRAAX is invite only until launch. Open the link from your invite email.');
  const email = validateEmail(b.email);
  const password = validatePassword(b.password);
  const name = str(b.name, 'Name', 2, 60);
  const handle = validateHandle(b.handle);
  const goal = GOALS.includes(String(b.goal)) ? String(b.goal) : 'Muscle Gain';
  const level = LEVELS.includes(String(b.level)) ? String(b.level) : 'Intermediate';
  if (await one(`SELECT 1 FROM users WHERE LOWER(email) = $1`, [email])) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  if (await one(`SELECT 1 FROM users WHERE LOWER(handle) = $1`, [handle])) throw new HttpError(409, 'That username is taken. Please choose another one.');
  // the owner's name can never be taken by someone else while the owner's account is away
  if (isOwner(email, handle) && (await one(`SELECT 1 FROM users LIMIT 1`))) throw new HttpError(409, 'That username is taken. Please choose another one.');
  const hash = await hashPassword(password);
  let user: SessionUser | null;
  try {
    user = await tx(async (c) => {
      const u = await one<SessionUser>(
        `INSERT INTO users (email, password_hash, name, handle, hue, goal, level) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${USER_COLUMNS}`,
        [email, hash, name, handle, hueFor(handle), goal, level],
        c,
      );
      if (locked) await claimInvite(invite, u!.id, c);
      await q(`INSERT INTO user_data (user_id, data) VALUES ($1, '{}'::jsonb)`, [u!.id], c);
      return u;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'That email or username is already registered.');
    throw e;
  }
  const token = await createSession(user!.id);
  return json({ user: publicUser(user!) }, 201, { 'set-cookie': sessionCookie(req, token) });
});

route('POST', '/api/auth/login', async (req) => {
  const b = await readJson(req);
  const email = validateEmail(b.email);
  if (typeof b.password !== 'string' || !b.password) throw new HttpError(400, 'Password is required.');
  await assertNotLocked(email);
  const row = await one<SessionUser & { password_hash: string }>(`SELECT ${USER_COLUMNS}, password_hash FROM users WHERE LOWER(email) = $1`, [email]);
  const ok = row ? await verifyPassword(b.password, row.password_hash) : false;
  if (!row || !ok) {
    await recordFailedAttempt(email);
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  await clearAttempts(email);
  const token = await createSession(row.id);
  return json({ user: publicUser(row) }, 200, { 'set-cookie': sessionCookie(req, token) });
});

route('POST', '/api/auth/logout', async (req) => {
  await destroySession(req);
  return json({ ok: true }, 200, { 'set-cookie': clearCookie(req) });
});

route('GET', '/api/auth/session', async (req) => {
  const u = await getSessionUser(req);
  return json({ signedIn: !!u });
});

route('GET', '/api/auth/me', async (req) => {
  const u = await requireUser(req);
  return json({ user: publicUser(u), owner: isOwner(u.email, u.handle) });
});

route('POST', '/api/auth/password', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const row = await one<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = $1`, [u.id]);
  if (typeof b.current !== 'string' || !row || !(await verifyPassword(b.current, row.password_hash))) throw new HttpError(401, 'Current password is incorrect.');
  const next = validatePassword(b.next);
  await q(`UPDATE users SET password_hash = $2 WHERE id = $1`, [u.id, await hashPassword(next)]);
  return json({ ok: true });
});

route('DELETE', '/api/account', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const row = await one<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = $1`, [u.id]);
  if (typeof b.password !== 'string' || !row || !(await verifyPassword(b.password, row.password_hash))) throw new HttpError(401, 'Password is incorrect.');
  await q(`DELETE FROM users WHERE id = $1`, [u.id]);
  return json({ ok: true }, 200, { 'set-cookie': clearCookie(req) });
});

route('PATCH', '/api/profile', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const name = b.name !== undefined ? str(b.name, 'Name', 2, 60) : u.name;
  const goal = b.goal !== undefined && GOALS.includes(String(b.goal)) ? String(b.goal) : u.goal;
  const level = b.level !== undefined && LEVELS.includes(String(b.level)) ? String(b.level) : u.level;
  const gym = b.gym !== undefined ? optStr(b.gym, 'Home gym', 80) : u.gym;
  const user = await one<SessionUser>(`UPDATE users SET name = $2, goal = $3, level = $4, gym = $5 WHERE id = $1 RETURNING ${USER_COLUMNS}`, [u.id, name, goal, level, gym]);
  return json({ user: publicUser(user!) });
});

// ---------------------------------------------------------------- personal data
route('GET', '/api/data', async (req) => {
  const u = await requireUser(req);
  const row = await one<{ data: unknown; revision: number }>(`SELECT data, revision FROM user_data WHERE user_id = $1`, [u.id]);
  const photos = await q<{ kind: string; data_url: string }>(`SELECT kind, data_url FROM user_photos WHERE user_id = $1`, [u.id]);
  return json({
    user: publicUser(u),
    data: row?.data ?? {},
    revision: row?.revision ?? 0,
    photos: Object.fromEntries(photos.map((p) => [p.kind, p.data_url])),
  });
});

route('PUT', '/api/data', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req, 3 * 1024 * 1024);
  if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) throw new HttpError(400, 'Data must be an object.');
  const base = typeof b.revision === 'number' ? b.revision : -1;
  const stats = b.stats && typeof b.stats === 'object' && !Array.isArray(b.stats) ? b.stats : {};
  const xp = int(b.xp ?? 0, 'XP', 0, 10_000_000);
  const row = await one<{ revision: number }>(
    `UPDATE user_data SET data = $2::jsonb, revision = revision + 1, updated_at = NOW()
      WHERE user_id = $1 AND ($3::int < 0 OR revision = $3::int) RETURNING revision`,
    [u.id, JSON.stringify(b.data), base],
  );
  if (!row) {
    const cur = await one<{ data: unknown; revision: number }>(`SELECT data, revision FROM user_data WHERE user_id = $1`, [u.id]);
    if (!cur) {
      const ins = await one<{ revision: number }>(`INSERT INTO user_data (user_id, data, revision) VALUES ($1, $2::jsonb, 1) RETURNING revision`, [u.id, JSON.stringify(b.data)]);
      await q(`UPDATE users SET stats = $2::jsonb, xp = $3 WHERE id = $1`, [u.id, JSON.stringify(stats), xp]);
      return json({ revision: ins!.revision });
    }
    return json({ error: 'Your data changed on another device. The latest version has been loaded.', data: cur.data, revision: cur.revision }, 409);
  }
  await q(`UPDATE users SET stats = $2::jsonb, xp = $3 WHERE id = $1`, [u.id, JSON.stringify(stats), xp]);
  return json({ revision: row.revision });
});

route('PUT', '/api/photos', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req, 2 * 1024 * 1024);
  const kind = b.kind === 'before' || b.kind === 'after' ? b.kind : null;
  if (!kind) throw new HttpError(400, 'Photo kind must be before or after.');
  if (b.dataUrl === null) {
    await q(`DELETE FROM user_photos WHERE user_id = $1 AND kind = $2`, [u.id, kind]);
    return json({ ok: true });
  }
  if (typeof b.dataUrl !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(b.dataUrl)) throw new HttpError(400, 'Photo must be a JPEG, PNG or WebP image.');
  await q(
    `INSERT INTO user_photos (user_id, kind, data_url) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, kind) DO UPDATE SET data_url = EXCLUDED.data_url, updated_at = NOW()`,
    [u.id, kind, b.dataUrl],
  );
  return json({ ok: true });
});

// ---------------------------------------------------------------- profile photo
route('PUT', '/api/avatar', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req, 1024 * 1024);
  const m = typeof b.dataUrl === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(b.dataUrl) : null;
  if (!m) throw new HttpError(400, 'Photo must be a JPEG, PNG or WebP image.');
  const data = Buffer.from(m[2], 'base64');
  if (data.length > 600 * 1024) throw new HttpError(413, 'That photo is too large. Try a smaller one.');
  const row = await tx(async (c) => {
    await q(
      `INSERT INTO user_avatars (user_id, mime, data) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = NOW()`,
      [u.id, m[1], data],
      c,
    );
    // A fresh stamp every time, so a removed then re-added photo never hits a stale cache.
    return one<{ avatar_v: number }>(`UPDATE users SET avatar_v = GREATEST(avatar_v + 1, EXTRACT(EPOCH FROM NOW())::int) WHERE id = $1 RETURNING avatar_v`, [u.id], c);
  });
  return json({ avatarV: row!.avatar_v });
});

route('DELETE', '/api/avatar', async (req) => {
  const u = await requireUser(req);
  await q(`DELETE FROM user_avatars WHERE user_id = $1`, [u.id]);
  await q(`UPDATE users SET avatar_v = 0 WHERE id = $1`, [u.id]);
  return json({ avatarV: 0 });
});

route('GET', '/api/users/:id/avatar', async (req, [id]) => {
  await requireUser(req);
  const m = await one<{ mime: string; data: Buffer }>(`SELECT mime, data FROM user_avatars WHERE user_id = $1`, [uuid(id, 'user')]);
  if (!m) throw new HttpError(404, 'Photo not found.');
  return new Response(new Uint8Array(m.data), { headers: { 'content-type': m.mime, 'cache-control': 'private, max-age=31536000, immutable' } });
});

function cleanPoints(v: unknown, max: number): [number, number][] {
  if (!Array.isArray(v)) return [];
  const out: [number, number][] = [];
  for (const p of v.slice(-max)) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const lat = Number(p[0]);
    const lng = Number(p[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) out.push([Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]);
  }
  return out;
}

function cleanGps(v: unknown) {
  if (!v || typeof v !== 'object') return null;
  const g = v as Record<string, unknown>;
  const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : 0);
  return {
    label: typeof g.label === 'string' ? g.label.slice(0, 40) : 'Run',
    points: cleanPoints(g.points, 300),
    distanceKm: Math.round(num(g.distanceKm, 0, 1000) * 1000) / 1000,
    movingSec: Math.round(num(g.movingSec, 0, 86400 * 2)),
    startedAt: typeof g.startedAt === 'number' && g.startedAt > 0 ? Math.round(g.startedAt) : null,
    tracking: g.tracking === true,
    updatedAt: Date.now(),
  };
}

route('PUT', '/api/live', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const live = {
    title: optStr(b.title, 'Title', 80),
    activity: optStr(b.activity, 'Activity', 80),
    progress: int(b.progress ?? 0, 'Progress', 0, 100),
    restEndsAt: typeof b.restEndsAt === 'number' && b.restEndsAt > 0 ? Math.round(b.restEndsAt) : null,
    partnerId: typeof b.partnerId === 'string' && /^[0-9a-f-]{36}$/i.test(b.partnerId) ? b.partnerId : null,
    gps: cleanGps(b.gps),
  };
  await q(`UPDATE users SET live = $2::jsonb, live_at = NOW(), last_seen_at = NOW() WHERE id = $1`, [u.id, JSON.stringify(live)]);
  return json({ ok: true });
});

route('DELETE', '/api/live', async (req) => {
  const u = await requireUser(req);
  await q(`UPDATE users SET live = NULL, live_at = NULL WHERE id = $1`, [u.id]);
  return json({ ok: true });
});

route('GET', '/api/live/:id', async (req, [id]) => {
  const u = await requireUser(req);
  if (!(await isMutual(u.id, id))) throw new HttpError(403, 'You can only follow live sessions of mutuals.');
  const row = await one<{ live: unknown; live_at: string | null; last_seen_at: string }>(`SELECT live, live_at, last_seen_at FROM users WHERE id = $1`, [id]);
  const fresh = row?.live_at && Date.now() - new Date(row.live_at).getTime() < 120_000;
  return json({ live: fresh ? row!.live : null, lastSeenAt: row?.last_seen_at ?? null });
});

// ---------------------------------------------------------------- social snapshot
interface UserRow {
  id: string;
  name: string;
  handle: string;
  hue: number;
  gym: string;
  xp: number;
  stats: Record<string, unknown>;
  live: Record<string, unknown> | null;
  live_at: string | null;
  last_seen_at: string;
  i_follow: boolean;
  follows_me: boolean;
}

type Look = Map<string, { av: number; dev: boolean }>;

/** Profile photo version and developer badge for a set of users, in one query. */
async function looks(ids: (string | null | undefined)[]): Promise<Look> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  const out: Look = new Map();
  if (!list.length) return out;
  const rows = await q<{ id: string; email: string; handle: string; avatar_v: number }>(`SELECT id, email, handle, avatar_v FROM users WHERE id = ANY($1::uuid[])`, [list]);
  for (const r of rows) out.set(r.id, { av: r.avatar_v ?? 0, dev: isDeveloper(r.email, r.handle) });
  return out;
}

function friendDto(r: UserRow, look?: Look) {
  const fresh = r.live_at && Date.now() - new Date(r.live_at).getTime() < 120_000;
  const l = look?.get(r.id);
  return {
    id: r.id,
    name: r.name,
    handle: r.handle,
    hue: r.hue,
    av: l?.av ?? 0,
    dev: l?.dev ?? false,
    gym: r.gym,
    xp: r.xp,
    status: r.i_follow && r.follows_me ? 'mutual' : r.i_follow ? 'following' : 'follower',
    stats: r.stats ?? {},
    live: fresh ? r.live : null,
    lastSeenAt: r.last_seen_at,
  };
}

route('GET', '/api/social', async (req) => {
  const u = await requireUser(req);
  const friends = await q<UserRow>(
    `SELECT u.id, u.name, u.handle, u.hue, u.gym, u.xp, u.stats, u.live, u.live_at, u.last_seen_at,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = u.id) AS i_follow,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = u.id AND f.followee_id = $1) AS follows_me
       FROM users u
      WHERE u.id IN (SELECT followee_id FROM follows WHERE follower_id = $1 UNION SELECT follower_id FROM follows WHERE followee_id = $1)
      ORDER BY u.name`,
    [u.id],
  );
  const posts = await q<{
    id: string;
    user_id: string;
    privacy: string;
    payload: Record<string, unknown>;
    created_at: string;
    name: string;
    hue: number;
    claps: string;
    clapped: boolean;
    close: boolean;
  }>(
    `SELECT p.id, p.user_id, p.privacy, p.payload, p.created_at, a.name, a.hue,
            (p.user_id = $1 OR p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1)) AS close,
            (SELECT COUNT(*) FROM post_claps c WHERE c.post_id = p.id)::text AS claps,
            EXISTS (SELECT 1 FROM post_claps c WHERE c.post_id = p.id AND c.user_id = $1) AS clapped
       FROM posts p JOIN users a ON a.id = p.user_id
      WHERE p.user_id = $1
         OR (p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1)
             AND (p.privacy = 'public' OR p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1)))
      ORDER BY p.created_at DESC
      LIMIT 80`,
    [u.id],
  );
  const ids = posts.map((p) => p.id);
  const comments = ids.length
    ? await q<{ id: string; post_id: string; user_id: string; text: string; created_at: string; name: string; hue: number }>(
        `SELECT c.id, c.post_id, c.user_id, c.text, c.created_at, a.name, a.hue
           FROM post_comments c JOIN users a ON a.id = c.user_id
          WHERE c.post_id = ANY($1::uuid[]) ORDER BY c.created_at`,
        [ids],
      )
    : [];
  const notifications = await q<{ id: string; kind: string; text: string; from_user: string | null; read: boolean; created_at: string; name: string | null; hue: number | null }>(
    `SELECT n.id, n.kind, n.text, n.from_user, n.read, n.created_at, a.name, a.hue
       FROM notifications n LEFT JOIN users a ON a.id = n.from_user
      WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT 60`,
    [u.id],
  );
  const clubs = await q<{ id: string; name: string; kind: string; place: string; members: string; joined: boolean; created_by: string | null }>(
    `SELECT c.id, c.name, c.kind, c.place, c.created_by,
            (SELECT COUNT(*) FROM club_members m WHERE m.club_id = c.id)::text AS members,
            EXISTS (SELECT 1 FROM club_members m WHERE m.club_id = c.id AND m.user_id = $1) AS joined
       FROM clubs c ORDER BY joined DESC, c.created_at DESC LIMIT 100`,
    [u.id],
  );
  const events = await q<{ id: string; club_id: string; title: string; starts_at: string; place: string; slots: number; details: string; taken: string; registered: boolean }>(
    `SELECT e.id, e.club_id, e.title, e.starts_at, e.place, e.slots, e.details,
            (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id)::text AS taken,
            EXISTS (SELECT 1 FROM event_registrations r WHERE r.event_id = e.id AND r.user_id = $1) AS registered
       FROM club_events e
      WHERE e.starts_at > NOW() - INTERVAL '1 day'
      ORDER BY e.starts_at LIMIT 100`,
    [u.id],
  );
  const polls = await q<{ id: string; user_id: string; question: string; closed: boolean; created_at: string; name: string; hue: number }>(
    `SELECT p.id, p.user_id, p.question, p.closed, p.created_at, a.name, a.hue
       FROM polls p JOIN users a ON a.id = p.user_id
      WHERE p.created_at > NOW() - INTERVAL '30 days'
        AND (p.user_id = $1 OR (
             p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1)
         AND p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1)))
      ORDER BY p.created_at DESC LIMIT 20`,
    [u.id],
  );
  const pollIds = polls.map((p) => p.id);
  const options = pollIds.length ? await q<{ id: string; poll_id: string; restaurant_id: string }>(`SELECT id, poll_id, restaurant_id FROM poll_options WHERE poll_id = ANY($1::uuid[])`, [pollIds]) : [];
  const votes = pollIds.length
    ? await q<{ poll_id: string; option_id: string; user_id: string; name: string; hue: number }>(
        `SELECT v.poll_id, v.option_id, v.user_id, a.name, a.hue FROM poll_votes v JOIN users a ON a.id = v.user_id WHERE v.poll_id = ANY($1::uuid[])`,
        [pollIds],
      )
    : [];

  const people: Record<string, { name: string; hue: number; av?: number; dev?: boolean }> = {};
  const addPerson = (id: string | null, name: string | null, hue: number | null) => {
    if (id && name) people[id] = { name, hue: hue ?? 90 };
  };
  friends.forEach((f) => addPerson(f.id, f.name, f.hue));
  posts.forEach((p) => addPerson(p.user_id, p.name, p.hue));
  comments.forEach((c) => addPerson(c.user_id, c.name, c.hue));
  notifications.forEach((n) => addPerson(n.from_user, n.name, n.hue));
  polls.forEach((p) => addPerson(p.user_id, p.name, p.hue));
  const tagIds = [...new Set(posts.flatMap((p) => (Array.isArray(p.payload.tags) ? (p.payload.tags as string[]) : [])))].filter((id) => !people[id]);
  if (tagIds.length) {
    const tagged = await q<{ id: string; name: string; hue: number }>(`SELECT id, name, hue FROM users WHERE id = ANY($1::uuid[])`, [tagIds]);
    tagged.forEach((t) => addPerson(t.id, t.name, t.hue));
  }
  votes.forEach((v) => addPerson(v.user_id, v.name, v.hue));
  const look = await looks(Object.keys(people));
  for (const [id, l] of look) {
    if (people[id]) Object.assign(people[id], l.av ? { av: l.av } : {}, l.dev ? { dev: true } : {});
  }

  return json({
    meId: u.id,
    dmUnread: await dmUnread(u.id),
    friends: friends.map((f) => friendDto(f, look)),
    people,
    posts: posts.map((p) => ({
      ...withoutPrivateMedia(p.payload, p.close),
      id: p.id,
      author: p.user_id,
      at: p.created_at,
      privacy: p.privacy,
      claps: Number(p.claps),
      clapped: p.clapped,
      comments: comments.filter((c) => c.post_id === p.id).map((c) => ({ id: c.id, author: c.user_id, text: c.text, at: c.created_at })),
    })),
    notifications: notifications.map((n) => ({ id: n.id, kind: n.kind, text: n.text, at: n.created_at, read: n.read, from: n.from_user ?? undefined })),
    clubs: clubs.map((c) => ({ id: c.id, name: c.name, kind: c.kind, place: c.place, members: Number(c.members), joined: c.joined, mine: c.created_by === u.id })),
    events: events.map((e) => ({ id: e.id, clubId: e.club_id, title: e.title, when: e.starts_at, place: e.place, slots: e.slots, taken: Number(e.taken), registered: e.registered, details: e.details })),
    polls: polls.map((p) => ({
      id: p.id,
      owner: p.user_id,
      question: p.question,
      createdAt: p.created_at,
      closed: p.closed,
      options: options
        .filter((o) => o.poll_id === p.id)
        .map((o) => ({ id: o.id, restaurantId: o.restaurant_id, voters: votes.filter((v) => v.option_id === o.id).map((v) => v.user_id) })),
    })),
  });
});

route('GET', '/api/users/search', async (req) => {
  const u = await requireUser(req);
  const term = (new URL(req.url).searchParams.get('q') ?? '').trim().toLowerCase().replace(/^@/, '').slice(0, 40);
  if (term.length < 2) return json({ users: [] });
  const like = `%${term.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const rows = await q<UserRow>(
    `SELECT u.id, u.name, u.handle, u.hue, u.gym, u.xp, u.stats, u.live, u.live_at, u.last_seen_at,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = u.id) AS i_follow,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = u.id AND f.followee_id = $1) AS follows_me
       FROM users u
      WHERE u.id <> $1 AND (LOWER(u.handle) LIKE $2 OR LOWER(u.name) LIKE $2)
      ORDER BY (LOWER(u.handle) = $3) DESC, u.name LIMIT 20`,
    [u.id, like, term],
  );
  const look = await looks(rows.map((r) => r.id));
  return json({ users: rows.map((r) => ({ ...friendDto(r, look), status: r.i_follow && r.follows_me ? 'mutual' : r.i_follow ? 'following' : r.follows_me ? 'follower' : 'none', live: null })) });
});

route('POST', '/api/follow/:id', async (req, [id]) => {
  const u = await requireUser(req);
  const target = uuid(id, 'user');
  if (target === u.id) throw new HttpError(400, 'You cannot follow yourself.');
  const exists = await one(`SELECT 1 FROM users WHERE id = $1`, [target]);
  if (!exists) throw new HttpError(404, 'User not found.');
  const inserted = await q(`INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING 1`, [u.id, target]);
  if (inserted.length) {
    const mutual = await isMutual(u.id, target);
    await notify(target, 'mutual', mutual ? `${u.name} followed you back. You are now mutuals.` : `${u.name} started following you.`, u.id);
  }
  return json({ ok: true, mutual: await isMutual(u.id, target) });
});

route('DELETE', '/api/follow/:id', async (req, [id]) => {
  const u = await requireUser(req);
  await q(`DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2`, [u.id, uuid(id, 'user')]);
  return json({ ok: true });
});

route('GET', '/api/users/:id', async (req, [id]) => {
  const u = await requireUser(req);
  const r = await one<UserRow>(
    `SELECT u.id, u.name, u.handle, u.hue, u.gym, u.xp, u.stats, u.live, u.live_at, u.last_seen_at,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = u.id) AS i_follow,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = u.id AND f.followee_id = $1) AS follows_me
       FROM users u WHERE u.id = $2`,
    [u.id, uuid(id, 'user')],
  );
  if (!r) throw new HttpError(404, 'User not found.');
  const routines = await q<{ payload: Record<string, unknown> }>(
    `SELECT payload FROM posts WHERE user_id = $1 AND payload->'routine' IS NOT NULL AND (privacy = 'public' OR $2::boolean) ORDER BY created_at DESC LIMIT 5`,
    [r.id, r.i_follow && r.follows_me],
  );
  return json({ user: friendDto(r, await looks([r.id])), routines: routines.map((p) => p.payload.routine).filter(Boolean) });
});

route('POST', '/api/invite/:id', async (req, [id]) => {
  const u = await requireUser(req);
  const target = uuid(id, 'user');
  if (!(await isMutual(u.id, target))) throw new HttpError(403, 'You can only invite mutuals.');
  await notify(target, 'invite', `${u.name} invited you to work out together.`, u.id);
  return json({ ok: true });
});

// ---------------------------------------------------------------- posts
/** A post can keep its photo or video for mutuals only, even when the post itself is public. */
function withoutPrivateMedia(payload: Record<string, unknown>, close: boolean): Record<string, unknown> {
  if (close || payload.mediaPrivacy !== 'mutuals') return payload;
  const out = { ...payload };
  delete out.media;
  delete out.video;
  return out;
}

async function canSeePostMedia(userId: string, postId: string): Promise<{ user_id: string } | null> {
  return one<{ user_id: string }>(
    `SELECT p.user_id FROM posts p
      WHERE p.id = $2 AND (p.user_id = $1
         OR (p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1)
             AND (p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1)
                  OR (p.privacy = 'public' AND COALESCE(p.payload->>'mediaPrivacy', '') <> 'mutuals'))))`,
    [userId, postId],
  );
}

async function canSeePost(userId: string, postId: string): Promise<{ user_id: string } | null> {
  return one<{ user_id: string }>(
    `SELECT p.user_id FROM posts p
      WHERE p.id = $2 AND (p.user_id = $1
         OR (p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1)
             AND (p.privacy = 'public' OR p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1))))`,
    [userId, postId],
  );
}

const POST_KEYS = ['title', 'caption', 'kind', 'durationMin', 'volume', 'distanceKm', 'exercises', 'location', 'scene', 'routine', 'pr', 'route', 'durationSec'];
const CATEGORIES = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Full Body', 'Cardio', 'Sports', 'Mobility'];

route('POST', '/api/posts', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req, 3 * 1024 * 1024);
  const caption = optStr(b.caption, 'Caption', 500);
  const title = optStr(b.title, 'Title', 120);
  const media = parseMedia(b.media);
  if (!caption && !title && !media) throw new HttpError(400, 'Write something before posting.');
  const payload: Record<string, unknown> = {};
  for (const k of POST_KEYS) if (b[k] !== undefined) payload[k] = b[k];
  payload.caption = caption;
  payload.title = title;
  if (media) payload.media = Object.keys(media);
  if (typeof b.category === 'string' && CATEGORIES.includes(b.category)) payload.category = b.category;
  if (b.mediaPrivacy === 'mutuals') payload.mediaPrivacy = 'mutuals';
  if (b.card && typeof b.card === 'object') {
    const c = b.card as Record<string, unknown>;
    if (typeof c.v === 'string' && ['photo', 'stats', 'hero', 'run', 'pr', 'list'].includes(c.v)) {
      const sets = typeof c.sets === 'number' && Number.isFinite(c.sets) ? Math.max(0, Math.min(999, Math.round(c.sets))) : 0;
      const prs = Array.isArray(c.prs) ? c.prs.filter((x): x is string => typeof x === 'string').slice(0, 5).map((x) => x.slice(0, 120)) : [];
      payload.card = { v: c.v, sets, prs };
    }
  }
  // tagged partners must be mutuals
  const tagIds = Array.isArray(b.tags) ? [...new Set(b.tags.filter((t): t is string => typeof t === 'string' && /^[0-9a-f-]{36}$/i.test(t)))].slice(0, 10) : [];
  const tags: string[] = [];
  for (const t of tagIds) if (t !== u.id && (await isMutual(u.id, t))) tags.push(t);
  if (tags.length) payload.tags = tags;
  const privacy = b.privacy === 'public' ? 'public' : 'mutuals';
  const row = await one<{ id: string; created_at: string }>(`INSERT INTO posts (user_id, privacy, payload) VALUES ($1, $2, $3::jsonb) RETURNING id, created_at`, [u.id, privacy, JSON.stringify(payload)]);
  if (media) for (const [side, m] of Object.entries(media)) await q(`INSERT INTO post_media (post_id, side, mime, data) VALUES ($1, $2, $3, $4)`, [row!.id, side, m.mime, m.data]);
  for (const t of tags) await notify(t, 'mutual', `${u.name} tagged you in a workout. ${title.slice(0, 80)}`, u.id);
  if (typeof b.pr === 'string' && b.pr) {
    const mutuals = await q<{ id: string }>(
      `SELECT f1.followee_id AS id FROM follows f1 JOIN follows f2 ON f2.follower_id = f1.followee_id AND f2.followee_id = f1.follower_id WHERE f1.follower_id = $1`,
      [u.id],
    );
    for (const m of mutuals) await notify(m.id, 'pr', `${u.name} hit a new PR. ${String(b.pr).slice(0, 80)}`, u.id);
  }
  return json({ id: row!.id, at: row!.created_at }, 201);
});

/** Accepts { a, b } as base64 image data URLs, at most 1.5 MB each once decoded. */
function parseMedia(v: unknown): Record<string, { mime: string; data: Buffer }> | null {
  if (!v || typeof v !== 'object') return null;
  const out: Record<string, { mime: string; data: Buffer }> = {};
  for (const side of ['a', 'b']) {
    const raw = (v as Record<string, unknown>)[side];
    if (raw === undefined || raw === null) continue;
    const m = typeof raw === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(raw) : null;
    if (!m) throw new HttpError(400, 'Photos must be JPEG, PNG or WebP images.');
    const data = Buffer.from(m[2], 'base64');
    if (data.length > 1.5 * 1024 * 1024) throw new HttpError(413, 'A photo is too large. Try again with a smaller one.');
    out[side] = { mime: m[1], data };
  }
  if (!out.a) return null;
  return out;
}

route('GET', '/api/posts/:id/media/(a|b)', async (req, [id, side]) => {
  const u = await requireUser(req);
  if (!(await canSeePostMedia(u.id, id))) throw new HttpError(404, 'Photo not found.');
  const m = await one<{ mime: string; data: Buffer }>(`SELECT mime, data FROM post_media WHERE post_id = $1 AND side = $2`, [id, side]);
  if (!m) throw new HttpError(404, 'Photo not found.');
  return new Response(new Uint8Array(m.data), { headers: { 'content-type': m.mime, 'cache-control': 'private, max-age=604800, immutable' } });
});

/**
 * Edits a post. The caption, title, place, who can see it and the photo can change.
 * The workout itself (exercises, volume, time, distance, route, PR) is locked.
 */
route('PATCH', '/api/posts/:id', async (req, [id]) => {
  const u = await requireUser(req);
  const b = await readJson(req, 3 * 1024 * 1024);
  const p = await one<{ payload: Record<string, unknown>; privacy: string }>(`SELECT payload, privacy FROM posts WHERE id = $1 AND user_id = $2`, [id, u.id]);
  if (!p) throw new HttpError(404, 'Post not found.');
  const payload = { ...p.payload };
  if (b.caption !== undefined) payload.caption = optStr(b.caption, 'Caption', 500);
  if (b.title !== undefined) payload.title = optStr(b.title, 'Title', 120) || payload.title;
  if (b.location !== undefined) payload.location = optStr(b.location, 'Place', 80);
  let privacy = p.privacy;
  if (b.privacy === 'public' || b.privacy === 'mutuals') privacy = b.privacy;
  if (b.category !== undefined) {
    if (typeof b.category === 'string' && CATEGORIES.includes(b.category)) payload.category = b.category;
    else delete payload.category;
  }
  if (b.mediaPrivacy !== undefined) {
    if (b.mediaPrivacy === 'mutuals') payload.mediaPrivacy = 'mutuals';
    else delete payload.mediaPrivacy;
  }
  if (b.media === null) {
    await q(`DELETE FROM post_media WHERE post_id = $1`, [id]);
    delete payload.media;
  } else if (b.media !== undefined) {
    const media = parseMedia(b.media);
    if (media) {
      await q(`DELETE FROM post_media WHERE post_id = $1`, [id]);
      for (const [side, m] of Object.entries(media)) await q(`INSERT INTO post_media (post_id, side, mime, data) VALUES ($1, $2, $3, $4)`, [id, side, m.mime, m.data]);
      payload.media = Object.keys(media);
      payload.mediaV = Date.now();
      // a photo replaces a video
      await q(`DELETE FROM post_video WHERE post_id = $1`, [id]);
      await q(`DELETE FROM post_video_chunks WHERE post_id = $1`, [id]);
      delete payload.video;
    }
  }
  if (!payload.caption && !payload.title && !payload.media && !payload.video) throw new HttpError(400, 'A post needs a caption, a title or a photo.');
  payload.editedAt = new Date().toISOString();
  await q(`UPDATE posts SET payload = $2::jsonb, privacy = $3 WHERE id = $1`, [id, JSON.stringify(payload), privacy]);
  return json({ ok: true, editedAt: payload.editedAt });
});

route('DELETE', '/api/posts/:id', async (req, [id]) => {
  const u = await requireUser(req);
  await q(`DELETE FROM posts WHERE id = $1 AND user_id = $2`, [id, u.id]);
  return json({ ok: true });
});

route('POST', '/api/posts/:id/clap', async (req, [id]) => {
  const u = await requireUser(req);
  const post = await canSeePost(u.id, id);
  if (!post) throw new HttpError(404, 'Post not found.');
  const removed = await q(`DELETE FROM post_claps WHERE post_id = $1 AND user_id = $2 RETURNING 1`, [id, u.id]);
  if (!removed.length) {
    await q(`INSERT INTO post_claps (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, u.id]);
    if (post.user_id !== u.id) await notify(post.user_id, 'mutual', `${u.name} clapped for your workout.`, u.id);
  }
  const c = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM post_claps WHERE post_id = $1`, [id]);
  return json({ clapped: !removed.length, claps: Number(c?.n ?? 0) });
});

route('POST', '/api/posts/:id/comments', async (req, [id]) => {
  const u = await requireUser(req);
  const post = await canSeePost(u.id, id);
  if (!post) throw new HttpError(404, 'Post not found.');
  const b = await readJson(req);
  const text = str(b.text, 'Comment', 1, 500);
  const row = await one<{ id: string; created_at: string }>(`INSERT INTO post_comments (post_id, user_id, text) VALUES ($1, $2, $3) RETURNING id, created_at`, [id, u.id, text]);
  if (post.user_id !== u.id) await notify(post.user_id, 'mutual', `${u.name} commented on your post. ${text.slice(0, 80)}`, u.id);
  return json({ id: row!.id, author: u.id, text, at: row!.created_at }, 201);
});

// ---------------------------------------------------------------- notifications
route('POST', '/api/notifications/read', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  if (Array.isArray(b.ids) && b.ids.length) {
    const ids = b.ids.filter((x): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 100);
    await q(`UPDATE notifications SET read = TRUE WHERE user_id = $1 AND id = ANY($2::uuid[])`, [u.id, ids]);
  } else {
    await q(`UPDATE notifications SET read = TRUE WHERE user_id = $1`, [u.id]);
  }
  return json({ ok: true });
});

// ---------------------------------------------------------------- clubs & events
route('POST', '/api/clubs', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const name = str(b.name, 'Club name', 3, 60);
  const kind = KINDS.includes(String(b.kind)) ? String(b.kind) : 'gym';
  const place = optStr(b.place, 'Place', 100);
  const club = await tx(async (c) => {
    const row = await one<{ id: string }>(`INSERT INTO clubs (name, kind, place, created_by) VALUES ($1, $2, $3, $4) RETURNING id`, [name, kind, place, u.id], c);
    await q(`INSERT INTO club_members (club_id, user_id) VALUES ($1, $2)`, [row!.id, u.id], c);
    return row!;
  });
  return json({ id: club.id }, 201);
});

route('POST', '/api/clubs/:id/join', async (req, [id]) => {
  const u = await requireUser(req);
  if (!(await one(`SELECT 1 FROM clubs WHERE id = $1`, [id]))) throw new HttpError(404, 'Club not found.');
  await q(`INSERT INTO club_members (club_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, u.id]);
  return json({ ok: true });
});

route('DELETE', '/api/clubs/:id/join', async (req, [id]) => {
  const u = await requireUser(req);
  await q(`DELETE FROM club_members WHERE club_id = $1 AND user_id = $2`, [id, u.id]);
  return json({ ok: true });
});

route('POST', '/api/clubs/:id/events', async (req, [id]) => {
  const u = await requireUser(req);
  if (!(await one(`SELECT 1 FROM club_members WHERE club_id = $1 AND user_id = $2`, [id, u.id]))) throw new HttpError(403, 'Join the club before creating events.');
  const b = await readJson(req);
  const title = str(b.title, 'Event title', 3, 80);
  const when = new Date(String(b.when ?? ''));
  if (isNaN(when.getTime())) throw new HttpError(400, 'Please choose a valid date and time.');
  if (when.getTime() < Date.now() - 3600_000) throw new HttpError(400, 'Event time must be in the future.');
  const place = optStr(b.place, 'Place', 100);
  const details = optStr(b.details, 'Details', 500);
  const slots = int(b.slots ?? 10, 'Slots', 1, 500);
  const row = await one<{ id: string }>(
    `INSERT INTO club_events (club_id, title, starts_at, place, slots, details, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [id, title, when.toISOString(), place, slots, details, u.id],
  );
  await q(`INSERT INTO event_registrations (event_id, user_id) VALUES ($1, $2)`, [row!.id, u.id]);
  return json({ id: row!.id }, 201);
});

route('POST', '/api/events/:id/register', async (req, [id]) => {
  const u = await requireUser(req);
  const out = await tx(async (c) => {
    const ev = await one<{ slots: number }>(`SELECT slots FROM club_events WHERE id = $1 FOR UPDATE`, [id], c);
    if (!ev) throw new HttpError(404, 'Event not found.');
    const removed = await q(`DELETE FROM event_registrations WHERE event_id = $1 AND user_id = $2 RETURNING 1`, [id, u.id], c);
    if (removed.length) return { registered: false };
    const taken = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM event_registrations WHERE event_id = $1`, [id], c);
    if (Number(taken?.n ?? 0) >= ev.slots) throw new HttpError(409, 'This event is already full.');
    await q(`INSERT INTO event_registrations (event_id, user_id) VALUES ($1, $2)`, [id, u.id], c);
    return { registered: true };
  });
  return json(out);
});

route('GET', '/api/clubs/:id/messages', async (req, [id]) => {
  const u = await requireUser(req);
  if (!(await one(`SELECT 1 FROM club_members WHERE club_id = $1 AND user_id = $2`, [id, u.id]))) throw new HttpError(403, 'Join the club to read the squad chat.');
  const rows = await q<{ id: string; user_id: string; text: string; created_at: string; name: string; hue: number }>(
    `SELECT * FROM (
       SELECT m.id, m.user_id, m.text, m.created_at, a.name, a.hue FROM club_messages m JOIN users a ON a.id = m.user_id
        WHERE m.club_id = $1 ORDER BY m.created_at DESC LIMIT 100) t ORDER BY created_at`,
    [id],
  );
  const people: Record<string, { name: string; hue: number; av?: number; dev?: boolean }> = {};
  rows.forEach((r) => (people[r.user_id] = { name: r.name, hue: r.hue }));
  for (const [pid, l] of await looks(Object.keys(people))) Object.assign(people[pid], { av: l.av, dev: l.dev });
  return json({ messages: rows.map((r) => ({ id: r.id, clubId: id, author: r.user_id, text: r.text, at: r.created_at })), people });
});

route('POST', '/api/clubs/:id/messages', async (req, [id]) => {
  const u = await requireUser(req);
  if (!(await one(`SELECT 1 FROM club_members WHERE club_id = $1 AND user_id = $2`, [id, u.id]))) throw new HttpError(403, 'Join the club to chat with the squad.');
  const b = await readJson(req);
  const text = str(b.text, 'Message', 1, 500);
  const row = await one<{ id: string; created_at: string }>(`INSERT INTO club_messages (club_id, user_id, text) VALUES ($1, $2, $3) RETURNING id, created_at`, [id, u.id, text]);
  return json({ id: row!.id, clubId: id, author: u.id, text, at: row!.created_at }, 201);
});

// ---------------------------------------------------------------- food polls
async function visiblePoll(userId: string, pollId: string) {
  return one<{ user_id: string; closed: boolean }>(
    `SELECT p.user_id, p.closed FROM polls p
      WHERE p.id = $2 AND (p.user_id = $1 OR (
            p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1)
        AND p.user_id IN (SELECT follower_id FROM follows WHERE followee_id = $1)))`,
    [userId, pollId],
  );
}

function restaurantIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{2,60}$/.test(x)))].slice(0, 6);
}

route('POST', '/api/polls', async (req) => {
  const u = await requireUser(req);
  const b = await readJson(req);
  const ids = restaurantIds(b.restaurantIds);
  if (ids.length < 1) throw new HttpError(400, 'Pick at least one place for the poll.');
  const question = optStr(b.question, 'Question', 120) || 'Where should we eat post-workout?';
  const poll = await tx(async (c) => {
    await q(`UPDATE polls SET closed = TRUE WHERE user_id = $1 AND closed = FALSE`, [u.id], c);
    const row = await one<{ id: string }>(`INSERT INTO polls (user_id, question) VALUES ($1, $2) RETURNING id`, [u.id, question], c);
    for (const r of ids) await q(`INSERT INTO poll_options (poll_id, restaurant_id) VALUES ($1, $2)`, [row!.id, r], c);
    return row!;
  });
  const mutuals = await q<{ id: string }>(
    `SELECT f1.followee_id AS id FROM follows f1 JOIN follows f2 ON f2.follower_id = f1.followee_id AND f2.followee_id = f1.follower_id WHERE f1.follower_id = $1`,
    [u.id],
  );
  for (const m of mutuals) await notify(m.id, 'mutual', `${u.name} started a squad food poll. Cast your vote in Bali Eats.`, u.id);
  return json({ id: poll.id }, 201);
});

route('POST', '/api/polls/:id/options', async (req, [id]) => {
  const u = await requireUser(req);
  const poll = await visiblePoll(u.id, id);
  if (!poll) throw new HttpError(404, 'Poll not found.');
  if (poll.closed) throw new HttpError(409, 'This poll is closed.');
  const b = await readJson(req);
  const [rid] = restaurantIds([b.restaurantId]);
  if (!rid) throw new HttpError(400, 'Unknown place.');
  const n = await one<{ n: string }>(`SELECT COUNT(*)::text AS n FROM poll_options WHERE poll_id = $1`, [id]);
  if (Number(n?.n ?? 0) >= 6) throw new HttpError(409, 'A poll can have up to 6 places.');
  await q(`INSERT INTO poll_options (poll_id, restaurant_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, rid]);
  return json({ ok: true });
});

route('POST', '/api/polls/:id/vote', async (req, [id]) => {
  const u = await requireUser(req);
  const poll = await visiblePoll(u.id, id);
  if (!poll) throw new HttpError(404, 'Poll not found.');
  if (poll.closed) throw new HttpError(409, 'This poll is closed.');
  const b = await readJson(req);
  const optionId = uuid(b.optionId, 'option');
  const opt = await one(`SELECT 1 FROM poll_options WHERE id = $1 AND poll_id = $2`, [optionId, id]);
  if (!opt) throw new HttpError(404, 'Option not found.');
  const cur = await one<{ option_id: string }>(`SELECT option_id FROM poll_votes WHERE poll_id = $1 AND user_id = $2`, [id, u.id]);
  if (cur?.option_id === optionId) {
    await q(`DELETE FROM poll_votes WHERE poll_id = $1 AND user_id = $2`, [id, u.id]);
    return json({ voted: null });
  }
  await q(
    `INSERT INTO poll_votes (poll_id, user_id, option_id) VALUES ($1, $2, $3)
     ON CONFLICT (poll_id, user_id) DO UPDATE SET option_id = EXCLUDED.option_id, created_at = NOW()`,
    [id, u.id, optionId],
  );
  return json({ voted: optionId });
});

route('POST', '/api/polls/:id/close', async (req, [id]) => {
  const u = await requireUser(req);
  const res = await q(`UPDATE polls SET closed = TRUE WHERE id = $1 AND user_id = $2 RETURNING 1`, [id, u.id]);
  if (!res.length) throw new HttpError(403, 'Only the poll creator can close it.');
  return json({ ok: true });
});

route('GET', '/api/health', async () => {
  const row = await one<{ ok: number }>(`SELECT 1 AS ok`);
  return json({ ok: row?.ok === 1 });
});

registerChat(route, { isMutual, notify });
registerPush(route);
registerBeta(route, { notify });
registerPostVideo(route, { canSeePost: canSeePostMedia });

// ---------------------------------------------------------------- router
export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  try {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      // CSRF guard: browsers send Origin on cross-site requests; reject mismatches.
      const origin = req.headers.get('origin');
      if (origin && new URL(origin).host !== url.host) throw new HttpError(403, 'Cross-site request blocked.');
    }
    let methodMismatch = false;
    for (const r of routes) {
      const m = path.match(r.pattern);
      if (!m) continue;
      if (r.method !== req.method) {
        methodMismatch = true;
        continue;
      }
      return await r.handler(req, m.slice(1).map((x) => x.toLowerCase()));
    }
    if (methodMismatch) return json({ error: 'Method not allowed.' }, 405);
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error('TRAAX API error', e);
    return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
  }
}
