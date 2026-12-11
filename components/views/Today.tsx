'use client';

import { Activity, ArrowUpRight, Droplets, Dumbbell, Flame, MoreHorizontal, Pencil, Play, Plus, Repeat2, Scale, Sparkles, Trash2, UserPlus, Weight, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { entriesFromLog, entriesFromRoutine, startWorkout } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { ROUTINE_TEMPLATES } from '@/lib/seed';
import { buildHeat } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { computeRecovery, cx, dayKey, daysBetween, fmtDuration, fmtNum, startOfWeek, timeAgo, uid, weeklyStreaks, workoutKind } from '@/lib/utils';
import { Heatmap, Ring, Sparkline } from '../charts';
import { CountUp, Marquee, PulseLine, Reveal, SectionHead, SplitText } from '../motion';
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
  const first = state.user.name.split(' ')[0];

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
  const wNow = weights[weights.length - 1];
  const wDelta = weights.length > 1 ? weights[weights.length - 1] - weights[0] : 0;

  const recent = [...state.workouts]
    .filter((w) => daysBetween(new Date(w.date), now) <= 7)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const last = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastAgo = last ? daysBetween(new Date(last.date), now) : null;
  const streak = weeklyStreaks(state.workouts, now);
  const mutuals = state.friends.filter((f) => f.status === 'mutual');
  const online = mutuals.filter((f) => f.online).slice(0, 5);
  const nextEvent = [...state.events].filter((e) => new Date(e.when).getTime() > Date.now()).sort((a, b) => a.when.localeCompare(b.when))[0];
  const totalVolume = state.workouts.reduce((a, w) => a + w.volume, 0);

  const beginRoutine = (r: Routine) => {
    if (state.active) {
      toast('Finish your active workout first', 'red');
      router.push('/workout');
      return;
    }
    update((d) => startWorkout(d, r.name, entriesFromRoutine(d, r), r.id));
    router.push('/workout');
  };

  const ticker = state.workouts.length
    ? [`${state.workouts.length} SESSIONS LOGGED`, `${fmtNum(totalVolume)} KG LIFTED`, `${streak.current} WEEK STREAK`, `${freshCount} OF 18 MUSCLES FRESH`, `${fmtNum(state.xp)} XP`]
    : ['LOG YOUR FIRST SESSION', 'GYM', 'CARDIO', 'PADEL', 'GOLF', 'BASKETBALL', 'RECOVERY MAP', 'PERSONAL RECORDS'];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-7">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-[28px] border border-line bg-[#101111]">
          <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-lime/[0.13] blur-[90px]" />
          <PulseLine className="pointer-events-none absolute inset-x-0 bottom-14 h-28 w-full opacity-70" />
          <div className="relative flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between md:p-8">
            <div>
              <div className="eyebrow">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              <h1 className="display-i mt-2 text-[64px] leading-[0.85] md:text-[92px]">
                <SplitText text="Today" />
              </h1>
              <p className="mt-3 max-w-md text-[15px] text-zinc-400">
                {greeting(now.getHours())}, <span className="text-white">{first}</span>.{' '}
                {last ? (
                  <>
                    Last workout {lastAgo === 0 ? 'was today' : `${lastAgo} day${lastAgo === 1 ? '' : 's'} ago`}, {freshCount} of 18 muscles are fresh.
                  </>
                ) : (
                  'Your log is empty. Start a session and TRAAX builds your recovery map, PRs and streaks from there.'
                )}
              </p>
            </div>
            <Link href="/workout" className="btn-primary group h-14 shrink-0 whitespace-nowrap rounded-2xl px-7 text-base">
              {state.active ? 'Resume Workout' : 'Start Workout'}
              <ArrowUpRight size={20} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
          <Marquee items={ticker} className="display-i relative border-t border-line bg-black/30 py-3 text-lg text-zinc-500" />
        </section>

        {/* KPI cards */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Reveal delay={0}>
            <Link href="/analytics" className="card group block h-full p-4 hover:border-zinc-600">
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">Training Volume</span>
                <Weight size={16} className="text-lime" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <CountUp value={volThis} className="num text-4xl" />
                <span className="text-sm text-muted">kg</span>
              </div>
              <div className={cx('tnum mt-1 text-xs', volDelta >= 0 ? 'text-lime' : 'text-alert')}>{volLast ? `${volDelta >= 0 ? '▲' : '▼'} ${Math.abs(volDelta)}% vs last week` : 'This week so far'}</div>
            </Link>
          </Reveal>
          <Reveal delay={1}>
            <Link href="/analytics#recovery" className="card block h-full p-4 hover:border-zinc-600">
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">Muscle Condition</span>
                <Zap size={16} className="text-amber" />
              </div>
              <div className="mt-2 flex items-center gap-3">
                <Ring value={freshCount} max={18} size={56} stroke={6}>
                  <span className="num text-sm">{Math.round((freshCount / 18) * 100)}%</span>
                </Ring>
                <div className="text-xs leading-relaxed">
                  <div className="text-lime">{freshCount} fresh</div>
                  <div className="text-amber">{18 - freshCount - fatigued} recovering</div>
                  <div className="text-alert">{fatigued} fatigued</div>
                </div>
              </div>
            </Link>
          </Reveal>
          <Reveal delay={2}>
            <Link href="/profile#nutrition" className="card block h-full p-4 hover:border-zinc-600">
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">Nutrition</span>
                <Flame size={16} className="text-amber" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <CountUp value={kcal} className="num text-4xl" />
                <span className="text-sm text-muted">/ {fmtNum(state.targets.kcal)}</span>
              </div>
              <Progress className="mt-2" value={(kcal / state.targets.kcal) * 100} color="#F59E0B" />
              <div className="tnum mt-1.5 text-xs text-muted">
                Protein {protein}/{state.targets.protein} g · Water {water}/8
              </div>
            </Link>
          </Reveal>
          <Reveal delay={3}>
            <Link href="/profile#body" className="card block h-full p-4 hover:border-zinc-600">
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">Body Weight</span>
                <Scale size={16} className="text-cyan" />
              </div>
              {wNow !== undefined ? (
                <>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="num text-4xl">{wNow.toFixed(1)}</span>
                    <span className="text-sm text-muted">kg</span>
                  </div>
                  <div className="mt-1 h-7">{weights.length > 1 ? <Sparkline values={weights} color="#38BDF8" height={28} /> : null}</div>
                  <div className={cx('tnum text-xs', wDelta <= 0 ? 'text-cyan' : 'text-amber')}>{weights.length > 1 ? `${wDelta > 0 ? '+' : ''}${wDelta.toFixed(1)} kg since first check-in` : 'First check-in logged'}</div>
                </>
              ) : (
                <>
                  <div className="num mt-2 text-4xl text-zinc-600">--</div>
                  <div className="mt-2 text-xs text-muted">Log your first weigh-in</div>
                </>
              )}
            </Link>
          </Reveal>
        </section>

        {/* Routines */}
        <section>
          <SectionHead
            index="01"
            title="Routines"
            sub={state.routines.length ? 'Your saved plans, one tap to start' : 'Add a template or build your own plan'}
            action={
              <button className="btn-outline px-3 py-2 text-xs" onClick={() => setCreating({ open: true, routine: null, key: Date.now() })}>
                <Plus size={14} /> Create
              </button>
            }
          />
          {state.routines.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {ROUTINE_TEMPLATES.map((t, i) => (
                <Reveal key={t.id} delay={i}>
                  <div className="card flex h-full items-center gap-4 border-dashed p-4">
                    <span className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl', t.accent === 'lime' ? 'bg-lime/10 text-lime' : 'bg-cyan/10 text-cyan')}>
                      {t.accent === 'lime' ? <Dumbbell size={22} /> : <Activity size={22} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{t.name}</div>
                      <div className="truncate text-xs text-muted">{t.items.map((it) => findExercise(it.exerciseId).name).join(', ')}</div>
                    </div>
                    <button
                      className="btn-ghost shrink-0 px-3 py-2 text-xs"
                      onClick={() => {
                        update((d) => {
                          d.routines.push({ ...structuredClone(t), id: uid('r') });
                        });
                        toast(`${t.name} added to your routines`);
                      }}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {state.routines.map((r, i) => {
                const accent = r.accent === 'lime' ? '#A3E635' : '#38BDF8';
                const names = r.items.map((it) => findExercise(it.exerciseId, state.customExercises).name);
                const sets = r.items.reduce((a, it) => a + it.sets, 0);
                return (
                  <Reveal key={r.id} delay={i}>
                    <div className="card group flex h-full flex-col p-5 hover:-translate-y-0.5 hover:border-zinc-600">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="display truncate text-2xl" style={{ color: accent }}>
                            {r.name}
                          </h3>
                          <p className="tnum mt-0.5 text-xs text-muted">
                            {r.items.length} exercises · {sets} sets{r.source ? ` · ${r.source}` : ''}
                          </p>
                        </div>
                        <div className="relative">
                          <button className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-zinc-200" onClick={() => setMenu(menu === r.id ? null : r.id)} aria-label="Routine options">
                            <MoreHorizontal size={18} />
                          </button>
                          {menu === r.id && (
                            <>
                              <button className="fixed inset-0 z-10 cursor-default" aria-label="Close menu" onClick={() => setMenu(null)} />
                              <div className="absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-xl border border-line bg-raised shadow-2xl animate-scale-in">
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
                      </div>
                      <p className="mt-3 line-clamp-2 text-sm text-zinc-400">{names.join(' · ')}</p>
                      <button className="btn mt-4 w-full border" style={{ borderColor: `${accent}55`, color: accent, background: `${accent}10` }} onClick={() => beginRoutine(r)}>
                        <Play size={15} /> Start
                      </button>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </section>

        {/* Repeat */}
        <section>
          <SectionHead index="02" title="Repeat a Workout" sub="Sessions from the last 7 days" />
          <Reveal className="card p-3 md:p-4">
            {recent.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <Repeat2 className="mb-3 text-zinc-700" size={30} />
                <p className="text-sm text-muted">Workouts you finish this week show up here, ready to repeat with one tap.</p>
              </div>
            ) : (
              <ul className="grid gap-2">
                {recent.map((w) => {
                  const k = workoutKind(w, state.customExercises);
                  return (
                    <li key={w.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2.5 transition-colors hover:border-zinc-600">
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
          </Reveal>
        </section>

        {/* Heatmap */}
        <section>
          <SectionHead
            index="03"
            title="3-Month Activity"
            sub={`${state.workouts.filter((w) => daysBetween(new Date(w.date), now) < 84).length} sessions in 12 weeks`}
            action={
              <Link href="/calendar" className="text-xs font-semibold text-lime">
                Calendar →
              </Link>
            }
          />
          <Reveal className="card p-4 md:p-5">
            <div className="grid gap-5 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)] md:items-start">
              <Heatmap cells={heat} onSelect={(k) => router.push(`/calendar#${k}`)} />
              <div className="grid grid-cols-2 gap-2">
                {[
                  { l: 'Gym days', v: heat.filter((c) => c.gym > 0).length, c: '#A3E635' },
                  { l: 'Cardio and sports days', v: heat.filter((c) => c.cardio > 0).length, c: '#38BDF8' },
                  { l: 'Rest days', v: heat.filter((c) => !c.future && c.gym === 0 && c.cardio === 0).length, c: '#a1a1aa' },
                  { l: 'Week streak', v: streak.current, c: '#F59E0B' },
                ].map((x) => (
                  <div key={x.l} className="rounded-2xl border border-line bg-raised p-3">
                    <CountUp value={x.v} className="num block text-3xl" />
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: x.c }} /> {x.l}
                    </div>
                  </div>
                ))}
                <p className="col-span-2 text-xs text-muted">Tap any day to open it in the calendar.</p>
              </div>
            </div>
          </Reveal>
        </section>
      </div>

      {/* Right rail */}
      <aside className="grid content-start gap-5">
        <Reveal>
          <section className="relative overflow-hidden rounded-[24px] border border-lime/25 bg-gradient-to-br from-lime/[0.14] via-lime/[0.03] to-transparent p-5">
            <div className="absolute -right-10 -top-10 h-32 w-32 animate-spin-slow rounded-full border border-dashed border-lime/30" />
            <div className="relative flex items-center gap-2 text-sm font-semibold text-lime">
              <Sparkles size={16} /> Smart Routine Builder
            </div>
            <p className="relative mt-2 text-sm text-zinc-300">
              {state.workouts.length === 0 ? 'Every muscle is fresh right now.' : freshCount >= 10 ? 'Most of your body is fresh.' : 'Some muscle groups are still recovering.'} The coach builds a session around your 100% muscles and plans your next deload.
            </p>
            <button className="btn-primary relative mt-4 w-full" onClick={() => setSmart(true)}>
              Generate Plan
            </button>
          </section>
        </Reveal>

        <Reveal delay={1}>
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
                  className={cx('relative h-11 overflow-hidden rounded-b-lg rounded-t-sm border-2 transition-colors', i < water ? 'border-cyan' : 'border-zinc-700 hover:border-zinc-500')}
                >
                  <span className="absolute inset-x-0 bottom-0 bg-cyan/80 transition-all duration-500" style={{ height: i < water ? '78%' : '0%' }} />
                </button>
              ))}
            </div>
            <button className="btn-cyan mt-3 w-full py-2" onClick={() => update((d) => (d.water[todayKey] = Math.min(12, (d.water[todayKey] ?? 0) + 1)))}>
              Quick log 250 ml
            </button>
          </section>
        </Reveal>

        <Reveal delay={2}>
          <section className="card p-5">
            <CardHead
              title="Mutuals"
              sub={mutuals.length ? `${online.length} online now` : 'Train together with friends'}
              action={
                <Link href="/feed#mutuals" className="text-xs font-semibold text-lime">
                  {mutuals.length ? 'All →' : 'Find →'}
                </Link>
              }
            />
            {mutuals.length === 0 ? (
              <Link href="/feed#mutuals" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-sm text-muted hover:border-lime/50 hover:text-zinc-200">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-raised text-lime">
                  <UserPlus size={16} />
                </span>
                Search a username and follow each other to become mutuals.
              </Link>
            ) : (
              <ul className="grid gap-3">
                {(online.length ? online : mutuals.slice(0, 5)).map((f) => (
                  <li key={f.id} className="flex items-center gap-3">
                    <Avatar name={f.name} hue={f.hue} size={36} online={f.online} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{f.name}</div>
                      <div className="truncate text-xs text-muted">{f.activity}</div>
                    </div>
                    <span className="tnum flex items-center gap-1 text-xs text-lime">
                      <Flame size={12} />
                      {f.streak}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Reveal>

        {nextEvent && (
          <Reveal delay={3}>
            <Link href="/challenges#clubs" className="card block p-5 hover:border-zinc-600">
              <div className="eyebrow">Upcoming event</div>
              <div className="display mt-1 text-2xl">{nextEvent.title}</div>
              <div className="mt-0.5 text-sm text-muted">
                {new Date(nextEvent.when).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} · {new Date(nextEvent.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </div>
              <div className="mt-0.5 text-xs text-muted">{nextEvent.place}</div>
              <Progress className="mt-3" value={(nextEvent.taken / nextEvent.slots) * 100} color="#38BDF8" />
              <div className="tnum mt-1 text-xs text-muted">
                {nextEvent.taken}/{nextEvent.slots} spots · {nextEvent.registered ? 'You are registered' : 'Tap to register'}
              </div>
            </Link>
          </Reveal>
        )}
      </aside>

      <CreateRoutineModal key={creating.key} open={creating.open} initial={creating.routine} onClose={() => setCreating((c) => ({ ...c, open: false }))} />
      <SmartRoutineModal open={smart} onClose={() => setSmart(false)} />
    </div>
  );
}
