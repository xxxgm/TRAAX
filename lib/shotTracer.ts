/**
 * Golf shot tracer. The person marks where the ball is hit, its highest point and where it
 * lands. The line between them is a real parabola seen in perspective, so it climbs fast and
 * thick near the camera and drops slow and thin far away, the way a ball does on video.
 */
export interface Pt {
  x: number;
  y: number;
}

/** Points are fractions of the video frame. y can be below 0 when the ball leaves the top. */
export interface Trace {
  hit: Pt;
  top: Pt;
  land: Pt;
  /** Second in the video at which the ball is hit. */
  at: number;
  /** Seconds the ball stays in the air. */
  air: number;
  /** -1 to 1, bends the flight to the left or the right. */
  curve: number;
  color: string;
}

/** How much further away the landing spot is than the tee, seen from the camera. */
const DEPTH = 40;

export function flightPath(t: Pick<Trace, 'hit' | 'top' | 'land' | 'curve'>): (u: number) => Pt & { near: number } {
  const { hit, land } = t;
  const r = DEPTH;
  const D = (u: number) => 1 - u + r * u;
  const topY = Math.min(t.top.y, Math.min(hit.y, land.y) - 0.02);
  const yAt = (u: number, by: number) => ((1 - u) ** 2 * hit.y + u * (1 - u) * (1 + r) * by + u * u * r * land.y) / D(u);
  const peak = (by: number) => {
    let best = 0;
    let y = Infinity;
    for (let i = 1; i < 240; i++) {
      const v = yAt(i / 240, by);
      if (v < y) {
        y = v;
        best = i / 240;
      }
    }
    return { u: best, y };
  };
  // the higher the control point, the higher the ball goes, so halve until the peak fits
  let lo = -40;
  let hi = Math.min(hit.y, land.y);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (peak(mid).y > topY) hi = mid;
    else lo = mid;
  }
  const by = (lo + hi) / 2;
  const uTop = peak(by).u;
  const bx = (t.top.x * D(uTop) - (1 - uTop) ** 2 * hit.x - uTop * uTop * r * land.x) / (uTop * (1 - uTop) * (1 + r));
  return (u) => ({
    x: ((1 - u) ** 2 * hit.x + u * (1 - u) * (1 + r) * bx + u * u * r * land.x + t.curve * r * 1.6 * u * (1 - u) * (u - uTop)) / D(u),
    y: yAt(u, by),
    near: 1 / D(u),
  });
}

/** Share of the flight covered after a share of the time. */
const ease = (u: number) => Math.max(0, Math.min(1, u));

/** Draws the line as far as the ball has come at `time`. `time` null draws the whole flight. */
export function drawTrace(ctx: CanvasRenderingContext2D, w: number, h: number, t: Trace, time: number | null) {
  const end = time === null ? 1 : ease((time - t.at) / t.air);
  if (end <= 0) return;
  const f = flightPath(t);
  const base = Math.min(w, h);
  const N = 160;
  const pts: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i <= N; i++) {
    // points sit closer together at the start, where the ball crosses the screen fastest
    const u = Math.pow(i / N, 2.4) * end;
    const p = f(u);
    pts.push({ x: p.x * w, y: p.y * h, r: base * (0.0015 + 0.0032 * Math.pow(p.near, 0.4)) });
  }
  const line = new Path2D();
  const side: { x: number; y: number }[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(N, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / len) * p.r;
    const ny = ((b.x - a.x) / len) * p.r;
    if (i) line.lineTo(p.x + nx, p.y + ny);
    else line.moveTo(p.x + nx, p.y + ny);
    side.push({ x: p.x - nx, y: p.y - ny });
  });
  for (let i = side.length - 1; i >= 0; i--) line.lineTo(side[i].x, side[i].y);
  line.closePath();
  ctx.save();
  ctx.fillStyle = t.color;
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = base * 0.008;
  ctx.fill(line);
  ctx.shadowBlur = 0;
  const cap = new Path2D();
  for (const p of [pts[0], pts[N]]) {
    cap.moveTo(p.x + p.r, p.y);
    cap.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  }
  ctx.fill(cap);
  if (time !== null && end < 1) {
    const p = pts[N];
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.7, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}

/** Wordmark centred at the bottom, over a soft shade so it reads on grass. */
export function drawMark(ctx: CanvasRenderingContext2D, w: number, h: number, mark: HTMLImageElement) {
  const mw = Math.min(w, h) * 0.24;
  const mh = mw * (182 / 953);
  const g = ctx.createLinearGradient(0, h - mh * 5, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h - mh * 5, w, mh * 5);
  ctx.drawImage(mark, (w - mw) / 2, h - mh * 2.3, mw, mh);
}

