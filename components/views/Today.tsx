'use client';

import { Activity, ArrowUpRight, Droplets, Dumbbell, MoreHorizontal, Pencil, Play, Plus, Repeat2, Sparkles, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { entriesFromLog, entriesFromRoutine, startWorkout } from '@/lib/actions';
import { findExercise } from '@/lib/exercises';
import { ROUTINE_TEMPLATES } from '@/lib/seed';
import { buildHeat } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Routine } from '@/lib/types';
import { addDays, computeRecovery, cx, dayKey, daysBetween, fmtDuration, fmtNum, startOfWeek, timeAgo, uid, weeklyStreaks, workoutKind } from '@/lib/utils';
import { Heatmap, Sparkline } from '../charts';
import { LiveMutuals } from '../LiveTracking';
import { CountUp, Reveal } from '../motion';
import { CreateRoutineModal, SmartRoutineModal } from '../RoutineModals';
import { Avatar, avatarUrl, useToast } from '../ui';

function greeting(h: number) {
  if (h < 11) return 'Good morning';
  if (h < 15) return 'Good afternoon';
  if (h < 19) return 'Good evening';
  return 'Good night';
}

const TILE_STYLES = ['tile-teal', 'tile-olive', 'tile-moss'];

export function TodayView() {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState<{ open: boolean; routine: Routine | null; key: number }>({ open: false, routine: null, key: 0 });
  const [smart, setSmart] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const now = useMemo(() => new Date(), []);
  const [picked, setPicked] = useState(dayKey(now));
  const first = state.user.name.split(' ')[0];

  const heat = useMemo(() => buildHeat(state.workouts, now, 12, state.customExercises), [state.workouts, now, state.customExercises]);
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
  const sessionsWeek = days.reduce((a, d) => a + (byDay.get(dayKey(d))?.length ?? 0), 0);

  const todayKey = dayKey(now);
  const foods = state.foodLogs.filter((f) => dayKey(f.at) === todayKey);
  const kcal = foods.reduce((a, f) => a + f.kcal, 0);
  const water = state.water[todayKey] ?? 0;
  const weights = state.body.map((b) => b.weight);
  const wNow = weights[weights.length - 1];

  const recent = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const streak = weeklyStreaks(state.workouts, now);
  const mutuals = state.friends.filter((f) => f.status === 'mutual');
  const pickedWs = byDay.get(picked) ?? [];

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

  return (
    <div className="grid gap-6">
      {/* Greeting and week strip */}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <Reveal>
          <h1 className="display-i text-[38px] md:text-[48px]">
            {greeting(now.getHours())}, <span className="text-beige">{first}</span>
          </h1>
          <p className="mt-1.5 text-[14px] text-muted">
            {sessionsWeek ? `${sessionsWeek} session${sessionsWeek === 1 ? '' : 's'} this week` : 'No sessions yet this week'}
            {volDelta !== null ? `, volume ${volDelta >= 0 ? 'up' : 'down'} ${Math.abs(volDelta)}% on last week` : ''}
          </p>
        </Reveal>
        <Reveal delay={1} className="-mx-4 overflow-x-auto px-4 no-scrollbar lg:mx-0 lg:px-0">
          <div className="flex min-w-max items-center gap-1">
            {days.map((d) => {
              const k = dayKey(d);
              const n = byDay.get(k)?.length ?? 0;
              const on = picked === k;
              const isToday = k === todayKey;
              return (
                <button
                  key={k}
                  onClick={() => setPicked(k)}
                  className={cx('flex w-[46px] flex-col items-center rounded-2xl py-2 transition-colors duration-300', on ? 'bg-beige text-[#0f2a22]' : 'hover:bg-white/[0.04]')}
                >
                  <span className={cx('text-[11px]', on ? 'text-[#0f2a22]/70' : 'text-muted')}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                  <span className={cx('num text-[22px] leading-tight', !on && isToday && 'text-lime')}>{d.getDate()}</span>
                  <span className="mt-0.5 flex h-1.5 gap-0.5">
                    {Array.from({ length: Math.min(3, n) }, (_, i) => (
                      <span key={i} className={cx('h-1.5 w-1.5 rounded-full', on ? 'bg-[#0f2a22]' : 'bg-lime')} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 text-right text-xs text-muted lg:text-right">
            {pickedWs.length ? pickedWs.map((w) => w.title).join(', ') : picked === todayKey ? 'Nothing logged today' : 'Rest day'}
          </div>
        </Reveal>
      </section>

      <LiveMutuals />

      {/* Tiles */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[1.25fr_1fr_1fr_1fr]">
        <Reveal className="col-span-2 md:col-span-1 md:row-span-2">
          <button onClick={() => setSmart(true)} className="tile tile-mist group flex h-full min-h-[190px] w-full flex-col p-5 text-left">
            <div className="flex items-start justify-between">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white/50">
                <Sparkles size={16} />
              </span>
              <span className="arrow-btn bg-[#0f2a22] text-beige">
                <ArrowUpRight size={16} />
              </span>
            </div>
            <div className="mt-auto pt-6">
              <div className="text-[13px] font-medium opacity-70">Coach Insight</div>
              <div className="display mt-1 text-[26px]">{insight.title}</div>
              <p className="mt-1.5 text-[14px] leading-relaxed opacity-80">{insight.body}</p>
              <div className="mt-3 text-[13px] font-semibold underline decoration-[#0f2a22]/30 underline-offset-4">Generate a plan</div>
            </div>
          </button>
        </Reveal>

        <StatTile delay={1} href="/analytics" label="Weekly Volume" sub={volDelta === null ? 'This week' : `${volDelta >= 0 ? '+' : ''}${volDelta}% vs last week`} value={<CountUp value={volThis} />} unit="kg">
          <div className="flex h-8 items-end gap-1">
            {dayVol.map((v, i) => (
              <span key={i} className={cx('w-1.5 rounded-full', v ? 'bg-lime' : 'bg-white/10')} style={{ height: `${v ? Math.max(18, (v / Math.max(...dayVol, 1)) * 100) : 18}%` }} />
            ))}
          </div>
        </StatTile>

        <StatTile delay={2} href="/calendar" label="Week Streak" sub={`Best ${streak.longest} weeks`} value={<CountUp value={streak.current} />} unit="wk">
          <div className="flex gap-1">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className={cx('h-2.5 w-2.5 rounded-full border', i < Math.min(8, streak.current) ? 'border-lime bg-lime' : 'border-white/15')} />
            ))}
          </div>
        </StatTile>

        <StatTile delay={3} href="/analytics#recovery" label="Recovery Today" sub={`${freshCount} of 18 muscles fresh`} value={<CountUp value={freshPct} />} unit="%">
          <div className="flex gap-1.5">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className={cx('h-3.5 w-3.5 rounded-full border-2', i < Math.round(freshPct / 20) ? 'border-celadon bg-celadon/30' : 'border-white/15')} />
            ))}
          </div>
        </StatTile>

        <StatTile delay={2} href="/profile#nutrition" label="Calories" sub={`Target ${fmtNum(state.targets.kcal)} kcal`} value={<CountUp value={kcal} />} unit="kcal">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-amber transition-[width] duration-700" style={{ width: `${Math.min(100, (kcal / state.targets.kcal) * 100)}%` }} />
          </div>
        </StatTile>

        <StatTile delay={3} href="/profile#body" label="Body Weight" sub={weights.length > 1 ? `${weights.length} check-ins` : 'Log a weigh-in'} value={wNow !== undefined ? wNow.toFixed(1) : '--'} unit={wNow !== undefined ? 'kg' : ''}>
          <div className="h-8 w-24">{weights.length > 1 ? <Sparkline values={weights} color="#B6D298" height={32} /> : null}</div>
        </StatTile>

        <Reveal delay={4} className="col-span-2 md:col-span-1">
          <div className="card flex h-full flex-col p-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-zinc-300">Hydration</span>
              <Droplets size={16} className="text-cyan" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="num text-[38px] leading-none">{(water * 0.25).toFixed(2)}</span>
              <span className="text-xs text-muted">of 2 L</span>
            </div>
            <div className="mt-auto flex gap-1 pt-3">
              {Array.from({ length: 8 }, (_, i) => (
                <button
                  key={i}
                  aria-label={`Glass ${i + 1}`}
                  onClick={() => update((d) => (d.water[todayKey] = (d.water[todayKey] ?? 0) === i + 1 ? i : i + 1))}
                  className={cx('h-7 flex-1 rounded-full transition-colors duration-300', i < water ? 'bg-cyan' : 'bg-white/[0.07] hover:bg-white/15')}
                />
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* Routines band */}
      <section className="tile tile-night -mx-4 rounded-none border-x-0 px-4 py-6 md:mx-0 md:rounded-[30px] md:border-x md:p-6">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="display text-[28px]">Routines</h2>
            <p className="text-[13px] text-muted">{state.routines.length ? 'Your saved plans, one tap to start' : 'Add a starter plan or build your own'}</p>
          </div>
          <button className="btn-ghost px-4 py-2 text-xs" onClick={() => setCreating({ open: true, routine: null, key: Date.now() })}>
            <Plus size={14} /> Create
          </button>
        </div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-3">
          {(state.routines.length ? state.routines : ROUTINE_TEMPLATES).map((r, i) => {
            const template = state.routines.length === 0;
            const sets = r.items.reduce((a, it) => a + it.sets, 0);
            const names = r.items.map((it) => findExercise(it.exerciseId, state.customExercises).name);
            const cardio = r.accent !== 'lime';
            return (
              <div key={r.id} className={cx('tile flex w-[78vw] max-w-[320px] shrink-0 snap-start flex-col p-5 md:w-auto md:max-w-none', TILE_STYLES[i % 3])}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10">{cardio ? <Activity size={16} /> : <Dumbbell size={16} />}</span>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-semibold">{r.name}</div>
                      <div className="truncate text-[11.5px] text-white/60">{r.source ?? (template ? 'Starter plan' : 'Custom')}</div>
                    </div>
                  </div>
                  {!template && (
                    <div className="relative">
                      <button className="grid h-8 w-8 place-items-center rounded-full text-white/70 hover:bg-white/10" onClick={() => setMenu(menu === r.id ? null : r.id)} aria-label="Routine options">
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
                <div className="mt-6 flex items-end justify-between gap-3">
                  <div>
                    <span className="num text-[52px] leading-none">{sets}</span>
                    <span className="ml-1 text-sm text-white/60">sets</span>
                  </div>
                  <div className="text-right text-[11.5px] leading-tight text-white/60">
                    {r.items.length} exercises
                    <br />
                    about {Math.round(sets * 2.6)} min
                  </div>
                </div>
                <div className="mt-3 flex h-6 items-end gap-[3px]">
                  {r.items.flatMap((it, j) => Array.from({ length: it.sets }, (_, k) => <span key={`${j}-${k}`} className="w-[3px] rounded-full bg-white/45" style={{ height: `${40 + ((j * 37 + k * 13) % 60)}%` }} />))}
                </div>
                <p className="mt-3 line-clamp-1 text-[12.5px] text-white/65">{names.join(', ')}</p>
                {template ? (
                  <button
                    className="btn mt-4 w-full bg-white/90 text-[#0f2a22] hover:bg-white"
                    onClick={() => {
                      update((d) => {
                        d.routines.push({ ...structuredClone(r), id: uid('r') });
                      });
                      toast(`${r.name} added to your routines`);
                    }}
                  >
                    <Plus size={15} /> Add
                  </button>
                ) : (
                  <button className="btn mt-4 w-full bg-white/90 text-[#0f2a22] hover:bg-white" onClick={() => beginRoutine(r)}>
                    <Play size={15} /> Start
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Activity and people */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Reveal className="card p-5">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="display text-[22px]">Activity</h2>
              <p className="text-[13px] text-muted">{heat.filter((c) => c.gym > 0 || c.cardio > 0).length} active days in 12 weeks</p>
            </div>
            <Link href="/calendar" className="text-xs font-semibold text-celadon">
              Calendar
            </Link>
          </div>
          <Heatmap cells={heat} onSelect={(k) => router.push(`/calendar#${k}`)} />
        </Reveal>

        <Reveal delay={1} className="card p-5">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="display text-[22px]">Recent</h2>
            <Link href={mutuals.length ? '/feed' : '/feed#mutuals'} className="text-xs font-semibold text-celadon">
              {mutuals.length ? `${mutuals.length} mutuals` : 'Find mutuals'}
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="grid gap-3">
              <p className="text-sm text-muted">Workouts you finish appear here, ready to repeat with one tap.</p>
              {mutuals.length === 0 && (
                <Link href="/feed#mutuals" className="flex items-center gap-3 rounded-2xl border border-dashed border-white/10 p-3 text-sm text-muted hover:border-celadon/40 hover:text-zinc-200">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-raised text-celadon">
                    <UserPlus size={16} />
                  </span>
                  Follow friends by username to train together.
                </Link>
              )}
            </div>
          ) : (
            <ul className="grid gap-1">
              {recent.map((w) => {
                const k = workoutKind(w, state.customExercises);
                return (
                  <li key={w.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                    <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-full', k === 'cardio' ? 'bg-cyan/15 text-cyan' : 'bg-lime/15 text-lime')}>{k === 'cardio' ? <Activity size={17} /> : <Dumbbell size={17} />}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{w.title}</div>
                      <div className="tnum truncate text-xs text-muted">
                        {daysBetween(new Date(w.date), now) === 0 ? 'Today' : `${timeAgo(w.date)} ago`}, {fmtDuration(w.durationSec)}
                      </div>
                    </div>
                    <button
                      className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-zinc-300 hover:border-celadon/50 hover:text-celadon"
                      aria-label={`Repeat ${w.title}`}
                      onClick={() => {
                        if (state.active) {
                          toast('Finish your active workout first', 'red');
                          return;
                        }
                        update((d) => startWorkout(d, w.title, entriesFromLog(w)));
                        router.push('/workout');
                      }}
                    >
                      <Repeat2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {mutuals.length > 0 && (
            <div className="mt-4 flex -space-x-2 border-t border-white/5 pt-4">
              {mutuals.slice(0, 7).map((f) => (
                <Avatar key={f.id} name={f.name} hue={f.hue} size={32} online={f.online} src={avatarUrl(f.id, f.av)} />
              ))}
            </div>
          )}
        </Reveal>
      </section>

      <CreateRoutineModal key={creating.key} open={creating.open} initial={creating.routine} onClose={() => setCreating((c) => ({ ...c, open: false }))} />
      <SmartRoutineModal open={smart} onClose={() => setSmart(false)} />
    </div>
  );
}

function StatTile({ href, label, sub, value, unit, children, delay }: { href: string; label: string; sub: string; value: React.ReactNode; unit: string; children: React.ReactNode; delay: number }) {
  return (
    <Reveal delay={delay}>
      <Link href={href} className="card group flex h-full min-h-[150px] flex-col p-4 hover:border-white/15">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-zinc-200">{label}</div>
            <div className="truncate text-[11.5px] text-muted">{sub}</div>
          </div>
          <span className="arrow-btn h-8 w-8 bg-white text-[#0b1a0e]">
            <ArrowUpRight size={14} />
          </span>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div className="min-w-0">
            <span className="num text-[38px] leading-none">{value}</span>
            {unit && <span className="ml-1 text-xs text-muted">{unit}</span>}
          </div>
          <div className="hidden shrink-0 sm:block">{children}</div>
        </div>
        <div className="mt-2 sm:hidden">{children}</div>
      </Link>
    </Reveal>
  );
}
