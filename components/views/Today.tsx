'use client';

import { Activity, ArrowUpRight, Dumbbell, MoreHorizontal, Pencil, Play, Plus, Repeat2, Share, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { entriesFromLog, entriesFromRoutine, startWorkout } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { ROUTINE_TEMPLATES } from '@/lib/seed';
import { useNow, useStore } from '@/lib/store';
import { trainingTotals } from '@/lib/totals';
import type { Routine } from '@/lib/types';
import { addDays, computeRecovery, cx, dayKey, daysBetween, fmtClock, fmtDuration, startOfWeek, uid, workoutKind } from '@/lib/utils';
import { LiveMutuals } from '../LiveTracking';
import { CountUp, Reveal } from '../motion';
import { CreateRoutineModal, SmartRoutineModal } from '../RoutineModals';
import { useToast } from '../ui';
import { LoggedLater } from '../LogPast';
import { DayModal, useDeleteWorkout } from './Calendar';

function greeting(h: number) {
  if (h < 11) return 'Good morning';
  if (h < 15) return 'Good afternoon';
  if (h < 19) return 'Good evening';
  return 'Good night';
}

export function TodayView() {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState<{ open: boolean; routine: Routine | null; key: number }>({ open: false, routine: null, key: 0 });
  const [smart, setSmart] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const now = useMemo(() => new Date(), []);
  const first = state.user.name.split(' ')[0];

  const rec = useMemo(() => computeRecovery(state.workouts, Date.now(), state.customExercises), [state.workouts, state.customExercises]);
  const recVals = Object.values(rec);
  const freshCount = recVals.filter((r) => r.pct >= 80).length;
  const freshPct = Math.round((freshCount / 18) * 100);
  const tired = Object.entries(rec)
    .filter(([, r]) => r.pct <= 50)
    .map(([m]) => m);

  const weekStart = startOfWeek(now);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const byDay = new Map<string, typeof state.workouts>();
  state.workouts.forEach((w) => {
    const k = dayKey(w.date);
    byDay.set(k, [...(byDay.get(k) ?? []), w]);
  });
  const dayVol = days.map((d) => (byDay.get(dayKey(d)) ?? []).reduce((a, w) => a + w.volume, 0));
  const volThis = dayVol.reduce((a, b) => a + b, 0);
  const volLast = state.workouts
    .filter((w) => {
      const t = new Date(w.date).getTime();
      return t >= weekStart.getTime() - 7 * 86400000 && t < weekStart.getTime();
    })
    .reduce((a, w) => a + w.volume, 0);
  const volDelta = volLast ? Math.round(((volThis - volLast) / volLast) * 100) : null;

  const del = useDeleteWorkout();
  // a past workout opened from the list
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = state.workouts.find((w) => w.id === openId) ?? null;
  const todayKey = dayKey(now);

  const streak = trainingTotals(state.user.handle, state.workouts, now);

  const beginRoutine = (r: Routine) => {
    if (state.active) {
      toast('Finish your active workout first', 'red');
      router.push('/workout');
      return;
    }
    update((d) => startWorkout(d, r.name, entriesFromRoutine(d, r), r.id));
    router.push('/workout');
  };

  const insight =
    state.workouts.length === 0
      ? { title: 'Fresh start', body: 'Every muscle is at 100%. Log your first session and TRAAX begins mapping your recovery.' }
      : tired.length === 0
        ? { title: 'Ready to push', body: `All ${freshCount} tracked muscles are recovered. A heavy session today makes sense.` }
        : { title: 'Train smart today', body: `${tired.length} muscle group${tired.length === 1 ? ' is' : 's are'} still recovering. Let the coach build a session around the fresh ones.` };

  // Every routine card is as wide as the start card, so each swipe lands on the same left and right edge.
  const rail = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState(0);
  const railCount = 2 + (state.routines.length || ROUTINE_TEMPLATES.length);
  const onRail = () => {
    const el = rail.current;
    const step = el ? (el.firstElementChild as HTMLElement).offsetWidth + 12 : 0;
    if (el && step) setCard(Math.min(railCount - 1, Math.round(el.scrollLeft / step)));
  };

  const clockNow = useNow(1000);
  const elapsed = state.active ? Math.max(0, (clockNow - state.active.startedAt) / 1000) : 0;
  const weekAgo = Date.now() - 7 * 86400000;
  const lastWeek = [...state.workouts].filter((w) => new Date(w.date).getTime() >= weekAgo).sort((a, b) => b.date.localeCompare(a.date));
  const startEmpty = () => {
    if (state.active) {
      router.push('/workout');
      return;
    }
    update((d) => startWorkout(d, 'Untitled Workout', []));
    router.push('/workout');
  };
  const repeat = (title: string, log: (typeof state.workouts)[number]) => {
    if (state.active) {
      toast('Finish your active workout first', 'red');
      router.push('/workout');
      return;
    }
    update((d) => startWorkout(d, title, entriesFromLog(log)));
    router.push('/workout');
  };

  return (
    <div className="grid gap-8">
      <Reveal>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="display-i text-[40px] leading-none md:text-[52px]">Today</h1>
            <p className="mt-2 text-[14px] text-muted">
              {greeting(now.getHours())}, <span className="text-zinc-200">{first}</span>
            </p>
          </div>
          <span className="pb-1 text-right t2">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
      </Reveal>

      {/* the workout in progress, or a quick start */}
      <Reveal delay={1}>
        {state.active ? (
          <Link href="/workout" className="card group relative flex items-center gap-4 overflow-hidden p-6 transition-transform active:scale-[.99]">
            <span className="absolute inset-y-6 left-0 w-1 rounded-r-full bg-lime" />
            <div className="min-w-0 flex-1">
              <div className="display truncate text-[26px] leading-tight">{state.active.title}</div>
              <div className="tnum mt-1 flex items-center gap-2 text-sm text-muted">
                <span className="h-2 w-2 animate-pulse2 rounded-full bg-lime" /> {`In progress · ${fmtClock(elapsed)}`}
              </div>
            </div>
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white text-obsidian transition-transform duration-300 group-hover:rotate-45">
              <ArrowUpRight size={26} />
            </span>
          </Link>
        ) : (
          <button onClick={startEmpty} className="card group flex w-full items-center gap-4 p-6 text-left transition-transform active:scale-[.99]">
            <div className="min-w-0 flex-1">
              <div className="display text-[26px] leading-tight">Start Empty Workout</div>
              <div className="mt-1 text-sm text-muted">Add gym lifts, a run or a match as you go</div>
            </div>
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-lime text-obsidian transition-transform duration-300 group-hover:scale-105">
              <Plus size={26} />
            </span>
          </button>
        )}
      </Reveal>

      <LiveMutuals />

      {/* Routines */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-[26px]">Routines</h2>
          {state.routines.length > 0 && (
            <Link href="/workout#routines" className="text-sm font-semibold text-zinc-200">
              View all
            </Link>
          )}
        </div>
        <div
          ref={rail}
          onScroll={onRail}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-3"
        >
          <button
            onClick={() => setCreating({ open: true, routine: null, key: Date.now() })}
            className="card flex w-full shrink-0 snap-start snap-always items-stretch overflow-hidden p-0 text-left md:w-auto"
          >
            <span className="grid w-20 shrink-0 place-items-center bg-white/[0.05] text-zinc-200">
              <Plus size={26} />
            </span>
            <span className="flex flex-col justify-center px-4 py-4">
              <span className="t1">Create Routine</span>
              <span className="t2">Build your own workout split</span>
            </span>
          </button>
          <button onClick={() => setSmart(true)} className="card flex w-full shrink-0 snap-start snap-always items-stretch overflow-hidden p-0 text-left md:w-auto">
            <span className="grid w-20 shrink-0 place-items-center bg-lime/10 text-lime">
              <Sparkles size={24} />
            </span>
            <span className="flex min-w-0 flex-col justify-center px-4 py-4">
              <span className="t1">{insight.title}</span>
              <span className="line-clamp-2 t2">Let the coach build a plan around your fresh muscles</span>
            </span>
          </button>
          {(state.routines.length ? state.routines : ROUTINE_TEMPLATES).map((r) => {
            const template = state.routines.length === 0;
            const sets = r.items.reduce((a, it) => a + it.sets, 0);
            const names = r.items.map((it) => findExercise(it.exerciseId, state.customExercises).name);
            return (
              <div key={r.id} className="card flex w-full shrink-0 snap-start snap-always flex-col p-4 md:w-auto">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate t1">{r.name}</div>
                    <div className="tnum truncate t2">
                      {template ? 'Starter plan · ' : ''}
                      {r.items.length} {r.items.length === 1 ? 'exercise' : 'exercises'} · {sets} sets
                    </div>
                  </div>
                  {!template && (
                    <div className="relative">
                      <button
                        className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/10"
                        onClick={() => setMenu(menu === r.id ? null : r.id)}
                        aria-label="Routine options"
                      >
                        <MoreHorizontal size={18} />
                      </button>
                      {menu === r.id && (
                        <>
                          <button className="fixed inset-0 z-10 cursor-default" aria-label="Close menu" onClick={() => setMenu(null)} />
                          <div className="absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-2xl border border-line bg-raised shadow-2xl animate-scale-in">
                            <button
                              className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-white/5"
                              onClick={() => {
                                setMenu(null);
                                setCreating({ open: true, routine: r, key: Date.now() });
                              }}
                            >
                              <Pencil size={14} /> Edit
                            </button>
                            <button
                              className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-alert hover:bg-alert/10"
                              onClick={() => {
                                setMenu(null);
                                update((d) => {
                                  d.routines = d.routines.filter((x) => x.id !== r.id);
                                });
                                toast(`${r.name} deleted`, 'red');
                              }}
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-[13px] text-zinc-400">{names.join(', ')}</p>
                {template ? (
                  <div className="mt-auto pt-3">
                    <button
                      className="btn-ghost w-full"
                      onClick={() => {
                        update((d) => {
                          d.routines.push({ ...structuredClone(r), id: uid('r') });
                        });
                        toast(`${r.name} added to your routines`);
                      }}
                    >
                      <Plus size={15} /> Add
                    </button>
                  </div>
                ) : (
                  <button
                    className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white font-semibold text-obsidian transition-transform active:scale-[.98]"
                    onClick={() => beginRoutine(r)}
                  >
                    <Play size={15} /> Start
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {/* which card is in view, phones only since wider screens show the whole grid */}
        <div className="mt-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
          {Array.from({ length: railCount }, (_, i) => (
            <span key={i} className={cx('h-1.5 rounded-full transition-all duration-300', i === card ? 'w-5 bg-lime' : 'w-1.5 bg-white/20')} />
          ))}
        </div>
      </section>

      {/* Repeat a workout from the past seven days */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-[26px]">Repeat a workout</h2>
          {state.workouts.length > 0 && (
            <Link href="/calendar" className="text-sm font-semibold text-zinc-200">
              View all
            </Link>
          )}
        </div>
        {lastWeek.length === 0 ? (
          <div className="card px-6 py-8 text-center text-[15px] text-zinc-300">Your workouts from the past seven days will appear here.</div>
        ) : (
          <ul className="grid gap-2">
            {lastWeek.slice(0, 6).map((w) => {
              const k = workoutKind(w, state.customExercises);
              return (
                <li key={w.id}>
                  <div className="card flex w-full items-center gap-1.5 p-3.5">
                    <button onClick={() => setOpenId(w.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left transition-transform active:scale-[.99]" aria-label={`Details of ${w.title}`}>
                    <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-full', k === 'cardio' ? 'bg-cyan/15 text-cyan' : 'bg-lime/15 text-lime')}>
                      {k === 'cardio' ? <Activity size={18} /> : <Dumbbell size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate t1">{w.title}</span>
                      <span className="tnum block truncate t2">
                        {daysBetween(new Date(w.date), now) === 0 ? 'Today' : new Date(w.date).toLocaleDateString('en-GB', { weekday: 'short' })} · {fmtDuration(w.durationSec)}
                        {w.entries.length > 0 && (
                          <span className="max-[479px]:hidden">
                            {' · '}
                            {w.entries.length} {w.entries.length === 1 ? 'exercise' : 'exercises'}
                          </span>
                        )}
                      </span>
                      {w.loggedLater && (
                        <span className="mt-1 block">
                          <LoggedLater />
                        </span>
                      )}
                    </span>
                    </button>
                    <button onClick={() => update((d) => void (d.lastSummaryId = w.id))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.07] text-zinc-300 transition-colors hover:bg-lime hover:text-obsidian" aria-label={`Share ${w.title}`}>
                      <Share size={17} />
                    </button>
                    <button onClick={() => repeat(w.title, w)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.07] text-zinc-300 transition-colors hover:bg-lime hover:text-obsidian" aria-label={`Repeat ${w.title}`}>
                      <Repeat2 size={17} />
                    </button>
                    <button onClick={() => void del.remove(w)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.07] text-red-400 transition-colors hover:bg-red-500 hover:text-white" aria-label={`Delete ${w.title}`}>
                      <Trash2 size={17} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DayModal dayKeyStr={opened ? dayKey(opened.date) : null} list={opened ? [opened] : []} onClose={() => setOpenId(null)} />
      {del.node}

      {/* This week, kept short */}
      <section className="card p-4">
        <div className="-mx-1 flex justify-between gap-1 overflow-x-auto no-scrollbar">
          {days.map((d) => {
            const k = dayKey(d);
            const trained = byDay.has(k);
            const isToday = k === todayKey;
            return (
              <Link
                key={k}
                href={`/calendar#${k}`}
                className={cx('flex min-w-[42px] flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 transition-colors duration-300', isToday ? 'bg-white text-obsidian' : 'hover:bg-white/[0.04]')}
              >
                <span className={cx('text-[12px] leading-[15px]', isToday ? 'text-obsidian/60' : 'text-muted')}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                {/* a day you trained has a lime number, nothing else is written here */}
                <span className={cx('num text-[20px] leading-tight', trained && !isToday && 'text-lime')}>{d.getDate()}</span>
              </Link>
            );
          })}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-4">
          <Link href="/analytics" className="rounded-xl px-1">
            <div className="num text-[26px] leading-none">
              <CountUp value={volThis} />
              <span className="ml-1 text-xs text-muted">kg</span>
            </div>
            <div className="mt-1 text-[12px] text-muted">{volDelta === null ? 'Volume this week' : `Volume, ${volDelta >= 0 ? '+' : ''}${volDelta}%`}</div>
          </Link>
          <Link href="/calendar" className="rounded-xl px-1">
            <div className="num text-[26px] leading-none">
              <CountUp value={streak.current} />
              <span className="ml-1 text-xs text-muted">{streak.current === 1 ? 'week' : 'weeks'}</span>
            </div>
            <div className="mt-1 text-[12px] text-muted">Week streak</div>
          </Link>
          <Link href="/analytics#recovery" className="rounded-xl px-1">
            <div className="num text-[26px] leading-none">
              <CountUp value={freshPct} />
              <span className="ml-1 text-xs text-muted">%</span>
            </div>
            <div className="mt-1 text-[12px] text-muted">Recovered</div>
          </Link>
        </div>
      </section>

      <CreateRoutineModal key={creating.key} open={creating.open} initial={creating.routine} onClose={() => setCreating((c) => ({ ...c, open: false }))} />
      <SmartRoutineModal open={smart} onClose={() => setSmart(false)} />
    </div>
  );
}
