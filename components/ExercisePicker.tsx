'use client';

import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EXERCISES, MUSCLE_GROUPS } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { Category, Exercise, MuscleGroup } from '@/lib/types';
import { cx } from '@/lib/utils';

const CATS: ('All' | Category)[] = ['All', 'gym', 'cardio', 'sports'];

export function ExercisePicker({
  onPick,
  picked = [],
  filter,
  compact = false,
}: {
  onPick: (ex: Exercise) => void;
  picked?: string[];
  filter?: (ex: Exercise) => boolean;
  compact?: boolean;
}) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'All' | Category>('All');
  const [group, setGroup] = useState<MuscleGroup | 'All'>('All');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...EXERCISES, ...state.customExercises]
      .filter((e) => (cat === 'All' || e.category === cat) && (group === 'All' || e.group === group) && (!t || e.name.toLowerCase().includes(t)) && (!filter || filter(e)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [q, cat, group, state.customExercises, filter]);

  return (
    <div>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
        <input className="input pl-9" placeholder="Search 140+ exercises & sports" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATS.map((c) => (
          <button key={c} className={cx('chip capitalize', cat === c && 'chip-on')} onClick={() => setCat(c)}>
            {c === 'All' ? 'All' : c}
          </button>
        ))}
        <span className="mx-1 w-px shrink-0 bg-line" />
        {(['All', ...MUSCLE_GROUPS] as const).map((g) => (
          <button key={g} className={cx('chip', group === g && 'border-cyan bg-cyan/15 text-cyan')} onClick={() => setGroup(g)}>
            {g === 'All' ? 'Any muscle' : g}
          </button>
        ))}
      </div>
      <ul className={cx('mt-2 grid gap-1 overflow-y-auto pr-1', compact ? 'max-h-64' : 'max-h-[46dvh]')}>
        {list.map((e) => {
          const on = picked.includes(e.id);
          return (
            <li key={e.id}>
              <button
                onClick={() => onPick(e)}
                className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors', on ? 'border-lime/50 bg-lime/[0.07]' : 'border-transparent hover:bg-white/[0.04]')}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[11px] font-black"
                  style={{ background: e.category === 'gym' ? 'rgba(163,230,53,.12)' : 'rgba(56,189,248,.12)', color: e.category === 'gym' ? '#A3E635' : '#38BDF8' }}
                >
                  {e.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.name}</span>
                  <span className="block truncate text-xs capitalize text-muted">
                    {e.category} · {e.group} · {e.equipment}
                  </span>
                </span>
                {on && <Check size={16} className="text-lime" />}
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="py-8 text-center text-sm text-muted">No exercises match.</li>}
      </ul>
    </div>
  );
}
