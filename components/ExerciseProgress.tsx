'use client';

import { Activity, Gauge, Hash, ListOrdered, Ruler, Timer, Weight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Exercise, WorkoutLog } from '@/lib/types';
import { cx, epley, fmtNum } from '@/lib/utils';

type MetricId = 'weight' | 'e1rm' | 'volume' | 'reps' | 'totalReps' | 'sets' | 'distance' | 'time' | 'pace';

const METRICS: Record<MetricId, { label: string; unit: string; icon: typeof Weight; lowerIsBetter?: boolean }> = {
  weight: { label: 'Weight', unit: 'kg', icon: Weight },
  e1rm: { label: 'Est. 1RM', unit: 'kg', icon: Gauge },
  volume: { label: 'Volume', unit: 'kg', icon: Activity },
  reps: { label: 'Reps', unit: 'reps', icon: Hash },
  totalReps: { label: 'Total Reps', unit: 'reps', icon: Hash },
  sets: { label: 'Sets', unit: 'sets', icon: ListOrdered },
  distance: { label: 'Distance', unit: 'km', icon: Ruler },
  time: { label: 'Time', unit: 'min', icon: Timer },
  pace: { label: 'Pace', unit: 'min/km', icon: Gauge, lowerIsBetter: true },
};

const RANGES = [
  { id: '1W', days: 7 },
  { id: '1M', days: 30 },
  { id: '3M', days: 91 },
  { id: '6M', days: 182 },
  { id: '1Y', days: 365 },
  { id: 'All', days: 0 },
] as const;

interface Point {
  t: number;
  v: Partial<Record<MetricId, number>>;
}

