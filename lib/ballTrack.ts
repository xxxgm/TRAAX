/**
 * Follows a golf ball through a video, on the phone. Frames come in one by one as small grey
 * pictures. Every frame is compared with the moments just before and after it, which leaves the
 * small bright things that move. The ball is the chain of those that starts at the tee.
 */
import type { Pt } from './shotTracer';

export interface Spot {
  x: number;
  y: number;
  /** How much brighter than its surroundings, 0 to 255. */
  s: number;
}
export interface Shot {
  t: number;
  spots: Spot[];
}
/** Time in the video, then the position in pixels of the small picture. */
export type TrackPt = [t: number, x: number, y: number];

const NEAR = 5;
const FAR = 10;
const MIN_LIGHT = 9;

/** Small bright spots of `g` that are not there in the frames around it. */
export function findSpots(g: Uint8Array, refs: Uint8Array[], w: number, h: number, maxY: number, seen: Uint8Array, limit = 90): Spot[] {
  const [a, b, c, d] = refs;
  const end = Math.min(h, Math.ceil(maxY)) * w;
  seen.fill(0);
  const diff = (i: number) => {
    // the middle of four, so one passing club or arm does not matter
    const p = a[i];
    const q = b[i];
    const r = c[i];
    const s = d[i];
    const lo = Math.min(p, q, r, s);
    const hi = Math.max(p, q, r, s);
    return g[i] - (p + q + r + s - lo - hi) / 2;
  };
  const stack = new Int32Array(1400);
  const out: Spot[] = [];
  const most = Math.max(60, w * h * 0.0011);
  for (let i = w; i < end - w; i++) {
    if (seen[i] || g[i] < 24) continue;
    if (diff(i) <= MIN_LIGHT) continue;
    let top = 0;
    let n = 0;
    let sx = 0;
    let sy = 0;
    let sw = 0;
    let peak = 0;
    let x0 = w;
    let x1 = 0;
    let y0 = h;
    let y1 = 0;
    let big = false;
    stack[top++] = i;
    seen[i] = 1;
    while (top) {
      const k = stack[--top];
      const v = diff(k);
      const x = k % w;
      const y = (k - x) / w;
      n++;
      sx += x * v;
      sy += y * v;
      sw += v;
      if (v > peak) peak = v;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (n > most) big = true;
      for (const m of [k - 1, k + 1, k - w, k + w]) {
        if (m < w || m >= end - w || seen[m]) continue;
        if (diff(m) <= MIN_LIGHT) continue;
        seen[m] = 1;
        if (top < stack.length) stack[top++] = m;
      }
    }
    if (big || x1 - x0 > w * 0.045) continue;
    // it also has to stand out from what is right next to it
    const pad = 4;
    let near = 0;
    let c2 = 0;
    for (const [px, py] of [
      [x0 - pad, y0 - pad],
      [x1 + pad, y0 - pad],
      [x0 - pad, y1 + pad],
      [x1 + pad, y1 + pad],
      [x0 - pad, (y0 + y1) >> 1],
      [x1 + pad, (y0 + y1) >> 1],
    ]) {
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      near += g[py * w + px];
      c2++;
    }
    const cx = sx / sw;
    const cy = sy / sw;
    const mid = g[Math.round(cy) * w + Math.round(cx)];
    if (c2 && mid - near / c2 < 6) continue;
    out.push({ x: cx, y: cy, s: peak });
  }
  if (out.length > limit) {
    out.sort((p, q) => q.s - p.s);
    out.length = limit;
  }
  return out;
}

/** Takes frames in order and hands back the spots of each, a third of a second later. */
export class SpotFinder {
  readonly shots: Shot[] = [];
  private ring: { t: number; g: Uint8Array }[] = [];
  private spare: Uint8Array[] = [];
  private seen: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
    private maxY: number,
    private from: number,
  ) {
    this.seen = new Uint8Array(w * h);
  }
  /** `rgba` is the picture as a canvas gives it. */
  add(t: number, rgba: Uint8ClampedArray) {
    const g = this.spare.pop() ?? new Uint8Array(this.w * this.h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] + 2 * rgba[j + 1] + rgba[j + 2]) >> 2;
    this.ring.push({ t, g });
    const r = this.ring;
    if (r.length < FAR * 2 + 1) return;
    this.look(FAR);
    this.spare.push(r.shift()!.g);
  }
  /** Looks at the last frames too, with what there is to compare them with. */
  end() {
    for (let i = FAR; i < this.ring.length; i++) this.look(i);
    this.ring = [];
    this.spare = [];
    return this.shots;
  }
  private look(i: number) {
    const r = this.ring;
    if (r[i].t < this.from) return;
    const at = (k: number) => (k < r.length ? k : i - 1.5 * (k - i));
    const pick = (k: number) => r[Math.max(0, Math.round(at(k)))].g;
    this.shots.push({ t: r[i].t, spots: findSpots(r[i].g, [pick(i - FAR), pick(i - NEAR), pick(i + NEAR), pick(i + FAR)], this.w, this.h, this.maxY, this.seen) });
  }
}

