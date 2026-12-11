'use client';

import { Activity, ArrowUpRight, Droplets, Dumbbell, Flame, MoreHorizontal, Pencil, Play, Plus, Repeat2, Scale, Sparkles, Trash2, Weight, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { entriesFromLog, entriesFromRoutine, startWorkout } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { buildHeat } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { computeRecovery, cx, dayKey, daysBetween, fmtDuration, fmtNum, startOfWeek, timeAgo, weeklyStreaks, workoutKind } from '@/lib/utils';
import { Heatmap, Ring, Sparkline } from '../charts';
import { CreateRoutineModal, SmartRoutineModal } from '../RoutineModals';
import { Avatar, CardHead, Progress, useToast } from '../ui';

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
  const first = state.user?.name.split(' ')[0] ?? 'Athlete';

  const heat = useMemo(() => buildHeat(state.workouts, now, 12, state.customExercises), [state.workouts, now, state.customExercises]);
  const rec = useMemo(() => computeRecovery(state.workouts, Date.now(), state.customExercises), [state.workouts, state.customExercises]);
  const recVals = Object.values(rec);
  const freshCount = recVals.filter((r) => r.pct >= 80).length;
  const fatigued = recVals.filter((r) => r.pct <= 40).length;

  const weekStart = startOfWeek(now).getTime();
  const thisWeek = state.workouts.filter((w) => new Date(w.date).getTime() >= weekStart);
  const lastWeek = state.workouts.filter((w) => {
    const t = new Date(w.date).getTime();
    return t >= weekStart - 7 * 86400000 && t < weekStart;
  });
  const volThis = thisWeek.reduce((a, w) => a + w.volume, 0);
  const volLast = lastWeek.reduce((a, w) => a + w.volume, 0);
  const volDelta = volLast ? Math.round(((volThis - volLast) / volLast) * 100) : 0;

  const todayKey = dayKey(now);
  const foods = state.foodLogs.filter((f) => dayKey(f.at) === todayKey);
  const kcal = foods.reduce((a, f) => a + f.kcal, 0);
  const protein = foods.reduce((a, f) => a + f.protein, 0);
  const water = state.water[todayKey] ?? 0;
  const weights = state.body.map((b) => b.weight);
  const wNow = weights[weights.length - 1] ?? 0;
  const wDelta = weights.length > 1 ? wNow - weights[0] : 0;

  const recent = [...state.workouts]
    .filter((w) => daysBetween(new Date(w.date), now) <= 7)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const last = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  const streak = weeklyStreaks(state.workouts, now);
  const online = state.friends.filter((f) => f.status === 'mutual' && f.online).slice(0, 4);
  const nextEvent = [...state.events].filter((e) => new Date(e.when).getTime() > Date.now()).sort((a, b) => a.when.localeCompare(b.when))[0];

  const beginRoutine = (r: Routine) => {
    if (state.active) {
      toast('Finish your active workout first', 'red');
      router.push('/workout');
      return;
    }
    update((d) => startWorkout(d, r.name, entriesFromRoutine(d, r), r.id));
    router.push('/workout');
  };

  return (
    <div className="grid gap-5 animate-fade-up xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-5">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 md:p-7">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="eyebrow">
                {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
              </div>
              <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">Today</h1>
              <p className="mt-1 text-muted">
                {greeting(now.getHours())}, {first}.{' '}
                {last ? (
                  <>
                    Last workout <span className="text-zinc-200">{daysBetween(new Date(last.date), now) === 0 ? 'today' : `${daysBetween(new Date(last.date), now)} day${daysBetween(new Date(last.date), now) > 1 ? 's' : ''} ago`}</span> · {freshCount} of 18 muscles fresh.
                  </>
                ) : (
                  'Log your first session to unlock insights.'
                )}
              </p>
            </div>
            <Link href="/workout" className="btn-primary h-14 shrink-0 whitespace-nowrap rounded-2xl px-7 text-base shadow-[0_8px_30px_rgba(163,230,53,.28)]">
              {state.active ? 'Resume Workout' : 'Start Workout'} <ArrowUpRight size={20} />
            </Link>
          </div>
        </section>

        {/* KPI cards */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link href="/analytics" className="card group p-4 transition-colors hover:border-zinc-600">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Training Volume</span>
              <Weight size={16} className="text-lime" />
            </div>
            <div className="tnum mt-2 text-2xl font-bold">
              {fmtNum(volThis)}
              <span className="ml-1 text-sm font-medium text-muted">kg</span>
            </div>
            <div className={cx('tnum mt-1 text-xs', volDelta >= 0 ? 'text-lime' : 'text-alert')}>
              {volDelta >= 0 ? '▲' : '▼'} {Math.abs(volDelta)}% vs last week
            </div>
          </Link>
          <Link href="/analytics#recovery" className="card p-4 transition-colors hover:border-zinc-600">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Muscle Condition</span>
              <Zap size={16} className="text-amber" />
            </div>
            <div className="mt-2 flex items-center gap-3">
              <Ring value={freshCount} max={18} size={52} stroke={6}>
                <span className="tnum text-xs font-bold">{Math.round((freshCount / 18) * 100)}%</span>
              </Ring>
              <div className="text-xs leading-relaxed">
                <div className="text-lime">{freshCount} fresh</div>
                <div className="text-amber">{18 - freshCount - fatigued} recovering</div>
                <div className="text-alert">{fatigued} fatigued</div>
              </div>
            </div>
          </Link>
          <Link href="/profile#nutrition" className="card p-4 transition-colors hover:border-zinc-600">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Nutrition</span>
              <Flame size={16} className="text-amber" />
            </div>
            <div className="tnum mt-2 text-2xl font-bold">
              {fmtNum(kcal)}
              <span className="ml-1 text-sm font-medium text-muted">/ {fmtNum(state.targets.kcal)}</span>
            </div>
            <Progress className="mt-2" value={(kcal / state.targets.kcal) * 100} color="#F59E0B" />
            <div className="tnum mt-1.5 text-xs text-muted">
              Protein {protein}/{state.targets.protein} g · Water {water}/8
            </div>
          </Link>
          <Link href="/profile#body" className="card p-4 transition-colors hover:border-zinc-600">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">Body Measurements</span>
              <Scale size={16} className="text-cyan" />
            </div>
            <div className="tnum mt-2 text-2xl font-bold">
              {wNow.toFixed(1)}
              <span className="ml-1 text-sm font-medium text-muted">kg</span>
            </div>
            <div className="mt-1 h-7">
              <Sparkline values={weights} color="#38BDF8" height={28} />
            </div>
            <div className={cx('tnum text-xs', wDelta <= 0 ? 'text-cyan' : 'text-amber')}>
              {wDelta > 0 ? '+' : ''}
              {wDelta.toFixed(1)} kg in 12 weeks
            </div>
          </Link>
        </section>

        {/* Routines */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">Routines</h2>
            <button className="btn-outline px-3 py-2 text-xs" onClick={() => setCreating({ open: true, routine: null, key: Date.now() })}>
              <Plus size={14} /> Create Routine
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {state.routines.map((r) => {
              const accent = r.accent === 'lime' ? '#A3E635' : '#38BDF8';
              const names = r.items.map((i) => findExercise(i.exerciseId, state.customExercises).name);
              const sets = r.items.reduce((a, i) => a + i.sets, 0);
              return (
                <div key={r.id} className="card relative flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} />
                        <h3 className="truncate font-semibold">{r.name}</h3>
                      </div>
                      <p className="tnum mt-0.5 text-xs text-muted">
                        {r.items.length} exercises · {sets} sets{r.source ? ` · ${r.source}` : ''}
                      </p>
                    </div>
                    <button className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-zinc-200" onClick={() => setMenu(menu === r.id ? null : r.id)} aria-label="Routine options">
                      <MoreHorizontal size={18} />
                    </button>
                    {menu === r.id && (
                      <div className="absolute right-3 top-12 z-10 w-40 overflow-hidden rounded-xl border border-line bg-raised shadow-2xl animate-scale-in">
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
                    )}
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-zinc-400">{names.join(' · ')}</p>
                  <button className="btn mt-4 w-full border" style={{ borderColor: `${accent}66`, color: accent, background: `${accent}12` }} onClick={() => beginRoutine(r)}>
                    <Play size={15} /> Start
                  </button>
                </div>
              );
            })}
            <button onClick={() => setCreating({ open: true, routine: null, key: Date.now() })} className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm text-muted transition-colors hover:border-lime/50 hover:text-lime">
              <Plus size={22} /> Create Routine
            </button>
          </div>
        </section>

        {/* Repeat */}
        <section className="card p-4 md:p-5">
          <CardHead title="Repeat a Workout" sub="Sessions from the last 7 days, one tap to go again" />
          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No workouts in the last 7 days.</p>
          ) : (
            <ul className="grid gap-2">
              {recent.map((w) => {
                const k = workoutKind(w, state.customExercises);
                return (
                  <li key={w.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2.5">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                      style={{
                        background: k === 'gym' ? 'rgba(163,230,53,.12)' : k === 'cardio' ? 'rgba(56,189,248,.12)' : 'linear-gradient(135deg,rgba(163,230,53,.18) 50%,rgba(56,189,248,.18) 50%)',
                        color: k === 'cardio' ? '#38BDF8' : '#A3E635',
                      }}
                    >
                      {k === 'cardio' ? <Activity size={18} /> : <Dumbbell size={18} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{w.title}</div>
                      <div className="tnum truncate text-xs text-muted">
                        {timeAgo(w.date)} ago · {fmtDuration(w.durationSec)} · {w.entries.length} exercises
                      </div>
                    </div>
                    <button
                      className="btn-ghost px-3 py-2 text-xs"
                      onClick={() => {
                        if (state.active) {
                          toast('Finish your active workout first', 'red');
                          return;
                        }
                        update((d) => startWorkout(d, w.title, entriesFromLog(w)));
                        router.push('/workout');
                      }}
                    >
                      <Repeat2 size={14} /> Repeat
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Heatmap */}
        <section className="card p-4 md:p-5">
          <CardHead
            title="3-Month Activity Heatmap"
            sub={`${state.workouts.filter((w) => daysBetween(new Date(w.date), now) < 84).length} sessions in 12 weeks · ${streak.current} week streak`}
            action={
              <Link href="/calendar" className="text-xs font-semibold text-lime">
                Calendar →
              </Link>
            }
          />
          <div className="grid gap-5 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)] md:items-start">
            <Heatmap cells={heat} onSelect={(k) => router.push(`/calendar#${k}`)} />
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Gym days', v: heat.filter((c) => c.gym > 0).length, c: '#A3E635' },
                { l: 'Cardio / sports days', v: heat.filter((c) => c.cardio > 0).length, c: '#38BDF8' },
                { l: 'Rest days', v: heat.filter((c) => !c.future && c.gym === 0 && c.cardio === 0).length, c: '#a1a1aa' },
                { l: 'Week streak', v: streak.current, c: '#F59E0B' },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl border border-line bg-raised p-3">
                  <div className="tnum text-2xl font-bold" style={{ color: x.c }}>
                    {x.v}
                  </div>
                  <div className="text-xs text-muted">{x.l}</div>
                </div>
              ))}
              <p className="col-span-2 text-xs text-muted">Tap any day to open it in the calendar.</p>
            </div>
          </div>
        </section>
      </div>

      {/* Right rail */}
      <aside className="grid content-start gap-5">
        <section className="relative overflow-hidden rounded-3xl border border-lime/25 bg-gradient-to-br from-lime/[0.12] to-transparent p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-lime">
            <Sparkles size={16} /> Smart Routine Builder
          </div>
          <p className="mt-2 text-sm text-zinc-300">
            {freshCount >= 10 ? 'Most of your body is fresh.' : 'Some muscle groups are still recovering.'} Let the coach build a session around your 100% muscles and plan your next deload.
          </p>
          <button className="btn-primary mt-4 w-full" onClick={() => setSmart(true)}>
            Generate Plan
          </button>
        </section>

        <section className="card p-5">
          <CardHead
            title={
              <span className="flex items-center gap-2">
                <Droplets size={16} className="text-cyan" /> Hydration Station
              </span>
            }
            sub={`${(water * 0.25).toFixed(2)} L of 2 L`}
          />
          <div className="grid grid-cols-8 gap-1.5">
            {Array.from({ length: 8 }, (_, i) => (
              <button
                key={i}
                aria-label={`Glass ${i + 1}`}
                onClick={() => update((d) => (d.water[todayKey] = (d.water[todayKey] ?? 0) === i + 1 ? i : i + 1))}
                className={cx('relative h-11 overflow-hidden rounded-b-lg rounded-t-sm border-2 transition-colors', i < water ? 'border-cyan' : 'border-zinc-700')}
              >
                <span className="absolute inset-x-0 bottom-0 bg-cyan/80 transition-all" style={{ height: i < water ? '78%' : '0%' }} />
              </button>
            ))}
          </div>
          <button className="btn-cyan mt-3 w-full py-2" onClick={() => update((d) => (d.water[todayKey] = Math.min(12, (d.water[todayKey] ?? 0) + 1)))}>
            Quick log 250 ml
          </button>
        </section>

        <section className="card p-5">
          <CardHead
            title="Online Mutuals"
            sub={`${online.length} training now`}
            action={
              <Link href="/feed#mutuals" className="text-xs font-semibold text-lime">
                All →
              </Link>
            }
          />
          <ul className="grid gap-3">
            {online.map((f) => (
              <li key={f.id} className="flex items-center gap-3">
                <Avatar name={f.name} hue={f.hue} size={36} online />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{f.name}</div>
                  <div className="truncate text-xs text-muted">{f.activity}</div>
                </div>
                <span className="tnum flex items-center gap-1 text-xs text-lime"><Flame size={12} />{f.streak}</span>
              </li>
            ))}
          </ul>
        </section>

        {nextEvent && (
          <Link href="/challenges#clubs" className="card block p-5 transition-colors hover:border-zinc-600">
            <div className="eyebrow">Upcoming event</div>
            <div className="mt-1 font-semibold">{nextEvent.title}</div>
            <div className="mt-0.5 text-sm text-muted">
              {new Date(nextEvent.when).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} · {new Date(nextEvent.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="mt-0.5 text-xs text-muted">{nextEvent.place}</div>
            <Progress className="mt-3" value={(nextEvent.taken / nextEvent.slots) * 100} color="#38BDF8" />
            <div className="tnum mt-1 text-xs text-muted">
              {nextEvent.taken}/{nextEvent.slots} spots · {nextEvent.registered ? 'You’re registered' : 'Tap to register'}
            </div>
          </Link>
        )}
      </aside>

      <CreateRoutineModal key={creating.key} open={creating.open} initial={creating.routine} onClose={() => setCreating((c) => ({ ...c, open: false }))} />
      <SmartRoutineModal open={smart} onClose={() => setSmart(false)} />
    </div>
  );
}
