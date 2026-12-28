/**
 * Direct messages between mutuals, chat streaks, squad streaks and 1 vs 1 duels.
 *
 * Storage is Neon free tier (0.5 GB), so media is capped per message (Vercel also limits
 * request bodies to about 4.5 MB) and media older than MEDIA_DAYS is removed.
 */
import { requireUser } from './auth';
import { one, q, tx } from './db';
import { HttpError, json, readJson, str, uuid } from './http';

type Handler = (req: Request, params: string[]) => Promise<Response>;
type RouteFn = (method: string, path: string, handler: Handler) => void;
export interface ChatDeps {
  isMutual: (a: string, b: string) => Promise<boolean>;
  notify: (userId: string, kind: 'mutual' | 'pr' | 'invite' | 'system', text: string, from: string | null) => Promise<void>;
}

const TZ = 'Asia/Makassar';
const MEDIA_DAYS = 30;
const MAX_MEDIA = 4_200_000;
const MEDIA_KINDS = ['photo', 'video', 'voice', 'videonote'] as const;
type MediaKind = (typeof MEDIA_KINDS)[number];
const MIME_OK: Record<MediaKind, RegExp> = {
  photo: /^image\/(jpeg|png|webp)$/,
  video: /^video\/(mp4|webm|quicktime)$/,
  voice: /^audio\/(mp4|webm|ogg|mpeg|aac|x-m4a)$/,
  videonote: /^video\/(mp4|webm)$/,
};
const METRICS = ['sessions', 'km', 'volume', 'minutes'] as const;
type Metric = (typeof METRICS)[number];

interface ThreadRow {
  id: string;
  user_a: string;
  user_b: string;
  last_at: string;
  a_read_at: string;
  b_read_at: string;
  streak: number;
  streak_day: string | null;
  a_day: string | null;
  b_day: string | null;
  freezes: string[];
  today: string;
}

const THREAD_COLS = `t.id, t.user_a, t.user_b, t.last_at, t.a_read_at, t.b_read_at, t.streak, t.streak_day::text AS streak_day,
  t.a_day::text AS a_day, t.b_day::text AS b_day, COALESCE(t.freezes::text[], '{}') AS freezes, (NOW() AT TIME ZONE '${TZ}')::date::text AS today`;

function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function addDaysIso(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Streak as shown now, plus whether it ends at midnight unless both send today. */
function chatStreak(t: ThreadRow, me: string) {
  const alive = t.streak_day !== null && t.streak_day >= addDaysIso(t.today, -1);
  const count = alive ? t.streak : 0;
  const mine = t.user_a === me ? t.a_day : t.b_day;
  const theirs = t.user_a === me ? t.b_day : t.a_day;
  return {
    count,
    atRisk: alive && t.streak_day !== t.today,
    sentToday: mine === t.today,
    theirToday: theirs === t.today,
  };
}

// ---------------------------------------------------------------- squad streak (weekly workouts)
/** Mondays (Bali time) of weeks with at least one workout, last 30 weeks, per user. */
async function activeWeeks(ids: string[]): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>();
  if (!ids.length) return out;
  const rows = await q<{ user_id: string; wk: string }>(
    `SELECT DISTINCT u.user_id, date_trunc('week', ((w->>'date')::timestamptz AT TIME ZONE '${TZ}'))::date::text AS wk
       FROM user_data u,
            jsonb_array_elements(CASE WHEN jsonb_typeof(u.data->'workouts') = 'array' THEN u.data->'workouts' ELSE '[]'::jsonb END) w
      WHERE u.user_id = ANY($1::uuid[]) AND (w->>'date') IS NOT NULL
        AND (w->>'date')::timestamptz > NOW() - INTERVAL '30 weeks'`,
    [ids],
  );
  for (const r of rows) {
    if (!out.has(r.user_id)) out.set(r.user_id, new Set());
    out.get(r.user_id)!.add(r.wk);
  }
  return out;
}

function mondayOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

/**
 * Weeks in a row in which both trained. The running week counts once both trained, and
 * never breaks the streak while it is still going. Frozen weeks count as kept.
 */
