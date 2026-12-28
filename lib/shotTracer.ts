/**
 * Golf shot tracer. The person marks where the ball is hit, its highest point and where it
 * lands. The line between them is a real parabola seen in perspective, so it climbs fast and
 * thick near the camera and drops slow and thin far away, the way a ball does on video.
 */
import { linkBall, findTee, SpotFinder, tidy, type TrackPt } from './ballTrack';
import { estimateCarry } from './carry';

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
  /** The real flight, when the ball was followed. Time in the video, then fractions of the frame. */
  track?: TrackPt[];
}

/** The words above the mark. */
export interface Label {
  title: string;
  /** Such as "Est. 140 m", or empty when no distance is known. */
  sub: string;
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
  const base = Math.min(w, h);
  const now = time ?? Infinity;
  if (now <= t.at) return;
  const size = (since: number) => base * (0.0014 + 0.0025 / Math.pow(1 + 7 * since, 0.8));
  const pts: { x: number; y: number; r: number }[] = [];
  let flying = false;
  if (t.track?.length) {
    const all: TrackPt[] = [[Math.min(t.at, t.track[0][0] - 0.02), t.hit.x, t.hit.y], ...t.track];
    flying = time !== null;
    for (let i = 0; i < all.length - 1; i++) {
      const a = all[i];
      const b = all[i + 1];
      if (a[0] > now) break;
      // a few steps between two frames, so the fast start stays a smooth line
      const n = i < 8 ? 6 : 2;
      const [p, q] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 2)]];
      for (let k = 0; k < n; k++) {
        const g = k / n;
        const at = a[0] + (b[0] - a[0]) * g;
        if (at > now) break;
        const mix = (c: 1 | 2) => {
          const span = b[0] - a[0];
          const ma = i ? ((b[c] - p[c]) / (b[0] - p[0])) * span : b[c] - a[c];
          const mb = i < all.length - 2 ? ((q[c] - a[c]) / (q[0] - a[0])) * span : b[c] - a[c];
          const g2 = g * g;
          const g3 = g2 * g;
          return (2 * g3 - 3 * g2 + 1) * a[c] + (g3 - 2 * g2 + g) * ma + (3 * g2 - 2 * g3) * b[c] + (g3 - g2) * mb;
        };
        pts.push({ x: mix(1) * w, y: mix(2) * h, r: size(at - all[0][0]) });
      }
    }
    const last = all[all.length - 1];
    if (last[0] <= now) pts.push({ x: last[1] * w, y: last[2] * h, r: size(last[0] - all[0][0]) });
  } else {
    const end = time === null ? 1 : ease((time - t.at) / t.air);
    const f = flightPath(t);
    flying = time !== null && end < 1;
    for (let i = 0; i <= 160; i++) {
      // points sit closer together at the start, where the ball crosses the screen fastest
      const u = Math.pow(i / 160, 2.4) * end;
      const p = f(u);
      pts.push({ x: p.x * w, y: p.y * h, r: size(u * t.air) });
    }
  }
  const N = pts.length - 1;
  if (N < 1) return;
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
  ctx.shadowColor = t.color;
  ctx.shadowBlur = base * 0.008;
  ctx.fill(line);
  ctx.shadowBlur = 0;
  const cap = new Path2D();
  for (const p of [pts[0], pts[N]]) {
    cap.moveTo(p.x + p.r, p.y);
    cap.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  }
  ctx.fill(cap);
  if (flying) {
    const p = pts[N];
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(p.x, p.y, base * 0.0083, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, base * 0.0042, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}

/** Darkens the bottom so white words read on any ground. Goes under the line. */
export function drawShade(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const k = Math.min(w, h) / 1080;
  const shade = Math.min(h * 0.45, 605 * k);
  const g = ctx.createLinearGradient(0, h - shade, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.68)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h - shade, w, shade);
}

