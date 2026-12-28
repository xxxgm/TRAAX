import { downsample } from './gps';
import { findExercise } from './exercises';
import type { AppState, Routine, SetRow, WorkoutEntry, WorkoutLog } from './types';
import { bestE1RM, entryMinutes, epley, lastSetsFor, uid, workoutCalories, workoutVolume } from './utils';

export const GOLF_PAR = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 5, 3, 4, 4, 5, 3, 4, 4];

export function bodyWeight(s: Pick<AppState, 'body'>): number {
  return s.body.length ? s.body[s.body.length - 1].weight : 75;
}

export function newEntry(s: AppState, exerciseId: string, plan?: { sets: number; reps: number; weight?: number }): WorkoutEntry {
  const ex = findExercise(exerciseId, s.customExercises);
  const base: WorkoutEntry = { id: uid('e'), exerciseId, sets: [] };
  switch (ex.track) {
    case 'strength':
    case 'bodyweight': {
      const prev = lastSetsFor(s.workouts, exerciseId);
      const n = plan?.sets ?? Math.max(3, Math.min(prev.length || 3, 5));
      const rows: SetRow[] = [];
      for (let i = 0; i < n; i++) {
        const p = prev[i] ?? prev[prev.length - 1];
        rows.push({
          id: uid('s'),
          weight: plan?.weight ?? p?.weight ?? (ex.track === 'bodyweight' ? 0 : 20),
          reps: plan?.reps ?? p?.reps ?? (ex.track === 'bodyweight' ? 12 : 10),
          done: false,
          tag: 'N',
        });
      }
      return { ...base, sets: rows };
    }
    case 'gps':
    case 'machine':
      return { ...base, cardio: { distanceKm: 0, durationSec: 0, avgHr: 0, elevationM: 0, tracking: false, startedAt: null } };
    case 'racket':
      return { ...base, racket: { sets: [[0, 0]], points: [0, 0], rallies: 0, smashes: 0, heat: [] }, durationMin: 60 };
    case 'golf':
      return { ...base, golf: { par: [...GOLF_PAR], strokes: GOLF_PAR.map(() => 0), fairways: 0, greens: 0 } };
    case 'court':
      return { ...base, court: { points: 0, sprints: 0, assists: 0, durationSec: 0 } };
    case 'duration':
    default:
      return { ...base, durationMin: 30 };
  }
}

export function entriesFromRoutine(s: AppState, r: Routine): WorkoutEntry[] {
  return r.items.map((it) => {
    const ex = findExercise(it.exerciseId, s.customExercises);
    if (ex.track === 'strength' || ex.track === 'bodyweight') return newEntry(s, it.exerciseId, it);
    return newEntry(s, it.exerciseId);
  });
}

export function entriesFromLog(log: WorkoutLog): WorkoutEntry[] {
  return log.entries.map((e) => ({
    ...structuredClone(e),
    id: uid('e'),
    sets: e.sets.map((x) => ({ ...x, id: uid('s'), done: false })),
    cardio: e.cardio ? { ...e.cardio, distanceKm: 0, durationSec: 0, tracking: false, startedAt: null } : undefined,
    court: e.court ? { points: 0, sprints: 0, assists: 0, durationSec: 0 } : undefined,
    racket: e.racket ? { sets: [[0, 0]], points: [0, 0], rallies: 0, smashes: 0, heat: [] } : undefined,
    golf: e.golf ? { ...e.golf, strokes: e.golf.par.map(() => 0), fairways: 0, greens: 0 } : undefined,
  }));
}

export function startWorkout(d: AppState, title: string, entries: WorkoutEntry[], routineId?: string) {
  d.active = {
    id: uid('w'),
    title,
    startedAt: Date.now(),
    entries,
    together: false,
    partnerId: null,
    routineId,
  };
}

export function startRest(d: AppState, seconds: number) {
  const sec = Math.max(5, Math.round(seconds));
  d.rest = { endsAt: Date.now() + sec * 1000, duration: sec, pausedLeft: null, alertAt: null };
}

/** Stop GPS/court live tracking and fold elapsed time into the entry. */
function settleLive(e: WorkoutEntry, now: number) {
  if (e.cardio?.tracking && e.cardio.startedAt) {
    e.cardio.durationSec += Math.round((now - e.cardio.startedAt) / 1000);
    e.cardio.tracking = false;
    e.cardio.startedAt = null;
  }
  if (e.court?.startedAt) {
    e.court.durationSec += Math.max(0, Math.round((now - e.court.startedAt) / 1000));
    e.court.startedAt = null;
  }
}

