'use client';

import { ArrowRight, Bike, Check, Dumbbell, Eye, EyeOff, HeartPulse, Loader2, Trophy } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { errorText } from '@/lib/api';
import type { useBoot } from '@/lib/store';
import { cx } from '@/lib/utils';
import { AppIcon, Wordmark } from './Logo';
import { Marquee, PulseLine, SplitText } from './motion';

type Boot = ReturnType<typeof useBoot>;

export function Splash() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-obsidian">
      <div className="flex flex-col items-center gap-5 animate-scale-in">
        <AppIcon size={96} />
        <Wordmark className="text-4xl" />
        <div className="mt-2 h-1 w-28 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full w-1/2 animate-shimmer rounded-full bg-[linear-gradient(90deg,transparent,#A3E635,transparent)] bg-[length:200%_100%]" />
        </div>
      </div>
    </div>
  );
}

const GOALS = [
  { id: 'Muscle Gain', icon: Dumbbell, text: 'Hypertrophy and progressive overload' },
  { id: 'Strength', icon: Trophy, text: 'Heavy compounds and 1RM PRs' },
  { id: 'Endurance', icon: Bike, text: 'Cardio base, pace and VO2 max' },
  { id: 'Fat Loss & Fitness', icon: HeartPulse, text: 'Mixed gym, cardio and sports' },
];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

function slugHandle(name: string) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 16);
}

function ArtPanel() {
  return (
    <div className="relative hidden overflow-hidden border-r border-line bg-[#0c0d0a] lg:flex lg:flex-col">
      <div className="absolute -left-32 top-1/3 h-[520px] w-[520px] rounded-full bg-lime/15 blur-[120px]" />
      <div className="absolute -bottom-40 right-0 h-[420px] w-[420px] rounded-full bg-cyan/10 blur-[120px]" />
      <div className="relative flex items-center gap-3 p-10">
        <AppIcon size={44} />
        <Wordmark className="text-2xl" />
      </div>
      <div className="relative mt-auto px-10">
        <div className="display-i text-[clamp(72px,9vw,148px)] leading-[0.82] text-white">
          <SplitText text="Train." />
          <br />
          <span className="text-lime">
            <SplitText text="Track." delay={2} />
          </span>
          <br />
          <SplitText text="Repeat." delay={4} />
        </div>
        <p className="mt-6 max-w-md text-[15px] text-zinc-400">Gym sets, GPS runs, padel matches and golf rounds in one log. Your recovery map, PRs and mutuals update as you train.</p>
        <PulseLine className="mt-8 h-24 w-full" />
      </div>
      <Marquee items={['PUSH', 'PULL', 'LEGS', 'RUN', 'PADEL', 'GOLF', 'RECOVER', 'REPEAT']} className="display-i relative mt-6 border-t border-line py-5 text-2xl text-zinc-600" />
    </div>
  );
}

