import type { HeatCell } from '@/components/charts';
import { findExercise, GROUP_MUSCLES, groupOfMuscle } from './exercises';
import { trainingTotals } from './totals';
import type { Exercise, MuscleGroup, WorkoutLog } from './types';
import { addDays, dayKey, DAY_MS, entryMinutes, fmtDate, startOfDay, startOfWeek } from './utils';

export function buildHeat(workouts: WorkoutLog[], now: Date, weeks = 12, custom: Exercise[] = []): HeatCell[] {
  const start = addDays(startOfWeek(now), -(weeks - 1) * 7);
  const byDay = new Map<string, { gym: number; cardio: number }>();
  for (const w of workouts) {
    const k = dayKey(w.date);
    const cur = byDay.get(k) ?? { gym: 0, cardio: 0 };
    for (const e of w.entries) {
      const ex = findExercise(e.exerciseId, custom);
      if (ex.category === 'gym') cur.gym += e.sets.filter((s) => s.done).length;
      else cur.cardio += entryMinutes(e);
    }
    byDay.set(k, cur);
  }
  const today = startOfDay(now).getTime();
  const cells: HeatCell[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i);
    const k = dayKey(d);
    const v = byDay.get(k) ?? { gym: 0, cardio: 0 };
    const gym = v.gym === 0 ? 0 : v.gym < 10 ? 1 : v.gym < 17 ? 2 : 3;
    const cardio = v.cardio === 0 ? 0 : v.cardio < 35 ? 1 : v.cardio < 70 ? 2 : 3;
    cells.push({ key: k, label: `${fmtDate(d, true)}${gym || cardio ? '' : ' · rest'}`, gym, cardio, future: d.getTime() > today });
  }
  return cells;
}

export const RANGES = { '7D': 7, '1M': 30, '3M': 91, '1Y': 365 } as const;
export type RangeKey = keyof typeof RANGES;

export function inRange(workouts: WorkoutLog[], now: number, days: number): WorkoutLog[] {
  return workouts.filter((w) => now - new Date(w.date).getTime() <= days * DAY_MS);
}

/** Weekly working sets per muscle group (primary = 1 set, secondary = 0.5). */
export function setsPerGroup(workouts: WorkoutLog[], custom: Exercise[] = []): Record<MuscleGroup, number> {
  const out: Record<MuscleGroup, number> = { Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Legs: 0, Glutes: 0, Core: 0, 'Full Body': 0 };
  for (const w of workouts)
    for (const e of w.entries) {
      const ex = findExercise(e.exerciseId, custom);
      if (ex.category !== 'gym') continue;
      const n = e.sets.filter((s) => s.done && s.tag !== 'W').length;
      const groups = new Set(ex.primary.map(groupOfMuscle));
      groups.forEach((g) => (out[g] += n));
      new Set(ex.secondary.map(groupOfMuscle)).forEach((g) => {
        if (!groups.has(g)) out[g] += n * 0.5;
      });
    }
  return out;
}

export function pushPull(workouts: WorkoutLog[], custom: Exercise[] = []) {
  let push = 0;
  let pull = 0;
  let upper = 0;
  let lower = 0;
  const pushM = new Set(['chest', 'frontDelts', 'sideDelts', 'triceps']);
  const pullM = new Set(['lats', 'upperBack', 'rearDelts', 'biceps', 'traps']);
  const lowerM = new Set([...GROUP_MUSCLES.Legs, 'glutes']);
  for (const w of workouts)
    for (const e of w.entries) {
      const ex = findExercise(e.exerciseId, custom);
      if (ex.category !== 'gym') continue;
      const n = e.sets.filter((s) => s.done && s.tag !== 'W').length;
      const p = ex.primary[0];
      if (!p) continue;
      if (pushM.has(p)) push += n;
      if (pullM.has(p)) pull += n;
      if (lowerM.has(p)) lower += n;
      else upper += n;
    }
  return { push, pull, upper, lower };
}

