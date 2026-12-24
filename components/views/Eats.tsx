'use client';

import { BadgeCheck, Check, Loader2, MapPin, Navigation, Plus, Search, Shuffle, Vote, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DAILY_VALUE, mapsDirectionsUrl, mapsSearchUrl, MICRO_ROWS, nutritionFor } from '@/lib/nutrition';
import { api, errorText } from '@/lib/api';
import { AREAS, RESTAURANT_MAP, RESTAURANTS } from '@/lib/restaurants';
import { useStore } from '@/lib/store';
import type { Area, FoodLog, FoodTag, MenuItem, Restaurant } from '@/lib/types';
import { cx, uid } from '@/lib/utils';
import { DishPhoto } from '../DishPhoto';
import { Reveal, SplitText } from '../motion';
import { Avatar, avatarUrl, CardHead, Modal, Pill, Progress, useToast } from '../ui';

const TAGS: FoodTag[] = ['High Protein', 'Clean Eating', 'Balinese', 'Cafe'];
const TAG_COLOR: Record<FoodTag, string> = { 'High Protein': '#A3E635', 'Clean Eating': '#5ED6B4', Balinese: '#F59E0B', Cafe: '#a1a1aa' };

function mealNow(): FoodLog['meal'] {
  const h = new Date().getHours();
  if (h < 10) return 'Breakfast';
  if (h < 15) return 'Lunch';
  if (h < 21) return 'Dinner';
  return 'Snack';
}

function useLogMacro() {
  const { update } = useStore();
  const toast = useToast();
  return (r: Restaurant, m: MenuItem) => {
    const n = nutritionFor(m);
    update((d) =>
      d.foodLogs.push({ id: uid('fl'), name: `${m.name} · ${r.name}`, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: n.fiber, sugar: n.sugar, sodium: n.sodium, at: new Date().toISOString(), meal: mealNow(), source: r.id }),
    );
    toast(`${m.name} logged · ${m.kcal} kcal, ${m.protein} g protein`);
  };
}

/** Adds a place to my open poll, or starts a new one with it. */
function useAddToPoll() {
  const { state, refreshSocial } = useStore();
  const toast = useToast();
  return useCallback(
    async (r: Restaurant) => {
      const mine = state.polls.find((p) => !p.closed && p.owner === 'me');
      try {
        if (mine) {
          if (mine.options.some((o) => o.restaurantId === r.id)) {
            toast(`${r.name} is already in your poll`, 'cyan');
            return;
          }
          await api('POST', `/api/polls/${mine.id}/options`, { restaurantId: r.id });
          toast(`${r.name} added to your squad poll`, 'cyan');
        } else {
          await api('POST', '/api/polls', { restaurantIds: [r.id] });
          toast('New squad poll started, add more places or let mutuals vote', 'cyan');
        }
        await refreshSocial();
      } catch (e) {
        toast(errorText(e), 'red');
      }
    },
    [state.polls, refreshSocial, toast],
  );
}

