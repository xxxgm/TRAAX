'use client';

import { Bell, Bike, Camera, Droplets, Footprints, HeartPulse, KeyRound, Link2, Loader2, LogOut, Mail, Pencil, Plus, RotateCcw, Ruler, Scale, Trash2, UserX, Volume2, Watch } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, errorText } from '@/lib/api';
import { playRestAlert, unlockAudio } from '@/lib/audio';
import { useNow, useStore } from '@/lib/store';
import type { FoodLog, Gear, SoundType, UserProfile } from '@/lib/types';
import { addDays, cx, dayKey, fmtClock, fmtDate, fmtNum, startOfDay, uid, weeklyStreaks } from '@/lib/utils';
import { BarChart, LineChart, Ring } from '../charts';
import { REST_PRESETS, useRest } from '../RestTimer';
import { CountUp, Reveal, SplitText } from '../motion';
import { BadgeHalo, BadgesSheet, computeBadges, DevCheck, useBadgeSheet } from '../Badges';
import { Avatar, avatarUrl, CardHead, Modal, NumberStepper, Progress, Segmented, Toggle, useToast } from '../ui';

const TABS = ['body', 'nutrition', 'gear', 'settings'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { body: 'Body & Progress', nutrition: 'Nutrition', gear: 'Gear & Devices', settings: 'Settings' };

export function ProfileView() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('body');
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.slice(1) as Tab;
      if (TABS.includes(h)) setTab(h);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const u = state.user;
  const streak = weeklyStreaks(state.workouts, new Date());
  const prs = state.workouts.reduce((a, w) => a + w.prs.length, 0);
  const badges = useMemo(() => computeBadges(state.workouts), [state.workouts]);
  const sheet = useBadgeSheet();
  const photo = useProfilePhoto();

  return (
    <div className="grid gap-5">
      <Reveal className="tile tile-teal p-5 md:p-7">
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end">
          <div className="flex flex-col items-center gap-3 text-center md:flex-row md:gap-5 md:text-left">
            <BadgeHalo
              name={u.name}
              src={avatarUrl(u.id, u.avatarV)}
              badges={badges}
              dev={u.dev}
              size={104}
              onPhoto={() => photo.setOpen(true)}
              onPick={photo.pick}
              onBadge={(b) => sheet.show(b.id)}
            />
            <div className="min-w-0">
              <div className="eyebrow">@{u.handle}</div>
              <h1 className="display-i flex items-center justify-center gap-2 text-[34px] md:justify-start md:text-[44px]">
                <span>
                  <SplitText text={u.name} />
                </span>
                {u.dev && <DevCheck size={26} className="shrink-0" />}
              </h1>
              {u.dev && (
                <button onClick={() => sheet.show()} className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-lime/40 bg-lime/10 px-2.5 py-1 text-[11px] font-semibold text-lime">
                  <DevCheck size={13} label={false} /> TRAAX Developer
                </button>
              )}
              <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-xs md:justify-start">
                <span className="rounded-full bg-lime/15 px-2 py-0.5 font-semibold text-lime">{u.goal}</span>
                <span className="rounded-full bg-raised px-2 py-0.5 text-zinc-300">{u.level}</span>
                {u.gym && <span className="rounded-full bg-raised px-2 py-0.5 text-zinc-300">{u.gym}</span>}
                <span className="rounded-full bg-raised px-2 py-0.5 text-muted">Since {new Date(u.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span>
              </div>
            </div>
          </div>
          <div className="grid flex-1 grid-cols-4 gap-2 text-center md:ml-auto md:max-w-md">
            {(
              [
                [state.workouts.length, 'Workouts', ''],
                [streak.current, 'Week Streak', ''],
                [Math.floor(state.xp / 1000) + 1, 'Level', 'L'],
                [prs, 'PRs', ''],
              ] as const
            ).map(([v, l, pre]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-black/20 py-3 backdrop-blur">
                <CountUp value={v} format={(n) => `${pre}${Math.round(n)}`} className="num block text-3xl" />
                <div className="text-[11px] text-muted">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </Reveal>

      <BadgesSheet open={sheet.open} onClose={sheet.close} badges={badges} dev={u.dev} focus={sheet.focus} />
      {photo.ui}

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t}
            className={cx('chip', tab === t && 'chip-on')}
            onClick={() => {
              setTab(t);
              history.replaceState(null, '', `#${t}`);
            }}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {tab === 'body' && <BodyTab />}
      {tab === 'nutrition' && <NutritionTab />}
      {tab === 'gear' && <GearTab />}
      {tab === 'settings' && <SettingsTab />}
    </div>
  );
}

// ---------------- Body ----------------
async function downscale(file: File, max = 520): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function BodyTab() {
  const { state, update, setPhoto } = useStore();
  const toast = useToast();
  const last = state.body[state.body.length - 1];
  const first = state.body[0];
  const [form, setForm] = useState({ weight: last?.weight ?? 75, chest: last?.chest ?? 100, waist: last?.waist ?? 85, arm: last?.arm ?? 35 });
  const [split, setSplit] = useState(50);
  const [metric, setMetric] = useState<'weight' | 'chest' | 'waist' | 'arm'>('weight');

  const upload = async (which: 'before' | 'after', f: File | undefined) => {
    if (!f) return;
    try {
      const data = await downscale(f);
      await setPhoto(which, data);
      toast(`${which === 'before' ? 'Before' : 'After'} photo saved to your account`);
    } catch (e) {
      toast(e instanceof ApiError ? errorText(e) : 'Could not read that image', 'red');
    }
  };

  const labels = { weight: 'Weight (kg)', chest: 'Chest (cm)', waist: 'Waist (cm)', arm: 'Arm (cm)' };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section id="body" className="card p-5">
        <CardHead
          title="Body Progress"
          sub={`${labels[metric]} · last ${state.body.length} check-ins`}
          action={
            <Segmented
              options={[
                { value: 'weight', label: 'Weight' },
                { value: 'chest', label: 'Chest' },
                { value: 'waist', label: 'Waist' },
                { value: 'arm', label: 'Arm' },
              ]}
              value={metric}
              onChange={setMetric}
              accent="cyan"
            />
          }
        />
        <LineChart series={[{ values: state.body.map((b) => b[metric]), color: '#5ED6B4', fill: true, label: metric }]} labels={state.body.map((b) => fmtDate(b.date))} yFormat={(v) => v.toFixed(1)} />
        <div className="tnum mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['weight', 'chest', 'waist', 'arm'] as const).map((k) => {
            const d = last && first ? last[k] - first[k] : 0;
            return (
              <div key={k} className="rounded-2xl border border-line bg-raised p-3">
                <div className="text-[11px] uppercase tracking-wide text-muted">{labels[k]}</div>
                <div className="text-xl font-bold">{last?.[k].toFixed(1)}</div>
                <div className={cx('text-xs', (k === 'waist' || k === 'weight' ? d <= 0 : d >= 0) ? 'text-lime' : 'text-amber')}>
                  {d > 0 ? '+' : ''}
                  {d.toFixed(1)} since {first ? fmtDate(first.date) : '-'}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5">
          <div className="eyebrow mb-2">Check-In History</div>
          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="tnum w-full text-sm">
              <thead className="bg-raised text-[11px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Date</th>
                  <th className="px-3 py-2 text-right font-medium">Weight</th>
                  <th className="px-3 py-2 text-right font-medium">Chest</th>
                  <th className="px-3 py-2 text-right font-medium">Waist</th>
                  <th className="px-3 py-2 text-right font-medium">Arm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...state.body]
                  .reverse()
                  .slice(0, 6)
                  .map((b) => (
                    <tr key={b.date}>
                      <td className="px-3 py-2 text-muted">{fmtDate(b.date, true)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{b.weight.toFixed(1)} kg</td>
                      <td className="px-3 py-2 text-right">{b.chest.toFixed(1)}</td>
                      <td className="px-3 py-2 text-right">{b.waist.toFixed(1)}</td>
                      <td className="px-3 py-2 text-right">{b.arm.toFixed(1)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <div className="grid content-start gap-5">
        <section className="card p-5">
          <CardHead title={<span className="flex items-center gap-2"><Ruler size={16} className="text-lime" /> Log Measurements</span>} sub="Weight & muscle circumference" />
          <div className="grid grid-cols-2 gap-3 text-xs text-muted">
            {(['weight', 'chest', 'waist', 'arm'] as const).map((k) => (
              <label key={k}>
                {labels[k]}
                <NumberStepper value={form[k]} step={k === 'weight' ? 0.1 : 0.5} max={400} onChange={(v) => setForm((f) => ({ ...f, [k]: v }))} />
              </label>
            ))}
          </div>
          <button
            className="btn-primary mt-4 w-full"
            onClick={() => {
              const k = dayKey(new Date());
              update((d) => {
                d.body = d.body.filter((b) => b.date !== k);
                d.body.push({ date: k, ...form });
                d.body.sort((a, b) => a.date.localeCompare(b.date));
              });
              toast('Measurements saved');
            }}
          >
            <Scale size={16} /> Save today’s check-in
          </button>
        </section>
        <section className="card p-5">
          <CardHead title={<span className="flex items-center gap-2"><Camera size={16} className="text-cyan" /> Before & After</span>} sub="Private to you, saved to your account" />
          {state.photos.before && state.photos.after ? (
            <div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={state.photos.after} alt="After" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 overflow-hidden" style={{ width: `${split}%` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={state.photos.before} alt="Before" className="h-full max-w-none object-cover" style={{ width: `${10000 / Math.max(1, split)}%` }} />
                </div>
                <div className="absolute inset-y-0 w-0.5 bg-lime" style={{ left: `${split}%` }} />
                <span className="absolute left-2 top-2 rounded bg-obsidian/70 px-2 text-xs">Before</span>
                <span className="absolute right-2 top-2 rounded bg-obsidian/70 px-2 text-xs">After</span>
              </div>
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} className="mt-3 w-full" aria-label="Compare before and after" />
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(['before', 'after'] as const).map((w) => (
              <div key={w}>
                <label className="relative grid aspect-[4/5] cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-line bg-raised text-center text-xs text-muted hover:border-lime/50">
                  {state.photos[w] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={state.photos[w]} alt={w} className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <span>
                      <Camera className="mx-auto mb-1" size={20} />
                      Add {w} photo
                    </span>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(w, e.target.files?.[0])} />
                </label>
                {state.photos[w] && (
                  <button className="mt-1 w-full text-xs text-muted hover:text-alert" onClick={() => void setPhoto(w, null).catch((e) => toast(errorText(e), 'red'))}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

// ---------------- Nutrition ----------------
const MEALS: FoodLog['meal'][] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

function NutritionTab() {
  const { state, update } = useStore();
  const toast = useToast();
  const today = dayKey(new Date());
  const logs = state.foodLogs.filter((f) => dayKey(f.at) === today);
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => logs.reduce((a, f) => a + f[k], 0);
  const t = state.targets;
  const water = state.water[today] ?? 0;
  const [adding, setAdding] = useState(false);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [f, setF] = useState({ name: '', kcal: 300, protein: 20, carbs: 30, fat: 10, meal: 'Snack' as FoodLog['meal'] });
  const burn = state.workouts.filter((w) => dayKey(w.date) === today).reduce((a, w) => a + w.calories, 0);
  const history = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(startOfDay(new Date()), i - 6);
    const k = dayKey(d);
    const kcal = state.foodLogs.filter((x) => dayKey(x.at) === k).reduce((a, x) => a + x.kcal, 0);
    return { label: d.toLocaleDateString('en-GB', { weekday: 'short' }), value: kcal, color: kcal > t.kcal * 1.1 ? '#F59E0B' : '#A3E635' };
  });

  return (
    <div id="nutrition" className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="card p-5">
        <CardHead title="Today’s Nutrition" sub={`${fmtNum(Math.max(0, t.kcal - sum('kcal')))} kcal remaining · ${fmtNum(burn)} kcal burned in workouts`} action={<button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setTargetsOpen(true)}>Edit targets</button>} />
        <div className="mb-4">
          <div className="tnum mb-1 flex justify-between text-sm">
            <span className="font-semibold">Calories</span>
            <span className="text-muted">
              {fmtNum(sum('kcal'))} / {fmtNum(t.kcal)} kcal
            </span>
          </div>
          <Progress value={(sum('kcal') / t.kcal) * 100} color="#5ED6B4" height={10} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { l: 'Protein', v: sum('protein'), max: t.protein, c: '#A3E635' },
            { l: 'Carbs', v: sum('carbs'), max: t.carbs, c: '#5ED6B4' },
            { l: 'Fats', v: sum('fat'), max: t.fat, c: '#F59E0B' },
          ].map((m) => (
            <div key={m.l} className="flex flex-col items-center rounded-2xl border border-line bg-raised p-3">
              <Ring value={m.v} max={m.max} size={92} stroke={9} color={m.c}>
                <div>
                  <div className="tnum text-lg font-bold">{m.v}g</div>
                  <div className="tnum text-[10px] text-muted">/{m.max}g</div>
                </div>
              </Ring>
              <div className="mt-1 text-sm font-semibold">{m.l}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { l: 'Fiber', v: Math.round(logs.reduce((x, f) => x + (f.fiber ?? 0), 0)), u: 'g', max: 28 },
            { l: 'Sugar', v: Math.round(logs.reduce((x, f) => x + (f.sugar ?? 0), 0)), u: 'g', max: 50 },
            { l: 'Sodium', v: Math.round(logs.reduce((x, f) => x + (f.sodium ?? 0), 0)), u: 'mg', max: 2300 },
          ].map((m) => (
            <div key={m.l} className="rounded-2xl border border-line bg-raised px-3 py-2.5">
              <div className="text-[11px] text-muted">{m.l}</div>
              <div className="num text-[22px] leading-tight">
                {fmtNum(m.v)}
                <span className="ml-1 text-[11px] text-muted">{m.u}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/5">
                <div className={cx('h-full rounded-full', m.l !== 'Fiber' && m.v > m.max ? 'bg-amber' : 'bg-celadon')} style={{ width: `${Math.min(100, (m.v / m.max) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-dim">Fiber, sugar and sodium come from Bali Eats estimates. Foods you add by hand count toward macros only.</p>
        <div className="mt-5 grid gap-3">
          {MEALS.map((meal) => {
            const items = logs.filter((l) => l.meal === meal);
            return (
              <div key={meal}>
                <div className="tnum mb-1 flex justify-between text-xs font-semibold uppercase tracking-wide text-muted">
                  <span>{meal}</span>
                  <span>{items.reduce((a, b) => a + b.kcal, 0)} kcal</span>
                </div>
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">Nothing logged</div>
                ) : (
                  <ul className="grid gap-1">
                    {items.map((it) => (
                      <li key={it.id} className="flex items-center gap-3 rounded-xl bg-raised px-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{it.name}</span>
                          <span className="tnum block text-[11px] text-muted">
                            P {it.protein}g · C {it.carbs}g · F {it.fat}g
                          </span>
                        </span>
                        <span className="tnum text-sm font-semibold">{it.kcal}</span>
                        <button className="text-zinc-500 hover:text-alert" onClick={() => update((d) => void (d.foodLogs = d.foodLogs.filter((x) => x.id !== it.id)))} aria-label={`Delete ${it.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Add Food
          </button>
          <Link href="/eats" className="btn-ghost">
            Bali Eats menus
          </Link>
        </div>
      </section>
      <div className="grid content-start gap-5">
        <section className="card p-5">
          <CardHead title={<span className="flex items-center gap-2"><Droplets size={16} className="text-cyan" /> Hydration Station</span>} sub={`${water}/8 glasses · ${(water * 0.25).toFixed(2)} L`} />
          <div className="flex items-center gap-5">
            <Ring value={water} max={8} size={120} stroke={10} color="#5ED6B4">
              <div>
                <div className="tnum text-2xl font-bold">{(water * 0.25).toFixed(2)}L</div>
                <div className="text-[10px] text-muted">of 2.0 L</div>
              </div>
            </Ring>
            <div className="grid flex-1 grid-cols-4 gap-1.5">
              {Array.from({ length: 8 }, (_, i) => (
                <button key={i} onClick={() => update((d) => (d.water[today] = water === i + 1 ? i : i + 1))} className={cx('relative h-12 overflow-hidden rounded-b-lg rounded-t-sm border-2', i < water ? 'border-cyan' : 'border-zinc-700')} aria-label={`Glass ${i + 1}`}>
                  <span className="absolute inset-x-0 bottom-0 bg-cyan/80 transition-all" style={{ height: i < water ? '78%' : '0%' }} />
                </button>
              ))}
            </div>
          </div>
          <button className="btn-cyan mt-4 w-full" onClick={() => update((d) => (d.water[today] = Math.min(12, water + 2)))}>
            Quick Log: 500 ml
          </button>
        </section>
        <section className="card p-5">
          <CardHead title="Macro Goals & History" sub="Calories, last 7 days" />
          <BarChart data={history} refLine={{ value: t.kcal, label: 'Target', color: '#5ED6B4' }} yFormat={(v) => fmtNum(v)} height={170} />
          <div className="tnum mt-3 text-xs text-muted">Protein intake today {Math.round((sum('protein') / t.protein) * 100)}% of goal</div>
          <Progress className="mt-1" value={(sum('protein') / t.protein) * 100} />
        </section>
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add Food"
        size="sm"
        footer={
          <button
            className="btn-primary w-full"
            disabled={!f.name.trim()}
            onClick={() => {
              update((d) => d.foodLogs.push({ id: uid('fl'), name: f.name.trim(), kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, meal: f.meal, at: new Date().toISOString() }));
              toast(`${f.name} logged`);
              setF({ ...f, name: '' });
              setAdding(false);
            }}
          >
            Log Food
          </button>
        }
      >
        <div className="grid gap-3 p-5">
          <input className="input" placeholder="Food name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Segmented className="w-full" options={MEALS} value={f.meal} onChange={(meal) => setF({ ...f, meal })} />
          <div className="grid grid-cols-4 gap-2 text-xs text-muted">
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <label key={k} className="capitalize">
                {k}
                <NumberStepper value={f[k]} max={3000} step={k === 'kcal' ? 10 : 1} onChange={(v) => setF({ ...f, [k]: Math.round(v) })} />
              </label>
            ))}
          </div>
        </div>
      </Modal>
      <Modal open={targetsOpen} onClose={() => setTargetsOpen(false)} title="Daily Targets" size="sm" footer={<button className="btn-primary w-full" onClick={() => setTargetsOpen(false)}>Done</button>}>
        <div className="grid grid-cols-2 gap-3 p-5 text-xs text-muted">
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <label key={k} className="capitalize">
              {k}
              <NumberStepper value={t[k]} max={6000} step={k === 'kcal' ? 50 : 5} onChange={(v) => update((d) => (d.targets[k] = Math.max(1, Math.round(v))))} />
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// ---------------- Gear & devices ----------------
function GearTab() {
  const { state, update } = useStore();
  const toast = useToast();
  const now = useNow(1000);
  const rest = useRest();
  const [adding, setAdding] = useState(false);
  const [g, setG] = useState<Omit<Gear, 'id'>>({ name: '', kind: 'shoes', usage: 0, limit: 700, unit: 'km' });
  const integ = state.settings.integrations;
  const last = useMemo(() => [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))[0], [state.workouts]);
  const services: { k: keyof typeof integ; name: string; color: string }[] = [
    { k: 'appleHealth', name: 'Apple Health', color: '#EF4444' },
    { k: 'garmin', name: 'Garmin Connect', color: '#5ED6B4' },
    { k: 'strava', name: 'Strava', color: '#f97316' },
  ];
  const icon = (k: Gear['kind']) => (k === 'shoes' ? <Footprints size={18} /> : k === 'bike' ? <Bike size={18} /> : k === 'racket' ? <HeartPulse size={18} /> : <Link2 size={18} />);
  const a = state.active;

  return (
    <div id="gear" className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-5">
        <section className="card p-5">
          <CardHead title="Connected Services" sub="Device sync preview, your choices save to your account" />
          <ul className="grid gap-2">
            {services.map((s) => (
              <li key={s.k} className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl text-sm font-black" style={{ background: `${s.color}22`, color: s.color }}>
                  {s.name[0]}
                </span>
                <div className="flex-1">
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-xs text-muted">{integ[s.k] ? 'Connected · syncing workouts & heart rate' : 'Not connected'}</div>
                </div>
                <Toggle
                  checked={integ[s.k]}
                  onChange={(v) => {
                    update((d) => (d.settings.integrations[s.k] = v));
                    toast(`${s.name} ${v ? 'connected' : 'disconnected'}`, v ? 'lime' : 'red');
                  }}
                  label={s.name}
                />
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <CardHead title="My Gear" sub="Track mileage and hours, replace on time" action={<button className="btn-outline px-3 py-1.5 text-xs" onClick={() => setAdding(true)}><Plus size={14} /> Add</button>} />
          <ul className="grid gap-2">
            {state.gear.map((x) => {
              const p = (x.usage / x.limit) * 100;
              return (
                <li key={x.id} className="rounded-2xl border border-line bg-raised p-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface text-lime">{icon(x.kind)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{x.name}</div>
                      <div className="tnum text-xs text-muted">
                        {fmtNum(x.usage, 1)} / {fmtNum(x.limit)} {x.unit}
                      </div>
                    </div>
                    <button className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => update((d) => { const y = d.gear.find((z) => z.id === x.id); if (y) y.usage = Math.round((y.usage + (x.unit === 'km' ? 5 : 1)) * 10) / 10; })}>
                      +{x.unit === 'km' ? '5 km' : '1 h'}
                    </button>
                    <button className="text-zinc-500 hover:text-alert" onClick={() => update((d) => void (d.gear = d.gear.filter((z) => z.id !== x.id)))} aria-label={`Delete ${x.name}`}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <Progress className="mt-2" value={p} color={p > 85 ? '#EF4444' : p > 65 ? '#F59E0B' : '#A3E635'} />
                  {p > 85 && <div className="mt-1 text-xs text-alert">Time to replace soon</div>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="grid content-start gap-5">
        <section className="card p-5">
          <CardHead title={<span className="flex items-center gap-2"><Watch size={16} className="text-lime" /> Smartwatch Companion</span>} sub={a ? 'Mirroring your live session' : 'Shows your next or last session'} />
          <div className="mx-auto w-48">
            <div className="mx-auto h-6 w-24 rounded-t-xl bg-zinc-800" />
            <div className="rounded-[42px] border-[6px] border-zinc-700 bg-black p-4 shadow-2xl">
              <div className="flex aspect-square flex-col items-center justify-center rounded-[30px] text-center">
                {a ? (
                  <>
                    <Ring value={rest.active ? rest.remaining : 1} max={rest.active ? rest.duration : 1} size={86} stroke={7} color={rest.active ? '#5ED6B4' : '#A3E635'}>
                      <span className="tnum text-sm font-bold">{rest.active ? fmtClock(rest.remaining) : fmtClock((now - a.startedAt) / 1000)}</span>
                    </Ring>
                    <div className="mt-2 max-w-full truncate text-xs font-semibold">{a.title}</div>
                    <div className="text-[10px] text-muted">{rest.active ? 'Rest' : 'Elapsed'}</div>
                  </>
                ) : (
                  <>
                    <div className="text-[10px] text-muted">Last workout</div>
                    <div className="mt-1 text-sm font-semibold">{last?.title ?? '-'}</div>
                    <div className="tnum mt-1 text-2xl font-bold text-lime">{last ? `${Math.round(last.durationSec / 60)}m` : '-'}</div>
                    <div className="tnum text-[10px] text-muted">{last ? `${fmtNum(last.calories)} kcal` : ''}</div>
                  </>
                )}
              </div>
            </div>
            <div className="mx-auto h-6 w-24 rounded-b-xl bg-zinc-800" />
          </div>
        </section>
        <section className="card p-5">
          <CardHead title="Lock Screen Live Activity" sub="Preview of the iPhone lock screen widget" />
          <div className="rounded-3xl bg-gradient-to-br from-sky-900 via-slate-900 to-lime-900/60 p-4">
            <div className="glass rounded-2xl p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-lime">TRAAX · Active Workout</span>
                <span className="tnum text-muted">{a ? fmtClock((now - a.startedAt) / 1000) : 'Idle'}</span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <div className="font-semibold">{a?.entries[0] ? a.title : 'No active session'}</div>
                  <div className="tnum text-xs text-muted">{a ? `Rest timer ${rest.active ? fmtClock(rest.remaining) : '--:--'}` : 'Start a workout to see it here'}</div>
                </div>
                <Ring value={a ? a.entries.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0) : 0} max={Math.max(1, a ? a.entries.reduce((x, e) => x + e.sets.length, 0) : 1)} size={44} stroke={5}>
                  <span className="text-[10px]" />
                </Ring>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add Gear"
        size="sm"
        footer={
          <button
            className="btn-primary w-full"
            disabled={!g.name.trim()}
            onClick={() => {
              update((d) => d.gear.push({ ...g, id: uid('g'), name: g.name.trim() }));
              setAdding(false);
              setG({ name: '', kind: 'shoes', usage: 0, limit: 700, unit: 'km' });
            }}
          >
            Save Gear
          </button>
        }
      >
        <div className="grid gap-3 p-5">
          <input className="input" placeholder="e.g. Trail shoes" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
          <Segmented
            className="w-full"
            options={['shoes', 'racket', 'bike', 'other'] as const}
            value={g.kind}
            onChange={(kind) => setG({ ...g, kind, unit: kind === 'racket' ? 'h' : 'km', limit: kind === 'racket' ? 300 : kind === 'bike' ? 5000 : 700 })}
          />
          <div className="grid grid-cols-2 gap-3 text-xs text-muted">
            <label>
              Current ({g.unit})
              <NumberStepper value={g.usage} max={100000} onChange={(v) => setG({ ...g, usage: v })} />
            </label>
            <label>
              Replace at ({g.unit})
              <NumberStepper value={g.limit} max={100000} onChange={(v) => setG({ ...g, limit: Math.max(1, v) })} />
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ---------------- Settings ----------------
function SettingsTab() {
  const { state, update, clearTrainingData, logout, setUser, sync } = useStore();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [modal, setModal] = useState<null | 'profile' | 'password' | 'delete'>(null);
  const s = state.settings;
  const size = useMemo(() => {
    try {
      return (JSON.stringify(state).length / 1024).toFixed(0);
    } catch {
      return '?';
    }
  }, [state]);
  const patchProfile = async (body: Partial<Pick<UserProfile, 'name' | 'goal' | 'level' | 'gym'>>) => {
    try {
      const r = await api<{ user: UserProfile }>('PATCH', '/api/profile', body);
      setUser(r.user);
      return true;
    } catch (e) {
      toast(errorText(e), 'red');
      return false;
    }
  };
  return (
    <div id="settings" className="grid gap-5 lg:grid-cols-2">
      <section className="card p-5">
        <CardHead title="Rest Timer" sub="Default interval and behaviour" />
        <div className="flex flex-wrap gap-1.5">
          {REST_PRESETS.map((p) => (
            <button key={p.sec} className={cx('chip tnum', s.restDefault === p.sec && 'chip-on')} onClick={() => update((d) => (d.settings.restDefault = p.sec))}>
              {p.label}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-muted">
          Custom <span className="tnum text-zinc-200">{fmtClock(s.restDefault)}</span>
          <input type="range" min={15} max={300} step={5} value={s.restDefault} onChange={(e) => update((d) => (d.settings.restDefault = +e.target.value))} className="mt-1 w-full" />
        </label>
        <div className="mt-4 grid gap-3">
          <Row label="Auto-start rest when a set is checked" control={<Toggle checked={s.autoStart} onChange={(v) => update((d) => (d.settings.autoStart = v))} label="Auto start" />} />
          <Row label="Notifications" icon={<Bell size={16} />} control={<Toggle checked={s.notifications} onChange={(v) => update((d) => (d.settings.notifications = v))} label="Notifications" />} />
        </div>
      </section>
      <section className="card p-5">
        <CardHead title="Timer Sound" sub="Plays when your rest ends" />
        <Row label="Sound enabled" icon={<Volume2 size={16} />} control={<Toggle checked={s.sound} onChange={(v) => update((d) => (d.settings.sound = v))} label="Sound" />} />
        <div className="mt-3 grid gap-1.5">
          {(['beep', 'chime', 'whistle'] as SoundType[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                update((d) => (d.settings.soundType = t));
                unlockAudio();
                playRestAlert(t, s.volume);
              }}
              className={cx('flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm capitalize', s.soundType === t ? 'border-lime/60 bg-lime/10 text-lime' : 'border-line bg-raised')}
            >
              {t === 'beep' ? '3× Beep, classic' : t === 'chime' ? '3× Chime' : '3× Whistle'}
              {s.soundType === t && <span className="text-xs">Selected</span>}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-muted">
          Volume <span className="tnum text-zinc-200">{Math.round(s.volume * 100)}%</span>
          <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => update((d) => (d.settings.volume = +e.target.value))} className="mt-1 w-full" />
        </label>
        <button
          className="btn-ghost mt-3 w-full"
          onClick={() => {
            unlockAudio();
            playRestAlert(s.soundType, s.volume);
          }}
        >
          <Volume2 size={16} /> Test sound
        </button>
      </section>
      <section className="card p-5">
        <CardHead title="Training Profile" sub="Used by the Smart Routine Builder" />
        <div className="grid gap-3">
          <div>
            <span className="label">Goal</span>
            <div className="flex flex-wrap gap-1.5">
              {['Muscle Gain', 'Strength', 'Endurance', 'Fat Loss & Fitness'].map((g) => (
                <button key={g} className={cx('chip', state.user.goal === g && 'chip-on')} onClick={() => void patchProfile({ goal: g })}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Level</span>
            <Segmented className="w-full" options={['Beginner', 'Intermediate', 'Advanced'] as const} value={(state.user.level ?? 'Intermediate') as 'Beginner' | 'Intermediate' | 'Advanced'} onChange={(l) => void patchProfile({ level: l })} />
          </div>
        </div>
      </section>
      <section className="card p-5">
        <CardHead title="Account" sub={sync === 'offline' ? 'Offline, changes will sync when you reconnect' : `Synced to the cloud · about ${size} KB`} />
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-line bg-raised px-3 py-2.5 text-sm">
          <Mail size={16} className="text-muted" />
          <span className="min-w-0 flex-1 truncate">{state.user.email}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn-ghost w-full" onClick={() => setModal('profile')}>
            <Pencil size={16} /> Edit profile
          </button>
          <button className="btn-ghost w-full" onClick={() => setModal('password')}>
            <KeyRound size={16} /> Change password
          </button>
          <button className="btn-ghost w-full" onClick={() => void logout()}>
            <LogOut size={16} /> Sign out
          </button>
          <button className="btn-ghost w-full text-alert" onClick={() => setConfirm(true)}>
            <RotateCcw size={16} /> Clear training data
          </button>
          <button className="btn-danger w-full sm:col-span-2" onClick={() => setModal('delete')}>
            <UserX size={16} /> Delete account
          </button>
        </div>
      </section>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Clear Your Training Data?"
        subtitle="Workouts, routines, food logs, body stats and gear are removed. Your account, settings, mutuals and posts stay."
        size="sm"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                clearTrainingData();
                setConfirm(false);
                toast('Training data cleared, fresh start');
              }}
            >
              Clear
            </button>
          </div>
        }
      >
        <div className="p-5 text-sm text-muted">This cannot be undone.</div>
      </Modal>
      <EditProfileModal open={modal === 'profile'} onClose={() => setModal(null)} onSave={patchProfile} />
      <PasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
      <DeleteAccountModal open={modal === 'delete'} onClose={() => setModal(null)} />
    </div>
  );
}

function EditProfileModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (b: { name: string; gym: string }) => Promise<boolean> }) {
  const { state } = useStore();
  const toast = useToast();
  const [name, setName] = useState(state.user.name);
  const [gym, setGym] = useState(state.user.gym ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(state.user.name);
      setGym(state.user.gym ?? '');
    }
  }, [open, state.user]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Profile"
      size="sm"
      footer={
        <button
          className="btn-primary w-full"
          disabled={busy || name.trim().length < 2}
          onClick={async () => {
            setBusy(true);
            const ok = await onSave({ name: name.trim(), gym: gym.trim() });
            setBusy(false);
            if (ok) {
              toast('Profile updated');
              onClose();
            }
          }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : null} Save
        </button>
      }
    >
      <div className="grid gap-3 p-5">
        <div>
          <label className="label" htmlFor="pf-name">
            Name
          </label>
          <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="pf-gym">
            Home gym or court
          </label>
          <input id="pf-gym" className="input" value={gym} onChange={(e) => setGym(e.target.value)} maxLength={80} placeholder="Optional" />
        </div>
        <p className="text-xs text-muted">Your username @{state.user.handle} cannot be changed.</p>
      </div>
    </Modal>
  );
}

function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setCurrent('');
      setNext('');
      setErr('');
    }
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change Password"
      size="sm"
      footer={
        <button
          className="btn-primary w-full"
          disabled={busy || !current || next.length < 8}
          onClick={async () => {
            setBusy(true);
            setErr('');
            try {
              await api('POST', '/api/auth/password', { current, next });
              toast('Password changed');
              onClose();
            } catch (e) {
              setErr(errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : null} Update password
        </button>
      }
    >
      <div className="grid gap-3 p-5">
        <div>
          <label className="label" htmlFor="pw-cur">
            Current password
          </label>
          <input id="pw-cur" type="password" autoComplete="current-password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pw-new">
            New password
          </label>
          <input id="pw-new" type="password" autoComplete="new-password" className="input" value={next} onChange={(e) => setNext(e.target.value)} />
          <p className="mt-1 text-xs text-muted">At least 8 characters with a letter and a number.</p>
        </div>
        {err && <p className="rounded-xl bg-alert/10 px-3 py-2 text-sm text-alert">{err}</p>}
      </div>
    </Modal>
  );
}

function DeleteAccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { logout } = useStore();
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setPassword('');
      setErr('');
    }
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete Your Account?"
      subtitle="Everything is removed for good, your workouts, posts, clubs you created and mutual connections."
      size="sm"
      footer={
        <button
          className="btn-danger w-full"
          disabled={busy || !password}
          onClick={async () => {
            setBusy(true);
            setErr('');
            try {
              await api('DELETE', '/api/account', { password });
              onClose();
              await logout();
            } catch (e) {
              setErr(errorText(e));
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete forever
        </button>
      }
    >
      <div className="grid gap-3 p-5">
        <label className="label" htmlFor="del-pw">
          Type your password to confirm
        </label>
        <input id="del-pw" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="rounded-xl bg-alert/10 px-3 py-2 text-sm text-alert">{err}</p>}
      </div>
    </Modal>
  );
}

function Row({ label, control, icon }: { label: string; control: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised px-3 py-2.5">
      <span className="flex items-center gap-2 text-sm">
        {icon && <span className="text-muted">{icon}</span>}
        {label}
      </span>
      {control}
    </div>
  );
}

// ---------------------------------------------------------------- profile photo
/** Square crop, 512 px JPEG, small enough to load fast in every list. */
function squareJpeg(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 512, 512);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image. Try a JPEG or PNG.'));
    };
    img.src = url;
  });
}

function useProfilePhoto() {
  const { state, setUser } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const u = state.user;
  const src = avatarUrl(u.id, u.avatarV);

  const pick = () => input.current?.click();
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await squareJpeg(file);
      const r = await api<{ avatarV: number }>('PUT', '/api/avatar', { dataUrl });
      setUser({ ...u, avatarV: r.avatarV });
      toast('Profile photo updated', 'lime');
      setOpen(false);
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api('DELETE', '/api/avatar');
      setUser({ ...u, avatarV: 0 });
      toast('Profile photo removed', 'lime');
      setOpen(false);
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };

  const ui = (
    <>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} aria-hidden tabIndex={-1} />
      <Modal open={open} onClose={() => setOpen(false)} title="Profile Photo" subtitle="Shown on your posts, comments and live sessions" size="sm">
        <div className="grid justify-items-center gap-5 p-5">
          <div className="relative">
            <Avatar name={u.name} me size={168} src={src} />
            {busy && (
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55">
                <Loader2 className="animate-spin" />
              </span>
            )}
          </div>
          <div className="grid w-full gap-2">
            <button className="btn-primary w-full" disabled={busy} onClick={pick}>
              <Camera size={16} /> {src ? 'Change Photo' : 'Add Photo'}
            </button>
            {src && (
              <button className="btn-ghost w-full text-alert" disabled={busy} onClick={() => void remove()}>
                <Trash2 size={16} /> Remove Photo
              </button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
  return { ui, pick, setOpen };
}