function squadStreak(a: Set<string> | undefined, b: Set<string> | undefined, freezes: string[], today: string) {
  const frozen = new Set(freezes);
  const both = (wk: string) => !!a?.has(wk) && !!b?.has(wk);
  const thisWeek = mondayOf(today);
  let count = 0;
  const thisWeekDone = both(thisWeek);
  if (thisWeekDone) count++;
  let wk = addDaysIso(thisWeek, -7);
  for (let i = 0; i < 30; i++) {
    if (both(wk) || frozen.has(wk)) count++;
    else break;
    wk = addDaysIso(wk, -7);
  }
  const lastWeek = addDaysIso(thisWeek, -7);
  const lastMissed = !both(lastWeek) && !frozen.has(lastWeek);
  const before = addDaysIso(thisWeek, -14);
  const month = today.slice(0, 7);
  const usedThisMonth = freezes.some((f) => addDaysIso(f, 7).slice(0, 7) === month || f.slice(0, 7) === month);
  return {
    weeks: count,
    thisWeekDone,
    meThisWeek: !!a?.has(thisWeek),
    themThisWeek: !!b?.has(thisWeek),
    // a freeze saves last week when the streak was alive the week before it
    canFreeze: lastMissed && (both(before) || frozen.has(before)) && !usedThisMonth,
    freezeWeek: lastWeek,
    freezeUsedThisMonth: usedThisMonth,
  };
}

// ---------------------------------------------------------------- duels
async function metricValue(userId: string, metric: Metric, from: string, to: string): Promise<number> {
  const W = `jsonb_array_elements(CASE WHEN jsonb_typeof(u.data->'workouts') = 'array' THEN u.data->'workouts' ELSE '[]'::jsonb END) w`;
  const inRange = `(w->>'date') IS NOT NULL AND (w->>'date')::timestamptz >= $2 AND (w->>'date')::timestamptz < $3 AND NOT COALESCE((w->>'loggedLater')::boolean, FALSE)`;
  let sql: string;
  if (metric === 'sessions') sql = `SELECT COUNT(*)::float AS v FROM user_data u, ${W} WHERE u.user_id = $1 AND ${inRange}`;
  else if (metric === 'volume') sql = `SELECT COALESCE(SUM(NULLIF(w->>'volume', '')::float), 0) AS v FROM user_data u, ${W} WHERE u.user_id = $1 AND ${inRange}`;
  else if (metric === 'minutes') sql = `SELECT COALESCE(SUM(NULLIF(w->>'durationSec', '')::float), 0) / 60 AS v FROM user_data u, ${W} WHERE u.user_id = $1 AND ${inRange}`;
  else
    sql = `SELECT COALESCE(SUM(NULLIF(e->'cardio'->>'distanceKm', '')::float), 0) AS v
             FROM user_data u, ${W},
                  jsonb_array_elements(CASE WHEN jsonb_typeof(w->'entries') = 'array' THEN w->'entries' ELSE '[]'::jsonb END) e
            WHERE u.user_id = $1 AND ${inRange} AND e ? 'cardio'`;
  const r = await one<{ v: number }>(sql, [userId, from, to]);
  return Math.round((r?.v ?? 0) * 10) / 10;
}

interface DuelRow {
  id: string;
  challenger: string;
  opponent: string;
  metric: Metric;
  days: number;
  stake: string;
  status: 'pending' | 'active' | 'declined' | 'done';
  starts_at: string | null;
  ends_at: string | null;
  final_a: string | null;
  final_b: string | null;
  winner: string | null;
  created_at: string;
}

const METRIC_LABEL: Record<Metric, string> = { sessions: 'sessions', km: 'km', volume: 'kg lifted', minutes: 'active minutes' };