/** One point per workout that had this exercise. */
export function exerciseHistory(workouts: WorkoutLog[], exerciseId: string): { at: string; title: string; sets: { weight: number; reps: number }[]; distanceKm: number; durationSec: number }[] {
  const out: { at: string; title: string; sets: { weight: number; reps: number }[]; distanceKm: number; durationSec: number }[] = [];
  for (const w of workouts) {
    const es = w.entries.filter((e) => e.exerciseId === exerciseId);
    if (!es.length) continue;
    const sets = es.flatMap((e) => e.sets.filter((s) => s.done && s.tag !== 'W').map((s) => ({ weight: s.weight, reps: s.reps })));
    const distanceKm = es.reduce((a, e) => a + (e.cardio?.distanceKm ?? 0), 0);
    const durationSec = es.reduce((a, e) => a + (e.cardio?.durationSec ?? 0), 0);
    if (!sets.length && !distanceKm && !durationSec) continue;
    out.push({ at: w.date, title: w.title, sets, distanceKm, durationSec });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

function points(workouts: WorkoutLog[], exerciseId: string): Point[] {
  return exerciseHistory(workouts, exerciseId).map((h) => {
    const v: Point['v'] = {};
    if (h.sets.length) {
      v.weight = Math.max(...h.sets.map((s) => s.weight));
      v.e1rm = Math.round(Math.max(...h.sets.map((s) => epley(s.weight, s.reps))) * 10) / 10;
      v.volume = Math.round(h.sets.reduce((a, s) => a + s.weight * s.reps, 0));
      v.reps = Math.max(...h.sets.map((s) => s.reps));
      v.totalReps = h.sets.reduce((a, s) => a + s.reps, 0);
      v.sets = h.sets.length;
    }
    if (h.distanceKm) v.distance = Math.round(h.distanceKm * 100) / 100;
    if (h.durationSec) v.time = Math.round(h.durationSec / 6) / 10;
    if (h.distanceKm > 0.05 && h.durationSec) v.pace = Math.round((h.durationSec / 60 / h.distanceKm) * 100) / 100;
    return { t: new Date(h.at).getTime(), v };
  });
}

function niceRange(vals: number[]): [number, number] {
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (lo === hi) {
    const pad = Math.max(1, Math.abs(lo) * 0.1);
    lo -= pad;
    hi += pad;
  }
  const pad = (hi - lo) * 0.12;
  return [Math.max(0, lo - pad), hi + pad];
}

const W = 340;
const H = 210;
const PL = 34;
const PR = 34;
const PT = 12;
const PB = 26;
const LEFT = '#F4F4F5';
const RIGHT = '#A3E635';

/**
 * Strength Progress like a lifting app: pick one or two numbers (the second gets its own
 * axis on the right) and a time range.
 */
export function ExerciseProgress({ ex, workouts }: { ex: Exercise; workouts: WorkoutLog[] }) {
  const cardio = ex.track === 'gps' || ex.track === 'machine' || ex.category !== 'gym';
  const options: MetricId[] = cardio ? ['distance', 'time', 'pace'] : ['weight', 'e1rm', 'volume', 'reps', 'totalReps', 'sets'];
  const [sel, setSel] = useState<MetricId[]>([options[0]]);
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('All');
  const all = useMemo(() => points(workouts, ex.id), [workouts, ex.id]);
  const days = RANGES.find((r) => r.id === range)!.days;
  const from = days ? Date.now() - days * 86400000 : 0;
  const pts = all.filter((p) => p.t >= from);

  const toggle = (m: MetricId) =>
    setSel((cur) => {
      if (cur.includes(m)) return cur.length > 1 ? cur.filter((x) => x !== m) : cur;
      // at most two lines, the newest choice replaces the second
      return cur.length >= 2 ? [cur[0], m] : [...cur, m];
    });

  const series = sel.map((m, i) => {
    const ps = pts.filter((p) => p.v[m] !== undefined).map((p) => ({ t: p.t, y: p.v[m]! }));
    return { m, color: i === 0 ? LEFT : RIGHT, ps, dom: ps.length ? niceRange(ps.map((p) => p.y)) : ([0, 1] as [number, number]) };
  });
  const ts = pts.map((p) => p.t);
  const t0 = ts.length ? Math.min(...ts) : 0;
  const t1 = ts.length ? Math.max(...ts) : 1;
  const x = (t: number) => (t1 === t0 ? PL + (W - PL - PR) / 2 : PL + ((t - t0) / (t1 - t0)) * (W - PL - PR));
  const y = (v: number, dom: [number, number]) => PT + (1 - (v - dom[0]) / (dom[1] - dom[0])) * (H - PT - PB);
  const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.abs(v) >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString());
  const dateLabel = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const rangeText = range === 'All' ? 'all time' : range === '1W' ? '1 week' : range === '1M' ? '1 month' : range === '1Y' ? '1 year' : `${range.replace('M', '')} months`;

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {options.map((m) => {
          const on = sel.includes(m);
          const I = METRICS[m].icon;
          return (
            <button
              key={m}
              onClick={() => toggle(m)}
              className={cx('flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors', on ? 'border-white/20 bg-white/[0.12] text-white' : 'border-white/[0.07] bg-white/[0.03] text-zinc-400')}
              aria-pressed={on}
            >
              <I size={15} /> {METRICS[m].label}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-6 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1">
        {RANGES.map((r) => (
          <button key={r.id} onClick={() => setRange(r.id)} className={cx('rounded-xl py-2 text-sm font-semibold transition-colors', range === r.id ? 'bg-white/[0.12] text-white' : 'text-zinc-500')}>
            {r.id}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {pts.length === 0 ? (
          <div className="grid h-[210px] place-items-center rounded-2xl border border-white/[0.06] text-center text-sm text-muted">
            <div>
              <Activity className="mx-auto mb-2 text-zinc-600" size={26} />
              {all.length ? 'No sessions in this range' : 'Log this exercise to see your progress'}
            </div>
          </div>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={`${sel.map((m) => METRICS[m].label).join(' and ')} over ${rangeText}`}>
            {[0, 1, 2, 3].map((i) => {
              const yy = PT + (i / 3) * (H - PT - PB);
              return <line key={i} x1={PL} x2={W - PR} y1={yy} y2={yy} stroke="rgba(255,255,255,.07)" />;
            })}
            {series.map((s, si) =>
              [0, 1, 2, 3].map((i) => {
                const v = s.dom[1] - (i / 3) * (s.dom[1] - s.dom[0]);
                return (
                  <text key={`${si}-${i}`} x={si === 0 ? PL - 6 : W - PR + 6} y={PT + (i / 3) * (H - PT - PB) + 3} fontSize="9" textAnchor={si === 0 ? 'end' : 'start'} fill={si === 0 ? '#71717a' : '#A3E635aa'} className="tnum">
                    {fmt(v)}
                  </text>
                );
              }),
            )}
            {series.map((s) =>
              s.ps.length ? (
                <g key={s.m}>
                  <polyline points={s.ps.map((p) => `${x(p.t)},${y(p.y, s.dom)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
                  {s.ps.map((p) => (
                    <circle key={p.t} cx={x(p.t)} cy={y(p.y, s.dom)} r="3.6" fill={s.color} stroke="#0b1110" strokeWidth="1.5" />
                  ))}
                </g>
              ) : null,
            )}
            {ts.length > 0 && (
              <>
                <text x={x(t0)} y={H - 6} fontSize="9" fill="#71717a" textAnchor={t0 === t1 ? 'middle' : 'start'}>
                  {dateLabel(t0)}
                </text>
                {t1 !== t0 && (
                  <text x={x(t1)} y={H - 6} fontSize="9" fill="#71717a" textAnchor="end">
                    {dateLabel(t1)}
                  </text>
                )}
              </>
            )}
          </svg>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {series.map((s, i) => (
            <span key={s.m} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {METRICS[s.m].label} · {METRICS[s.m].unit}
              {series.length > 1 ? (i === 0 ? ' · left' : ' · right') : ''}
            </span>
          ))}
          <span>{rangeText}</span>
        </div>
      </div>
    </div>
  );
}

/** "2 workouts · best 70 kg · 12 reps", the line under the demo. */
export function bestLine(ex: Exercise, workouts: WorkoutLog[]): string {
  const h = exerciseHistory(workouts, ex.id);
  if (!h.length) return 'No workouts yet';
  const n = `${h.length} workout${h.length === 1 ? '' : 's'}`;
  const sets = h.flatMap((x) => x.sets);
  if (sets.length) {
    const best = sets.reduce((a, s) => (s.weight > a.weight || (s.weight === a.weight && s.reps > a.reps) ? s : a), sets[0]);
    return best.weight > 0 ? `${n} · best ${fmtNum(best.weight)} kg · ${best.reps} reps` : `${n} · best ${best.reps} reps`;
  }
  const km = Math.max(...h.map((x) => x.distanceKm));
  return km ? `${n} · longest ${km.toFixed(2)} km` : n;
}
