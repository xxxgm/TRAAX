'use client';

import { LayoutGrid, List, PersonStanding, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ALL_MUSCLES, EXERCISES, makeCustomExercise, MUSCLE_GROUPS, MUSCLE_LABEL } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { Category, Exercise, Muscle, MuscleGroup, TrackMode } from '@/lib/types';
import { cx } from '@/lib/utils';
import { BodyFigure, BodyPair } from '../BodyMap';
import { ExerciseModal } from '../ExerciseModal';
import { ExPhoto, hasPhoto } from '../ExercisePhoto';
import { ExerciseDemo, hasDemo } from '../ExerciseDemo';
import { Modal, Pill, Segmented, useToast } from '../ui';
import { SplitText } from '../motion';
import { translate, useT } from '@/lib/i18n';

const CATS: { id: 'All' | Category; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'gym', label: 'Gym' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'sports', label: 'Sports' },
];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const tint = (e: Exercise) => (m: Muscle) => (e.primary.includes(m) ? '#EF4444' : e.secondary.includes(m) ? '#F59E0B' : undefined);
const BACK_ONLY: Muscle[] = ['lats', 'upperBack', 'lowerBack', 'glutes', 'hamstrings', 'triceps', 'rearDelts'];

function Thumb({ e, pair = true }: { e: Exercise; pair?: boolean }) {
  if (hasDemo(e.id)) return <ExerciseDemo ex={e} small={!pair} still={!pair} className={pair ? 'rounded-lg' : ''} />;
  if (hasPhoto(e.id)) {
    return (
      <span className={cx('block overflow-hidden rounded-lg', pair ? 'aspect-[4/3]' : 'aspect-square')}>
        <ExPhoto e={e} />
      </span>
    );
  }
  if (pair) {
    return (
      <div className="grid grid-cols-2 gap-0.5">
        <BodyFigure view="front" theme="light" colorFor={tint(e)} showLabel={false} />
        <BodyFigure view="back" theme="light" colorFor={tint(e)} showLabel={false} />
      </div>
    );
  }
  const backHeavy = e.primary.filter((m) => BACK_ONLY.includes(m)).length > e.primary.length / 2;
  return <BodyFigure view={backHeavy ? 'back' : 'front'} theme="light" colorFor={tint(e)} showLabel={false} />;
}