/** Live scores for active duels, and settles duels whose time is up. */
async function duelDto(d: DuelRow, deps: ChatDeps) {
  let a: number | null = d.final_a !== null ? Number(d.final_a) : null;
  let b: number | null = d.final_b !== null ? Number(d.final_b) : null;
  let status = d.status;
  let winner = d.winner;
  if (d.status === 'active' && d.starts_at && d.ends_at) {
    a = await metricValue(d.challenger, d.metric, d.starts_at, d.ends_at);
    b = await metricValue(d.opponent, d.metric, d.starts_at, d.ends_at);
    if (new Date(d.ends_at).getTime() <= Date.now()) {
      winner = a > b ? d.challenger : b > a ? d.opponent : null;
      const done = await q(
        `UPDATE duels SET status = 'done', final_a = $2, final_b = $3, winner = $4 WHERE id = $1 AND status = 'active' RETURNING 1`,
        [d.id, a, b, winner],
      );
      status = 'done';
      if (done.length) {
        const unit = METRIC_LABEL[d.metric];
        const text = winner ? `Duel finished. The winner did ${winner === d.challenger ? a : b} ${unit}.` : `Duel finished in a draw, ${a} ${unit} each.`;
        await deps.notify(d.challenger, 'system', text, d.opponent);
        await deps.notify(d.opponent, 'system', text, d.challenger);
      }
    }
  }
  return {
    id: d.id,
    challenger: d.challenger,
    opponent: d.opponent,
    metric: d.metric,
    days: d.days,
    stake: d.stake,
    status,
    startsAt: d.starts_at,
    endsAt: d.ends_at,
    scoreA: a,
    scoreB: b,
    winner,
    createdAt: d.created_at,
  };
}

// ---------------------------------------------------------------- helpers
async function threadFor(userId: string, threadId: string): Promise<ThreadRow> {
  const t = await one<ThreadRow>(`SELECT ${THREAD_COLS} FROM dm_threads t WHERE t.id = $1 AND (t.user_a = $2 OR t.user_b = $2)`, [threadId, userId]);
  if (!t) throw new HttpError(404, 'Chat not found.');
  return t;
}

async function getOrCreateThread(me: string, other: string, deps: ChatDeps): Promise<ThreadRow> {
  if (me === other) throw new HttpError(400, 'You cannot message yourself.');
  if (!(await deps.isMutual(me, other))) throw new HttpError(403, 'You can only chat with mutuals.');
  const [a, b] = pair(me, other);
  await q(`INSERT INTO dm_threads (user_a, user_b) VALUES ($1, $2) ON CONFLICT (user_a, user_b) DO NOTHING`, [a, b]);
  return (await one<ThreadRow>(`SELECT ${THREAD_COLS} FROM dm_threads t WHERE t.user_a = $1 AND t.user_b = $2`, [a, b]))!;
}

/** Records that `me` sent something today and moves the chat streak on. */
async function bumpStreak(threadId: string, me: string) {
  await q(
    `WITH d AS (SELECT (NOW() AT TIME ZONE '${TZ}')::date AS today)
     UPDATE dm_threads t SET
       last_at = NOW(),
       a_day = CASE WHEN t.user_a = $2 THEN d.today ELSE t.a_day END,
       b_day = CASE WHEN t.user_b = $2 THEN d.today ELSE t.b_day END
     FROM d WHERE t.id = $1`,
    [threadId, me],
  );
  await q(
    `WITH d AS (SELECT (NOW() AT TIME ZONE '${TZ}')::date AS today)
     UPDATE dm_threads t SET
       streak = CASE WHEN t.streak_day = d.today - 1 THEN t.streak + 1 ELSE 1 END,
       streak_day = d.today
     FROM d WHERE t.id = $1 AND t.a_day = d.today AND t.b_day = d.today AND (t.streak_day IS NULL OR t.streak_day < d.today)`,
    [threadId],
  );
}

interface MessageRow {
  id: string;
  thread_id: string;
  sender: string;
  kind: string;
  text: string;
  meta: Record<string, unknown>;
  created_at: string;
  has_media: boolean;
}

function messageDto(m: MessageRow) {
  return { id: m.id, sender: m.sender, kind: m.kind, text: m.text, meta: m.meta ?? {}, at: m.created_at, media: m.has_media ? `/api/dm/media/${m.id}` : null };
}

