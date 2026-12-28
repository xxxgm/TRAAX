'use client';

import { Check, Clock, History, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { logPastWorkout, newEntry, PAST_LIMIT_DAYS } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { Exercise, SetRow } from '@/lib/types';
import { addDays, cx, dayKey, fmtDuration, fmtTime, uid } from '@/lib/utils';
import { ExTile } from './ExercisePhoto';
import { ExercisePicker } from './ExercisePicker';
import { Modal, NumberStepper, useToast } from './ui';

interface Row {
  ex: Exercise;
  sets: SetRow[];
  min: number;
  km: number;
}

const isLift = (e: Exercise) => e.track === 'strength' || e.track === 'bodyweight';
const hasKm = (e: Exercise) => e.track === 'gps' || e.track === 'machine';

/** A workout can be added for today and the 30 days before it. */
export const canLogOn = (day: string) => day <= dayKey(new Date()) && day >= dayKey(addDays(new Date(), -PAST_LIMIT_DAYS));

/** Adds a workout that was never started in the app. `day` presets the date (YYYY-MM-DD). */
export function LogPast({ open, day: preset, onClose }: { open: boolean; day?: string | null; onClose: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [picking, setPicking] = useState(true);
  const [day, setDay] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [gymMin, setGymMin] = useState(45);

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setPicking(true);
    setDay(preset ?? null);
    setTime(null);
    setGymMin(45);
  }, [open, preset]);

  const lifts = rows.some((r) => isLift(r.ex));
  const total = rows.reduce((n, r) => n + (isLift(r.ex) ? 0 : r.min), 0) + (lifts ? gymMin : 0);
  const today = dayKey(new Date());
  // until a time is picked, assume the workout has only just ended
  const guess = new Date(Date.now() - total * 60000);
  const d = day ?? dayKey(guess);
  const t = time ?? (d === dayKey(guess) ? fmtTime(guess) : '17:00');
  const start = useMemo(() => new Date(`${d}T${t}:00`), [d, t]);
  const future = start.getTime() + total * 60000 > Date.now() + 60000;
  const problem = !rows.length
    ? 'Add an activity first'
    : isNaN(start.getTime()) || !canLogOn(d)
      ? `Pick a day in the last ${PAST_LIMIT_DAYS} days`
      : rows.some((r) => !isLift(r.ex) && r.min < 1) || (lifts && gymMin < 1)
        ? 'Fill in the duration'
        : rows.some((r) => isLift(r.ex) && !r.sets.some((s) => s.reps > 0))
          ? 'Fill in at least one set'
          : future
            ? 'This would end in the future, check the time'
            : null;

  const patch = (i: number, p: Partial<Row>) => setRows((l) => l.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const add = (ex: Exercise) => {
    if (!rows.some((r) => r.ex.id === ex.id)) {
      setRows([...rows, { ex, sets: isLift(ex) ? newEntry(state, ex.id).sets : [], min: 30, km: 0 }]);
    }
    setPicking(false);
  };

  const save = () => {
    if (problem) return;
    update((s) => {
      logPastWorkout(s, {
        startedAt: start.getTime(),
        durationSec: total * 60,
        entries: rows.map((r) => {
          const base = { id: uid('e'), exerciseId: r.ex.id, sets: [] as SetRow[] };
          if (isLift(r.ex)) return { ...base, sets: r.sets.filter((x) => x.reps > 0).map((x) => ({ ...x, done: true })) };
          if (hasKm(r.ex)) return { ...base, cardio: { distanceKm: r.km, durationSec: r.min * 60, avgHr: 0, elevationM: 0, tracking: false, startedAt: null } };
          return { ...base, durationMin: r.min };
        }),
      });
    });
    toast('Workout added to your history');
    onClose();
  };

  const label = 'mb-1.5 block text-[12px] font-medium text-muted';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Past Workout"
      subtitle="Forgot to start? Add it now"
      footer={
        picking ? undefined : (
          <div>
            {problem && <p className="mb-2 text-center text-[13px] text-amber">{problem}</p>}
            <button className="btn-primary h-12 w-full text-base disabled:opacity-40" disabled={!!problem} onClick={save}>
              <Check size={18} /> Save Workout
            </button>
          </div>
        )
      }
    >
      {picking ? (
        <div className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="t1">What did you do?</h3>
            {rows.length > 0 && (
              <button className="text-sm font-semibold text-muted" onClick={() => setPicking(false)}>
                Back
              </button>
            )}
          </div>
          <ExercisePicker onPick={add} picked={rows.map((r) => r.ex.id)} />
        </div>
      ) : (
        <div className="grid gap-5 p-5">
          <div className="grid gap-3">
            {rows.map((r, i) => (
              <div key={r.ex.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center gap-3">
                  <ExTile e={r.ex} size={40} className="rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate t1">{r.ex.name}</span>
                    <span className="block truncate t2 capitalize">{r.ex.category}</span>
                  </span>
                  <button aria-label="Remove" className="grid h-9 w-9 place-items-center rounded-full text-dim hover:text-white" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                    <X size={17} />
                  </button>
                </div>
                {isLift(r.ex) ? (
                  <div className="mt-3 grid gap-2">
                    <div className="grid grid-cols-[32px_1fr_1fr_32px] gap-2 text-center text-[12px] text-muted">
                      <span>Set</span>
                      <span>kg</span>
                      <span>Reps</span>
                      <span />
                    </div>
                    {r.sets.map((s, k) => {
                      const set = (p: Partial<SetRow>) => patch(i, { sets: r.sets.map((x, j) => (j === k ? { ...x, ...p } : x)) });
                      return (
                        <div key={s.id} className="grid grid-cols-[32px_1fr_1fr_32px] items-center gap-2">
                          <span className="tnum text-center text-sm font-bold text-muted">{k + 1}</span>
                          <NumberStepper ariaLabel={`Set ${k + 1} kg`} value={s.weight} step={2.5} onChange={(v) => set({ weight: Math.round(v * 100) / 100 })} />
                          <NumberStepper ariaLabel={`Set ${k + 1} reps`} value={s.reps} onChange={(v) => set({ reps: Math.round(v) })} />
                          <button aria-label="Remove set" className="grid h-9 place-items-center text-dim hover:text-white" onClick={() => patch(i, { sets: r.sets.filter((_, j) => j !== k) })}>
                            <X size={15} />
                          </button>
                        </div>
                      );
                    })}
                    <button className="btn-ghost mt-1 h-10 text-sm" onClick={() => patch(i, { sets: [...r.sets, { ...(r.sets[r.sets.length - 1] ?? { weight: 20, reps: 10, done: false, tag: 'N' as const }), id: uid('s') }] })}>
                      <Plus size={15} /> Add Set
                    </button>
                  </div>
                ) : (
                  <div className={cx('mt-3 grid gap-3', hasKm(r.ex) && 'grid-cols-2')}>
                    <div>
                      <span className={label}>Duration (min)</span>
                      <NumberStepper ariaLabel="Duration in minutes" value={r.min} max={1440} onChange={(v) => patch(i, { min: Math.round(v) })} />
                    </div>
                    {hasKm(r.ex) && (
                      <div>
                        <span className={label}>Distance (km)</span>
                        <NumberStepper ariaLabel="Distance in km" value={r.km} max={1000} step={0.1} onChange={(v) => patch(i, { km: v })} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            <button className="btn-ghost h-11" onClick={() => setPicking(true)}>
              <Plus size={16} /> Add Activity
            </button>
          </div>

          <div>
            <h3 className="mb-3 t1">When was it?</h3>
            <div className="mb-3 flex gap-2">
              {[
                ['Today', today],
                ['Yesterday', dayKey(addDays(new Date(), -1))],
              ].map(([n, v]) => (
                <button key={v} className={cx('chip', d === v && 'chip-on')} onClick={() => setDay(v)}>
                  {n}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="min-w-0">
                <span className={label}>Date</span>
                <input type="date" className="input min-w-0 [color-scheme:dark]" value={d} min={dayKey(addDays(new Date(), -PAST_LIMIT_DAYS))} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />
              </label>
              <label className="min-w-0">
                <span className={label}>Started at</span>
                <input type="time" className="input min-w-0 [color-scheme:dark]" value={t} onChange={(e) => e.target.value && setTime(e.target.value)} />
              </label>
            </div>
            {lifts && (
              <div className="mt-3">
                <span className={label}>Gym time (min)</span>
                <NumberStepper ariaLabel="Gym time in minutes" value={gymMin} max={1440} onChange={(v) => setGymMin(Math.round(v))} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-lime/30 bg-lime/[0.05] px-4 py-3">
            <span className="flex items-center gap-2 text-sm text-zinc-300">
              <Clock size={16} className="text-lime" /> Total time
            </span>
            <span className="tnum text-lg font-bold">{fmtDuration(total * 60)}</span>
          </div>
          <p className="t2">Counts for your history, streak and XP, but not for duels.</p>
        </div>
      )}
    </Modal>
  );
}

export function LoggedLater() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-raised px-2 py-0.5 text-[11px] font-medium text-muted">
      <History size={11} /> <span>Logged later</span>
    </span>
  );
}