export function EatsView() {
  const { refreshSocial } = useStore();
  useEffect(() => {
    void refreshSocial();
  }, [refreshSocial]);
  const [area, setArea] = useState<'All' | Area>('All');
  const [tags, setTags] = useState<FoodTag[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Restaurant | null>(null);
  const [spin, setSpin] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const list = RESTAURANTS.filter(
    (r) =>
      (area === 'All' || r.area === area) &&
      tags.every((t) => r.tags.includes(t)) &&
      (!q.trim() || `${r.name} ${r.locality} ${r.menu.map((m) => m.name).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase())),
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="display-i text-[40px] md:text-[50px]">
          <SplitText text="Bali Eats" />
        </h1>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
            <input className="input pl-9" placeholder="Search places or menu items" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(['All', ...AREAS] as const).map((a) => (
              <button key={a} className={cx('chip', area === a && 'chip-on')} onClick={() => setArea(a)}>
                {a}
                <span className="tnum opacity-60">{a === 'All' ? RESTAURANTS.length : RESTAURANTS.filter((r) => r.area === a).length}</span>
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {TAGS.map((t) => (
              <button key={t} className={cx('chip text-xs', tags.includes(t) && 'border-transparent')} style={tags.includes(t) ? { background: `${TAG_COLOR[t]}26`, color: TAG_COLOR[t], borderColor: TAG_COLOR[t] } : undefined} onClick={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}>
                {tags.includes(t) && <Check size={12} />} {t}
              </button>
            ))}
          </div>

          {/* mobile action bar */}
          <div className="mt-3 grid grid-cols-2 gap-2 xl:hidden">
            <button className="btn-primary h-11 whitespace-nowrap px-3 py-0 text-[13px]" onClick={() => setSpin(true)}>
              <Shuffle size={16} /> What Should I Eat?
            </button>
            <button className="btn-cyan h-11 whitespace-nowrap px-3 py-0 text-[13px]" onClick={() => setPollOpen(true)}>
              <Vote size={16} /> Squad Poll
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((r, i) => (
              <Reveal key={r.id} delay={i % 3} className="card group flex flex-col overflow-hidden">
                <button onClick={() => setOpen(r)} className="relative block overflow-hidden" aria-label={`Open ${r.name}`}>
                  <DishPhoto id={r.cover} alt={`${r.name}, example dish`} className="aspect-[16/10] w-full transition-transform duration-700 group-hover:scale-[1.04]" />
                  <span className="absolute left-2 top-2 rounded-full bg-obsidian/80 px-2 py-0.5 text-[11px] font-semibold backdrop-blur">{r.area}</span>
                </button>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="t1">{r.name}</h3>
                  <p className="flex items-center gap-1 truncate t2">
                    <MapPin size={11} /> {r.locality}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {r.tags.map((t) => (
                      <Pill key={t} color={TAG_COLOR[t]}>
                        {t}
                      </Pill>
                    ))}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{r.menu.map((m) => m.name).join(', ')}</p>
                  <div className="mt-auto pt-3">
                    <button className="btn-cyan w-full py-2" onClick={() => setOpen(r)}>
                      View Menu
                    </button>
                  </div>
                </div>
              </Reveal>
            ))}
            {list.length === 0 && <p className="col-span-full py-12 text-center text-muted">No places match these filters.</p>}
          </div>
        </div>

        <aside className="hidden content-start gap-5 xl:grid">
          <section className="card p-5 text-center">
            <h2 className="text-lg font-bold leading-tight">What Should I Eat? Randomizer</h2>
            <p className="mt-1 text-sm text-muted">Let TRAAX pick the place and the dish for you.</p>
            <button onClick={() => setSpin(true)} className="mx-auto mt-5 grid h-28 w-28 place-items-center rounded-full bg-lime text-obsidian shadow-[0_0_50px_rgba(163,230,53,.45)] transition-transform hover:scale-105 active:scale-95" aria-label="Open meal roulette">
              <Shuffle size={40} />
            </button>
          </section>
          <PollCard compact />
        </aside>
      </div>

      <RestaurantModal r={open} onClose={() => setOpen(null)} />
      <Roulette open={spin} onClose={() => setSpin(false)} />
      <Modal open={pollOpen} onClose={() => setPollOpen(false)} title="Mutual Squad Food Poll" subtitle="Decide where to eat after the session" size="sm">
        <div className="p-4">
          <PollCard />
        </div>
      </Modal>
    </div>
  );
}

function MenuCard({ m, onLog }: { m: MenuItem; onLog: () => void }) {
  const [open, setOpen] = useState(false);
  const n = nutritionFor(m);
  const macroKcal = Math.max(1, m.protein * 4 + m.carbs * 4 + m.fat * 9);
  return (
    <li className="rounded-[20px] border border-white/[0.07] bg-raised p-3.5">
      <div className="flex items-center gap-3">
        {m.photo && <DishPhoto id={m.photo} alt={m.name} small className="h-[72px] w-[72px] shrink-0 rounded-2xl" />}
        <div className="min-w-0 flex-1">
          <div className="t1">{m.name}</div>
          <div className="tnum mt-1 t2">{m.kcal} kcal</div>
        </div>
      </div>
      <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-white/5">
        <span className="bg-lime" style={{ width: `${((m.protein * 4) / macroKcal) * 100}%` }} />
        <span className="bg-celadon/70" style={{ width: `${((m.carbs * 4) / macroKcal) * 100}%` }} />
        <span className="bg-amber/80" style={{ width: `${((m.fat * 9) / macroKcal) * 100}%` }} />
      </div>
      <div className="tnum mt-2 grid grid-cols-3 gap-2 text-[12px]">
        <span>
          <span className="text-lime">●</span> Protein <b className="font-semibold">{m.protein} g</b>
        </span>
        <span>
          <span className="text-celadon">●</span> Carbs <b className="font-semibold">{m.carbs} g</b>
        </span>
        <span>
          <span className="text-amber">●</span> Fat <b className="font-semibold">{m.fat} g</b>
        </span>
      </div>
      {open && (
        <div className="mt-3 grid gap-x-4 gap-y-2 border-t border-white/5 pt-3 sm:grid-cols-2 animate-fade-up">
          {MICRO_ROWS.map((row) => {
            const v = n[row.key];
            const pct = Math.round((v / DAILY_VALUE[row.key]) * 100);
            const warn = (row.key === 'sodium' || row.key === 'sugar' || row.key === 'satFat') && pct >= 35;
            return (
              <div key={row.key}>
                <div className="tnum flex items-baseline justify-between text-[12px]">
                  <span className="text-zinc-300">{row.label}</span>
                  <span>
                    <b className="font-semibold">
                      {v} {row.unit}
                    </b>
                    <span className={cx('ml-1.5', warn ? 'text-amber' : 'text-muted')}>{pct}%</span>
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/5">
                  <div className={cx('h-full rounded-full', warn ? 'bg-amber' : 'bg-celadon')} style={{ width: `${Math.min(100, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-ghost py-1.5 text-xs" onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide nutrition' : 'Nutrition facts'}
        </button>
        <button className="btn-outline py-1.5 text-xs" onClick={onLog}>
          <Plus size={13} /> Log to Macros
        </button>
      </div>
    </li>
  );
}

function RestaurantModal({ r, onClose }: { r: Restaurant | null; onClose: () => void }) {
  const log = useLogMacro();
  const addToPoll = useAddToPoll();
  return (
    <Modal open={!!r} onClose={onClose} bare size="md">
      {r && (
        <div>
          <div className="relative">
            <DishPhoto key={r.id} id={r.cover} alt={`${r.name}, example dish`} eager className="aspect-[4/3] w-full md:aspect-[16/9]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f1615] via-[#0f1615]/40 to-transparent" />
            <button onClick={onClose} className="glass absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full" aria-label="Close">
              <X size={16} />
            </button>
            <div className="absolute bottom-3 left-5 right-5">
              <div className="text-xs text-zinc-300">Menu and estimated nutrition</div>
              <h2 className="display text-[28px]">{r.name}</h2>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-celadon/40 bg-celadon/15 px-2 py-0.5 text-[11px] font-semibold text-celadon">
                <BadgeCheck size={12} /> Nutrition estimated by TRAAX
              </span>
            </div>
          </div>
          <div className="p-5">
            <p className="flex items-start gap-1.5 text-sm text-muted">
              <MapPin size={14} className="mt-0.5 shrink-0 text-lime" /> {r.address} · {r.area}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a className="btn-ghost py-2 text-xs" href={mapsSearchUrl(`${r.name}, ${r.address}, Bali`)} target="_blank" rel="noreferrer">
                <MapPin size={14} /> Google Maps
              </a>
              <a className="btn-ghost py-2 text-xs" href={mapsDirectionsUrl(`${r.name}, ${r.address}, Bali`)} target="_blank" rel="noreferrer">
                <Navigation size={14} /> Directions
              </a>
            </div>
            <ul className="mt-4 grid gap-2">
              {r.menu.map((m) => (
                <MenuCard key={m.name} m={m} onLog={() => log(r, m)} />
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-dim">
              Photos show the same kind of dish and were not taken here. Open Google Maps to see photos from this place.{' '}
              <a href="/eats/CREDITS.txt" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Photo sources
              </a>
            </p>
            <p className="mt-2 text-[11px] text-dim">Menu items are from each venue’s menu. Nutrition values are TRAAX estimates per standard portion, based on the dish type, and actual portions vary. Daily values follow a 2,000 kcal adult diet.</p>
            <button className="btn-ghost mt-3 w-full" onClick={() => void addToPoll(r)}>
              <Vote size={15} /> Add to Squad Food Poll
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

const WHEEL_COLORS = ['#A3E635', '#5ED6B4', '#F59E0B', '#EF4444', '#a78bfa', '#2dd4bf'];

const SLICES = 8;
const inArea = (area: 'All' | Area) => RESTAURANTS.filter((r) => area === 'All' || r.area === area);
function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function Roulette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [area, setArea] = useState<'All' | Area>('All');
  const [pool, setPool] = useState<Restaurant[]>(() => shuffled(inArea('All')).slice(0, SLICES));
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ r: Restaurant; m: MenuItem } | null>(null);
  const timer = useRef<number | null>(null);
  const resultBox = useRef<HTMLDivElement>(null);
  const log = useLogMacro();
  const addToPoll = useAddToPoll();
  const seg = 360 / pool.length;

  useEffect(() => () => void (timer.current !== null && window.clearTimeout(timer.current)), []);
  useEffect(() => {
    if (result) resultBox.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [result]);

  /** Every place of the area can win, the wheel gets a fresh mix for each spin. */
  const go = () => {
    if (spinning) return;
    const all = inArea(area);
    const last = result?.r.id;
    const winner = shuffled(all.length > 1 ? all.filter((r) => r.id !== last) : all)[0];
    if (!winner) return;
    const wheel = shuffled([winner, ...shuffled(all.filter((r) => r.id !== winner.id)).slice(0, SLICES - 1)]);
    const slice = 360 / wheel.length;
    const target = 360 - (wheel.indexOf(winner) * slice + slice / 2);
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setResult(null);
    setPool(wheel);
    setSpinning(true);
    setRot(rot + 360 * 5 + ((target - (rot % 360) + 360) % 360));
    timer.current = window.setTimeout(
      () => {
        setResult({ r: winner, m: shuffled(winner.menu)[0] });
        setSpinning(false);
      },
      calm ? 350 : 3600,
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="What Should I Eat?"
      subtitle="Meal Decider Roulette"
      size="sm"
      footer={
        <button className="btn-primary h-12 w-full text-base font-bold" onClick={go} disabled={spinning}>
          {spinning ? 'Spinning' : result ? 'SPIN AGAIN' : 'SPIN'}
        </button>
      }
    >
      <div className="p-5">
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(['All', ...AREAS] as const).map((a) => (
            <button
              key={a}
              className={cx('chip', area === a && 'chip-on')}
              onClick={() => {
                setArea(a);
                setPool(shuffled(inArea(a)).slice(0, SLICES));
                setResult(null);
              }}
              disabled={spinning}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="relative mx-auto mt-5 aspect-square w-full max-w-[300px]">
          <div className="absolute left-1/2 top-[-6px] z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[20px] border-x-transparent border-t-lime drop-shadow" />
          {/* the whole wheel is the button, people tap it before they look for one */}
          <button type="button" onClick={go} disabled={spinning} className="absolute inset-0 z-[5] touch-manipulation rounded-full active:bg-white/[0.06]" aria-label="Spin the wheel" />
          <svg viewBox="-110 -110 220 220" className="h-full w-full" style={{ transform: `rotate(${rot}deg)`, transition: spinning ? 'transform 3.5s cubic-bezier(.12,.8,.18,1)' : 'none' }}>
            <circle r="108" fill="#0A0A0B" stroke="#A3E635" strokeWidth="3" />
            {pool.map((r, i) => {
              const a0 = ((i * seg - 90) * Math.PI) / 180;
              const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
              const large = seg > 180 ? 1 : 0;
              const mid = ((i + 0.5) * seg - 90) * (Math.PI / 180);
              return (
                <g key={r.id}>
                  <path d={`M0,0 L${Math.cos(a0) * 100},${Math.sin(a0) * 100} A100,100 0 ${large} 1 ${Math.cos(a1) * 100},${Math.sin(a1) * 100} Z`} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} opacity=".9" stroke="#0A0A0B" strokeWidth="1.5" />
                  <text
                    x={Math.cos(mid) * 58}
                    y={Math.sin(mid) * 58}
                    fill="#0A0A0B"
                    fontSize="7.5"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${(i + 0.5) * seg - 90 + (((i + 0.5) * seg) > 180 ? 180 : 0)} ${Math.cos(mid) * 58} ${Math.sin(mid) * 58})`}
                  >
                    {r.name.length > 12 ? `${r.name.slice(0, 11)}…` : r.name}
                  </text>
                </g>
              );
            })}
            <circle r="22" fill="#161618" stroke="#26262A" strokeWidth="2" />
          </svg>
          <div className="pointer-events-none absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center text-lime">
            <Shuffle size={18} className={spinning ? 'animate-spin' : undefined} />
          </div>
        </div>
        {result ? (
          <div ref={resultBox} className="mt-5 scroll-m-4 rounded-2xl border border-lime/40 bg-lime/[0.06] p-4 animate-scale-in">
            {result.m.photo && <DishPhoto key={result.m.photo} id={result.m.photo} alt={result.m.name} eager className="mb-3 aspect-[16/10] w-full rounded-xl" />}
            <div className="t1">{result.r.name}</div>
            <div className="t2">
              {result.r.locality} · {result.r.area}
            </div>
            <div className="mt-2 text-sm">
              Order the <span className="font-semibold text-lime">{result.m.name}</span>
            </div>
            <div className="tnum mt-3 grid grid-cols-4 gap-2 text-center">
              {[
                ['kcal', result.m.kcal],
                ['Protein', `${result.m.protein}g`],
                ['Carbs', `${result.m.carbs}g`],
                ['Fat', `${result.m.fat}g`],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-surface py-2">
                  <div className="font-bold">{v}</div>
                  <div className="text-[12px] text-muted">{l}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-outline py-2 text-xs" onClick={() => log(result.r, result.m)}>
                <Plus size={13} /> Log to Macros
              </button>
              <button className="btn-ghost py-2 text-xs" onClick={() => void addToPoll(result.r)}>
                <Vote size={13} /> Add to Poll
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function PollCard({ compact = false }: { compact?: boolean }) {
  const { state, refreshSocial } = useStore();
  const toast = useToast();
  const person = useCallback(
    (id: string) => {
      if (id === 'me') return { name: state.user.name, hue: state.user.hue, src: avatarUrl(state.user.id, state.user.avatarV) };
      const f = state.friends.find((x) => x.id === id);
      return { name: f?.name ?? state.people[id]?.name ?? 'Mutual', hue: f?.hue ?? state.people[id]?.hue ?? 200, src: avatarUrl(id, f?.av || state.people[id]?.av) };
    },
    [state.user, state.friends, state.people],
  );
  const [creating, setCreating] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const open = state.polls.filter((p) => !p.closed);
  const [sel, setSel] = useState<string | null>(null);
  const poll = open.find((p) => p.id === sel) ?? open.find((p) => p.owner === 'me') ?? open[0] ?? null;
  const total = poll ? poll.options.reduce((a, o) => a + o.voters.length, 0) : 0;
  const mutuals = state.friends.filter((f) => f.status === 'mutual');
  const owner = poll ? person(poll.owner) : null;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      await refreshSocial();
      if (ok) toast(ok, 'cyan');
    } catch (e) {
      toast(errorText(e), 'red');
      void refreshSocial();
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      await api('POST', '/api/polls', { restaurantIds: picks });
      setCreating(false);
      setPicks([]);
      setSel(null);
    }, mutuals.length ? 'Poll sent to your mutuals' : 'Poll created, mutuals you add later can vote too');

  if (creating) {
    return (
      <div className={cx(compact && 'card p-5')}>
        <div className="mb-2 t1">Pick 2 to 6 places</div>
        <ul className="grid max-h-72 gap-1 overflow-y-auto">
          {RESTAURANTS.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => setPicks((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : s.length < 6 ? [...s, r.id] : s))}
                className={cx('flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition-colors', picks.includes(r.id) ? 'border-lime/60 bg-lime/10' : 'border-line hover:border-zinc-600')}
              >
                <span>
                  {r.name} <span className="t2">· {r.area}</span>
                </span>
                {picks.includes(r.id) && <Check size={14} className="text-lime" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={() => setCreating(false)}>
            Cancel
          </button>
          <button className="btn-primary" disabled={picks.length < 2 || busy} onClick={() => void create()}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : null} Send Poll
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className={cx(compact && 'card p-5')}>
      {compact && <CardHead title="Squad Food Poll" sub={poll ? `${total} vote${total === 1 ? '' : 's'} · by ${poll.owner === 'me' ? 'you' : owner?.name}` : 'No active poll'} />}
      {open.length > 1 && (
        <div className="mb-3 flex gap-1.5 overflow-x-auto no-scrollbar">
          {open.map((p) => (
            <button key={p.id} className={cx('chip shrink-0 text-xs', poll?.id === p.id && 'chip-on')} onClick={() => setSel(p.id)}>
              {p.owner === 'me' ? 'Yours' : person(p.owner).name.split(' ')[0]}
            </button>
          ))}
        </div>
      )}
      {!poll ? (
        <p className="text-sm text-muted">Start a poll and let your mutuals vote on where to eat after training.</p>
      ) : (
        <ul className="grid gap-3">
          {poll.options.map((o) => {
            const r = RESTAURANT_MAP[o.restaurantId];
            const pct = total ? Math.round((o.voters.length / total) * 100) : 0;
            const mine = o.voters.includes('me');
            return (
              <li key={o.id} className={cx('rounded-2xl border p-3 transition-colors', mine ? 'border-lime/50 bg-lime/[0.05]' : 'border-line bg-raised')}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate t1">{r?.name ?? o.restaurantId}</div>
                    <div className="t2">{r?.area}</div>
                  </div>
                  <span className="num text-xl">{pct}%</span>
                </div>
                <Progress className="mt-2" value={pct} color={mine ? '#A3E635' : '#5ED6B4'} height={7} />
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {o.voters.slice(0, 5).map((v) => {
                      const pp = person(v);
                      return <Avatar key={v} name={pp.name} hue={pp.hue} me={v === 'me'} size={24} src={pp.src} />;
                    })}
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => void run(() => api('POST', `/api/polls/${poll.id}/vote`, { optionId: o.id }))}
                    className={cx('rounded-full px-3 py-1 text-xs font-semibold transition-colors', mine ? 'border border-lime text-lime' : 'bg-cyan text-obsidian')}
                  >
                    {mine ? 'Voted' : 'Vote'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 grid gap-2">
        {poll && poll.owner === 'me' && poll.options.length > 0 && (
          <button
            className="btn-ghost w-full py-2 text-xs"
            disabled={busy}
            onClick={() => {
              const win = [...poll.options].sort((a, b) => b.voters.length - a.voters.length)[0];
              void run(() => api('POST', `/api/polls/${poll.id}/close`), `Squad decided, ${RESTAURANT_MAP[win.restaurantId]?.name ?? 'done'}`);
            }}
          >
            Close poll and decide
          </button>
        )}
        <button className="btn-cyan w-full py-2" onClick={() => setCreating(true)}>
          <Vote size={15} /> New Poll
        </button>
      </div>
    </section>
  );
}