export function ExercisesView() {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'All' | Category>('All');
  const [group, setGroup] = useState<MuscleGroup | 'All'>('All');
  const [view, setView] = useState<'grid' | 'list' | 'body'>('grid');
  const [muscle, setMuscle] = useState<Muscle | null>('quads');
  const [open, setOpen] = useState<Exercise | null>(null);
  const [builder, setBuilder] = useState(false);
  const refs = useRef<Record<string, HTMLDivElement | null>>({});

  const t = useT();
  // Sorted and grouped by the name as shown, so A to Z also works in Indonesian.
  const all = useMemo(() => [...EXERCISES, ...state.customExercises].sort((a, b) => t(a.name).localeCompare(t(b.name))), [state.customExercises, t]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter(
      (e) =>
        (cat === 'All' || e.category === cat) &&
        (group === 'All' || e.group === group) &&
        (!t || e.name.toLowerCase().includes(t) || translate(e.name, 'id').toLowerCase().includes(t) || e.equipment.toLowerCase().includes(t) || e.primary.some((m) => MUSCLE_LABEL[m].toLowerCase().includes(t))),
    );
  }, [all, q, cat, group]);

  const byLetter = useMemo(() => {
    const m = new Map<string, Exercise[]>();
    for (const e of filtered) {
      const n = t(e.name);
      const L = /[A-Z]/i.test(n[0]) ? n[0].toUpperCase() : '#';
      if (!m.has(L)) m.set(L, []);
      m.get(L)!.push(e);
    }
    return m;
  }, [filtered, t]);

  const jump = (L: string) => {
    const el = refs.current[L];
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - (window.innerWidth >= 1024 ? 80 : 64);
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  const muscleList = muscle ? all.filter((e) => e.primary.includes(muscle) || e.secondary.includes(muscle)).sort((a, b) => Number(b.primary.includes(muscle)) - Number(a.primary.includes(muscle))) : [];

  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="display-i text-[40px] md:text-[50px]">
            <SplitText text="Exercises A to Z" />
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'grid', label: <LayoutGrid size={16} /> },
              { value: 'list', label: <List size={16} /> },
              { value: 'body', label: <PersonStanding size={16} /> },
            ]}
          />
          <button className="btn-primary" onClick={() => setBuilder(true)}>
            <Plus size={16} /> Custom Exercise
          </button>
        </div>
      </div>

      <div className="sticky top-14 z-20 -mx-4 border-b border-line bg-obsidian/70 px-4 py-3 backdrop-blur-xl md:-mx-6 md:px-6 lg:top-16 lg:-mx-8 lg:px-8">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
          <input className="input pl-9" placeholder="Search by name, muscle or equipment" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {CATS.map((c) => (
            <button key={c.id} className={cx('chip', cat === c.id && 'chip-on')} onClick={() => setCat(c.id)}>
              {c.label}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-line" />
          {(['All', ...MUSCLE_GROUPS] as const).map((g) => (
            <button key={g} className={cx('chip', group === g && 'border-cyan bg-cyan/15 text-cyan')} onClick={() => setGroup(g)}>
              {g === 'All' ? 'All muscles' : g}
            </button>
          ))}
        </div>
      </div>

      {view === 'body' ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="card p-5">
            <div className="eyebrow mb-1">Interactive Muscle Selector</div>
            <p className="mb-4 text-sm text-muted">Tap a muscle on the front or back view.</p>
            <BodyPair colorFor={(m) => (m === muscle ? '#EF4444' : undefined)} onSelect={setMuscle} selected={muscle} />
            <div className="mt-4 flex flex-wrap gap-1.5">
              {ALL_MUSCLES.map((m) => (
                <button key={m} className={cx('chip px-2.5 py-1 text-xs', muscle === m && 'chip-on')} onClick={() => setMuscle(m)}>
                  {MUSCLE_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="section-title">{muscle ? `${MUSCLE_LABEL[muscle]} · ${muscleList.length} exercises` : 'Select a muscle'}</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {muscleList.map((e) => (
                <li key={e.id}>
                  <button onClick={() => setOpen(e)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-raised p-2.5 text-left hover:border-zinc-600">
                    <span className="w-12 shrink-0 rounded-xl bg-paper p-1">
                      <Thumb e={e} pair={false} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{e.name}</span>
                      <span className="block text-xs text-muted">{muscle && e.primary.includes(muscle) ? 'Primary target' : 'Secondary'}</span>
                    </span>
                    <span className={cx('h-2.5 w-2.5 rounded-full', muscle && e.primary.includes(muscle) ? 'bg-alert' : 'bg-amber')} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="relative mt-2 pr-7 md:pr-9">
          {filtered.length === 0 && <p className="py-16 text-center text-muted">No exercises match your filters.</p>}
          {[...byLetter.entries()].map(([L, list]) => (
            <div key={L} ref={(el) => void (refs.current[L] = el)}>
              <div className="sticky top-[166px] z-10 -mx-1 bg-obsidian/75 px-1 py-2 text-sm font-black text-lime backdrop-blur lg:top-[176px]">{L}</div>
              {view === 'grid' ? (
                <div className="grid grid-cols-2 gap-3 pb-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                  {list.map((e) => (
                    <button key={e.id} onClick={() => setOpen(e)} className="card group overflow-hidden text-left transition-all hover:-translate-y-0.5 hover:border-zinc-600">
                      <div className={cx('relative', hasPhoto(e.id) ? 'aspect-[4/3] overflow-hidden bg-raised [&>span]:h-full [&>span]:rounded-none' : 'bg-paper px-3 pb-2 pt-5')}>
                        <Thumb e={e} />
                        {e.custom && <span className="absolute left-2 top-2 rounded bg-amber px-1.5 text-[10px] font-bold text-obsidian">CUSTOM</span>}
                        {!hasPhoto(e.id) && <span className="absolute right-2 top-2 rounded bg-obsidian px-1.5 py-0.5 text-[9px] font-black text-lime">HD</span>}
                      </div>
                      <div className="p-3">
                        <div className="truncate text-sm font-semibold">{e.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                          <span className={cx('h-1.5 w-1.5 rounded-full', e.category === 'gym' ? 'bg-lime' : 'bg-cyan')} />
                          <span className="truncate capitalize">
                            {e.category} · {e.group}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                  {list.map((e) => (
                    <li key={e.id}>
                      <button onClick={() => setOpen(e)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/[0.03]">
                        <span className="w-9 shrink-0 rounded-lg bg-paper p-0.5">
                          <Thumb e={e} pair={false} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{e.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {e.primary.map((m) => MUSCLE_LABEL[m]).join(', ')} · {e.equipment}
                          </span>
                        </span>
                        <Pill color={e.category === 'gym' ? '#A3E635' : '#5ED6B4'}>{e.category}</Pill>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {/* Quick-jump A to Z */}
          <nav className="fixed bottom-[calc(96px+var(--nb))] right-1 z-30 flex flex-col items-center rounded-full border border-line bg-surface/90 px-0.5 py-1.5 backdrop-blur md:bottom-auto md:right-3 md:top-1/2 md:-translate-y-1/2" aria-label="Jump to letter">
            {LETTERS.map((L) => {
              const has = byLetter.has(L);
              return (
                <button key={L} disabled={!has} onClick={() => jump(L)} className={cx('h-[15px] w-5 text-[10px] font-bold leading-none md:h-5', has ? 'text-zinc-300 hover:text-lime' : 'text-zinc-700')}>
                  {L}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <ExerciseModal ex={open} onClose={() => setOpen(null)} />
      <CustomBuilder open={builder} onClose={() => setBuilder(false)} onCreated={(e) => setOpen(e)} />
    </div>
  );
}

const TRACKS: { id: TrackMode; label: string }[] = [
  { id: 'strength', label: 'Weight × Reps' },
  { id: 'bodyweight', label: 'Bodyweight reps' },
  { id: 'gps', label: 'GPS distance' },
  { id: 'machine', label: 'Indoor cardio' },
  { id: 'duration', label: 'Duration only' },
];

function CustomBuilder({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (e: Exercise) => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('gym');
  const [group, setGroup] = useState<MuscleGroup>('Chest');
  const [primary, setPrimary] = useState<Muscle[]>(['chest']);
  const [secondary, setSecondary] = useState<Muscle[]>([]);
  const [equipment, setEquipment] = useState('');
  const [track, setTrack] = useState<TrackMode>('strength');
  const dup = [...EXERCISES, ...state.customExercises].some((e) => e.name.toLowerCase() === name.trim().toLowerCase());
  const valid = name.trim().length >= 3 && !dup && primary.length > 0;

  const toggle = (arr: Muscle[], set: (m: Muscle[]) => void, m: Muscle) => set(arr.includes(m) ? arr.filter((x) => x !== m) : [...arr, m]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Custom Exercise Builder"
      subtitle="Add a move to your personal catalog"
      size="md"
      footer={
        <button
          className="btn-primary h-12 w-full"
          disabled={!valid}
          onClick={() => {
            const ex = makeCustomExercise({ name, category, group, primary, secondary: secondary.filter((m) => !primary.includes(m)), equipment, track });
            update((d) => d.customExercises.push(ex));
            toast(`${ex.name} added to your catalog`);
            setName('');
            onClose();
            onCreated(ex);
          }}
        >
          <Plus size={16} /> Save Exercise
        </button>
      }
    >
      <div className="grid gap-4 p-5">
        <div>
          <label className="label" htmlFor="cname">
            Name
          </label>
          <input id="cname" className="input" placeholder="e.g. Landmine Rotation" value={name} onChange={(e) => setName(e.target.value)} />
          {dup && <p className="mt-1 text-xs text-alert">An exercise with this name already exists.</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="label">Category</span>
            <Segmented className="w-full" options={['gym', 'cardio', 'sports'] as const} value={category} onChange={(c) => (setCategory(c), setTrack(c === 'gym' ? 'strength' : c === 'cardio' ? 'machine' : 'duration'))} />
          </div>
          <div>
            <label className="label" htmlFor="ceq">
              Equipment
            </label>
            <input id="ceq" className="input" placeholder="Barbell, Cable…" value={equipment} onChange={(e) => setEquipment(e.target.value)} />
          </div>
        </div>
        <div>
          <span className="label">Muscle group</span>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((g) => (
              <button key={g} className={cx('chip', group === g && 'chip-on')} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Primary muscles</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_MUSCLES.map((m) => (
              <button key={m} className={cx('chip px-2.5 py-1 text-xs', primary.includes(m) && 'border-alert bg-alert/15 text-alert')} onClick={() => toggle(primary, setPrimary, m)}>
                {MUSCLE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Secondary muscles</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_MUSCLES.filter((m) => !primary.includes(m)).map((m) => (
              <button key={m} className={cx('chip px-2.5 py-1 text-xs', secondary.includes(m) && 'border-amber bg-amber/15 text-amber')} onClick={() => toggle(secondary, setSecondary, m)}>
                {MUSCLE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Logging type</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {TRACKS.map((t) => (
              <button key={t.id} className={cx('chip justify-center', track === t.id && 'chip-on')} onClick={() => setTrack(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {state.customExercises.length > 0 && (
          <div>
            <span className="label">Your custom exercises</span>
            <ul className="grid gap-1.5">
              {state.customExercises.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-xl border border-line bg-raised px-3 py-2 text-sm">
                  {c.name}
                  <button className="text-zinc-500 hover:text-alert" onClick={() => update((d) => void (d.customExercises = d.customExercises.filter((x) => x.id !== c.id)))} aria-label={`Delete ${c.name}`}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