/** The part of the video that is kept, two seconds before the hit until just after landing. */
export const clipRange = (t: Pick<Trace, 'at' | 'air'>, dur: number) => ({ from: Math.max(0, t.at - 2), to: Math.min(dur, t.at + t.air + 1.5) });

export const evenSize = (w: number, h: number, long = 1280) => {
  const s = Math.min(1, long / Math.max(w, h));
  return { w: Math.round((w * s) / 2) * 2, h: Math.round((h * s) / 2) * 2 };
};

export const seekTo = (v: HTMLVideoElement, t: number) =>
  new Promise<void>((resolve) => {
    const done = () => {
      window.clearTimeout(id);
      v.removeEventListener('seeked', done);
      resolve();
    };
    const id = window.setTimeout(done, 2500);
    v.addEventListener('seeked', done);
    v.currentTime = t;
  });

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { mediaTime: number }) => void) => number };

/**
 * Plays the kept part once and records it with the line and the logo on top. It runs on the
 * phone and takes as long as the clip itself. Must be called straight from a tap, for sound.
 */
export async function renderTrace(src: string, t: Trace, mark: HTMLImageElement, mime: string, onProgress: (p: number) => void, signal: AbortSignal) {
  const v = document.createElement('video') as FrameVideo;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = src;
  let audio: AudioContext | null = null;
  const tracks: MediaStreamTrack[] = [];
  try {
    // the sound goes into the recording only, never to the speaker
    audio = new AudioContext();
    void audio.resume();
    const out = audio.createMediaStreamDestination();
    audio.createMediaElementSource(v).connect(out);
    tracks.push(...out.stream.getAudioTracks());
  } catch {
    v.muted = true;
  }
  let stream: MediaStream | null = null;
  try {
    // lets iPhone play this video later, outside of the tap
    await v.play().catch(() => {
      v.muted = true;
      return v.play();
    });
    v.pause();
    const { from, to } = clipRange(t, v.duration);
    await seekTo(v, from);
    const size = evenSize(v.videoWidth, v.videoHeight);
    const c = document.createElement('canvas');
    c.width = size.w;
    c.height = size.h;
    const ctx = c.getContext('2d', { alpha: false })!;
    const paint = (time: number) => {
      ctx.drawImage(v, 0, 0, c.width, c.height);
      drawTrace(ctx, c.width, c.height, t, time);
      drawMark(ctx, c.width, c.height, mark);
    };
    paint(from);
    stream = c.captureStream(30);
    tracks.forEach((x) => stream!.addTrack(x));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 7_000_000, audioBitsPerSecond: 96_000 });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => void (e.data.size && parts.push(e.data));
    const stopped = new Promise<void>((resolve, reject) => {
      rec.onstop = () => resolve();
      rec.onerror = () => reject(new Error('record'));
    });
    rec.start(1000);
    await v.play();
    await new Promise<void>((resolve, reject) => {
      let last = performance.now();
      let seen = v.currentTime;
      const fail = (m: string) => {
        window.clearInterval(watch);
        reject(new Error(m));
      };
      const step = (time: number) => {
        if (signal.aborted) return fail('cancelled');
        paint(time);
        onProgress(Math.min(1, (time - from) / Math.max(0.1, to - from)));
        if (time >= to - 0.02 || v.ended) {
          window.clearInterval(watch);
          resolve();
          return;
        }
        next();
      };
      const next = () => {
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((_, m) => step(m.mediaTime));
        else requestAnimationFrame(() => step(v.currentTime));
      };
      // ends the recording when the last frame never calls back, and notices a stalled video
      const watch = window.setInterval(() => {
        if (signal.aborted) return fail('cancelled');
        if (document.hidden) return fail('hidden');
        if (v.ended) {
          window.clearInterval(watch);
          resolve();
          return;
        }
        if (v.currentTime !== seen) {
          seen = v.currentTime;
          last = performance.now();
        } else if (performance.now() - last > 6000) fail('stalled');
      }, 250);
      next();
    });
    v.pause();
    const poster = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/jpeg', 0.82));
    rec.stop();
    await stopped;
    return { blob: new Blob(parts, { type: mime.split(';')[0] }), poster, dur: to - from, ...size };
  } finally {
    v.pause();
    v.removeAttribute('src');
    v.load();
    stream?.getTracks().forEach((x) => x.stop());
    void audio?.close().catch(() => undefined);
  }
}