export function Onboarding({ boot }: { boot: Boot }) {
  const [showSplash, setShowSplash] = useState(true);
  const [mode, setMode] = useState<'intro' | 'goal' | 'register' | 'login'>('intro');
  const [goal, setGoal] = useState('Muscle Gain');
  const [level, setLevel] = useState('Intermediate');

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 700);
    return () => window.clearTimeout(t);
  }, []);

  if (!boot.ready || showSplash) return <Splash />;

  const step = mode === 'intro' ? 0 : mode === 'goal' ? 1 : 2;

  return (
    <div className="grid min-h-dvh bg-obsidian lg:grid-cols-[1.1fr_1fr]">
      <ArtPanel />
      <div className="relative flex min-h-dvh flex-col overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[420px] w-[420px] rounded-full bg-lime/10 blur-[120px] lg:hidden" />
        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 py-8 md:justify-center">
          <div className="mb-8 flex items-center justify-between">
            <Wordmark className="text-2xl lg:invisible" />
            {mode !== 'login' && (
              <div className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={cx('h-1.5 rounded-full transition-all duration-500', i === step ? 'w-7 bg-lime' : 'w-1.5 bg-zinc-700')} />
                ))}
              </div>
            )}
          </div>

          {mode === 'intro' && (
            <div key="intro" className="flex flex-1 flex-col animate-page-in md:flex-none">
              <div className="relative mx-auto mb-10 mt-2 grid h-56 w-56 place-items-center lg:hidden">
                <div className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-lime/30" />
                <div className="absolute inset-7 rounded-full border border-lime/20" />
                <AppIcon size={112} />
              </div>
              <h1 className="display-i text-[52px] leading-[0.88]">
                <SplitText text="Every rep." />
                <br />
                <span className="text-lime">
                  <SplitText text="Every run." delay={2} />
                </span>
                <br />
                <SplitText text="Every rally." delay={4} />
              </h1>
              <p className="mt-4 text-muted">Create a free account to start logging. Your data is saved to your account, so it follows you to every device.</p>
              <div className="mt-auto grid gap-2 pt-10 md:mt-10">
                <button className="btn-primary h-12 w-full text-base" onClick={() => setMode('goal')}>
                  Get Started <ArrowRight size={18} />
                </button>
                <button className="btn-ghost h-12 w-full" onClick={() => setMode('login')}>
                  I already have an account
                </button>
              </div>
            </div>
          )}

          {mode === 'goal' && (
            <div key="goal" className="flex flex-1 flex-col animate-page-in md:flex-none">
              <h1 className="display text-[40px]">What are you training for</h1>
              <p className="mt-2 text-sm text-muted">This shapes your Smart Routine Builder and dashboard targets. You can change it later.</p>
              <div className="mt-6 grid gap-2.5">
                {GOALS.map((g, i) => (
                  <button
                    key={g.id}
                    onClick={() => setGoal(g.id)}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className={cx('focus-ring flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-300 animate-fade-up', goal === g.id ? 'border-lime bg-lime/10' : 'border-line bg-surface hover:border-zinc-600')}
                  >
                    <span className={cx('grid h-10 w-10 place-items-center rounded-xl transition-colors', goal === g.id ? 'bg-lime text-obsidian' : 'bg-raised text-zinc-300')}>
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
                <button className="btn-ghost h-12" onClick={() => setMode('intro')}>
                  Back
                </button>
                <button className="btn-primary h-12 text-base" onClick={() => setMode('register')}>
                  Continue <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && <RegisterForm boot={boot} goal={goal} level={level} onBack={() => setMode('goal')} onLogin={() => setMode('login')} />}
          {mode === 'login' && <LoginForm boot={boot} onRegister={() => setMode('intro')} />}
        </div>
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange, id, autoComplete }: { value: string; onChange: (v: string) => void; id: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} className="input pr-11" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 hover:text-zinc-200" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function RegisterForm({ boot, goal, level, onBack, onLogin }: { boot: Boot; goal: string; level: string; onBack: () => void; onLogin: () => void }) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleTouched, setHandleTouched] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const strong = password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await boot.register({ name: name.trim(), handle: handle.trim(), email: email.trim(), password, goal, level });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form key="register" onSubmit={submit} className="flex flex-1 flex-col animate-page-in md:flex-none" noValidate>
      <h1 className="display text-[40px]">Create your account</h1>
      <p className="mt-2 text-sm text-muted">
        {goal} · {level}
      </p>
      <div className="mt-6 grid gap-3">
        <div>
          <label className="label" htmlFor="r-name">
            Full name
          </label>
          <input
            id="r-name"
            className="input"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!handleTouched) setHandle(slugHandle(e.target.value));
            }}
            autoComplete="name"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="r-handle">
            Username
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim">@</span>
            <input
              id="r-handle"
              className="input pl-8"
              value={handle}
              onChange={(e) => {
                setHandleTouched(true);
                setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''));
              }}
              autoComplete="username"
              maxLength={20}
              required
            />
          </div>
          <p className="mt-1 text-[11px] text-dim">Mutuals find you by this name</p>
        </div>
        <div>
          <label className="label" htmlFor="r-email">
            Email
          </label>
          <input id="r-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="r-pass">
            Password
          </label>
          <PasswordInput id="r-pass" value={password} onChange={setPassword} autoComplete="new-password" />
          <p className={cx('mt-1 flex items-center gap-1 text-[11px]', strong ? 'text-lime' : 'text-dim')}>
            {strong && <Check size={12} />} At least 8 characters with a letter and a number
          </p>
        </div>
      </div>
      {error && <p className="mt-4 rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-alert animate-fade-up">{error}</p>}
      <div className="mt-auto grid gap-2 pt-8 md:mt-6">
        <button type="submit" className="btn-primary h-12 text-base" disabled={busy || !name.trim() || handle.length < 3 || !email.includes('@') || !strong}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : null}
          {busy ? 'Creating account' : 'Create Account'}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost h-11" onClick={onBack}>
            Back
          </button>
          <button type="button" className="btn-ghost h-11" onClick={onLogin}>
            Sign in instead
          </button>
        </div>
      </div>
    </form>
  );
}

function LoginForm({ boot, onRegister }: { boot: Boot; onRegister: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await boot.login(email.trim(), password);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return (
    <form key="login" onSubmit={submit} className="flex flex-1 flex-col animate-page-in md:flex-none" noValidate>
      <h1 className="display text-[44px]">Welcome back</h1>
      <p className="mt-2 text-sm text-muted">Sign in to pick up where you left off.</p>
      <div className="mt-6 grid gap-3">
        <div>
          <label className="label" htmlFor="l-email">
            Email
          </label>
          <input id="l-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="l-pass">
            Password
          </label>
          <PasswordInput id="l-pass" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
      </div>
      {error && <p className="mt-4 rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-alert animate-fade-up">{error}</p>}
      <div className="mt-auto grid gap-2 pt-8 md:mt-6">
        <button type="submit" className="btn-primary h-12 text-base" disabled={busy || !email.includes('@') || !password}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : null}
          {busy ? 'Signing in' : 'Sign In'}
        </button>
        <button type="button" className="btn-ghost h-11" onClick={onRegister}>
          New to TRAAX? Create an account
        </button>
      </div>
    </form>
  );
}
