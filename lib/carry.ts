/**
 * How far a golf shot probably carried, from the way it moved on video. A simulated ball, with
 * gravity, drag and lift, is adjusted until it moves across the picture like the real one. The
 * size of a golf ball is always the same, so the ball on the tee gives the scale.
 *
 * The zoom of the camera is not known, so this is an estimate, usually within 20 percent.
 */
import type { TrackPt } from './ballTrack';
import type { Pt } from './shotTracer';

const BALL = 0.04267;
/** Half of air density times ball area, divided by ball mass. */
const AIR = 0.0187;
const DT = 0.02;
/** Focal length of the usual phone camera, in short sides of the picture. */
const FOCAL = 1.44;

type V3 = [number, number, number];

function fly(speed: number, up: number, side: number, tilt: number, drag: number, lift: number, from: V3): V3[] {
  let v: V3 = [speed * Math.cos(up) * Math.sin(side), speed * Math.sin(up), speed * Math.cos(up) * Math.cos(side)];
  let p: V3 = [...from];
  const out: V3[] = [[...p]];
  const pull = ([x, y, z]: V3): V3 => {
    const s = Math.hypot(x, y, z) || 1e-6;
    const flat = Math.hypot(x, z) || 1e-6;
    // right of the flight, and up from it
    const r: V3 = [z / flat, 0, -x / flat];
    const u: V3 = [(-y * x) / (s * flat), flat / s, (-y * z) / (s * flat)];
    const a = AIR * lift * s * s * Math.cos(tilt);
    const b = AIR * lift * s * s * Math.sin(tilt);
    const d = AIR * drag * s;
    return [-d * x + a * u[0] + b * r[0], -d * y + a * u[1] - 9.81, -d * z + a * u[2] + b * r[2]];
  };
  for (let i = 0; i < 12 / DT; i++) {
    const a = pull(v);
    const m: V3 = [v[0] + (a[0] * DT) / 2, v[1] + (a[1] * DT) / 2, v[2] + (a[2] * DT) / 2];
    p = [p[0] + m[0] * DT, p[1] + m[1] * DT, p[2] + m[2] * DT];
    const b = pull(m);
    v = [v[0] + b[0] * DT, v[1] + b[1] * DT, v[2] + b[2] * DT];
    out.push([...p]);
    if (p[1] < from[1] && v[1] < 0) break;
  }
  return out;
}

/** Nelder and Mead's search for the lowest value. */
function lowest(f: (x: number[]) => number, x0: number[], step: number[], rounds: number): { x: number[]; v: number } {
  const n = x0.length;
  let s = [x0, ...step.map((d, i) => x0.map((v, k) => (k === i ? v + d : v)))].map((x) => ({ x, v: f(x) }));
  for (let r = 0; r < rounds; r++) {
    s.sort((a, b) => a.v - b.v);
    if (s[n].v - s[0].v < 1e-6) break;
    const mid = x0.map((_, k) => s.slice(0, n).reduce((a, q) => a + q.x[k], 0) / n);
    const at = (c: number) => {
      const x = mid.map((m, k) => m + c * (s[n].x[k] - m));
      return { x, v: f(x) };
    };
    const flip = at(-1);
    if (flip.v < s[0].v) {
      const far = at(-2);
      s[n] = far.v < flip.v ? far : flip;
    } else if (flip.v < s[n - 1].v) s[n] = flip;
    else {
      const near = at(flip.v < s[n].v ? -0.5 : 0.5);
      if (near.v < Math.min(flip.v, s[n].v)) s[n] = near;
      else
        s = s.map((q, i) => {
          if (!i) return q;
          const x = q.x.map((v, k) => (v + s[0].x[k]) / 2);
          return { x, v: f(x) };
        });
    }
  }
  return s.sort((a, b) => a.v - b.v)[0];
}

export interface CarryInput {
  track: TrackPt[];
  tee: Pt;
  hit: number;
  /** Width of the ball on the tee in pixels, when it could be measured. */
  ball: number | null;
  /** Height in the picture of the far end of the field. */
  horizon: number;
  w: number;
  h: number;
}

/** Metres to the first landing, or null when the track does not look like a golf shot. */
export function estimateCarry({ track, tee, hit, ball, horizon, w, h }: CarryInput): number | null {
  const short = Math.min(w, h);
  const f = FOCAL * short;
  const away = Math.max(1.9, Math.min(3.6, ball ? (f * BALL) / ball : 2.7));
  // where the picture is cut does not move its middle by much, the horizon gives the tilt
  const cy = h * 0.52;
  const cx = w / 2;
  const pitch = Math.atan((horizon - cy) / f);
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const ry = (cy - tee.y) / f;
  const from: V3 = [((tee.x - cx) / f) * away, (ry * c + s) * away, (-ry * s + c) * away];
  // the first moments are blurred and the exact start is not sure, so they count for less
  const seen = track.filter((_, i) => i < 14 || i % 3 === 0);
  if (seen.length < 8) return null;
  const unit = short / 390;
  const cost = (q: number[], bare = false) => {
    const [speed, up, side, tilt, dk, lk, late] = q;
    if (speed < 8 || speed > 95 || up < 0.02 || up > 1.2 || dk < 0.4 || dk > 2 || lk < 0 || lk > 4) return 1e9;
    const path = fly(speed, up, side, tilt, 0.26 * dk, 0.18 * lk, from);
    let e = 0;
    for (const [t, x, y] of seen) {
      const since = t - hit - late;
      if (since < 0) {
        e += 4;
        continue;
      }
      const k = since / DT;
      const i = Math.min(path.length - 2, Math.floor(k));
      const g = k - i;
      const a = path[i];
      const b = path[i + 1];
      const X = a[0] + (b[0] - a[0]) * g;
      const Y = a[1] + (b[1] - a[1]) * g;
      const Z = a[2] + (b[2] - a[2]) * g;
      const zc = Y * s + Z * c;
      const yc = Y * c - Z * s;
      const wt = since < 0.2 ? 0.15 : 1;
      const d = (Math.hypot(cx + (f * X) / zc - x, cy - (f * yc) / zc - y) * wt) / unit;
      e += d < 6 ? d * d : 12 * d - 36;
    }
    e /= seen.length;
    return bare ? e : e + 0.35 * ((dk - 1) / 0.15) ** 2 * 0.2 + 0.35 * ((lk - 1) / 0.6) ** 2 * 0.2 + ((late / 0.03) ** 2) * 0.08;
  };
  let best = { x: [] as number[], v: Infinity };
  for (const [v, a] of [
    [60, 0.22],
    [42, 0.36],
    [28, 0.55],
  ]) {
    let r = lowest(cost, [v, a, (track[2][1] - tee.x) / f / 3, 0.05, 1, 1.2, 0], [6, 0.06, 0.05, 0.15, 0.12, 0.4, 0.01], 260);
    r = lowest(cost, r.x, [3, 0.03, 0.02, 0.1, 0.06, 0.2, 0.006], 220);
    if (r.v < best.v) best = r;
  }
  if (!best.x.length || cost(best.x, true) > 12) return null;
  const end = fly(best.x[0], best.x[1], best.x[2], best.x[3], 0.26 * best.x[4], 0.18 * best.x[5], from).pop()!;
  const m = Math.hypot(end[0] - from[0], end[2] - from[2]);
  return m > 10 && m < 330 ? m : null;
}

/** An estimate should not look more exact than it is. */
export const roundCarry = (m: number) => Math.round(m / 5) * 5;
