'use client';

import { ArrowDownCircle, Gauge, Play, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { entriesFromRoutine, startWorkout } from '@/lib/actions';
import { EXERCISES, findExercise, GROUP_MUSCLES, MUSCLE_GROUPS, MUSCLE_LABEL } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { MuscleGroup, Routine, RoutineItem } from '@/lib/types';
import { computeRecovery, cx, recoveryColor, uid } from '@/lib/utils';
import { ExercisePicker } from './ExercisePicker';
import { Modal, NumberStepper, Progress, Segmented, useToast } from './ui';

export function CreateRoutineModal({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Routine | null }) {
  const { update, state } = useStore();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? '');
  const [accent, setAccent] = useState<'lime' | 'cyan'>(initial?.accent ?? 'lime');
  const [items, setItems] = useState<RoutineItem[]>(initial?.items ?? []);
  const [picking, setPicking] = useState(false);

  const save = () => {
    if (!name.trim() || items.length === 0) return;
    update((d) => {
      const r: Routine = { id: initial?.id ?? uid('r'), name: name.trim(), accent, items };
      const i = d.routines.findIndex((x) => x.id === r.id);
      if (i >= 0) d.routines[i] = r;
      else d.routines.push(r);
    });
    toast(initial ? 'Routine updated' : 'Routine created');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Routine' : 'Create Routine'}
      subtitle="Combine moves and set your target sets × reps"
      size="md"
      footer={
        <button className="btn-primary h-12 w-full" disabled={!name.trim() || items.length === 0} onClick={save}>
          <Save size={16} /> Save Routine
        </button>
      }
    >
      <div className="grid gap-4 p-5">
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <div>
            <label className="label" htmlFor="rname">
              Routine name
            </label>
            <input id="rname" className="input" placeholder="e.g. Upper Body Power" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <span className="label">Accent</span>
            <Segmented
              value={accent}
              onChange={setAccent}
              options={[
                { value: 'lime', label: 'Gym' },
                { value: 'cyan', label: 'Cardio' },
              ]}
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">Exercises ({items.length})</span>
            <button className="btn-outline px-3 py-1.5 text-xs" onClick={() => setPicking((p) => !p)}>
              <Plus size={14} /> {picking ? 'Done adding' : 'Add exercise'}
            </button>
          </div>
          {picking && (
            <div className="mb-3 rounded-2xl border border-line bg-raised p-3">
              <ExercisePicker
                compact
                picked={items.map((i) => i.exerciseId)}
                onPick={(ex) =>
                  setItems((s) =>
                    s.some((i) => i.exerciseId === ex.id)
                      ? s.filter((i) => i.exerciseId !== ex.id)
                      : [...s, { exerciseId: ex.id, sets: ex.category === 'gym' ? 3 : 1, reps: ex.category === 'gym' ? 10 : 1, weight: ex.track === 'strength' ? 20 : undefined }],
                  )
                }
              />
            </div>
          )}
          {items.length === 0 && !picking && <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">No exercises yet. Tap Add Exercise to start.</p>}
          <ul className="grid gap-2">
            {items.map((it, i) => {
              const ex = findExercise(it.exerciseId, state.customExercises);
              const strength = ex.track === 'strength' || ex.track === 'bodyweight';
              return (
                <li key={it.exerciseId} className="rounded-2xl border border-line bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{ex.name}</div>
                      <div className="text-xs capitalize text-muted">{ex.category}</div>
                    </div>
                    <button className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-alert/10 hover:text-alert" onClick={() => setItems((s) => s.filter((_, j) => j !== i))} aria-label="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {strength && (
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted">
                      <label>
                        Sets
                        <NumberStepper value={it.sets} min={1} max={12} onChange={(v) => setItems((s) => s.map((x, j) => (j === i ? { ...x, sets: Math.round(v) } : x)))} />
                      </label>
                      <label>
                        Reps
                        <NumberStepper value={it.reps} min={1} max={100} onChange={(v) => setItems((s) => s.map((x, j) => (j === i ? { ...x, reps: Math.round(v) } : x)))} />
                      </label>
                      {ex.track === 'strength' && (
                        <label>
                          Kg
                          <NumberStepper value={it.weight ?? 0} step={2.5} max={500} onChange={(v) => setItems((s) => s.map((x, j) => (j === i ? { ...x, weight: v } : x)))} />
                        </label>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Modal>
  );
}

const GOAL_SCHEME: Record<string, { sets: number; reps: number; note: string }> = {
  'Muscle Gain': { sets: 4, reps: 10, note: '4 × 8 to 12 @ RPE 8' },
  Strength: { sets: 5, reps: 5, note: '5 × 5 @ 80 to 85% 1RM' },
  Endurance: { sets: 3, reps: 15, note: '3 × 15, short rests' },
  'Fat Loss & Fitness': { sets: 3, reps: 12, note: '3 × 12 circuit style' },
};
const ACCESS = ['Full Gym', 'Dumbbells Only', 'Bodyweight'] as const;

export function SmartRoutineModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [goal, setGoal] = useState(state.user?.goal && GOAL_SCHEME[state.user.goal] ? state.user.goal : 'Muscle Gain');
  const [access, setAccess] = useState<(typeof ACCESS)[number]>('Full Gym');
  const [count, setCount] = useState(5);
  const rec = useMemo(() => computeRecovery(state.workouts, Date.now(), state.customExercises), [state.workouts, state.customExercises]);

  const groupScore = (g: MuscleGroup) => {
    const ms = GROUP_MUSCLES[g];
    if (!ms.length) return 100;
    return Math.round(ms.reduce((a, m) => a + rec[m].pct, 0) / ms.length);
  };
  const groups = MUSCLE_GROUPS.filter((g) => g !== 'Full Body').map((g) => ({ g, score: groupScore(g) })).sort((a, b) => b.score - a.score);
  const fresh = groups.filter((x) => x.score >= 80).map((x) => x.g);
  const focus = (fresh.length ? fresh : groups.slice(0, 3).map((x) => x.g)).slice(0, 3);

  const plan = useMemo<RoutineItem[]>(() => {
    const scheme = GOAL_SCHEME[goal] ?? GOAL_SCHEME['Muscle Gain'];
    const okEquip = (eq: string) =>
      access === 'Full Gym' ? true : access === 'Dumbbells Only' ? /dumbbell|bodyweight|kettlebell|bench|box|pull-up/i.test(eq) : /bodyweight|pull-up|box|bench/i.test(eq);
    const items: RoutineItem[] = [];
    const used = new Set<string>();
    let gi = 0;
    let guard = 0;
    while (items.length < count && guard++ < 60) {
      const g = focus[gi % focus.length];
      const cand = EXERCISES.filter((e) => e.category === 'gym' && e.group === g && okEquip(e.equipment) && !used.has(e.id) && e.primary.every((m) => rec[m].pct >= 60));
      const pick = cand[(items.length * 7 + gi * 3) % Math.max(1, cand.length)];
      if (pick) {
        used.add(pick.id);
        items.push({ exerciseId: pick.id, sets: scheme.sets, reps: pick.track === 'bodyweight' ? scheme.reps + 2 : scheme.reps, weight: pick.track === 'strength' ? 20 : undefined });
      }
      gi++;
    }
    return items;
  }, [goal, access, count, focus.join(','), rec]); // eslint-disable-line react-hooks/exhaustive-deps

  const routineName = `Smart ${focus.join(' + ')}`;
  const asRoutine = (): Routine => ({ id: uid('r'), name: routineName, accent: 'lime', items: plan, source: 'Smart Coach' });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Sparkles size={18} className="text-lime" /> AI Routine Coach: Fresh Start
        </span>
      }
      subtitle="Prioritises muscles at 100% on your recovery map"
      size="lg"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button
            className="btn-ghost"
            disabled={!plan.length}
            onClick={() => {
              update((d) => {
                d.routines.push(asRoutine());
              });
              toast('Saved to your routines');
              onClose();
            }}
          >
            <Save size={16} /> Save Routine
          </button>
          <button
            className="btn-primary"
            disabled={!plan.length || !!state.active}
            onClick={() => {
              update((d) => startWorkout(d, routineName, entriesFromRoutine(d, asRoutine())));
              onClose();
              router.push('/workout');
            }}
          >
            <Play size={16} /> {state.active ? 'Finish current first' : 'Start Now'}
          </button>
        </div>
      }
    >
      <div className="grid gap-5 p-5 md:grid-cols-2">
        <div className="grid content-start gap-4">
          <div>
            <span className="label">Goal</span>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(GOAL_SCHEME).map((g) => (
                <button key={g} className={cx('chip justify-center py-2', goal === g && 'chip-on')} onClick={() => setGoal(g)}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Gym access</span>
            <Segmented className="w-full" options={ACCESS} value={access} onChange={setAccess} />
          </div>
          <div>
            <span className="label">Exercises {count}</span>
            <input type="range" min={3} max={8} value={count} onChange={(e) => setCount(+e.target.value)} className="w-full" aria-label="Number of exercises" />
          </div>
          <div className="rounded-2xl border border-line bg-raised p-3">
            <div className="eyebrow mb-2">Muscle Condition</div>
            <div className="grid gap-2">
              {groups.map(({ g, score }) => (
                <div key={g} className="grid grid-cols-[84px_1fr_40px] items-center gap-2 text-xs">
                  <span className={cx(focus.includes(g) ? 'font-semibold text-lime' : 'text-zinc-400')}>{g}</span>
                  <Progress value={score} color={recoveryColor(score)} />
                  <span className="tnum text-right text-muted">{score}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div>
          <div className="eyebrow mb-2">Recommended Routine</div>
          <div className="rounded-2xl border border-lime/30 bg-lime/[0.05] p-4">
            <div className="font-semibold">{routineName}</div>
            <div className="text-xs text-muted">
              {(GOAL_SCHEME[goal] ?? GOAL_SCHEME['Muscle Gain']).note} · {access}
            </div>
            <ul className="mt-3 grid gap-2">
              {plan.map((it, i) => {
                const ex = findExercise(it.exerciseId);
                return (
                  <li key={it.exerciseId} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5">
                    <span className="tnum grid h-6 w-6 place-items-center rounded-md bg-lime text-xs font-bold text-obsidian">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{ex.name}</span>
                      <span className="block text-xs text-muted">{ex.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}</span>
                    </span>
                    <span className="tnum text-sm text-zinc-300">
                      {it.sets} × {it.reps}
                    </span>
                  </li>
                );
              })}
              {!plan.length && <li className="text-sm text-muted">No exercises match these filters. Try another access level.</li>}
            </ul>
          </div>
          <div className="mt-5">
            <DeloadPlanner />
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function DeloadPlanner() {
  const { state, update } = useStore();
  const toast = useToast();
  const [mode, setMode] = useState<'volume' | 'intensity'>('volume');
  const [week, setWeek] = useState(4);
  const [routineId, setRoutineId] = useState(state.routines[0]?.id ?? '');

  const apply = () => {
    const r = state.routines.find((x) => x.id === routineId);
    if (!r) return;
    update((d) => {
      d.routines.push({
        id: uid('r'),
        name: `${r.name} · Deload`,
        accent: r.accent,
        source: mode === 'volume' ? 'Deload −50% volume' : 'Deload −20% intensity',
        items: r.items.map((it) =>
          mode === 'volume'
            ? { ...it, sets: Math.max(1, Math.round(it.sets / 2)) }
            : { ...it, weight: it.weight ? Math.round((it.weight * 0.8) / 2.5) * 2.5 : it.weight },
        ),
      });
    });
    toast(`Deload version of ${r.name} created`);
  };

  return (
    <div className="rounded-2xl border border-line bg-raised p-4">
      <div className="flex items-center gap-2 font-semibold">
        <Gauge size={16} className="text-amber" /> Deload Week Planner
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((w) => (
          <button key={w} onClick={() => setWeek(w)} className={cx('tnum rounded-xl border py-2 text-center text-sm font-semibold', w === week ? 'border-amber bg-amber text-obsidian' : 'border-line bg-surface text-zinc-300')}>
            <span className="block text-[10px] font-medium opacity-70">Week</span>
            {w}
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-2">
        <button onClick={() => setMode('volume')} className={cx('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm', mode === 'volume' ? 'border-amber bg-amber/15 font-semibold text-amber' : 'border-line text-zinc-300')}>
          <ArrowDownCircle size={16} /> Reduce Volume (50%)
        </button>
        <button onClick={() => setMode('intensity')} className={cx('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm', mode === 'intensity' ? 'border-amber bg-amber/15 font-semibold text-amber' : 'border-line text-zinc-300')}>
          <ArrowDownCircle size={16} /> Reduce Intensity (20%)
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <select className="input flex-1" value={routineId} onChange={(e) => setRoutineId(e.target.value)} aria-label="Routine to deload">
          {state.routines.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <button className="btn-cyan" onClick={apply} disabled={!routineId}>
          Plan week {week}
        </button>
      </div>
    </div>
  );
}
