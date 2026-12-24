import type { WorkoutLog } from './types';
import { addDays, startOfWeek, weeklyStreaks } from './utils';

/**
 * Where an account starts counting, a number set by the owner of TRAAX.
 * Everything logged after `at` is added on top. The history, calendar and charts only
 * ever show sessions that were really logged.
 */
interface Start {
  at: string;
  workouts: number;
  weeks: number;
  prs: number;
}

const STARTS: Record<string, Start> = {
  gungmahesa: { at: '2026-12-24T12:20:00.000Z', workouts: 17, weeks: 17, prs: 22 },
};

export const startOf = (handle: string | undefined): Start | undefined => STARTS[(handle ?? '').toLowerCase()];

export interface Totals {
  workouts: number;
  prs: number;
  /** weeks in a row with enough sessions, now and at best */
  current: number;
  longest: number;
}

const countPrs = (list: WorkoutLog[]) => list.reduce((a, w) => a + w.prs.length, 0);

export function trainingTotals(handle: string | undefined, workouts: WorkoutLog[], now: Date, perWeek = 3): Totals {
  const real = weeklyStreaks(workouts, now, perWeek);
  const s = startOf(handle);
  if (!s) return { workouts: workouts.length, prs: countPrs(workouts), current: real.current, longest: real.longest };
  const since = workouts.filter((w) => new Date(w.date).getTime() > new Date(s.at).getTime());
  // the start covers its own week, each full week after it has to earn its place
  const thisWeek = startOfWeek(now).getTime();
  let weeks = s.weeks;
  let going = true;
  for (let d = addDays(startOfWeek(new Date(s.at)), 7); d.getTime() <= thisWeek; d = addDays(d, 7)) {
    const end = addDays(d, 7).getTime();
    const n = workouts.filter((w) => {
      const t = new Date(w.date).getTime();
      return t >= d.getTime() && t < end;
    }).length;
    if (n >= perWeek) weeks++;
    else if (d.getTime() < thisWeek) {
      going = false;
      break;
    }
  }
  return { workouts: s.workouts + since.length, prs: s.prs + countPrs(since), current: going ? weeks : real.current, longest: Math.max(real.longest, weeks) };
}
