import { requireUser } from './auth';
import { one, q } from './db';
import { HttpError, json } from './http';

type RouteFn = (method: string, path: string, handler: (req: Request, params: string[]) => Promise<Response>) => void;

/** Vercel takes request bodies up to about 4.5 MB, so a video is sent in pieces of this size. */
export const VIDEO_CHUNK = 3 * 1024 * 1024;
export const VIDEO_MAX = 30 * 1024 * 1024;
/** Storage per person for feed videos, the free database is small. */
const VIDEO_QUOTA = 150 * 1024 * 1024;
const VIDEO_MIME = /^video\/(mp4|quicktime|webm)$/;

interface Deps {
  canSeePost: (userId: string, postId: string) => Promise<{ user_id: string } | null>;
}

async function ownPost(userId: string, postId: string) {
  const p = await one<{ id: string; payload: Record<string, unknown> }>(`SELECT id, payload FROM posts WHERE id = $1 AND user_id = $2`, [postId, userId]);
  if (!p) throw new HttpError(404, 'Post not found.');
  return p;
}

export function registerPostVideo(route: RouteFn, deps: Deps) {
  /** Starts a video upload for one of your posts, replacing any video or photo it had. */
  route('POST', '/api/posts/:id/video', async (req, [id]) => {
    const u = await requireUser(req);
    await ownPost(u.id, id);
    const url = new URL(req.url);
    const mime = (url.searchParams.get('mime') ?? '').toLowerCase();
    const bytes = Number(url.searchParams.get('bytes'));
    if (!VIDEO_MIME.test(mime)) throw new HttpError(400, 'Videos must be MP4, MOV or WebM.');
    if (!Number.isFinite(bytes) || bytes <= 0) throw new HttpError(400, 'The video is empty.');
    if (bytes > VIDEO_MAX) throw new HttpError(413, 'Videos can be up to 30 MB. Trim it or record a shorter clip.');
    const used = await one<{ n: string }>(
      `SELECT COALESCE(SUM(v.bytes), 0)::text AS n FROM post_video v JOIN posts p ON p.id = v.post_id WHERE p.user_id = $1 AND v.post_id <> $2`,
      [u.id, id],
    );
    if (Number(used?.n ?? 0) + bytes > VIDEO_QUOTA) throw new HttpError(413, 'Your video storage is full. Delete an older video post first.');
    await q(`DELETE FROM post_video_chunks WHERE post_id = $1`, [id]);
    await q(
      `INSERT INTO post_video (post_id, mime, bytes, chunks, ready) VALUES ($1, $2, $3, $4, FALSE)
       ON CONFLICT (post_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, chunks = EXCLUDED.chunks, ready = FALSE, poster = NULL`,
      [id, mime, bytes, Math.ceil(bytes / VIDEO_CHUNK)],
    );
    return json({ chunk: VIDEO_CHUNK, chunks: Math.ceil(bytes / VIDEO_CHUNK) }, 201);
  });

  /** One piece of the video, the body is raw bytes. */
  route('PUT', '/api/posts/:id/video/([0-9]+)', async (req, [id, idxS]) => {
    const u = await requireUser(req);
    await ownPost(u.id, id);
    const v = await one<{ bytes: number; chunks: number }>(`SELECT bytes, chunks FROM post_video WHERE post_id = $1`, [id]);
    if (!v) throw new HttpError(400, 'Start the upload first.');
    const idx = Number(idxS);
    if (idx < 0 || idx >= v.chunks) throw new HttpError(400, 'Unknown video piece.');
    const buf = Buffer.from(await req.arrayBuffer());
    const want = idx === v.chunks - 1 ? v.bytes - idx * VIDEO_CHUNK : VIDEO_CHUNK;
    if (buf.length !== want) throw new HttpError(400, 'A video piece arrived incomplete. Try again.');
    await q(`INSERT INTO post_video_chunks (post_id, idx, data) VALUES ($1, $2, $3) ON CONFLICT (post_id, idx) DO UPDATE SET data = EXCLUDED.data`, [id, idx, buf]);
    return json({ ok: true });
  });

  /** Poster frame shown before the video plays, a small JPEG. */
  route('PUT', '/api/posts/:id/video/poster', async (req, [id]) => {
    const u = await requireUser(req);
    await ownPost(u.id, id);
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > 600 * 1024) throw new HttpError(413, 'The poster image is too large.');
    await q(`UPDATE post_video SET poster = $2 WHERE post_id = $1`, [id, buf]);
    return json({ ok: true });
  });

  /** Marks the upload complete once every piece is stored. */
  route('POST', '/api/posts/:id/video/done', async (req, [id]) => {
    const u = await requireUser(req);
    const p = await ownPost(u.id, id);
    const v = await one<{ chunks: number; bytes: number; mime: string }>(`SELECT chunks, bytes, mime FROM post_video WHERE post_id = $1`, [id]);
    if (!v) throw new HttpError(400, 'Start the upload first.');
    const have = await one<{ n: string; size: string }>(`SELECT COUNT(*)::text AS n, COALESCE(SUM(length(data)), 0)::text AS size FROM post_video_chunks WHERE post_id = $1`, [id]);
    if (Number(have?.n) !== v.chunks || Number(have?.size) !== v.bytes) throw new HttpError(400, 'Some of the video is missing. Try the upload again.');
    const url = new URL(req.url);
    const meta: Record<string, number> = {};
    for (const k of ['dur', 'w', 'h']) {
      const n = Number(url.searchParams.get(k));
      if (Number.isFinite(n) && n > 0 && n < 100_000) meta[k] = Math.round(n * 10) / 10;
    }
    await q(`UPDATE post_video SET ready = TRUE WHERE post_id = $1`, [id]);
    // a post shows a video or a dual photo, never both
    await q(`DELETE FROM post_media WHERE post_id = $1`, [id]);
    const payload = { ...p.payload, video: { ...meta, v: Date.now() } } as Record<string, unknown>;
    delete payload.media;
    await q(`UPDATE posts SET payload = $2::jsonb WHERE id = $1`, [id, JSON.stringify(payload)]);
    return json({ video: payload.video });
  });

  route('DELETE', '/api/posts/:id/video', async (req, [id]) => {
    const u = await requireUser(req);
    const p = await ownPost(u.id, id);
    await q(`DELETE FROM post_video WHERE post_id = $1`, [id]);
    await q(`DELETE FROM post_video_chunks WHERE post_id = $1`, [id]);
    const payload = { ...p.payload };
    delete payload.video;
    await q(`UPDATE posts SET payload = $2::jsonb WHERE id = $1`, [id, JSON.stringify(payload)]);
    return json({ ok: true });
  });

  /** Streams the video with Range support, iPhone needs that to play it. */
  route('GET', '/api/posts/:id/video', async (req, [id]) => {
    const u = await requireUser(req);
    if (!(await deps.canSeePost(u.id, id))) throw new HttpError(404, 'Video not found.');
    const v = await one<{ mime: string; bytes: number; ready: boolean }>(`SELECT mime, bytes, ready FROM post_video WHERE post_id = $1`, [id]);
    if (!v || !v.ready) throw new HttpError(404, 'Video not found.');
    const total = v.bytes;
    const base = { 'content-type': v.mime, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=604800' };
    const range = req.headers.get('range');
    const r = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
    let start = 0;
    let end = total - 1;
    if (r) {
      if (r[1] === '' && r[2] !== '') start = Math.max(0, total - Number(r[2]));
      else {
        start = Number(r[1] || 0);
        end = r[2] ? Math.min(total - 1, Number(r[2])) : total - 1;
      }
      // a Vercel response holds about 4.5 MB, so send at most one piece worth at a time
      end = Math.min(end, start + VIDEO_CHUNK - 1);
      if (start >= total || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
    } else end = Math.min(end, VIDEO_CHUNK - 1);
    const first = Math.floor(start / VIDEO_CHUNK);
    const last = Math.floor(end / VIDEO_CHUNK);
    const rows = await q<{ idx: number; data: Buffer }>(`SELECT idx, data FROM post_video_chunks WHERE post_id = $1 AND idx BETWEEN $2 AND $3 ORDER BY idx`, [id, first, last]);
    const joined = Buffer.concat(rows.map((x) => x.data));
    const off = start - first * VIDEO_CHUNK;
    const body = joined.subarray(off, off + (end - start + 1));
    const partial = !!r || body.length < total;
    return new Response(new Uint8Array(body), {
      status: partial ? 206 : 200,
      headers: { ...base, 'content-length': String(body.length), ...(partial ? { 'content-range': `bytes ${start}-${start + body.length - 1}/${total}` } : {}) },
    });
  });

  route('GET', '/api/posts/:id/video/poster', async (req, [id]) => {
    const u = await requireUser(req);
    if (!(await deps.canSeePost(u.id, id))) throw new HttpError(404, 'Video not found.');
    const v = await one<{ poster: Buffer | null }>(`SELECT poster FROM post_video WHERE post_id = $1`, [id]);
    if (!v?.poster) throw new HttpError(404, 'No poster.');
    return new Response(new Uint8Array(v.poster), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=604800' } });
  });
}
