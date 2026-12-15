'use client';

import { Activity, AlertTriangle, Plus, Sparkles, Wind, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { newEntry, startWorkout } from '@/lib/actions';
import { MUSCLE_LABEL } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import { getTutorial, STRETCHES, WARMUP_DRILLS } from '@/lib/tutorials';
import type { Exercise, Muscle } from '@/lib/types';
import { bestE1RM, cx, lastSetsFor } from '@/lib/utils';
import { BodyFigure } from './BodyMap';
import { GuidedRoutine } from './Guided';
import { PoseFigure, type PostureMode } from './PoseFigure';
import { ExPhoto } from './ExercisePhoto';
import { exercisePhoto, exercisePhotoCredit } from '@/lib/exercisePhotos';
import { Modal, Pill, Segmented, useToast } from './ui';

const CAT_COLOR = { gym: '#A3E635', cardio: '#5ED6B4', sports: '#5ED6B4' } as const;

export function ExerciseModal({ ex, onClose }: { ex: Exercise | null; onClose: () => void }) {
  return (
    <Modal open={!!ex} onClose={onClose} size="lg" bare>
      {ex && <ExerciseBody key={ex.id} ex={ex} onClose={onClose} />}
    </Modal>
  );
}

function ExerciseBody({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const photo = !!exercisePhoto(ex.id);
  const credit = exercisePhotoCredit(ex.id);
  const [mode, setMode] = useState<PostureMode>('animated');
  const [tab, setTab] = useState<'Tutorial' | 'Warm-Up' | 'Stretch'>('Tutorial');
  const tut = getTutorial(ex);
  const best = bestE1RM(state.workouts, ex.id);
  const last = lastSetsFor(state.workouts, ex.id);
  const colorFor = (m: Muscle) => (ex.primary.includes(m) ? '#EF4444' : ex.secondary.includes(m) ? '#F59E0B' : undefined);
  const targeted = new Set<Muscle>([...ex.primary, ...ex.secondary]);
  const stretches = STRETCHES.filter((s) => s.muscles.some((m) => targeted.has(m)));
  const stretchItems = (stretches.length ? stretches : STRETCHES.slice(0, 4)).map((s) => ({ name: s.name, seconds: s.seconds, sub: s.muscles.map((m) => MUSCLE_LABEL[m]).join(', ') }));

  const add = () => {
    update((d) => {
      const entry = newEntry(d, ex.id);
      if (d.active) d.active.entries.push(entry);
      else startWorkout(d, ex.category === 'gym' ? 'Quick Workout' : ex.name, [entry]);
    });
    toast(state.active ? `${ex.name} added to active workout` : `Workout started with ${ex.name}`);
    onClose();
    router.push('/workout');
  };

  return (
    <div className="flex max-h-[92dvh] flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 pb-4 pt-5">
        <div className="min-w-0">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700 md:hidden" />
          <div className="flex items-center gap-2">
            <span className="eyebrow">Anatomy Tutorial</span>
            <span className="rounded-md bg-lime px-1.5 py-0.5 text-[10px] font-black text-obsidian">HD</span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight">{ex.name}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill color={CAT_COLOR[ex.category]}>{ex.category}</Pill>
            <Pill color="#a1a1aa">{ex.group}</Pill>
            <Pill color="#a1a1aa">{ex.equipment}</Pill>
            {ex.custom && <Pill color="#F59E0B">Custom</Pill>}
          </div>
        </div>
        <button onClick={onClose} className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-zinc-400 hover:text-white" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="p-5">
          <div className="rounded-3xl bg-paper p-3 text-slate-900 md:p-4">
            <div className="grid grid-cols-[1.25fr_1fr] items-center gap-2 md:gap-4">
              {photo ? (
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-200 shadow-sm">
                  <ExPhoto e={ex} />
                </div>
              ) : (
                <div className="rounded-2xl bg-white p-2 shadow-sm">
                  <PoseFigure ex={ex} mode={mode} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-1">
                <BodyFigure view="front" theme="light" colorFor={colorFor} />
                <BodyFigure view="back" theme="light" colorFor={colorFor} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-alert" /> Primary {ex.primary.map((m) => MUSCLE_LABEL[m]).join(', ') || '-'}
                </span>
                {ex.secondary.length > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber" /> Secondary {ex.secondary.map((m) => MUSCLE_LABEL[m]).join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>
          {photo && credit && (
            <a href={credit} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[11px] text-muted underline-offset-2 hover:underline">
              Photo via Wikimedia Commons
            </a>
          )}
          <div className={cx('mt-3', photo && 'hidden')}>
            <Segmented
              className="w-full"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'animated', label: 'Animated Form' },
                { value: 'start', label: 'Start Position' },
                { value: 'peak', label: 'Peak Contraction' },
              ]}
            />
          </div>

          {(best > 0 || last.length > 0) && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-line bg-raised p-3">
                <div className="text-[11px] uppercase tracking-wide text-muted">Best e1RM</div>
                <div className="tnum text-xl font-bold text-lime">{best ? `${Math.round(best)} kg` : '-'}</div>
              </div>
              <div className="rounded-2xl border border-line bg-raised p-3">
                <div className="text-[11px] uppercase tracking-wide text-muted">Last session</div>
                <div className="tnum truncate text-sm font-semibold">{last.length ? last.map((s) => `${s.weight}×${s.reps}`).join(' · ') : '-'}</div>
              </div>
            </div>
          )}

          <div className="mt-5 flex gap-1.5 overflow-x-auto no-scrollbar">
            {(['Tutorial', 'Warm-Up', 'Stretch'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cx('chip', tab === t && 'chip-on')}>
                {t === 'Tutorial' ? 'Step-by-step' : t === 'Warm-Up' ? 'Dynamic Warm-Up' : 'Post-Workout Stretch'}
              </button>
            ))}
          </div>

          {tab === 'Tutorial' && (
            <div className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
              <ol className="grid gap-2">
                {tut.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-3">
                    <span className="tnum grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lime text-sm font-bold text-obsidian">{i + 1}</span>
                    <span className="text-sm leading-relaxed text-zinc-200">{s}</span>
                  </li>
                ))}
              </ol>
              <div className="grid content-start gap-2">
                <div className="rounded-2xl border border-cyan/30 bg-cyan/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-cyan">
                    <Wind size={16} /> Breathing
                  </div>
                  <p className="mt-1 text-sm text-zinc-300">{tut.breathing}</p>
                </div>
                <div className="rounded-2xl border border-lime/30 bg-lime/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-lime">
                    <Sparkles size={16} /> Coach cue
                  </div>
                  <p className="mt-1 text-sm text-zinc-300">{tut.cue}</p>
                </div>
                <div className="rounded-2xl border border-alert/30 bg-alert/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-alert">
                    <AlertTriangle size={16} /> Common mistakes
                  </div>
                  <ul className="mt-1 grid gap-1 text-sm text-zinc-300">
                    {tut.mistakes.map((m) => (
                      <li key={m} className="flex gap-2">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-alert" />
                        {m}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
          {tab === 'Warm-Up' && (
            <div className="mt-4">
              <GuidedRoutine title="5-Minute Guided Warm-Up" items={WARMUP_DRILLS.map((w) => ({ name: w.name, seconds: w.seconds, sub: w.target }))} />
            </div>
          )}
          {tab === 'Stretch' && (
            <div className="mt-4">
              <GuidedRoutine title="Guided Static Stretch" items={stretchItems} accent="#5ED6B4" />
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-2 border-t border-line p-4 pb-[calc(max(1rem,env(safe-area-inset-bottom))+var(--nb))] md:pb-4">
        <button className="btn-ghost" onClick={onClose}>
          Close
        </button>
        <button className="btn-primary flex-1" onClick={add}>
          {state.active ? <Plus size={16} /> : <Activity size={16} />}
          {state.active ? 'Add to Active Workout' : 'Start Workout with this'}
        </button>
      </div>
    </div>
  );
}