/** Personal records in these entries, compared with the given earlier workouts. */
function findPrs(d: AppState, entries: WorkoutEntry[], before: WorkoutLog[]): string[] {
  const prs: string[] = [];
  for (const e of entries) {
    if (!e.sets.length) continue;
    const ex = findExercise(e.exerciseId, d.customExercises);
    const prev = bestE1RM(before, e.exerciseId);
    const best = Math.max(0, ...e.sets.filter((s) => s.tag !== 'W' && s.weight > 0).map((s) => epley(s.weight, s.reps)));
    if (best > 0 && best > prev + 0.25) prs.push(`${ex.name} · e1RM ${Math.round(best)} kg`);
  }
  return prs;
}

export function finishWorkout(d: AppState): WorkoutLog | null {
  const a = d.active;
  if (!a) return null;
  const now = Date.now();
  a.entries.forEach((e) => settleLive(e, now));
  // Drop untouched strength entries / undone sets
  const entries = a.entries
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => {
      const ex = findExercise(e.exerciseId, d.customExercises);
      if (ex.track === 'strength' || ex.track === 'bodyweight') return e.sets.length > 0;
      if (e.cardio) return e.cardio.durationSec > 0 || e.cardio.distanceKm > 0;
      if (e.golf) return e.golf.strokes.some((x) => x > 0);
      return true;
    });
  // keep saved routes compact, at most about 400 points per activity
  for (const e of entries) {
    const segs = e.cardio?.segments?.filter((s) => s.length > 1);
    if (!e.cardio || !segs) continue;
    const total = segs.reduce((n, s) => n + s.length, 0);
    e.cardio = { ...e.cardio, segments: total > 400 ? segs.map((s) => downsample(s, Math.max(2, Math.round((s.length / total) * 400)))) : segs };
  }
  const elapsed = Math.max(60, Math.round((now - a.startedAt) / 1000));
  // a match played without starting its timer lasted as long as the session
  if (entries.length === 1 && entries[0].court && !entries[0].court.durationSec) entries[0].court = { ...entries[0].court, durationSec: elapsed };
  const sumMin = entries.reduce((acc, e) => acc + entryMinutes(e), 0);
  const durationSec = Math.max(elapsed, Math.round(sumMin * 60 * 0.6));
  const kg = bodyWeight(d);
  const volume = workoutVolume(entries);
  let calories = workoutCalories(entries, kg, d.customExercises);
  if (volume > 0) calories = Math.max(calories, Math.round(5 * kg * (durationSec / 3600)));
  const prs = findPrs(d, entries, d.workouts);
  const hrs = entries.map((e) => e.cardio?.avgHr ?? 0).filter((x) => x > 0);
  const log: WorkoutLog = {
    id: a.id,
    title: a.title || 'Workout',
    date: new Date(a.startedAt).toISOString(),
    durationSec,
    entries,
    calories,
    volume,
    prs,
    avgHr: hrs.length ? Math.round(hrs.reduce((x, y) => x + y, 0) / hrs.length) : undefined,
  };
  d.workouts.push(log);
  d.active = null;
  d.rest = { ...d.rest, endsAt: null, pausedLeft: null, alertAt: null };
  d.lastSummaryId = log.id;
  d.xp += workoutXp(log);
  return log;
}

export const PAST_LIMIT_DAYS = 30;

/** Saves a workout that was never started in the app, at the time it really happened. */
export function logPastWorkout(d: AppState, p: { startedAt: number; durationSec: number; entries: WorkoutEntry[] }): WorkoutLog {
  const { startedAt, durationSec, entries } = p;
  const kg = bodyWeight(d);
  const volume = workoutVolume(entries);
  const isGym = (e: WorkoutEntry) => e.sets.length > 0;
  let calories = workoutCalories(entries, kg, d.customExercises);
  if (volume > 0) calories = Math.max(calories, Math.round(5 * kg * (durationSec / 3600)));
  const names = entries.map((e) => findExercise(e.exerciseId, d.customExercises).name);
  const log: WorkoutLog = {
    id: uid('w'),
    title: names.length === 1 ? names[0] : entries.every(isGym) ? 'Gym Workout' : names.length === 2 ? names.join(' + ') : 'Workout',
    date: new Date(startedAt).toISOString(),
    durationSec,
    entries,
    calories,
    volume,
    prs: findPrs(d, entries, d.workouts),
    loggedLater: true,
  };
  // history is kept oldest first
  const at = d.workouts.findIndex((w) => new Date(w.date).getTime() > startedAt);
  if (at < 0) d.workouts.push(log);
  else d.workouts.splice(at, 0, log);
  d.lastSummaryId = log.id;
  d.xp += workoutXp(log);
  return log;
}

/** XP a finished workout is worth. Deleting it takes the same amount back. */
export const workoutXp = (w: WorkoutLog) => 50 + w.prs.length * 25 + Math.round(w.durationSec / 600) * 5;

export function deleteWorkout(d: AppState, id: string) {
  const w = d.workouts.find((x) => x.id === id);
  if (!w) return;
  d.workouts = d.workouts.filter((x) => x.id !== id);
  d.xp = Math.max(0, d.xp - workoutXp(w));
  if (d.lastSummaryId === id) d.lastSummaryId = null;
}