const MSG_COLS = `m.id, m.thread_id, m.sender, m.kind, m.text, m.meta, m.created_at, EXISTS (SELECT 1 FROM dm_media x WHERE x.message_id = m.id) AS has_media`;

async function threadState(t: ThreadRow, me: string, deps: ChatDeps) {
  const other = t.user_a === me ? t.user_b : t.user_a;
  const weeks = await activeWeeks([me, other]);
  return {
    id: t.id,
    other,
    theirReadAt: t.user_a === me ? t.b_read_at : t.a_read_at,
    streak: chatStreak(t, me),
    squad: squadStreak(weeks.get(me), weeks.get(other), t.freezes, t.today),
    mutual: await deps.isMutual(me, other),
  };
}

let lastCleanup = 0;
async function cleanupMedia() {
  if (Date.now() - lastCleanup < 6 * 3600_000) return;
  lastCleanup = Date.now();
  const gone = await q<{ message_id: string }>(`DELETE FROM dm_media WHERE created_at < NOW() - INTERVAL '${MEDIA_DAYS} days' RETURNING message_id`);
  if (gone.length) await q(`UPDATE dm_messages SET meta = meta || '{"expired": true}'::jsonb WHERE id = ANY($1::uuid[])`, [gone.map((g) => g.message_id)]);
}

