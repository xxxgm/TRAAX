import { findExercise } from './exercises';
import type { Category, CourtData, Exercise, Muscle, Post, WorkoutEntry, WorkoutLog } from './types';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- dates ----------
export const DAY_MS = 86_400_000;

export function dayKey(d: Date | string | number): string {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${day}`;
}

export function startOfDay(d: Date | number): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  return addDays(x, -dow);
}

export function daysBetween(a: Date | number, b: Date | number): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function fmtDate(d: Date | string, withYear = false): string {
  const x = new Date(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]}${withYear ? ` ${x.getFullYear()}` : ''}`;
}

export function fmtTime(d: Date | string): string {
  const x = new Date(d);
  return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return fmtDate(iso);
}

export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function fmtDuration(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** The most XP an account can hold, and the level that comes with it. */
export const MAX_XP = 10_000_000;
export const MAX_LEVEL = MAX_XP / 1000 + 1;

/** Every 1,000 XP is a level. Developers of TRAAX are at the highest one, their XP stays what they earned. */
export function levelOf(xp: number, dev = false): number {
  return dev ? MAX_LEVEL : Math.min(MAX_LEVEL, Math.floor(xp / 1000) + 1);
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtPace(secPerKm: number): string {
  if (!isFinite(secPerKm) || secPerKm <= 0) return '--:--';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s === 60 ? 59 : s).padStart(2, '0')}`;
}

// ---------- workout math ----------
export function epley(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function entryVolume(e: WorkoutEntry): number {
  return e.sets.filter((s) => s.done).reduce((a, s) => a + s.weight * s.reps, 0);
}

export function entryMinutes(e: WorkoutEntry): number {
  if (e.cardio) return e.cardio.durationSec / 60;
  if (e.court) return e.court.durationSec / 60;
  if (e.durationMin) return e.durationMin;
  if (e.golf) return 240;
  const done = e.sets.filter((s) => s.done).length;
  return done * 2.5;
}

export function entryCalories(e: WorkoutEntry, bodyKg: number, custom: Exercise[] = []): number {
  const ex = findExercise(e.exerciseId, custom);
  return ex.met * bodyKg * (entryMinutes(e) / 60);
}

export function workoutVolume(entries: WorkoutEntry[]): number {
  return entries.reduce((a, e) => a + entryVolume(e), 0);
}

export function workoutCalories(entries: WorkoutEntry[], bodyKg: number, custom: Exercise[] = []): number {
  return Math.round(entries.reduce((a, e) => a + entryCalories(e, bodyKg, custom), 0));
}

export function workoutCategories(w: WorkoutLog, custom: Exercise[] = []): Set<Category> {
  const s = new Set<Category>();
  w.entries.forEach((e) => s.add(findExercise(e.exerciseId, custom).category));
  return s;
}

export function workoutKind(w: WorkoutLog, custom: Exercise[] = []): 'gym' | 'cardio' | 'both' {
  const c = workoutCategories(w, custom);
  const gym = c.has('gym');
  const other = c.has('cardio') || c.has('sports');
  if (gym && other) return 'both';
  return gym ? 'gym' : 'cardio';
}

/** Points and sprints when they were counted, otherwise how long the match was. */
export function courtDetail(c: CourtData): string {
  return c.points || c.sprints || !c.durationSec ? `${c.points} pts · ${c.sprints} sprints` : `${Math.max(1, Math.round(c.durationSec / 60))} min`;
}

/** A shared workout, also when no exercise was logged. A status post has no card and no time. */
export function isWorkoutPost(p: Pick<Post, 'exercises' | 'card' | 'durationMin'>): boolean {
  return p.exercises.length > 0 || !!p.card || p.durationMin > 0;
}

/** Seconds actually spent covering the distance, pauses and the rest of the session left out. Pace is counted from this. */
export function workoutRunSec(w: WorkoutLog): number {
  const sec = w.entries.reduce((a, e) => a + (e.cardio && e.cardio.distanceKm > 0 ? e.cardio.durationSec : 0), 0);
  return sec > 0 ? sec : w.durationSec;
}

export function workoutDistance(w: WorkoutLog): number {
  return w.entries.reduce((a, e) => a + (e.cardio?.distanceKm ?? 0), 0);
}

export function bestE1RM(workouts: WorkoutLog[], exerciseId: string, before?: number): number {
  let best = 0;
  for (const w of workouts) {
    if (before !== undefined && new Date(w.date).getTime() >= before) continue;
    for (const e of w.entries) {
      if (e.exerciseId !== exerciseId) continue;
      for (const s of e.sets) if (s.done && s.tag !== 'W') best = Math.max(best, epley(s.weight, s.reps));
    }
  }
  return best;
}

export function lastSetsFor(workouts: WorkoutLog[], exerciseId: string): { weight: number; reps: number }[] {
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    const e = w.entries.find((x) => x.exerciseId === exerciseId);
    if (e && e.sets.length) return e.sets.filter((s) => s.done).map((s) => ({ weight: s.weight, reps: s.reps }));
  }
  return [];
}

// ---------- recovery ----------
export interface MuscleRecovery {
  pct: number;
  hoursToReady: number;
  hoursToFull: number;
  lastAt: string | null;
}

function pctFromHours(h: number): number {
  if (h < 24) return Math.round((40 * h) / 24);
  if (h < 48) return Math.round(41 + (38 * (h - 24)) / 24);
  return Math.round(Math.min(100, 80 + (20 * (h - 48)) / 12));
}

export function computeRecovery(workouts: WorkoutLog[], now: number, custom: Exercise[] = []): Record<Muscle, MuscleRecovery> {
  const out = {} as Record<Muscle, MuscleRecovery>;
  const effHours: Partial<Record<Muscle, { h: number; at: string }>> = {};
  const recent = workouts.filter((w) => now - new Date(w.date).getTime() < 5 * DAY_MS);
  for (const w of recent) {
    const end = new Date(w.date).getTime() + w.durationSec * 1000;
    const hoursSince = Math.max(0, (now - end) / 3_600_000);
    for (const e of w.entries) {
      const ex = findExercise(e.exerciseId, custom);
      const worked = e.sets.some((s) => s.done) || !!e.cardio || !!e.racket || !!e.court || !!e.golf || !!e.durationMin;
      if (!worked) continue;
      const light = ex.category !== 'gym' ? 1.5 : 1;
      const apply = (m: Muscle, factor: number) => {
        const eff = hoursSince * factor;
        const cur = effHours[m];
        if (!cur || eff < cur.h) effHours[m] = { h: eff, at: w.date };
      };
      ex.primary.forEach((m) => apply(m, light));
      ex.secondary.forEach((m) => apply(m, light * 1.6));
    }
  }
  const muscles: Muscle[] = [
    'chest', 'frontDelts', 'sideDelts', 'rearDelts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques',
    'traps', 'lats', 'upperBack', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves',
  ];
  for (const m of muscles) {
    const v = effHours[m];
    if (!v) {
      out[m] = { pct: 100, hoursToReady: 0, hoursToFull: 0, lastAt: null };
      continue;
    }
    out[m] = {
      pct: pctFromHours(v.h),
      hoursToReady: Math.max(0, Math.ceil(48 - v.h)),
      hoursToFull: Math.max(0, Math.ceil(60 - v.h)),
      lastAt: v.at,
    };
  }
  return out;
}

export function recoveryColor(pct: number): string {
  if (pct <= 40) return '#EF4444';
  if (pct < 80) return '#F59E0B';
  return '#A3E635';
}

export function recoveryLabel(pct: number): 'Fatigued' | 'Recovering' | 'Fresh' {
  if (pct <= 40) return 'Fatigued';
  if (pct < 80) return 'Recovering';
  return 'Fresh';
}

// ---------- streaks ----------
export function weeklyStreaks(workouts: WorkoutLog[], now: Date, perWeek = 3) {
  const counts = new Map<number, number>();
  for (const w of workouts) {
    const k = startOfWeek(new Date(w.date)).getTime();
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const thisWeek = startOfWeek(now).getTime();
  let current = 0;
  let cursor = thisWeek;
  // current week counts if already reached target, otherwise start from previous week
  if ((counts.get(cursor) ?? 0) < perWeek) cursor = addDays(new Date(cursor), -7).getTime();
  while ((counts.get(cursor) ?? 0) >= perWeek) {
    current++;
    cursor = addDays(new Date(cursor), -7).getTime();
  }
  if ((counts.get(thisWeek) ?? 0) >= perWeek && current === 0) current = 1;
  const keys = [...counts.keys()].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of keys) {
    const ok = (counts.get(k) ?? 0) >= perWeek;
    if (!ok) {
      run = 0;
      prev = k;
      continue;
    }
    if (prev !== null && Math.round((k - prev) / (7 * DAY_MS)) === 1 && run > 0) run++;
    else run = 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest: Math.max(longest, current), thisWeekCount: counts.get(thisWeek) ?? 0 };
}

export function dayStreak(workouts: WorkoutLog[], now: Date): { current: number; longest: number } {
  const days = new Set(workouts.map((w) => dayKey(w.date)));
  let current = 0;
  let d = startOfDay(now);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  while (days.has(dayKey(d))) {
    current++;
    d = addDays(d, -1);
  }
  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of sorted) {
    if (prev && daysBetween(new Date(prev), new Date(k)) === 1) run++;
    else run = 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest };
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
