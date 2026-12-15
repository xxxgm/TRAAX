'use client';

import { Calculator, Check, Info, MoreVertical, Pause, Play, Plus, Repeat, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { startRest } from '@/lib/actions';
import { unlockAudio } from '@/lib/audio';
import { EXERCISES, findExercise, MUSCLE_LABEL } from '@/lib/exercises';
import { useNow, useStore } from '@/lib/store';
import type { Exercise, SetTag, WorkoutEntry } from '@/lib/types';
import { cx, epley, fmtClock, fmtPace, lastSetsFor, uid } from '@/lib/utils';
import { LiveMap, useGpsSignal, warmUpGps } from './LiveTracking';
import { Donut } from './charts';
import { Modal, NumberStepper, useToast } from './ui';

type Upd = (fn: (e: WorkoutEntry) => void) => void;

const TAG_STYLE: Record<SetTag, { bg: string; fg: string; label: string }> = {
  N: { bg: '#26262A', fg: '#e4e4e7', label: 'Normal' },
  W: { bg: '#A3E635', fg: '#0A0A0B', label: 'Warm-up' },
  D: { bg: '#F59E0B', fg: '#0A0A0B', label: 'Drop-set' },
  F: { bg: '#EF4444', fg: '#ffffff', label: 'Failure' },
};
const NEXT_TAG: Record<SetTag, SetTag> = { N: 'W', W: 'D', D: 'F', F: 'N' };

export function EntryShell({
  ex,
  label,
  children,
  onInfo,
  menu,
  accent,
}: {
  ex: Exercise;
  label?: string;
  children: ReactNode;
  onInfo: () => void;
  menu?: ReactNode;
  accent: string;
}) {
  return (
    <div className="card overflow-visible p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <button className="min-w-0 text-left" onClick={onInfo}>
          <div className="flex items-center gap-2">
            {label && <span className="tnum rounded-md bg-lime px-1.5 py-0.5 text-[11px] font-black text-obsidian">{label}</span>}
            <h3 className="truncate text-[16px] font-semibold hover:underline" style={{ color: accent === '#5ED6B4' ? '#9ee8d0' : undefined }}>
              {ex.name}
            </h3>
            <Info size={14} className="shrink-0 text-dim" />
          </div>
          <div className="mt-0.5 text-xs capitalize text-muted">
            {ex.category} · {ex.equipment}
          </div>
        </button>
        {menu}
      </div>
      {children}
    </div>
  );
}

export function EntryMenu({ items }: { items: { icon: typeof Plus; label: string; onClick: () => void; danger?: boolean; hidden?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-zinc-200" onClick={() => setOpen((o) => !o)} aria-label="Exercise options">
        <MoreVertical size={18} />
      </button>
      {open && (
        <>
          <button className="fixed inset-0 z-10 cursor-default" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-xl border border-line bg-raised shadow-2xl animate-scale-in">
            {items
              .filter((i) => !i.hidden)
              .map((i) => (
                <button
                  key={i.label}
                  className={cx('flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-white/5', i.danger && 'text-alert hover:bg-alert/10')}
                  onClick={() => {
                    setOpen(false);
                    i.onClick();
                  }}
                >
                  <i.icon size={15} /> {i.label}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- Strength ----------------
export function StrengthBody({ entry, ex, upd, onPlate }: { entry: WorkoutEntry; ex: Exercise; upd: Upd; onPlate: (w: number) => void }) {
  const { state, update } = useStore();
  const prev = useMemo(() => lastSetsFor(state.workouts, entry.exerciseId), [state.workouts, entry.exerciseId]);
  const bodyweight = ex.track === 'bodyweight';
  let n = 0;

  const toggleDone = (sid: string) => {
    const wasDone = entry.sets.find((x) => x.id === sid)?.done ?? false;
    upd((e) => {
      const s = e.sets.find((x) => x.id === sid);
      if (s) s.done = !s.done;
    });
    if (!wasDone && state.settings.autoStart) {
      unlockAudio();
      update((d) => startRest(d, d.settings.restDefault));
    }
  };

  return (
    <div>
      <div className="grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_44px] items-center gap-2 px-1 pb-2 text-[11px] font-semibold uppercase tracking-wide text-dim">
        <span>Set</span>
        <span>Previous</span>
        <span className="text-center">{bodyweight ? '+kg' : 'kg'}</span>
        <span className="text-center">Reps</span>
        <span className="text-center">✓</span>
      </div>
      <div className="grid gap-1.5">
        {entry.sets.map((s, i) => {
          if (s.tag !== 'W') n++;
          const p = prev[i];
          const t = TAG_STYLE[s.tag];
          return (
            <div key={s.id} className={cx('group grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_44px] items-center gap-2 rounded-xl px-1 py-1 transition-colors', s.done && 'bg-lime/[0.07]')}>
              <button
                className="tnum grid h-9 w-9 place-items-center rounded-lg text-sm font-bold transition-transform active:scale-90"
                style={{ background: t.bg, color: t.fg }}
                onClick={() => upd((e) => (e.sets[i].tag = NEXT_TAG[e.sets[i].tag]))}
                title={`${t.label} · tap to change (W / D / F)`}
                aria-label={`Set ${i + 1} type ${t.label}`}
              >
                {s.tag === 'N' ? n : s.tag}
              </button>
              <button
                className="tnum truncate text-left text-xs text-muted hover:text-zinc-200"
                disabled={!p}
                onClick={() =>
                  p &&
                  upd((e) => {
                    e.sets[i].weight = p.weight;
                    e.sets[i].reps = p.reps;
                  })
                }
                title="Tap to copy previous"
              >
                {p ? `${p.weight > 0 ? `${p.weight}kg × ` : ''}${p.reps}` : '-'}
              </button>
              <NumberStepper ariaLabel={`Set ${i + 1} weight`} value={s.weight} step={2.5} max={600} onChange={(v) => upd((e) => (e.sets[i].weight = v))} />
              <NumberStepper ariaLabel={`Set ${i + 1} reps`} value={s.reps} step={1} max={200} onChange={(v) => upd((e) => (e.sets[i].reps = Math.round(v)))} />
              <button
                onClick={() => toggleDone(s.id)}
                className={cx('mx-auto grid h-9 w-9 place-items-center rounded-lg border-2 transition-all active:scale-90', s.done ? 'border-lime bg-lime text-obsidian' : 'border-zinc-600 text-transparent hover:border-lime/60')}
                aria-label={`Mark set ${i + 1} done`}
              >
                <Check size={18} strokeWidth={3} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          className="btn-ghost flex-1 py-2 text-xs"
          onClick={() =>
            upd((e) => {
              const l = e.sets[e.sets.length - 1];
              e.sets.push({ id: uid('s'), weight: l?.weight ?? 20, reps: l?.reps ?? 10, done: false, tag: 'N' });
            })
          }
        >
          <Plus size={14} /> Add Set
        </button>
        {entry.sets.length > 1 && (
          <button className="btn-ghost py-2 text-xs" onClick={() => upd((e) => void e.sets.pop())} aria-label="Remove last set">
            <X size={14} /> Last set
          </button>
        )}
        {!bodyweight && (
          <button className="btn-ghost py-2 text-xs" onClick={() => onPlate(entry.sets.find((s) => !s.done)?.weight ?? entry.sets[0]?.weight ?? 60)}>
            <Calculator size={14} /> Plates
          </button>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs font-medium text-muted">RPE</span>
        <div className="flex flex-1 gap-1">
          {[6, 7, 8, 9, 10].map((r) => (
            <button
              key={r}
              onClick={() => upd((e) => (e.rpe = e.rpe === r ? undefined : r))}
              className={cx('tnum flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-colors', entry.rpe === r ? (r >= 9 ? 'border-alert bg-alert text-white' : 'border-lime bg-lime text-obsidian') : 'border-line bg-raised text-zinc-400 hover:text-zinc-100')}
              title={r === 10 ? 'Max effort' : `RPE ${r}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      {entry.sets.some((s) => s.done && s.weight > 0) && (
        <div className="tnum mt-2 text-right text-[11px] text-muted">
          Best set e1RM {Math.round(Math.max(...entry.sets.filter((s) => s.done && s.tag !== 'W').map((s) => epley(s.weight, s.reps)), 0))} kg
        </div>
      )}
    </div>
  );
}

// ---------------- Cardio ----------------
export function CardioBody({ entry, ex, upd }: { entry: WorkoutEntry; ex: Exercise; upd: Upd }) {
  const now = useNow(1000);
  const c = entry.cardio!;
  const gps = ex.track === 'gps';
  const signal = useGpsSignal();
  const liveSec = c.tracking && c.startedAt ? (now - c.startedAt) / 1000 : 0;
  const dur = c.durationSec + liveSec;
  const dist = c.distanceKm;
  const pace = dist > 0.02 ? dur / dist : 0;
  const segments = c.segments ?? [];

  useEffect(() => {
    if (gps) warmUpGps();
  }, [gps]);

  const toggle = () => {
    unlockAudio();
    upd((e) => {
      const k = e.cardio!;
      const t = Date.now();
      if (k.tracking && k.startedAt) {
        k.durationSec += Math.round((t - k.startedAt) / 1000);
        k.tracking = false;
        k.startedAt = null;
      } else {
        k.tracking = true;
        k.startedAt = t;
      }
    });
  };

  const points = segments.reduce((n, s) => n + s.length, 0);
  const status: { t: string; c: string } | null = !gps
    ? null
    : signal.s === 'insecure'
      ? { t: 'GPS needs a secure https page. Open TRAAX from its https link.', c: 'text-alert' }
      : signal.s === 'denied'
        ? { t: 'Location is blocked for this site. On iPhone open Settings, Privacy and Security, Location Services, Safari Websites, then choose While Using the App and turn on Precise Location. Reload TRAAX after that.', c: 'text-alert' }
        : signal.s === 'unavailable'
          ? { t: 'This device has no location service available.', c: 'text-amber' }
          : signal.s === 'locating' || (signal.s === 'idle' && c.tracking) || signal.acc === null
            ? { t: c.tracking ? 'Finding your position, this can take up to 30 seconds outdoors' : 'Checking GPS signal', c: 'text-muted' }
            : signal.acc > 500
              ? { t: `Approximate location only, about ${signal.acc} m. Turn on Precise Location for Safari Websites in your iPhone settings.`, c: 'text-amber' }
              : signal.acc > 50
                ? { t: `Weak signal, accuracy ${signal.acc} m. Move outdoors, the route records once it is under 50 m.`, c: 'text-amber' }
                : c.tracking
                  ? { t: points < 2 ? `GPS locked, accuracy ${signal.acc} m. Start moving, the route draws after a few metres.` : `GPS locked, accuracy ${signal.acc} m, ${points} points recorded`, c: 'text-lime' }
                  : { t: `GPS ready, accuracy ${signal.acc} m`, c: 'text-lime' };

  const stats = [
    { l: 'Distance', v: dist.toFixed(2), u: 'km' },
    { l: 'Time', v: fmtClock(dur), u: '' },
    { l: 'Avg pace', v: pace ? fmtPace(pace) : '--', u: '/km' },
    gps ? { l: 'Elevation gain', v: String(c.elevationM), u: 'm' } : { l: 'Speed', v: dur > 0 ? ((dist / dur) * 3600).toFixed(1) : '0.0', u: 'km/h' },
  ];

  return (
    <div>
      {gps && (
        <div className="relative isolate mb-3 overflow-hidden rounded-[22px] border border-white/[0.08]">
          <LiveMap segments={segments} live={c.tracking} here={signal.here} mode={ex.pose === 'cycle' ? 'bicycling' : 'walking'} className="h-56 md:h-72" />
          <div className="glass absolute bottom-2 left-2 right-2 z-[500] flex items-center justify-between rounded-2xl px-3.5 py-2.5">
            <div>
              <div className="num text-[30px] leading-none">
                {pace ? fmtPace(pace) : '--'}
                <span className="ml-1 text-xs text-muted">/km</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">Average pace</div>
            </div>
            {c.tracking ? (
              <span className="flex items-center gap-1.5 rounded-full bg-lime/15 px-2.5 py-1 text-xs font-semibold text-lime">
                <span className="h-2 w-2 animate-pulse2 rounded-full bg-lime" /> Live
              </span>
            ) : (
              <span className="text-xs text-muted">{segments.some((s) => s.length) ? 'Paused' : 'Ready'}</span>
            )}
          </div>
        </div>
      )}
      {status && <p className={cx('mb-3 text-xs', status.c)}>{status.t}</p>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-white/[0.06] bg-raised/60 p-3.5 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.l}>
            <div className="num text-[26px] leading-none">
              {s.v}
              {s.u && <span className="ml-1 text-xs text-muted">{s.u}</span>}
            </div>
            <div className="mt-1 text-[11px] text-muted">{s.l}</div>
          </div>
        ))}
      </div>
      {!gps && <p className="mt-2 text-xs text-muted">Indoor machines are timed live. Add distance from the machine display with Edit.</p>}
      {gps && !c.tracking && dur === 0 && <p className="mt-2 text-xs text-muted">Keep TRAAX open on screen while you move. Phones pause GPS for websites when the screen locks.</p>}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <button className={c.tracking ? 'btn-ghost' : 'btn-primary'} onClick={toggle}>
          {c.tracking ? <Pause size={16} /> : <Play size={16} />}
          {c.tracking ? 'Pause' : c.durationSec > 0 ? 'Resume' : gps ? 'Start GPS' : 'Start timer'}
        </button>
        <ManualCardio entry={entry} upd={upd} disabled={c.tracking} />
      </div>
    </div>
  );
}

function ManualCardio({ entry, upd, disabled }: { entry: WorkoutEntry; upd: Upd; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const c = entry.cardio!;
  return (
    <>
      <button className="btn-ghost" disabled={disabled} onClick={() => setOpen(true)}>
        Edit
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit cardio log" size="sm" footer={<button className="btn-primary w-full" onClick={() => setOpen(false)}>Done</button>}>
        <div className="grid grid-cols-2 gap-3 p-5 text-xs text-muted">
          <label>
            Distance (km)
            <NumberStepper value={c.distanceKm} step={0.1} max={300} onChange={(v) => upd((e) => (e.cardio!.distanceKm = v))} />
          </label>
          <label>
            Duration (min)
            <NumberStepper value={Math.round(c.durationSec / 60)} max={1000} onChange={(v) => upd((e) => (e.cardio!.durationSec = Math.round(v) * 60))} />
          </label>
          <label>
            Avg heart rate
            <NumberStepper value={c.avgHr} max={230} onChange={(v) => upd((e) => (e.cardio!.avgHr = Math.round(v)))} />
          </label>
          <label>
            Elevation (m)
            <NumberStepper value={c.elevationM} max={9000} onChange={(v) => upd((e) => (e.cardio!.elevationM = Math.round(v)))} />
          </label>
        </div>
      </Modal>
    </>
  );
}

// ---------------- Racket sports ----------------
const PTS = ['0', '15', '30', '40', 'AD'];

export function RacketBody({ entry, upd }: { entry: WorkoutEntry; upd: Upd }) {
  const r = entry.racket!;
  const cur = r.sets[r.sets.length - 1];
  const point = (side: 0 | 1) =>
    upd((e) => {
      const k = e.racket!;
      const o = side === 0 ? 1 : 0;
      const p = k.points;
      const s = k.sets[k.sets.length - 1];
      k.rallies += 1;
      const winGame = () => {
        s[side] += 1;
        k.points = [0, 0];
        const [a, b] = s;
        const won = (a >= 6 || b >= 6) && Math.abs(a - b) >= 2;
        const tieBreakWon = a === 7 || b === 7;
        if (won || tieBreakWon) k.sets.push([0, 0]);
      };
      if (p[side] === 3 && p[o] < 3) return winGame();
      if (p[side] === 4) return winGame();
      if (p[side] === 3 && p[o] === 4) {
        k.points = [3, 3];
        return;
      }
      p[side] += 1;
    });
  const label = (side: 0 | 1) => {
    const [a, b] = r.points;
    if (a === 3 && b === 3) return '40';
    return PTS[side === 0 ? a : b];
  };
  const finished = r.sets.filter((s, i) => i < r.sets.length - 1 || s[0] + s[1] > 0);

  return (
    <div className="grid gap-3 md:grid-cols-[1fr_200px]">
      <div>
        <div className="rounded-2xl border border-line bg-raised p-3">
          <div className="text-center text-xs text-muted">Set {r.sets.length}</div>
          <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <button onClick={() => point(0)} className="rounded-xl bg-lime/15 py-3 text-center transition-transform active:scale-95">
              <div className="text-[11px] font-semibold uppercase text-lime">You</div>
              <div className="tnum text-3xl font-bold">{label(0)}</div>
            </button>
            <div className="tnum text-center text-4xl font-black">
              {cur[0]}
              <span className="mx-1 text-muted">-</span>
              {cur[1]}
            </div>
            <button onClick={() => point(1)} className="rounded-xl bg-cyan/15 py-3 text-center transition-transform active:scale-95">
              <div className="text-[11px] font-semibold uppercase text-cyan">Opponent</div>
              <div className="tnum text-3xl font-bold">{label(1)}</div>
            </button>
          </div>
          <div className="tnum mt-2 text-center text-xs text-muted">{finished.length > 1 ? `Sets ${finished.map((s) => s.join('-')).join(', ')}` : 'Tap a side to score the point'}</div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Counter label="Rallies" value={r.rallies} onAdd={() => upd((e) => (e.racket!.rallies += 1))} />
          <Counter label="Smashes" value={r.smashes} onAdd={() => upd((e) => (e.racket!.smashes += 1))} />
          <label className="rounded-xl border border-line bg-raised px-2 py-1.5 text-[10px] uppercase tracking-wide text-muted">
            Minutes
            <NumberStepper value={entry.durationMin ?? 60} max={300} onChange={(v) => upd((e) => (e.durationMin = Math.round(v)))} />
          </label>
        </div>
        <button className="btn-ghost mt-2 w-full py-2 text-xs" onClick={() => upd((e) => ((e.racket!.sets = [[0, 0]]), (e.racket!.points = [0, 0])))}>
          Reset score
        </button>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Court heatmap · tap to log</div>
        <svg
          viewBox="0 0 100 160"
          className="w-full cursor-crosshair rounded-xl"
          onClick={(ev) => {
            const b = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = (ev.clientX - b.left) / b.width;
            const y = (ev.clientY - b.top) / b.height;
            upd((e) => e.racket!.heat.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]));
          }}
        >
          <defs>
            <radialGradient id={`h-${entry.id}`}>
              <stop offset="0%" stopColor="#EF4444" stopOpacity=".85" />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity=".5" />
              <stop offset="100%" stopColor="#A3E635" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="100" height="160" fill="#1d4ed8" opacity=".55" />
          <g stroke="#e2e8f0" strokeWidth="0.8" fill="none" opacity=".9">
            <rect x="2" y="2" width="96" height="156" />
            <line x1="2" y1="80" x2="98" y2="80" strokeWidth="1.6" />
            <line x1="2" y1="30" x2="98" y2="30" />
            <line x1="2" y1="130" x2="98" y2="130" />
            <line x1="50" y1="30" x2="50" y2="130" />
          </g>
          {r.heat.map(([x, y], i) => (
            <circle key={i} cx={x * 100} cy={y * 160} r="14" fill={`url(#h-${entry.id})`} />
          ))}
        </svg>
      </div>
    </div>
  );
}

function Counter({ label, value, onAdd }: { label: string; value: number; onAdd: () => void }) {
  return (
    <button onClick={onAdd} className="rounded-xl border border-line bg-raised px-3 py-2 text-left transition-colors hover:border-zinc-600 active:scale-[.98]">
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="tnum flex items-center justify-between text-lg font-bold">
        {value} <Plus size={14} className="text-lime" />
      </div>
    </button>
  );
}

// ---------------- Golf ----------------
export function GolfBody({ entry, upd }: { entry: WorkoutEntry; upd: Upd }) {
  const g = entry.golf!;
  const played = g.strokes.filter((s) => s > 0).length;
  const total = g.strokes.reduce((a, b) => a + b, 0);
  const parPlayed = g.par.reduce((a, p, i) => a + (g.strokes[i] > 0 ? p : 0), 0);
  const toPar = total - parPlayed;
  const half = (from: number) => (
    <div className="overflow-x-auto no-scrollbar">
      <table className="tnum w-full min-w-[420px] border-separate border-spacing-0 text-center text-xs">
        <thead>
          <tr className="text-muted">
            <th className="py-1 text-left font-medium">Hole</th>
            {Array.from({ length: 9 }, (_, i) => (
              <th key={i} className="font-medium">
                {from + i + 1}
              </th>
            ))}
            <th className="font-semibold text-zinc-300">{from === 0 ? 'Out' : 'In'}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="text-muted">
            <td className="py-1 text-left">Par</td>
            {g.par.slice(from, from + 9).map((p, i) => (
              <td key={i}>{p}</td>
            ))}
            <td className="text-zinc-300">{g.par.slice(from, from + 9).reduce((a, b) => a + b, 0)}</td>
          </tr>
          <tr>
            <td className="py-1 text-left text-muted">Score</td>
            {g.strokes.slice(from, from + 9).map((s, i) => {
              const h = from + i;
              const diff = s - g.par[h];
              return (
                <td key={i} className="px-0.5">
                  <button
                    className={cx(
                      'h-8 w-8 rounded-lg border text-sm font-bold',
                      s === 0 ? 'border-line text-dim' : diff < 0 ? 'border-lime bg-lime/15 text-lime' : diff === 0 ? 'border-zinc-500 text-zinc-100' : 'border-amber/60 bg-amber/10 text-amber',
                    )}
                    onClick={() => upd((e) => (e.golf!.strokes[h] = s === 0 ? g.par[h] : s >= 9 ? 0 : s + 1))}
                    onContextMenu={(ev) => {
                      ev.preventDefault();
                      upd((e) => (e.golf!.strokes[h] = Math.max(0, s - 1)));
                    }}
                    aria-label={`Hole ${h + 1} strokes`}
                  >
                    {s || '-'}
                  </button>
                </td>
              );
            })}
            <td className="font-bold">{g.strokes.slice(from, from + 9).reduce((a, b) => a + b, 0) || '-'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
  return (
    <div>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-line bg-raised px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-muted">Holes</div>
          <div className="tnum text-lg font-bold">{played}/18</div>
        </div>
        <div className="rounded-xl border border-line bg-raised px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-muted">Strokes</div>
          <div className="tnum text-lg font-bold">{total}</div>
        </div>
        <div className="rounded-xl border border-line bg-raised px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-muted">To par</div>
          <div className={cx('tnum text-lg font-bold', toPar < 0 ? 'text-lime' : toPar > 0 ? 'text-amber' : '')}>{played ? (toPar > 0 ? `+${toPar}` : toPar === 0 ? 'E' : toPar) : '-'}</div>
        </div>
      </div>
      <div className="grid gap-2 rounded-2xl border border-line bg-raised p-3">
        {half(0)}
        {half(9)}
        <p className="text-[11px] text-muted">Tap a hole to add a stroke (first tap sets par). Right-click or tap past 9 to reset.</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] uppercase tracking-wide text-muted">
        <label className="rounded-xl border border-line bg-raised px-2 py-1.5">
          Fairways hit
          <NumberStepper value={g.fairways} max={14} onChange={(v) => upd((e) => (e.golf!.fairways = Math.round(v)))} />
        </label>
        <label className="rounded-xl border border-line bg-raised px-2 py-1.5">
          Greens in reg.
          <NumberStepper value={g.greens} max={18} onChange={(v) => upd((e) => (e.golf!.greens = Math.round(v)))} />
        </label>
      </div>
    </div>
  );
}

// ---------------- Court (basketball / futsal / football / volleyball) ----------------
export function CourtBody({ entry, ex, upd }: { entry: WorkoutEntry; ex: Exercise; upd: Upd }) {
  const now = useNow(1000);
  const c = entry.court!;
  const [runningSince, setRunningSince] = useState<number | null>(null);
  const live = runningSince ? (now - runningSince) / 1000 : 0;
  const dur = c.durationSec + live;
  const isBasket = ex.id === 'basketball';
  const isVolley = ex.id === 'volleyball';
  const toggle = () => {
    if (runningSince) {
      const add = Math.round((Date.now() - runningSince) / 1000);
      upd((e) => (e.court!.durationSec += add));
      setRunningSince(null);
    } else setRunningSince(Date.now());
  };
  const intensity = Math.min(1, c.sprints / Math.max(1, dur / 60) / 1.2);
  return (
    <div className="grid gap-3 md:grid-cols-[1fr_170px]">
      <div>
        <div className="flex items-center justify-between rounded-2xl border border-line bg-raised p-3">
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted">Total time</div>
            <div className="tnum text-3xl font-bold">{fmtClock(dur)}</div>
          </div>
          <button className={runningSince ? 'btn-ghost' : 'btn-cyan'} onClick={toggle}>
            {runningSince ? <Pause size={16} /> : <Play size={16} />} {runningSince ? 'Pause' : 'Start'}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Counter label={isBasket ? 'Points' : isVolley ? 'Kills' : 'Goals'} value={c.points} onAdd={() => upd((e) => (e.court!.points += 1))} />
          <Counter label="Sprint bursts" value={c.sprints} onAdd={() => upd((e) => (e.court!.sprints += 1))} />
          <Counter label="Assists" value={c.assists} onAdd={() => upd((e) => (e.court!.assists += 1))} />
        </div>
        {isBasket && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="btn-ghost py-2 text-xs" onClick={() => upd((e) => (e.court!.points += 2))}>
              +2 Field goal
            </button>
            <button className="btn-ghost py-2 text-xs" onClick={() => upd((e) => (e.court!.points += 3))}>
              +3 Three-pointer
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-raised p-3">
        <Donut
          size={130}
          thickness={14}
          segments={[
            { value: 1 - intensity, color: '#A3E635' },
            { value: intensity * 0.6, color: '#F59E0B' },
            { value: intensity * 0.4, color: '#EF4444' },
          ]}
        >
          <div>
            <div className="tnum text-xl font-bold">{Math.round(intensity * 100)}%</div>
            <div className="text-[10px] text-muted">Intensity</div>
          </div>
        </Donut>
      </div>
    </div>
  );
}

export function DurationBody({ entry, upd }: { entry: WorkoutEntry; upd: Upd }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3">
      <label className="text-xs text-muted">
        Duration (min)
        <NumberStepper value={entry.durationMin ?? 30} max={600} onChange={(v) => upd((e) => (e.durationMin = Math.round(v)))} />
      </label>
      <label className="text-xs text-muted">
        Notes
        <input className="input py-2" placeholder="Rounds, drills, how it felt…" value={entry.note ?? ''} onChange={(e) => upd((x) => (x.note = e.target.value))} />
      </label>
    </div>
  );
}

// ---------------- Plate calculator ----------------
const PLATES: { kg: number; color: string; h: number }[] = [
  { kg: 25, color: '#EF4444', h: 92 },
  { kg: 20, color: '#5ED6B4', h: 92 },
  { kg: 15, color: '#F59E0B', h: 80 },
  { kg: 10, color: '#A3E635', h: 68 },
  { kg: 5, color: '#e4e4e7', h: 52 },
  { kg: 2.5, color: '#71717a', h: 42 },
  { kg: 1.25, color: '#a1a1aa', h: 34 },
];

export function platesFor(total: number, bar: number) {
  let side = Math.max(0, (total - bar) / 2);
  const out: number[] = [];
  for (const p of PLATES) {
    while (side >= p.kg - 1e-9) {
      out.push(p.kg);
      side -= p.kg;
    }
  }
  return { plates: out, remainder: Math.round(side * 2 * 100) / 100 };
}

export function PlateCalculator({ open, initial, onClose }: { open: boolean; initial: number; onClose: () => void }) {
  const [total, setTotal] = useState(initial);
  const [bar, setBar] = useState(20);
  const { plates, remainder } = platesFor(total, bar);
  const layout = (dir: 1 | -1, start: number) => {
    let x = start;
    return plates.map((kg) => {
      const p = PLATES.find((q) => q.kg === kg)!;
      const w = kg >= 10 ? 12 : 8;
      const px = dir === 1 ? x : x - w;
      x = dir === 1 ? x + w + 2 : x - w - 2;
      return { kg, w, h: p.h, color: p.color, x: px };
    });
  };
  const right = layout(1, 290);
  const left = layout(-1, 110);
  return (
    <Modal open={open} onClose={onClose} title="Barbell Plate Calculator" subtitle="Plates per side for your target total" size="sm">
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3 text-xs text-muted">
          <label>
            Target total (kg)
            <NumberStepper value={total} step={2.5} max={500} onChange={setTotal} />
          </label>
          <label>
            Bar weight
            <div className="mt-0.5 grid grid-cols-3 gap-1">
              {[20, 15, 10].map((b) => (
                <button key={b} onClick={() => setBar(b)} className={cx('tnum rounded-lg border py-2 text-sm font-semibold', bar === b ? 'border-lime bg-lime text-obsidian' : 'border-line bg-raised text-zinc-300')}>
                  {b}
                </button>
              ))}
            </div>
          </label>
        </div>
        <div className="mt-5 rounded-2xl border border-line bg-raised p-3">
          <svg viewBox="0 0 400 120" className="w-full">
            <rect x="10" y="56" width="380" height="8" rx="4" fill="#a1a1aa" />
            <rect x="112" y="48" width="10" height="24" rx="2" fill="#71717a" />
            <rect x="278" y="48" width="10" height="24" rx="2" fill="#71717a" />
            {[...left, ...right].map((p, i) => (
              <rect key={i} x={p.x} y={60 - p.h / 2} width={p.w} height={p.h} rx={3} fill={p.color} />
            ))}
          </svg>
          <div className="tnum mt-1 text-center text-2xl font-bold">
            {total} kg <span className="text-sm font-medium text-muted">total</span>
          </div>
        </div>
        <div className="mt-4">
          <div className="eyebrow mb-2">Each side</div>
          {plates.length === 0 ? (
            <p className="text-sm text-muted">Just the bar.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {PLATES.filter((p) => plates.includes(p.kg)).map((p) => (
                <span key={p.kg} className="tnum flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold">
                  <span className="h-4 w-2 rounded-sm" style={{ background: p.color }} />
                  {plates.filter((x) => x === p.kg).length} × {p.kg} kg
                </span>
              ))}
            </div>
          )}
          {remainder > 0 && <p className="mt-2 text-xs text-amber">{remainder} kg can’t be loaded with standard plates.</p>}
        </div>
      </div>
    </Modal>
  );
}

// ---------------- Exercise swap ----------------
export function SwapModal({ entry, onClose, onSwap }: { entry: WorkoutEntry | null; onClose: () => void; onSwap: (exId: string) => void }) {
  const { state } = useStore();
  const toast = useToast();
  const ex = entry ? findExercise(entry.exerciseId, state.customExercises) : null;
  const alts = useMemo(() => {
    if (!ex) return [];
    return EXERCISES.filter((e) => e.id !== ex.id && e.category === ex.category && (e.group === ex.group || e.primary.some((m) => ex.primary.includes(m))))
      .map((e) => ({ e, score: e.primary.filter((m) => ex.primary.includes(m)).length * 2 + (e.equipment !== ex.equipment ? 1 : 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [ex]);
  return (
    <Modal open={!!entry} onClose={onClose} title="Quick Exercise Swap" subtitle={ex ? `Equipment busy? Alternatives for ${ex.name}` : undefined} size="sm">
      <ul className="grid gap-2 p-4">
        {alts.map(({ e }) => (
          <li key={e.id}>
            <button
              onClick={() => {
                onSwap(e.id);
                toast(`Swapped to ${e.name}`);
                onClose();
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:border-lime/50"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime/10 text-lime">
                <Repeat size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{e.name}</span>
                <span className="block truncate text-xs text-muted">
                  {e.equipment} · {e.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}
                </span>
              </span>
            </button>
          </li>
        ))}
        {alts.length === 0 && <li className="py-6 text-center text-sm text-muted">No close alternatives found.</li>}
      </ul>
    </Modal>
  );
}

