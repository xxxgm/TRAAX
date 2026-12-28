'use client';

import { ChevronLeft, ChevronRight, Flame, Plus, Repeat2, Share, Trash2, Trophy } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { deleteWorkout, entriesFromLog, startWorkout } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import { trainingTotals } from '@/lib/totals';
import type { WorkoutLog } from '@/lib/types';
import { addDays, courtDetail, cx, dayKey, daysBetween, fmtDuration, fmtNum, fmtTime, MONTHS_LONG, startOfDay, startOfWeek, WEEKDAYS, workoutDistance, workoutKind } from '@/lib/utils';
import { BarChart } from '../charts';
import { canLogOn, LoggedLater, LogPast } from '../LogPast';
import { Modal, Pill, useConfirm, useToast } from '../ui';

export function CalendarView() {
  const { state } = useStore();
  const today = useMemo(() => startOfDay(new Date()), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (/^\d{4}-\d{2}-\d{2}$/.test(h)) {
      const [y, m] = h.split('-').map(Number);
      setMonth(new Date(y, m - 1, 1));
      setSelected(h);
    }
  }, []);

  const byDay = useMemo(() => {
    const m = new Map<string, WorkoutLog[]>();
    for (const w of state.workouts) {
      const k = dayKey(w.date);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(w);
    }
    return m;
  }, [state.workouts]);

  const gridStart = startOfWeek(month);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const monthWorkouts = state.workouts.filter((w) => {
    const d = new Date(w.date);
    return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
  });
  const last = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastAgo = last ? daysBetween(new Date(last.date), today) : null;
  const ws = trainingTotals(state.user.handle, state.workouts, today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today), i));
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const s = addDays(startOfWeek(today), -(11 - i) * 7);
    const e = addDays(s, 7);
    const n = state.workouts.filter((w) => {
      const t = new Date(w.date).getTime();
      return t >= s.getTime() && t < e.getTime();
    }).length;
    return { label: `${s.getDate()}/${s.getMonth() + 1}`, value: n, color: n >= 3 ? '#A3E635' : '#3f3f46' };
  });

  return (
    <div className="grid gap-5 animate-fade-up xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="card p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="display-i text-[28px] md:text-[44px]">
              {MONTHS_LONG[month.getMonth()]} <span className="text-muted">{month.getFullYear()}</span>
            </h1>
            <p className="tnum mt-1 t2">
              {monthWorkouts.length} sessions · Last workout {lastAgo === null ? 'none yet' : lastAgo === 0 ? 'today' : `${lastAgo} day${lastAgo > 1 ? 's' : ''} ago`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button className="btn-ghost h-10 w-10 px-0" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month">
              <ChevronLeft size={18} />
            </button>
            <button className="btn-ghost h-10 whitespace-nowrap px-3 text-xs" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>
              Today
            </button>
            <button className="btn-ghost h-10 w-10 px-0" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-muted">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d) => {
            const k = dayKey(d);
            const ws2 = byDay.get(k) ?? [];
            const inMonth = d.getMonth() === month.getMonth();
            const isToday = k === dayKey(today);
            const kinds = new Set(ws2.map((w) => workoutKind(w, state.customExercises)));
            const gym = kinds.has('gym') || kinds.has('both');
            const cardio = kinds.has('cardio') || kinds.has('both');
            return (
              <button
                key={k}
                onClick={() => setSelected(k)}
                className={cx(
                  'focus-ring relative flex aspect-square flex-col items-center justify-start rounded-xl border p-1 pt-1.5 transition-colors md:aspect-[1.15] md:items-start md:p-2',
                  inMonth ? 'border-line bg-raised/60 hover:border-zinc-600' : 'border-transparent opacity-35',
                  isToday && 'border-lime/70',
                  selected === k && 'bg-lime/10 ring-1 ring-lime',
                )}
              >
                <span className={cx('tnum text-sm font-semibold', isToday && 'grid h-6 w-6 place-items-center rounded-full bg-lime text-obsidian')}>{d.getDate()}</span>
                {ws2.length > 0 && (
                  <>
                    <span className="mt-auto flex gap-1 md:hidden">
                      {gym && cardio ? (
                        <span className="h-2 w-4 rounded-full" style={{ background: 'linear-gradient(90deg,#A3E635 50%,#5ED6B4 50%)' }} />
                      ) : (
                        <span className={cx('h-2 w-2 rounded-full', gym ? 'bg-lime' : 'bg-cyan')} />
                      )}
                    </span>
                    <span className="mt-auto hidden w-full gap-1 md:grid">
                      {ws2.slice(0, 2).map((w) => {
                        const kk = workoutKind(w, state.customExercises);
                        return (
                          <span
                            key={w.id}
                            className="truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-semibold"
                            style={{
                              background: kk === 'gym' ? 'rgba(163,230,53,.14)' : kk === 'cardio' ? 'rgba(94,214,180,.14)' : 'linear-gradient(90deg,rgba(163,230,53,.18),rgba(94,214,180,.18))',
                              color: kk === 'cardio' ? '#9ee8d0' : '#bef264',
                            }}
                          >
                            {w.title}
                          </span>
                        );
                      })}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-4 t2">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-lime" /> Gym
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan" /> Cardio / Sports
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-full" style={{ background: 'linear-gradient(90deg,#A3E635 50%,#5ED6B4 50%)' }} /> Gym + Cardio
          </span>
        </div>
      </section>

      <aside className="grid content-start gap-5">
        <section className="card p-5">
          <h2 className="section-title flex items-center gap-2">
            <Flame size={16} className="text-amber" /> Weekly Streak Tracker
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-lime/30 bg-lime/[0.06] p-4">
              <div className="tnum text-4xl font-black text-lime">{ws.current}</div>
              <div className="t2">Current streak (weeks)</div>
            </div>
            <div className="rounded-2xl border border-line bg-raised p-4">
              <div className="tnum text-4xl font-black">{ws.longest}</div>
              <div className="t2">Longest streak (weeks)</div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {weekDays.map((d, i) => {
              const k = dayKey(d);
              const has = byDay.has(k);
              const future = d.getTime() > today.getTime();
              return (
                <div key={k} className="flex flex-col items-center gap-1">
                  <span className="text-[12px] text-muted">{WEEKDAYS[i].slice(0, 3)}</span>
                  <span
                    className={cx(
                      'tnum grid h-9 w-9 place-items-center rounded-full text-xs font-bold',
                      has ? 'bg-lime text-obsidian' : future ? 'border border-dashed border-zinc-700 text-dim' : 'bg-raised text-zinc-500',
                      k === dayKey(today) && !has && 'ring-1 ring-lime',
                    )}
                  >
                    {d.getDate()}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card p-5">
          <h2 className="section-title">Weekly Consistency</h2>
          <p className="t2">Sessions per week, target 3</p>
          <div className="mt-3">
            <BarChart data={weeks} height={170} refLine={{ value: 3, label: 'Target', color: '#F59E0B' }} />
          </div>
        </section>
      </aside>

      <DayModal dayKeyStr={selected} list={selected ? byDay.get(selected) ?? [] : []} onClose={() => setSelected(null)} canAdd />
    </div>
  );
}

/** Asks first, then removes a workout from the history. */
export function useDeleteWorkout() {
  const { update } = useStore();
  const toast = useToast();
  const [confirm, node] = useConfirm();
  const remove = async (w: WorkoutLog) => {
    const day = new Date(w.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const yes = await confirm({
      title: 'Delete this workout?',
      body: (
        <>
          <span className="block font-semibold text-white">
            <span translate="no">{w.title}</span>, <span>{day}</span>, {fmtDuration(w.durationSec)}
          </span>
          <span className="mt-1 block">It leaves your history, stats and records, and its XP is taken back. Posts in your feed stay. This cannot be undone.</span>
        </>
      ),
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      danger: true,
    });
    if (!yes) return;
    update((d) => deleteWorkout(d, w.id));
    toast('Workout deleted', 'lime');
  };
  return { remove, node };
}

export function DayModal({ dayKeyStr, list, onClose, canAdd = false }: { dayKeyStr: string | null; list: WorkoutLog[]; onClose: () => void; canAdd?: boolean }) {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const del = useDeleteWorkout();
  const [adding, setAdding] = useState<string | null>(null);
  const date = dayKeyStr ? new Date(`${dayKeyStr}T12:00:00`) : null;
  return (
    <>
    {del.node}
    <LogPast open={!!adding} day={adding} onClose={() => setAdding(null)} />
    <Modal open={!!dayKeyStr} onClose={onClose} title={date?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} subtitle={list.length ? `${list.length} session${list.length > 1 ? 's' : ''}` : 'Rest day'} size="md">
      <div className="grid gap-4 p-5">
        {list.length === 0 && <p className="py-8 text-center text-sm text-muted">No workout logged on this day. Recovery matters too.</p>}
        {list.map((w) => {
          const k = workoutKind(w, state.customExercises);
          const dist = workoutDistance(w);
          return (
            <div key={w.id} className={cx('rounded-2xl border p-4', k === 'cardio' ? 'border-cyan/30 bg-cyan/[0.04]' : 'border-lime/30 bg-lime/[0.04]')}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Pill color={k === 'cardio' ? '#5ED6B4' : '#A3E635'}>{k === 'both' ? 'Gym + Cardio' : k === 'gym' ? 'Gym' : 'Cardio / Sports'}</Pill>
                  <h3 className="mt-2 t1">{w.title}</h3>
                  <div className="tnum t2">
                    {fmtTime(w.date)} · {fmtDuration(w.durationSec)}
                    {w.avgHr ? ` · ${w.avgHr} bpm` : ''}
                  </div>
                  {w.loggedLater && (
                    <div className="mt-1.5">
                      <LoggedLater />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-x-4 text-right">
                  <div>
                    <div className="tnum font-bold">{dist ? `${dist.toFixed(1)} km` : `${fmtNum(w.volume)} kg`}</div>
                    <div className="text-[12px] text-muted">{dist ? 'Distance' : 'Volume'}</div>
                  </div>
                  <div>
                    <div className="tnum font-bold">{fmtNum(w.calories)}</div>
                    <div className="text-[12px] text-muted">kcal</div>
                  </div>
                </div>
              </div>
              {w.prs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {w.prs.map((p) => (
                    <span key={p} className="flex items-center gap-1 rounded-full bg-amber/15 px-2 py-1 text-[11px] font-semibold text-amber">
                      <Trophy size={12} /> {p}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-3 overflow-hidden rounded-xl border border-line">
                <table className="tnum w-full text-sm">
                  <thead className="bg-raised text-[12px] text-muted">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Exercise</th>
                      <th className="px-3 py-2 text-right font-medium">Sets</th>
                      <th className="px-3 py-2 text-right font-medium">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {w.entries.map((e) => {
                      const ex = findExercise(e.exerciseId, state.customExercises);
                      const detail = e.sets.length
                        ? e.sets.map((s) => `${s.tag !== 'N' ? `${s.tag}:` : ''}${s.weight > 0 ? `${s.weight}×` : ''}${s.reps}`).join('  ')
                        : e.cardio
                          ? `${e.cardio.distanceKm.toFixed(1)} km · ${Math.round(e.cardio.durationSec / 60)} min`
                          : e.racket
                            ? e.racket.sets.map((s) => s.join('-')).join(', ')
                            : e.court
                              ? courtDetail(e.court)
                              : e.golf
                                ? `${e.golf.strokes.reduce((a, b) => a + b, 0)} strokes`
                                : `${e.durationMin ?? 0} min`;
                      return (
                        <tr key={e.id}>
                          <td className="px-3 py-2 font-medium">
                            {ex.name}
                            {e.rpe ? <span className="ml-1.5 text-[10px] text-amber">RPE {e.rpe}</span> : null}
                          </td>
                          <td className="px-3 py-2 text-right text-muted">{e.sets.length || '-'}</td>
                          <td className="px-3 py-2 text-right text-xs text-zinc-300">{detail}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {w.notes && <p className="mt-2 text-sm text-muted">{w.notes}</p>}
              <button
                className="btn-primary mt-3 w-full"
                onClick={() => {
                  onClose();
                  update((d) => void (d.lastSummaryId = w.id));
                }}
              >
                <Share size={16} /> {w.postedAt ? 'Share Again' : 'Share This Workout'}
              </button>
              <button
                className="btn-ghost mt-2 w-full"
                onClick={() => {
                  if (state.active) {
                    toast('Finish your active workout first', 'red');
                    return;
                  }
                  update((d) => startWorkout(d, w.title, entriesFromLog(w)));
                  onClose();
                  router.push('/workout');
                }}
              >
                <Repeat2 size={16} /> Repeat This Workout
              </button>
              <button className="btn-ghost mt-2 w-full !text-red-400" onClick={() => void del.remove(w)}>
                <Trash2 size={16} /> Delete Workout
              </button>
            </div>
          );
        })}
        {canAdd && dayKeyStr && canLogOn(dayKeyStr) && (
          <button
            className={cx('w-full', list.length ? 'btn-ghost' : 'btn-primary')}
            onClick={() => {
              setAdding(dayKeyStr);
              onClose();
            }}
          >
            <Plus size={16} /> Add Workout on This Day
          </button>
        )}
      </div>
    </Modal>
    </>
  );
}