interface Chain {
  pts: TrackPt[];
  score: number;
}

/** Follows one chain from two spots, always looking where the ball should be next. */
function follow(shots: Shot[], i: number, a: Spot, j: number, b: Spot, w: number): Chain {
  const pts: TrackPt[] = [
    [shots[i].t, a.x, a.y],
    [shots[j].t, b.x, b.y],
  ];
  let t = shots[j].t;
  let { x, y } = b;
  let light = b.s;
  let vx = (b.x - a.x) / (t - shots[i].t);
  let vy = (b.y - a.y) / (t - shots[i].t);
  let off = 0;
  let sum = 2;
  for (let k = j + 1; k < shots.length; k++) {
    const dt = shots[k].t - t;
    if (dt > 0.34) break;
    const speed = Math.hypot(vx, vy);
    // flying away from the camera, a fast ball covers about a fifth less screen every frame
    const slow = 1 - 0.2 * Math.min(1, speed / (w * 0.6));
    const px = x + vx * slow * dt;
    const py = y + vy * slow * dt;
    const gate = w * 0.0045 + speed * dt * 0.32 + w * 0.012 * dt * 10 * 0.35;
    let best: Spot | null = null;
    let cost = Infinity;
    for (const s of shots[k].spots) {
      const d = Math.hypot(s.x - px, s.y - py);
      if (d > gate) continue;
      const c = d / gate + (s.s < light * 0.35 ? 0.5 : 0) - Math.min(1, s.s / 200) * 0.15;
      if (c < cost) {
        cost = c;
        best = s;
      }
    }
    if (!best) continue;
    off += Math.hypot(best.x - px, best.y - py) / gate;
    const f = Math.min(1, 0.45 + dt * 2);
    vx = vx * (1 - f) + ((best.x - x) / dt) * f;
    vy = vy * (1 - f) + ((best.y - y) / dt) * f;
    sum += Math.min(1, 0.4 + best.s / 80);
    light = light * 0.8 + best.s * 0.2;
    t = shots[k].t;
    x = best.x;
    y = best.y;
    pts.push([t, x, y]);
  }
  return { pts, score: sum - off * 0.6 };
}

/** The ball flight from the tee, or null when nothing convincing was found. */
export function linkBall(shots: Shot[], tee: Pt, hit: number, w: number, h: number): TrackPt[] | null {
  let best: Chain | null = null;
  const first = shots.filter((s) => s.t > hit + 0.02 && s.t < hit + 0.26).length;
  const base = shots.findIndex((s) => s.t > hit + 0.02);
  if (base < 0) return null;
  for (let i = base; i < base + first; i++) {
    for (const a of shots[i].spots) {
      const ax = a.x - tee.x;
      const ay = a.y - tee.y;
      const far = Math.hypot(ax, ay);
      if (ay > -h * 0.07 || Math.abs(ax) > -ay * 1.1) continue;
      const before = far / (shots[i].t - hit);
      for (let j = i + 1; j <= i + 2 && j < shots.length; j++) {
        for (const b of shots[j].spots) {
          const bx = b.x - a.x;
          const by = b.y - a.y;
          if (by >= 0) continue;
          const step = Math.hypot(bx, by);
          if (step < w * 0.004) continue;
          // still on the line from the tee, and slower on screen than it was
          const bend = Math.abs((ax * by - ay * bx) / (far * step));
          if (bend > 0.2) continue;
          const now = step / (shots[j].t - shots[i].t);
          if (now > before * 1.5 || now < (before * 0.35) / (1 + 14 * (shots[i].t - hit))) continue;
          const c = follow(shots, i, a, j, b, w);
          // a real shot climbs a good part of the picture, a flicker stays where it is
          const top = Math.min(...c.pts.map((p) => p[2]));
          // and it does most of that climb right away, while it is still close to the camera
          const early = Math.min(...c.pts.filter((p) => p[0] <= hit + 0.38).map((p) => p[2]));
          if ((tee.y - early) / (tee.y - top) < 0.55) continue;
          c.score = c.score * Math.min(1, (tee.y - top) / (h * 0.35)) - (shots[i].t - hit) * 6 - bend * 6;
          if (!best || c.score > best.score) best = c;
        }
      }
    }
  }
  if (!best || best.pts.length < 12 || best.score < 8) return null;
  const rise = tee.y - Math.min(...best.pts.map((p) => p[2]));
  return rise > h * 0.12 ? best.pts : null;
}

