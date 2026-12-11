'use client';

import { ArrowRight, Bike, Check, Dumbbell, HeartPulse, Trophy, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { useBoot } from '@/lib/store';
import { cx } from '@/lib/utils';
import { AppIcon, Wordmark } from './Logo';

type Boot = ReturnType<typeof useBoot>;

export function Splash() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-obsidian">
      <div className="flex flex-col items-center gap-5 animate-scale-in">
        <AppIcon size={96} />
        <Wordmark className="text-4xl" />
        <div className="mt-2 h-1 w-24 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full w-1/2 animate-pulse2 rounded-full bg-lime" />
        </div>
      </div>
    </div>
  );
}

const GOALS = [
  { id: 'Muscle Gain', icon: Dumbbell, text: 'Hypertrophy & progressive overload' },
  { id: 'Strength', icon: Trophy, text: 'Heavy compounds & 1RM PRs' },
  { id: 'Endurance', icon: Bike, text: 'Cardio base, pace & VO2 max' },
  { id: 'Fat Loss & Fitness', icon: HeartPulse, text: 'Mixed gym, cardio & sports' },
];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function Onboarding({ boot }: { boot: Boot }) {
  const [showSplash, setShowSplash] = useState(true);
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState('Muscle Gain');
  const [level, setLevel] = useState('Intermediate');

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 900);
    return () => window.clearTimeout(t);
  }, []);

  if (!boot.ready || showSplash) return <Splash />;

  return (
    <div className="relative min-h-dvh overflow-hidden bg-obsidian">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-lime/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-cyan/10 blur-[120px]" />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-6 py-10 md:justify-center">
        <div className="mb-8 flex items-center justify-between">
          <Wordmark className="text-2xl" />
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-6 bg-lime' : 'w-1.5 bg-zinc-700')} />
            ))}
          </div>
        </div>

        {step === 0 && (
          <div className="flex flex-1 flex-col animate-fade-up md:flex-none">
            <div className="relative mx-auto mb-10 mt-4 grid h-56 w-56 place-items-center">
              <div className="absolute inset-0 rounded-full border border-lime/20" />
              <div className="absolute inset-6 rounded-full border border-dashed border-lime/25" />
              <AppIcon size={112} />
              <span className="absolute left-2 top-10 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-lime">Gym</span>
              <span className="absolute bottom-10 right-0 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-cyan">Cardio</span>
              <span className="absolute -right-2 top-4 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-zinc-200">Padel</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Track every rep, run and rally.</h1>
            <p className="mt-3 text-muted">
              TRAAX logs gym sets, cardio routes and sports matches in one session, then turns them into recovery maps, PRs and progress you can share with your mutuals.
            </p>
            <div className="mt-auto pt-10 md:mt-10">
              <button className="btn-primary h-12 w-full text-base" onClick={() => setStep(1)}>
                Get Started <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-1 flex-col animate-fade-up md:flex-none">
            <h1 className="text-2xl font-bold tracking-tight">What is your training goal?</h1>
            <p className="mt-2 text-sm text-muted">This shapes your Smart Routine Builder and dashboard targets.</p>
            <div className="mt-6 grid gap-2.5">
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGoal(g.id)}
                  className={cx('focus-ring flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors', goal === g.id ? 'border-lime bg-lime/10' : 'border-line bg-surface hover:border-zinc-600')}
                >
                  <span className={cx('grid h-10 w-10 place-items-center rounded-xl', goal === g.id ? 'bg-lime text-obsidian' : 'bg-raised text-zinc-300')}>
                    <g.icon size={20} />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{g.id}</span>
                    <span className="block text-xs text-muted">{g.text}</span>
                  </span>
                  {goal === g.id && <Check size={18} className="text-lime" />}
                </button>
              ))}
            </div>
            <div className="mt-6">
              <div className="label">Experience level</div>
              <div className="grid grid-cols-3 gap-2">
                {LEVELS.map((l) => (
                  <button key={l} className={cx('chip justify-center py-2.5', level === l && 'chip-on')} onClick={() => setLevel(l)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-auto grid grid-cols-[auto_1fr] gap-2 pt-8 md:mt-8">
              <button className="btn-ghost h-12" onClick={() => setStep(0)}>
                Back
              </button>
              <button className="btn-primary h-12 text-base" onClick={() => setStep(2)}>
                Continue <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-1 flex-col animate-fade-up md:flex-none">
            <h1 className="text-2xl font-bold tracking-tight">Choose a profile</h1>
            <p className="mt-2 text-sm text-muted">Both profiles open with 3 months of ready-to-explore demo data. Everything you log stays on this device.</p>
            <div className="mt-6 grid gap-3">
              <button onClick={() => boot.login('member', goal, level)} className="focus-ring group flex items-center gap-4 rounded-2xl border border-lime/60 bg-lime/[0.07] p-4 text-left transition-colors hover:bg-lime/[0.12]">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-lime text-lg font-black text-obsidian">GM</span>
                <span className="flex-1">
                  <span className="block font-semibold">gungmahesa</span>
                  <span className="block text-xs text-muted">Member profile · {goal} · {level}</span>
                </span>
                <ArrowRight size={18} className="text-lime transition-transform group-hover:translate-x-0.5" />
              </button>
              <button onClick={() => boot.login('guest', goal, level)} className="focus-ring group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-zinc-600">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-raised text-zinc-300">
                  <UserRound size={22} />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">Guest mode</span>
                  <span className="block text-xs text-muted">Try TRAAX with demo data, no account needed</span>
                </span>
                <ArrowRight size={18} className="text-zinc-400 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
            <button className="btn-ghost mt-auto h-12 md:mt-8" onClick={() => setStep(1)}>
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