// ---------------------------------------------------------------- routes
export function registerChat(route: RouteFn, deps: ChatDeps) {
  /** Inbox, one row per mutual, plus total unread. */
  route('GET', '/api/dm/threads', async (req) => {
    const u = await requireUser(req);
    const mutuals = await q<{ id: string }>(
      `SELECT f1.followee_id AS id FROM follows f1 JOIN follows f2 ON f2.follower_id = f1.followee_id AND f2.followee_id = f1.follower_id WHERE f1.follower_id = $1`,
      [u.id],
    );
    const threads = await q<ThreadRow & { last_kind: string | null; last_text: string | null; last_sender: string | null; last_msg_at: string | null; unread: string }>(
      `SELECT ${THREAD_COLS}, l.kind AS last_kind, l.text AS last_text, l.sender AS last_sender, l.created_at AS last_msg_at,
              (SELECT COUNT(*) FROM dm_messages x WHERE x.thread_id = t.id AND x.sender <> $1
                 AND x.created_at > CASE WHEN t.user_a = $1 THEN t.a_read_at ELSE t.b_read_at END)::text AS unread
         FROM dm_threads t
         LEFT JOIN LATERAL (SELECT kind, text, sender, created_at FROM dm_messages WHERE thread_id = t.id ORDER BY created_at DESC LIMIT 1) l ON TRUE
        WHERE t.user_a = $1 OR t.user_b = $1`,
      [u.id],
    );
    const ids = [u.id, ...mutuals.map((m) => m.id)];
    const weeks = await activeWeeks(ids);
    const today = (await one<{ d: string }>(`SELECT (NOW() AT TIME ZONE '${TZ}')::date::text AS d`))!.d;
    const byOther = new Map(threads.map((t) => [t.user_a === u.id ? t.user_b : t.user_a, t]));
    const rows = mutuals.map((m) => {
      const t = byOther.get(m.id);
      return {
        other: m.id,
        threadId: t?.id ?? null,
        last: t?.last_kind ? { kind: t.last_kind, text: (t.last_text ?? '').slice(0, 120), mine: t.last_sender === u.id, at: t.last_msg_at } : null,
        unread: t ? Number(t.unread) : 0,
        streak: t ? chatStreak(t, u.id) : { count: 0, atRisk: false, sentToday: false, theirToday: false },
        squad: squadStreak(weeks.get(u.id), weeks.get(m.id), t?.freezes ?? [], today),
      };
    });
    // the driver returns a Date for timestamps, so compare by time and not as text
    const lastAt = (r: (typeof rows)[number]) => (r.last?.at ? new Date(r.last.at).getTime() : 0);
    rows.sort((x, y) => lastAt(y) - lastAt(x));
    const duels = await q<DuelRow>(
      `SELECT * FROM duels WHERE (challenger = $1 OR opponent = $1) AND (status IN ('pending', 'active') OR (status = 'done' AND ends_at > NOW() - INTERVAL '3 days')) ORDER BY created_at DESC LIMIT 20`,
      [u.id],
    );
    const duelList = [];
    for (const d of duels) duelList.push(await duelDto(d, deps));
    return json({ threads: rows, unread: rows.reduce((a, r) => a + r.unread, 0), duels: duelList });
  });

  /** Opens (or creates) the chat with a mutual. */
  route('POST', '/api/dm/threads', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const t = await getOrCreateThread(u.id, uuid(b.userId, 'user'), deps);
    return json({ thread: await threadState(t, u.id, deps) });
  });

  /** Messages, newest page or everything after `after`. Also marks the chat read. */
  route('GET', '/api/dm/threads/:id/messages', async (req, [id]) => {
    const u = await requireUser(req);
    const t = await threadFor(u.id, id);
    const url = new URL(req.url);
    const after = url.searchParams.get('after');
    const before = url.searchParams.get('before');
    let rows: MessageRow[];
    if (after) rows = await q<MessageRow>(`SELECT ${MSG_COLS} FROM dm_messages m WHERE m.thread_id = $1 AND m.created_at > $2 ORDER BY m.created_at LIMIT 200`, [id, after]);
    else
      rows = (
        await q<MessageRow>(
          `SELECT ${MSG_COLS} FROM dm_messages m WHERE m.thread_id = $1 AND ($2::timestamptz IS NULL OR m.created_at < $2) ORDER BY m.created_at DESC LIMIT 60`,
          [id, before],
        )
      ).reverse();
    await q(`UPDATE dm_threads SET ${t.user_a === u.id ? 'a_read_at' : 'b_read_at'} = NOW() WHERE id = $1`, [id]);
    const duelIds = rows.filter((m) => m.kind === 'duel' && typeof m.meta?.duelId === 'string').map((m) => m.meta.duelId as string);
    const duels: Record<string, unknown> = {};
    if (duelIds.length) {
      const ds = await q<DuelRow>(`SELECT * FROM duels WHERE id = ANY($1::uuid[])`, [duelIds]);
      for (const d of ds) duels[d.id] = await duelDto(d, deps);
    }
    return json({ thread: await threadState(t, u.id, deps), messages: rows.map(messageDto), duels, hasMore: !after && rows.length === 60 });
  });

  /** Text message. */
  route('POST', '/api/dm/threads/:id/messages', async (req, [id]) => {
    const u = await requireUser(req);
    const t = await threadFor(u.id, id);
    const other = t.user_a === u.id ? t.user_b : t.user_a;
    if (!(await deps.isMutual(u.id, other))) throw new HttpError(403, 'You can only chat with mutuals.');
    const b = await readJson(req, 16 * 1024);
    const text = str(b.text, 'Message', 1, 2000).trim();
    if (!text) throw new HttpError(400, 'Write something before sending.');
    const m = await one<MessageRow>(
      `INSERT INTO dm_messages (thread_id, sender, kind, text) VALUES ($1, $2, 'text', $3)
       RETURNING id, thread_id, sender, kind, text, meta, created_at, FALSE AS has_media`,
      [id, u.id, text],
    );
    await bumpStreak(id, u.id);
    return json({ message: messageDto(m!) }, 201);
  });

  /** Photo, video, voice note or round video note. The body is the raw file. */
  route('POST', '/api/dm/threads/:id/media', async (req, [id]) => {
    const u = await requireUser(req);
    const t = await threadFor(u.id, id);
    const other = t.user_a === u.id ? t.user_b : t.user_a;
    if (!(await deps.isMutual(u.id, other))) throw new HttpError(403, 'You can only chat with mutuals.');
    const url = new URL(req.url);
    const kind = url.searchParams.get('kind') as MediaKind | null;
    if (!kind || !MEDIA_KINDS.includes(kind)) throw new HttpError(400, 'Unknown media type.');
    const mime = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!MIME_OK[kind].test(mime)) throw new HttpError(400, 'This file type is not supported.');
    const len = Number(req.headers.get('content-length') ?? 0);
    if (len > MAX_MEDIA) throw new HttpError(413, 'That file is too large. Keep it under 4 MB.');
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length) throw new HttpError(400, 'The file is empty.');
    if (buf.length > MAX_MEDIA) throw new HttpError(413, 'That file is too large. Keep it under 4 MB.');
    const used = await one<{ n: string }>(
      `SELECT COALESCE(SUM(x.bytes), 0)::text AS n FROM dm_media x JOIN dm_messages m ON m.id = x.message_id WHERE m.sender = $1 AND x.created_at > NOW() - INTERVAL '1 day'`,
      [u.id],
    );
    if (Number(used?.n ?? 0) + buf.length > 60_000_000) throw new HttpError(429, 'Daily media limit reached. Try again tomorrow.');
    const meta: Record<string, number> = {};
    for (const k of ['dur', 'w', 'h']) {
      const v = Number(url.searchParams.get(k));
      if (Number.isFinite(v) && v > 0 && v < 100_000) meta[k] = Math.round(v * 10) / 10;
    }
    const caption = (url.searchParams.get('caption') ?? '').slice(0, 500);
    const m = await tx(async (c) => {
      const row = await one<MessageRow>(
        `INSERT INTO dm_messages (thread_id, sender, kind, text, meta) VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id, thread_id, sender, kind, text, meta, created_at, TRUE AS has_media`,
        [id, u.id, kind, caption, JSON.stringify(meta)],
        c,
      );
      await q(`INSERT INTO dm_media (message_id, mime, data, bytes) VALUES ($1, $2, $3, $4)`, [row!.id, mime, buf, buf.length], c);
      return row!;
    });
    await bumpStreak(id, u.id);
    void cleanupMedia().catch(() => undefined);
    return json({ message: messageDto(m) }, 201);
  });

  /** Media bytes, with Range support so iPhone can play audio and video. */
  route('GET', '/api/dm/media/:id', async (req, [id]) => {
    const u = await requireUser(req);
    const m = await one<{ mime: string; data: Buffer }>(
      `SELECT x.mime, x.data FROM dm_media x JOIN dm_messages m ON m.id = x.message_id JOIN dm_threads t ON t.id = m.thread_id
        WHERE x.message_id = $1 AND (t.user_a = $2 OR t.user_b = $2)`,
      [id, u.id],
    );
    if (!m) throw new HttpError(404, 'This media has expired.');
    const total = m.data.length;
    const base = { 'content-type': m.mime, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=2592000, immutable' };
    const range = req.headers.get('range');
    const r = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
    if (r) {
      let start = r[1] ? Number(r[1]) : total - Number(r[2] || 0);
      let end = r[1] && r[2] ? Number(r[2]) : total - 1;
      if (!r[1]) end = total - 1;
      start = Math.max(0, start);
      end = Math.min(total - 1, end);
      if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
      return new Response(new Uint8Array(m.data.subarray(start, end + 1)), {
        status: 206,
        headers: { ...base, 'content-range': `bytes ${start}-${end}/${total}`, 'content-length': String(end - start + 1) },
      });
    }
    return new Response(new Uint8Array(m.data), { headers: { ...base, 'content-length': String(total) } });
  });

  /** Removes one of your own messages for both people. */
  route('DELETE', '/api/dm/messages/:id', async (req, [id]) => {
    const u = await requireUser(req);
    const res = await q(`DELETE FROM dm_messages WHERE id = $1 AND sender = $2 AND kind <> 'duel' RETURNING 1`, [id, u.id]);
    if (!res.length) throw new HttpError(404, 'Message not found.');
    return json({ ok: true });
  });

  /** Squad streak freeze, once a month per chat, saves last week. */
  route('POST', '/api/dm/threads/:id/freeze', async (req, [id]) => {
    const u = await requireUser(req);
    const t = await threadFor(u.id, id);
    const st = await threadState(t, u.id, deps);
    if (!st.squad.canFreeze) throw new HttpError(400, st.squad.freezeUsedThisMonth ? 'You already used a freeze this month.' : 'There is no streak to save right now.');
    await q(`UPDATE dm_threads SET freezes = array_append(freezes, $2::date) WHERE id = $1`, [id, st.squad.freezeWeek]);
    return json({ thread: await threadState(await threadFor(u.id, id), u.id, deps) });
  });

  // ---------------------------------------------------------------- duels
  route('POST', '/api/duels', async (req) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const opponent = uuid(b.opponentId, 'opponent');
    const metric = METRICS.includes(b.metric as Metric) ? (b.metric as Metric) : null;
    if (!metric) throw new HttpError(400, 'Choose what the duel is about.');
    const days = Number(b.days);
    if (![1, 3, 7, 14].includes(days)) throw new HttpError(400, 'Choose 1, 3, 7 or 14 days.');
    const stake = typeof b.stake === 'string' ? b.stake.trim().slice(0, 80) : '';
    const t = await getOrCreateThread(u.id, opponent, deps);
    const open = await one(`SELECT 1 FROM duels WHERE status IN ('pending', 'active') AND ((challenger = $1 AND opponent = $2) OR (challenger = $2 AND opponent = $1))`, [u.id, opponent]);
    if (open) throw new HttpError(409, 'You already have a duel going with this mutual.');
    const d = await one<DuelRow>(`INSERT INTO duels (challenger, opponent, metric, days, stake) VALUES ($1, $2, $3, $4, $5) RETURNING *`, [u.id, opponent, metric, days, stake]);
    await q(`INSERT INTO dm_messages (thread_id, sender, kind, meta) VALUES ($1, $2, 'duel', $3::jsonb)`, [t.id, u.id, JSON.stringify({ duelId: d!.id })]);
    await bumpStreak(t.id, u.id);
    await deps.notify(opponent, 'invite', `${u.name} challenged you to a duel.`, u.id);
    return json({ duel: await duelDto(d!, deps), threadId: t.id }, 201);
  });

  route('POST', '/api/duels/:id/respond', async (req, [id]) => {
    const u = await requireUser(req);
    const b = await readJson(req);
    const accept = b.accept === true;
    const d = await one<DuelRow>(
      accept
        ? `UPDATE duels SET status = 'active', starts_at = NOW(), ends_at = NOW() + make_interval(days => days) WHERE id = $1 AND opponent = $2 AND status = 'pending' RETURNING *`
        : `UPDATE duels SET status = 'declined' WHERE id = $1 AND opponent = $2 AND status = 'pending' RETURNING *`,
      [id, u.id],
    );
    if (!d) throw new HttpError(404, 'This duel is no longer open.');
    await deps.notify(d.challenger, accept ? 'invite' : 'system', accept ? `${u.name} accepted your duel. Game on.` : `${u.name} declined your duel.`, u.id);
    return json({ duel: await duelDto(d, deps) });
  });

  route('POST', '/api/duels/:id/cancel', async (req, [id]) => {
    const u = await requireUser(req);
    const res = await q(`UPDATE duels SET status = 'declined' WHERE id = $1 AND challenger = $2 AND status = 'pending' RETURNING 1`, [id, u.id]);
    if (!res.length) throw new HttpError(404, 'This duel is no longer open.');
    return json({ ok: true });
  });
}

/** Unread count for the badge, cheap enough to ride along with the social snapshot. */
export async function dmUnread(userId: string): Promise<number> {
  const r = await one<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM dm_messages x JOIN dm_threads t ON t.id = x.thread_id
      WHERE (t.user_a = $1 OR t.user_b = $1) AND x.sender <> $1
        AND x.created_at > CASE WHEN t.user_a = $1 THEN t.a_read_at ELSE t.b_read_at END`,
    [userId],
  );
  return Number(r?.n ?? 0);
}