/** Takes the shiver out of the slow part and leaves the fast start as it is. */
export function tidy(p: TrackPt[]): TrackPt[] {
  // the last few spots of a fading ball may already be noise
  const pts = p.slice();
  while (pts.length > 12) {
    const n = pts.length;
    const [t1, x1, y1] = pts[n - 1];
    const [t0, x0, y0] = pts[n - 4];
    const [s0, u0, v0] = pts[n - 9 < 0 ? 0 : n - 9];
    const k = (t1 - t0) / Math.max(0.01, t0 - s0);
    if (Math.hypot(x0 + (x0 - u0) * k - x1, y0 + (y0 - v0) * k - y1) > 14 && t1 - t0 > 0.2) pts.pop();
    else break;
  }
  // a spot next to the ball, such as hair or a light, pulls one point aside: put it back in line
  // the worst one first, because it also makes its neighbours look wrong
  for (let round = 0; round < 8; round++) {
    let worst = 1;
    let at = -1;
    let to: TrackPt | null = null;
    for (let i = 2; i < pts.length - 2; i++) {
      const [t, x, y] = pts[i];
      const mids = [
        [pts[i - 1], pts[i + 1]],
        [pts[i - 2], pts[i + 2]],
      ].map(([a, b]) => {
        const g = (t - a[0]) / (b[0] - a[0]);
        const len = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1;
        return { mid: [t, a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g] as TrackPt, off: Math.abs((x - a[1]) * (b[2] - a[2]) - (y - a[2]) * (b[1] - a[1])) / len / (1.8 + len * 0.02) };
      });
      const bad = Math.min(mids[0].off, mids[1].off);
      if (bad > worst) {
        worst = bad;
        at = i;
        to = mids[0].mid;
      }
    }
    if (!to) break;
    pts[at] = to;
  }
  const from = 9;
  const mean = (i: number, r: number, c: 1 | 2) => {
    const m = Math.min(r, i, pts.length - 1 - i);
    let s = 0;
    for (let k = i - m; k <= i + m; k++) s += pts[k][c];
    return s / (2 * m + 1);
  };
  return pts.map((q, i) => (i < from ? q : ([q[0], mean(i, 5, 1), mean(i, 3, 2)] as TrackPt)));
}

/** Finds the ball around a tap, its exact middle and its width. */
export function findTee(g: Uint8Array, w: number, h: number, tap: Pt): { x: number; y: number; d: number | null } {
  const r = Math.round(Math.min(w, h) * 0.035);
  const cx = Math.round(tap.x);
  const cy = Math.round(tap.y);
  const vals: number[] = [];
  let peak = 0;
  let at = -1;
  for (let y = Math.max(1, cy - r); y < Math.min(h - 1, cy + r); y++)
    for (let x = Math.max(1, cx - r); x < Math.min(w - 1, cx + r); x++) {
      const k = y * w + x;
      vals.push(g[k]);
      const score = g[k] - Math.hypot(x - cx, y - cy) * 1.6;
      if (score > peak) {
        peak = score;
        at = k;
      }
    }
  const none = { x: tap.x, y: tap.y, d: null };
  if (at < 0) return none;
  vals.sort((a, b) => a - b);
  const ground = vals[vals.length >> 1];
  if (g[at] - ground < 28) return none;
  const cut = ground + (g[at] - ground) * 0.5;
  const seen = new Set([at]);
  const todo = [at];
  let sx = 0;
  let sy = 0;
  let x0 = w;
  let x1 = 0;
  while (todo.length) {
    const k = todo.pop()!;
    const x = k % w;
    const y = (k - x) / w;
    sx += x;
    sy += y;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    for (const m of [k - 1, k + 1, k - w, k + w]) {
      if (seen.has(m) || Math.abs((m % w) - cx) > r || Math.abs(Math.floor(m / w) - cy) > r || g[m] <= cut) continue;
      seen.add(m);
      todo.push(m);
    }
    if (seen.size > r * r) return none;
  }
  const d = x1 - x0 + 1;
  const s = Math.min(w, h);
  if (d < s * 0.012 || d > s * 0.06) return none;
  return { x: sx / seen.size, y: sy / seen.size, d };
}
