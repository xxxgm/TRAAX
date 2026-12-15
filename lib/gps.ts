/** Small, dependency free helpers for real GPS tracking. */

export type LatLng = [number, number];

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great circle distance in metres. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function routeDistanceKm(segments: LatLng[][] | undefined): number {
  if (!segments) return 0;
  let m = 0;
  for (const seg of segments) for (let i = 1; i < seg.length; i++) m += haversine(seg[i - 1], seg[i]);
  return m / 1000;
}

export const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

/** Keep at most `max` points, always keeping the first and last. */
export function downsample(points: LatLng[], max: number): LatLng[] {
  if (points.length <= max) return points;
  const out: LatLng[] = [];
  const step = (points.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]);
  return out;
}

export function flatten(segments: LatLng[][] | undefined): LatLng[] {
  return segments ? segments.flat() : [];
}

/** Rules for accepting a raw fix into the route. */
export const GPS_RULES = {
  maxAccuracyM: 50,
  minStepM: 4,
  maxSpeedMs: 30,
};
