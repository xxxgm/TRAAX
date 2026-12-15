'use client';

import {
  ArrowRightLeft,
  Calculator,
  CircleStop,
  Dumbbell,
  Flag,
  Link2,
  Pencil,
  Play,
  Plus,
  Radio,
  Repeat2,
  Timer,
  Trash2,
  Unlink,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { entriesFromLog, entriesFromRoutine, finishWorkout, newEntry, startWorkout } from '@/lib/actions';
import { EXERCISE_MAP, findExercise } from '@/lib/exercises';
import { useNow, useStore } from '@/lib/store';
import type { Exercise, WorkoutEntry } from '@/lib/types';
import { cx, fmtClock, fmtDuration, timeAgo, uid } from '@/lib/utils';
import { ExerciseModal } from '../ExerciseModal';
import { usePartnerLive } from '../LiveSync';
import { ExercisePicker } from '../ExercisePicker';
import { CircularTimer, RestTimerPanel, useRest } from '../RestTimer';
import { Avatar, avatarUrl, Modal, Progress, Toggle, useToast } from '../ui';
import { CardioBody, CourtBody, DurationBody, EntryMenu, EntryShell, GolfBody, PlateCalculator, RacketBody, StrengthBody, SwapModal } from '../WorkoutCards';
import { SplitText } from '../motion';

const QUICK = ['outdoor-run', 'cycling', 'padel', 'golf-18-holes', 'basketball', 'futsal', 'swimming', 'boxing'];

export function WorkoutView() {
  const { state } = useStore();
  return state.active ? <ActiveSession /> : <StartScreen />;
}

function StartScreen() {
  const { state, update } = useStore();
  const [title, setTitle] = useState('');
  const recent = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const begin = (t: string, entries: WorkoutEntry[] = [], routineId?: string) => update((d) => startWorkout(d, t, entries, routineId));

  return (
    <div className="mx-auto grid max-w-5xl gap-5 animate-fade-up">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 md:p-8">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative">
          <div className="eyebrow">Gym, cardio and sports in one session</div>
          <h1 className="display-i mt-1 text-[40px] md:text-[50px]">
            <SplitText text="Start Workout" />
          </h1>
          <p className="mt-1 max-w-lg text-muted">Begin an empty session and add anything from the A to Z catalog, or launch one of your routines.</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <input className="input h-12 sm:max-w-xs" placeholder="Session name (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
            <button className="btn-primary h-12 px-6 text-base" onClick={() => begin(title.trim() || 'Workout')}>
              <Play size={18} /> Start Empty Workout
            </button>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Quick Start</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK.map((id) => {
            const ex = EXERCISE_MAP[id];
            return (
              <button key={id} className="card flex items-center gap-3 p-3 text-left transition-colors hover:border-cyan/50" onClick={() => update((d) => startWorkout(d, ex.name, [newEntry(d, id)]))}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan/10 text-sm font-black text-cyan">{ex.name[0]}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{ex.name}</span>
                  <span className="block text-xs capitalize text-muted">{ex.category}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Your Routines</h2>
          <ul className="grid gap-2">
            {state.routines.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2.5">
                <span className="h-8 w-1.5 rounded-full" style={{ background: r.accent === 'lime' ? '#A3E635' : '#5ED6B4' }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block text-xs text-muted">{r.items.length} exercises</span>
                </span>
                <button className="btn-outline px-3 py-1.5 text-xs" onClick={() => update((d) => startWorkout(d, r.name, entriesFromRoutine(d, r), r.id))}>
                  <Play size={13} /> Start
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Repeat Recent</h2>
          <ul className="grid gap-2">
            {recent.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{w.title}</span>
                  <span className="tnum block text-xs text-muted">
                    {timeAgo(w.date)} ago · {fmtDuration(w.durationSec)}
                  </span>
                </span>
                <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => begin(w.title, entriesFromLog(w))}>
                  <Repeat2 size={13} /> Repeat
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function supersetLabels(entries: WorkoutEntry[]): Record<string, string> {
  const out: Record<string, string> = {};
  const seen: Record<string, number> = {};
  const letters = 'ABCDEFGHIJ';
  for (const e of entries) {
    if (!e.supersetId) continue;
    if (seen[e.supersetId] === undefined) seen[e.supersetId] = 0;
    const groupIdx = Object.keys(seen).indexOf(e.supersetId);
    seen[e.supersetId] += 1;
    out[e.id] = `${letters[groupIdx] ?? 'Z'}${seen[e.supersetId]}`;
  }
  return out;
}

function ActiveSession() {
  const { state, update } = useStore();
  const toast = useToast();
  const now = useNow(1000);
  const a = state.active!;
  const rest = useRest();
  const [adding, setAdding] = useState(false);
  const [info, setInfo] = useState<Exercise | null>(null);
  const [swap, setSwap] = useState<WorkoutEntry | null>(null);
  const [plate, setPlate] = useState<{ open: boolean; w: number; k: number }>({ open: false, w: 60, k: 0 });
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const [editTitle, setEditTitle] = useState(false);
  const [restSheet, setRestSheet] = useState(false);
  const labels = supersetLabels(a.entries);
  const elapsed = (now - a.startedAt) / 1000;
  const doneSets = a.entries.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0);
  const totalSets = a.entries.reduce((x, e) => x + e.sets.length, 0);
  const vol = a.entries.reduce((x, e) => x + e.sets.filter((s) => s.done).reduce((y, s) => y + s.weight * s.reps, 0), 0);

  const updEntry = (id: string) => (fn: (e: WorkoutEntry) => void) =>
    update((d) => {
      const e = d.active?.entries.find((x) => x.id === id);
      if (e) fn(e);
    });

  const linkNext = (idx: number) =>
    update((d) => {
      const es = d.active!.entries;
      const cur = es[idx];
      const nxt = es[idx + 1];
      if (!nxt) return;
      const sid = cur.supersetId ?? nxt.supersetId ?? uid('ss');
      cur.supersetId = sid;
      nxt.supersetId = sid;
    });
  const unlink = (idx: number) =>
    update((d) => {
      const es = d.active!.entries;
      const sid = es[idx].supersetId;
      es[idx].supersetId = undefined;
      const left = es.filter((e) => e.supersetId === sid);
      if (left.length === 1) left[0].supersetId = undefined;
    });

  const partner = state.friends.find((f) => f.id === a.partnerId) ?? null;
  const mutuals = state.friends.filter((f) => f.status === 'mutual');

  // group consecutive superset entries
  const blocks: { ids: string[]; ss?: string }[] = [];
  a.entries.forEach((e) => {
    const last = blocks[blocks.length - 1];
    if (e.supersetId && last && last.ss === e.supersetId) last.ids.push(e.id);
    else blocks.push({ ids: [e.id], ss: e.supersetId });
  });

  const renderEntry = (e: WorkoutEntry, idx: number) => {
    const ex = findExercise(e.exerciseId, state.customExercises);
    const upd = updEntry(e.id);
    const accent = ex.category === 'gym' ? '#A3E635' : '#5ED6B4';
    const isStrength = ex.track === 'strength' || ex.track === 'bodyweight';
    return (
      <EntryShell
        key={e.id}
        ex={ex}
        label={labels[e.id]}
        accent={accent}
        onInfo={() => setInfo(ex)}
        menu={
          <EntryMenu
            items={[
              { icon: ArrowRightLeft, label: 'Swap exercise', onClick: () => setSwap(e) },
              { icon: Link2, label: 'Superset with next', onClick: () => linkNext(idx), hidden: !isStrength || idx === a.entries.length - 1 },
              { icon: Unlink, label: 'Remove from superset', onClick: () => unlink(idx), hidden: !e.supersetId },
              { icon: Calculator, label: 'Plate calculator', onClick: () => setPlate({ open: true, w: e.sets[0]?.weight ?? 60, k: Date.now() }), hidden: ex.track !== 'strength' },
              {
                icon: Trash2,
                label: 'Remove exercise',
                danger: true,
                onClick: () =>
                  update((d) => {
                    d.active!.entries = d.active!.entries.filter((x) => x.id !== e.id);
                  }),
              },
            ]}
          />
        }
      >
        {isStrength && <StrengthBody entry={e} ex={ex} upd={upd} onPlate={(w) => setPlate({ open: true, w, k: Date.now() })} />}
        {e.cardio && <CardioBody entry={e} ex={ex} upd={upd} />}
        {e.racket && <RacketBody entry={e} upd={upd} />}
        {e.golf && <GolfBody entry={e} upd={upd} />}
        {e.court && <CourtBody entry={e} ex={ex} upd={upd} />}
        {!isStrength && !e.cardio && !e.racket && !e.golf && !e.court && <DurationBody entry={e} upd={upd} />}
      </EntryShell>
    );
  };

  return (
    <div className="animate-fade-up">
      {/* Session header */}
      <div className="sticky top-14 z-20 -mx-4 mb-4 border-b border-line bg-obsidian/85 px-4 py-3 backdrop-blur-xl md:-mx-6 md:px-6 lg:top-16 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-lime">
              <span className="h-2 w-2 animate-pulse2 rounded-full bg-lime" /> ACTIVE WORKOUT
            </div>
            {editTitle ? (
              <input
                autoFocus
                className="input mt-1 h-9 py-1 text-base font-semibold"
                defaultValue={a.title}
                onBlur={(ev) => {
                  const v = ev.target.value.trim();
                  update((d) => (d.active!.title = v || 'Workout'));
                  setEditTitle(false);
                }}
                onKeyDown={(ev) => ev.key === 'Enter' && (ev.target as HTMLInputElement).blur()}
              />
            ) : (
              <button className="flex max-w-full items-center gap-2 truncate text-left text-lg font-bold" onClick={() => setEditTitle(true)}>
                <span className="truncate">{a.title}</span>
                <Pencil size={13} className="shrink-0 text-dim" />
              </button>
            )}
          </div>
          <div className="text-right">
            <div className="tnum text-2xl font-bold leading-none md:text-3xl">{fmtClock(elapsed)}</div>
            <div className="tnum mt-1 text-[11px] text-muted">
              {doneSets}/{totalSets} sets · {Math.round(vol).toLocaleString()} kg
            </div>
          </div>
          <button className="btn-primary hidden h-11 sm:inline-flex" onClick={() => setConfirm('finish')}>
            <Flag size={16} /> Finish
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-3">
          {a.entries.length === 0 && (
            <div className="card flex flex-col items-center px-6 py-12 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-lime/10 text-lime">
                <Dumbbell size={26} />
              </div>
              <div className="mt-3 font-semibold">Empty session</div>
              <p className="mt-1 max-w-xs text-sm text-muted">Mix gym lifts, cardio and sports in a single session. Add your first exercise to begin.</p>
            </div>
          )}
          {blocks.map((b) => {
            if (b.ss && b.ids.length > 1) {
              const lbl = b.ids.map((id) => labels[id]).join('/');
              return (
                <div key={b.ids.join('-')} className="relative rounded-[22px] border-2 border-lime/70 p-1.5 shadow-[0_0_30px_rgba(163,230,53,.12)]">
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-lime px-3 py-0.5 text-[11px] font-black tracking-wide text-obsidian">SUPERSET {lbl}</span>
                  <div className="grid gap-1.5">{b.ids.map((id) => renderEntry(a.entries.find((x) => x.id === id)!, a.entries.findIndex((x) => x.id === id)))}</div>
                </div>
              );
            }
            const e = a.entries.find((x) => x.id === b.ids[0])!;
            return renderEntry(e, a.entries.findIndex((x) => x.id === e.id));
          })}
          <button className="btn-outline h-12 w-full border-dashed" onClick={() => setAdding(true)}>
            <Plus size={18} /> Add Exercise
          </button>
          <div className="grid grid-cols-2 gap-2 sm:hidden">
            <button className="btn-ghost h-12" onClick={() => setConfirm('discard')}>
              <CircleStop size={16} /> Discard
            </button>
            <button className="btn-primary h-12" onClick={() => setConfirm('finish')}>
              <Flag size={16} /> Finish
            </button>
          </div>
          <button className="hidden text-sm text-muted underline-offset-4 hover:text-alert hover:underline sm:block" onClick={() => setConfirm('discard')}>
            Discard workout
          </button>
        </div>

        {/* Right rail: rest timer + together */}
        <aside className="no-scrollbar hidden content-start gap-4 self-start lg:sticky lg:top-[150px] lg:grid lg:max-h-[calc(100dvh-170px)] lg:overflow-y-auto">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="section-title flex items-center gap-2">
                <Timer size={16} className="text-lime" /> Rest Timer
              </h3>
              <span className="text-xs text-muted">{state.settings.autoStart ? 'Auto-start on ✓' : 'Manual'}</span>
            </div>
            <RestTimerPanel compact />
          </div>
          <TogetherCard partner={partner} mutuals={mutuals} elapsed={elapsed} progress={totalSets ? doneSets / totalSets : 0} />
        </aside>
      </div>

      {/* Mobile together + floating rest bar */}
      <div className="mt-4 grid gap-3 lg:hidden">
        <button onClick={() => setRestSheet(true)} className="card flex items-center gap-3 p-4 text-left">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-raised text-lime">
            <Timer size={18} />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">Rest Timer</span>
            <span className="block text-xs text-muted">Default {fmtClock(state.settings.restDefault)}, opens the circular timer</span>
          </span>
        </button>
        <TogetherCard partner={partner} mutuals={mutuals} elapsed={elapsed} progress={totalSets ? doneSets / totalSets : 0} />
      </div>
      {rest.active && (
      <button
        onClick={() => setRestSheet(true)}
        className="glass fixed bottom-[calc(96px+var(--nb))] left-1/2 z-30 -translate-x-1/2 flex items-center gap-2 rounded-full border border-white/10 py-2 pl-2 pr-4 shadow-2xl lg:hidden"
        aria-label="Open rest timer"
      >
        <span className={cx('grid h-9 w-9 place-items-center rounded-full', rest.active ? 'bg-lime text-obsidian' : 'bg-raised text-lime')}>
          <Timer size={18} />
        </span>
        <span className="tnum text-base font-bold">{rest.active ? fmtClock(rest.remaining) : 'Rest'}</span>
      </button>
      )}
      <Modal open={restSheet} onClose={() => setRestSheet(false)} title="Rest Timer" subtitle="Circular timer with audio alert" size="sm">
        <div className="p-5">
          <RestTimerPanel />
        </div>
      </Modal>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add Exercise" subtitle="Gym, cardio or sports, all in one session" size="md">
        <div className="p-4">
          <ExercisePicker
            picked={a.entries.map((e) => e.exerciseId)}
            onPick={(ex) => {
              update((d) => d.active!.entries.push(newEntry(d, ex.id)));
              toast(`${ex.name} added`);
              setAdding(false);
            }}
          />
        </div>
      </Modal>
      <ExerciseModal ex={info} onClose={() => setInfo(null)} />
      <SwapModal
        entry={swap}
        onClose={() => setSwap(null)}
        onSwap={(id) =>
          update((d) => {
            const i = d.active!.entries.findIndex((x) => x.id === swap?.id);
            if (i < 0) return;
            const old = d.active!.entries[i];
            const fresh = newEntry(d, id);
            if (old.sets.length && fresh.sets.length) fresh.sets = old.sets.map((s) => ({ ...s, id: uid('s') }));
            fresh.supersetId = old.supersetId;
            d.active!.entries[i] = fresh;
          })
        }
      />
      <PlateCalculator key={plate.k} open={plate.open} initial={plate.w} onClose={() => setPlate((p) => ({ ...p, open: false }))} />
      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="sm"
        title={confirm === 'finish' ? 'Finish workout?' : 'Discard workout?'}
        subtitle={confirm === 'finish' ? 'Completed sets and tracked activities will be saved.' : 'This session will not be saved.'}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(null)}>
              Keep going
            </button>
            {confirm === 'finish' ? (
              <button
                className="btn-primary"
                onClick={() => {
                  update((d) => {
                    finishWorkout(d);
                  });
                  setConfirm(null);
                }}
              >
                <Flag size={16} /> Finish & Save
              </button>
            ) : (
              <button
                className="btn-danger"
                onClick={() => {
                  update((d) => {
                    d.active = null;
                    d.rest = { ...d.rest, endsAt: null, pausedLeft: null };
                  });
                  setConfirm(null);
                  toast('Workout discarded', 'red');
                }}
              >
                Discard
              </button>
            )}
          </div>
        }
      >
        {confirm === 'finish' && doneSets === 0 && a.entries.every((e) => e.sets.length > 0) && <p className="p-5 text-sm text-amber">No sets are checked yet. Unchecked sets are not saved.</p>}
      </Modal>
    </div>
  );
}

function TogetherCard({
  partner,
  mutuals,
  progress,
}: {
  partner: ReturnType<typeof useStore>['state']['friends'][number] | null;
  mutuals: ReturnType<typeof useStore>['state']['friends'];
  elapsed?: number;
  progress: number;
}) {
  const { state, update } = useStore();
  const rest = useRest();
  const now = useNow(1000);
  const a = state.active!;
  const { live } = usePartnerLive(partner?.id ?? null, a.together);
  const linked = !!live && live.partnerId === state.user.id;
  const partnerRestLeft = live?.restEndsAt ? Math.max(0, Math.round((live.restEndsAt - now) / 1000)) : 0;
  const pProg = (live?.progress ?? 0) / 100;
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="section-title flex items-center gap-2">
          <Users size={16} className="text-cyan" /> Workout Together
        </h3>
        <Toggle
          checked={a.together}
          disabled={mutuals.length === 0}
          onChange={(v) =>
            update((d) => {
              d.active!.together = v;
              if (v && !d.active!.partnerId) d.active!.partnerId = mutuals.find((m) => m.online)?.id ?? mutuals[0]?.id ?? null;
            })
          }
          label="Workout together"
        />
      </div>
      {mutuals.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Train live with a mutual. Add one first in{' '}
          <Link href="/feed#mutuals" className="text-lime underline-offset-2 hover:underline">
            Mutuals & Partners
          </Link>
          , then both of you turn this on.
        </p>
      ) : !a.together ? (
        <p className="mt-2 text-sm text-muted">Train live with a mutual. Set progress and rest countdowns show on both screens.</p>
      ) : (
        <div className="mt-3 grid gap-3">
          <select className="input" value={a.partnerId ?? ''} onChange={(e) => update((d) => (d.active!.partnerId = e.target.value))} aria-label="Partner">
            {mutuals.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.online ? '· online' : ''}
              </option>
            ))}
          </select>
          {partner && (
            <div className="rounded-2xl border border-line bg-raised p-3">
              <div className="flex items-center gap-3">
                <Avatar name={partner.name} hue={partner.hue} size={40} online={!!live || partner.online} src={avatarUrl(partner.id, partner.av)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{partner.name}</div>
                  <div className="truncate text-xs text-muted">{!live ? 'Not training right now' : partnerRestLeft > 0 ? `Resting · ${fmtClock(partnerRestLeft)}` : live.activity}</div>
                </div>
                <div className="num text-2xl text-lime">{live ? `${Math.round(pProg * 100)}%` : '--'}</div>
              </div>
              <Progress className="mt-3" value={pProg * 100} />
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-surface p-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted">You</div>
                  <div className="tnum font-bold">{Math.round(progress * 100)}%</div>
                </div>
                <div className="rounded-xl bg-surface p-2">
                  <div className="text-[10px] uppercase tracking-wide text-muted">Their rest</div>
                  <div className="tnum font-bold text-cyan">{partnerRestLeft > 0 ? fmtClock(partnerRestLeft) : '--'}</div>
                </div>
              </div>
              {(rest.active || partnerRestLeft > 0) && (
                <div className="mt-3 flex justify-center gap-3">
                  {rest.active && <CircularTimer size={96} remaining={rest.remaining} duration={rest.duration} label="You" accent="#A3E635" />}
                  {partnerRestLeft > 0 && <CircularTimer size={96} remaining={partnerRestLeft} duration={Math.max(partnerRestLeft, state.settings.restDefault)} label={partner.name.split(' ')[0]} accent="#5ED6B4" />}
                </div>
              )}
              <div className={cx('mt-2 flex items-center gap-1.5 text-[11px]', linked ? 'text-lime' : 'text-muted')}>
                <Radio size={12} className={cx(linked && 'animate-pulse')} />
                {linked ? 'Linked, you are training together' : live ? `${partner.name.split(' ')[0]} is training, ask them to pick you as partner` : 'Waiting for them to start a session'}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