/** Same layout as a workout card: the mark at the bottom and two centred lines above it. */
export function drawMark(ctx: CanvasRenderingContext2D, w: number, h: number, mark: HTMLImageElement, label: Label, show: number, family: string) {
  const k = Math.min(w, h) / 1080;
  const mw = 232 * k;
  const mh = mw * (182 / 953);
  const y = h - 92 * k - mh;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 24 * k;
  ctx.shadowOffsetY = 2 * k;
  ctx.drawImage(mark, (w - mw) / 2, y, mw, mh);
  if (show > 0) {
    ctx.globalAlpha = Math.min(1, show);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = `600 ${40 * k}px ${family}`;
    ctx.fillText(label.title, w / 2, y - (label.sub ? 103 : 52) * k);
    if (label.sub) {
      ctx.globalAlpha *= 0.86;
      ctx.font = `400 ${35 * k}px ${family}`;
      ctx.fillText(label.sub, w / 2, y - 52 * k);
    }
  }
  ctx.restore();
}

const lastSeen = (t: Pick<Trace, 'at' | 'air' | 'track'>) => (t.track?.length ? t.track[t.track.length - 1][0] : t.at + t.air);

/** The part of the video that is kept, two seconds before the hit until just after the flight. */
export const clipRange = (t: Pick<Trace, 'at' | 'air' | 'track'>, dur: number) => ({ from: Math.max(0, t.at - 2), to: Math.min(dur, lastSeen(t) + 1.5) });

/** The words come in once the ball is done, or shortly before the video is. */
export const labelAt = (t: Trace, dur: number, time: number) => {
  const { to } = clipRange(t, dur);
  return Math.max(0, Math.min(1, (time - Math.min(to - 0.7, lastSeen(t) + 0.1)) / 0.4));
};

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

/** Seconds the last picture stays. */
const REST = 1.2;

/** A video that works in the background. Safari only decodes it when it is part of the page. */
function hiddenVideo(src: string) {
  const v = document.createElement('video') as FrameVideo;
  v.playsInline = true;
  v.preload = 'auto';
  v.setAttribute('aria-hidden', 'true');
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
  document.body.appendChild(v);
  v.src = src;
  return v;
}

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { mediaTime: number }) => void) => number };

/**
 * Plays the kept part once and records it with the line and the logo on top. It runs on the
 * phone and takes as long as the clip itself. Must be called straight from a tap, for sound.
 */
export async function renderTrace(src: string, t: Trace, label: Label, family: string, mark: HTMLImageElement, mime: string, onProgress: (p: number) => void, signal: AbortSignal) {
  const v = hiddenVideo(src);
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
      drawShade(ctx, c.width, c.height);
      drawTrace(ctx, c.width, c.height, t, time);
      drawMark(ctx, c.width, c.height, mark, label, labelAt(t, v.duration, time), family);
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
      let plain = !v.requestVideoFrameCallback;
      let calls = 0;
      const next = () => {
        if (plain) requestAnimationFrame(() => step(v.currentTime));
        else
          v.requestVideoFrameCallback!((_, m) => {
            calls++;
            if (!plain) step(m.mediaTime);
          });
      };
      // some browsers have the frame callback but never call it for a video like this
      window.setTimeout(() => {
        if (calls || plain) return;
        plain = true;
        next();
      }, 1200);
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
    // rest on the last picture, so there is time to read the distance
    const rest = performance.now() + REST * 1000;
    await new Promise<void>((resolve, reject) => {
      const hold = () => {
        if (signal.aborted || document.hidden) return reject(new Error(signal.aborted ? 'cancelled' : 'hidden'));
        const left = rest - performance.now();
        paint(to + Math.max(0, REST - left / 1000));
        if (left <= 0) resolve();
        else window.setTimeout(hold, 33);
      };
      hold();
    });
    const poster = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/jpeg', 0.82));
    rec.stop();
    await stopped;
    return { blob: new Blob(parts, { type: mime.split(';')[0] }), poster, dur: to - from + REST, ...size };
  } finally {
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
    stream?.getTracks().forEach((x) => x.stop());
    void audio?.close().catch(() => undefined);
  }
}

export interface Followed {
  track: TrackPt[];
  hit: Pt;
  /** Metres to the first landing, an estimate. */
  carry: number;
}

/**
 * Finds the ball by itself, from the moment it is hit. The video plays once at half speed in the
 * background and is looked at frame by frame. Null when no convincing flight was found.
 */