/** Training load in arbitrary units: duration (min) × session RPE proxy. */
export function sessionLoad(w: WorkoutLog): number {
  const rpes = w.entries.map((e) => e.rpe).filter((x): x is number => typeof x === 'number');
  const rpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : w.avgHr ? Math.min(10, Math.max(4, (w.avgHr - 100) / 7)) : 7;
  return Math.round((w.durationSec / 60) * rpe);
}

export function weeklyLoads(workouts: WorkoutLog[], now: Date, weeks: number) {
  const start = addDays(startOfWeek(now), -(weeks - 1) * 7);
  const out = Array.from({ length: weeks }, (_, i) => ({ start: addDays(start, i * 7), load: 0, sessions: 0 }));
  for (const w of workouts) {
    const idx = Math.floor((new Date(w.date).getTime() - start.getTime()) / (7 * DAY_MS));
    if (idx >= 0 && idx < weeks) {
      out[idx].load += sessionLoad(w);
      out[idx].sessions++;
    }
  }
  return out;
}

/** Acute (7d) : chronic (28d avg weekly) workload ratio. */
export function acwr(workouts: WorkoutLog[], now: number) {
  let acute = 0;
  let chronic = 0;
  for (const w of workouts) {
    const age = now - new Date(w.date).getTime();
    const l = sessionLoad(w);
    if (age <= 7 * DAY_MS) acute += l;
    if (age <= 28 * DAY_MS) chronic += l;
  }
  chronic /= 4;
  return { acute, chronic, ratio: chronic > 0 ? acute / chronic : 0 };
}

export function hrZones(workouts: WorkoutLog[]) {
  // Distribute cardio minutes into zones from avg HR (assumes HRmax ~ 195)
  const z = [0, 0, 0, 0, 0];
  for (const w of workouts)
    for (const e of w.entries) {
      const mins = entryMinutes(e);
      const hr = e.cardio?.avgHr || (e.racket || e.court ? w.avgHr ?? 140 : 0);
      if (!hr || !mins) continue;
      const pct = hr / 195;
      const main = pct < 0.6 ? 0 : pct < 0.7 ? 1 : pct < 0.8 ? 2 : pct < 0.9 ? 3 : 4;
      z[main] += mins * 0.6;
      if (main > 0) z[main - 1] += mins * 0.25;
      if (main < 4) z[main + 1] += mins * 0.15;
    }
  return z.map((m) => Math.round(m));
}

/** VO2max estimate from the best recent run using the Daniels and Gilbert equations. */
export function vo2max(workouts: WorkoutLog[]): number {
  let best = 0;
  for (const w of workouts)
    for (const e of w.entries) {
      if (!e.cardio || e.cardio.distanceKm < 3 || e.cardio.durationSec <= 0) continue;
      const ex = findExercise(e.exerciseId);
      if (ex.pose !== 'run') continue;
      const t = e.cardio.durationSec / 60;
      const v = (e.cardio.distanceKm * 1000) / t; // m/min
      const cost = -4.6 + 0.182258 * v + 0.000104 * v * v;
      const pctMax = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
      best = Math.max(best, cost / pctMax);
    }
  return Math.round(best);
}

/** Compact public stats shared with mutuals (leaderboard, profile heatmap). */
export function publicStats(workouts: WorkoutLog[], now: Date, handle?: string): { streak: number; weeklyVolume: number; workouts: number; heat: number[]; lastWorkoutAt: string | null } {
  const heat = buildHeat(workouts, now, 12).map((c) => (c.future ? 0 : Math.max(c.gym, c.cardio)));
  const weekAgo = now.getTime() - 7 * DAY_MS;
  const weeklyVolume = Math.round(workouts.filter((w) => new Date(w.date).getTime() >= weekAgo).reduce((a, w) => a + w.volume, 0));
  const last = workouts.reduce<string | null>((m, w) => (!m || w.date > m ? w.date : m), null);
  const totals = trainingTotals(handle, workouts, now);
  return { streak: totals.current, weeklyVolume, workouts: totals.workouts, heat, lastWorkoutAt: last };
}