export async function followBall(src: string, tap: Pt, at: number, onProgress: (p: number) => void, signal: AbortSignal): Promise<Followed | null> {
  const v = hiddenVideo(src);
  v.muted = true;
  try {
    await v.play();
    v.pause();
    const { w, h } = evenSize(v.videoWidth, v.videoHeight);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true, alpha: false })!;
    const look = () => {
      ctx.drawImage(v, 0, 0, w, h);
      return ctx.getImageData(0, 0, w, h).data;
    };
    const px = { x: tap.x * w, y: tap.y * h };
    // where exactly the ball is, just before the club gets there
    await seekTo(v, Math.max(0, at - 0.07));
    const still = look();
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (still[j] + 2 * still[j + 1] + still[j + 2]) >> 2;
    const tee = findTee(g, w, h, px);
    const from = Math.max(0, at - 0.45);
    const to = Math.min(v.duration - 0.02, at + 7);
    const find = new SpotFinder(w, h, tee.y - h * 0.05, at - 0.05);
    // how bright the ball's own place is, before and after the hit
    const before: number[] = [];
    const after: number[] = [];
    const spotLight = (pic: Uint8ClampedArray) => {
      let sum = 0;
      let n = 0;
      for (let y = Math.round(tee.y) - 2; y <= tee.y + 2; y++)
        for (let x = Math.round(tee.x) - 2; x <= tee.x + 2; x++) {
          const k = (y * w + x) * 4;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          sum += (pic[k] + 2 * pic[k + 1] + pic[k + 2]) / 4;
          n++;
        }
      return n ? sum / n : 0;
    };
    const middle = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1] ?? 0;
    let last = -1;
    const take = (time: number) => {
      // thirty pictures a second is enough, also for faster video
      if (time - last < 0.027) return;
      last = time;
      const pic = look();
      const spot = spotLight(pic);
      if (time < at - 0.05) before.push(spot);
      else if (time > at + 0.2 && time < at + 0.7) after.push(spot);
      find.add(time, pic);
      onProgress(Math.max(0, Math.min(1, (time - from) / Math.max(0.1, to - from))));
    };
    await seekTo(v, from);
    let looked = false;
    if (v.requestVideoFrameCallback) {
      v.playbackRate = 0.5;
      const played = v.play();
      await new Promise<void>((resolve, reject) => {
        let seen = performance.now();
        let work = 0;
        let n = 0;
        const done = (e?: Error) => {
          window.clearInterval(watch);
          if (e) reject(e);
          else resolve();
        };
        const watch = window.setInterval(() => {
          if (signal.aborted) done(new Error('cancelled'));
          else if (document.hidden) done(new Error('hidden'));
          else if (v.ended) done();
          else if (performance.now() - seen > (n ? 6000 : 1800)) done(n ? new Error('stalled') : undefined);
        }, 200);
        const next = () =>
          v.requestVideoFrameCallback!((_, m) => {
            const t0 = performance.now();
            seen = t0;
            if (signal.aborted) return;
            take(m.mediaTime);
            work += performance.now() - t0;
            // a slower phone gets more time for each picture
            if (++n === 8 && work / n > 26) v.playbackRate = 0.25;
            if (m.mediaTime >= to) done();
            else next();
          });
        next();
        played.catch(() => done());
        });
      looked = last >= 0;
    }
    // one picture at a time, slower but it works everywhere
    if (!looked) {
      v.pause();
      for (let t = from; t < to; t += 1 / 30) {
        if (signal.aborted) throw new Error('cancelled');
        await seekTo(v, t);
        take(t);
      }
    }
    v.pause();
    // the ball has to leave the tee, otherwise this was not the moment of the hit
    if (before.length && after.length && middle(before) - middle(after) < 14) return null;
    const track = linkBall(find.end(), tee, at, w, h);
    if (!track) return null;
    const carry = estimateCarry({ track, tee, hit: at, ball: tee.d, horizon: h * 0.56, w, h });
    // no golf ball could have moved like that, so it was something else
    if (carry === null) return null;
    return { track: tidy(track).map(([t, x, y]) => [t, x / w, y / h]), hit: { x: tee.x / w, y: tee.y / h }, carry };
  } finally {
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }
}
