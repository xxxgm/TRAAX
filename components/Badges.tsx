'use client';

import { Camera, Dumbbell, Flame, Footprints, Lock, Trophy, Weight, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { WorkoutLog } from '@/lib/types';
import { cx, fmtNum, weeklyStreaks, workoutDistance } from '@/lib/utils';
import { Avatar, Modal } from './ui';

// ---------------------------------------------------------------- developer check
/** Verified seal for TRAAX developers. */
export function DevCheck({ size = 16, className, label = true }: { size?: number; className?: string; label?: boolean }) {
  const id = useId().replace(/:/g, '');
  // 12 point scalloped seal
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 50 : 42;
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={cx('dev-check inline-block shrink-0', className)} role="img" aria-label={label ? 'Verified TRAAX Developer' : undefined} aria-hidden={!label}>
      {label && <title>TRAAX Developer</title>}
      <defs>
        <linearGradient id={`dc${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E4FF8A" />
          <stop offset="0.5" stopColor="#A3E635" />
          <stop offset="1" stopColor="#3FBF9A" />
        </linearGradient>
      </defs>
      <polygon points={pts.join(' ')} fill={`url(#dc${id})`} strokeLinejoin="round" stroke={`url(#dc${id})`} strokeWidth="6" />
      <path d="M31 51 L45 64 L70 37" fill="none" stroke="#06100D" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Name followed by the developer seal when it applies. */
export function NameWithCheck({ name, dev, size = 15, className }: { name: ReactNode; dev?: boolean; size?: number; className?: string }) {
  return (
    <span className={cx('inline-flex min-w-0 items-center gap-1', className)}>
      <span className="truncate" translate={typeof name === 'string' && name !== 'You' ? 'no' : undefined}>
        {name}
      </span>
      {dev && <DevCheck size={size} />}
    </span>
  );
}

// ---------------------------------------------------------------- workout badges
export interface BadgeDef {
  id: string;
  name: string;
  how: string;
  icon: LucideIcon;
  value: number;
  goal: number;
  unit: string;
  /** rim highlight, rim mid, face */
  tone: [string, string, string];
}

/** Developers of TRAAX have every badge, everyone else earns them. */
export function computeBadges(workouts: WorkoutLog[], dev = false, now = new Date()): BadgeDef[] {
  const streak = weeklyStreaks(workouts, now).longest;
  const prs = workouts.reduce((a, w) => a + w.prs.length, 0);
  const km = workouts.reduce((a, w) => a + workoutDistance(w), 0);
  const kg = workouts.reduce((a, w) => a + (w.volume || 0), 0);
  const all: BadgeDef[] = [
    { id: 'first', name: 'First Rep', how: 'Log your first workout', icon: Dumbbell, value: workouts.length, goal: 1, unit: 'workout', tone: ['#E8FFB0', '#A3E635', '#1E3A12'] },
    { id: 'flame', name: 'Streak Flame', how: 'Hit 3 sessions a week for 4 weeks in a row', icon: Flame, value: streak, goal: 4, unit: 'weeks', tone: ['#FFE0A3', '#FF8A3D', '#45160A'] },
    { id: 'pr', name: 'PR Hunter', how: 'Set 10 personal records', icon: Trophy, value: prs, goal: 10, unit: 'PRs', tone: ['#FFF3B8', '#E9B949', '#3D2A05'] },
    { id: 'road', name: 'Road Runner', how: 'Cover a marathon, 42.2 km in total', icon: Footprints, value: Math.round(km * 10) / 10, goal: 42.2, unit: 'km', tone: ['#C9FFF0', '#5ED6B4', '#08302A'] },
    { id: 'iron', name: 'Iron 10K', how: 'Lift 10,000 kg of total volume', icon: Weight, value: Math.round(kg), goal: 10000, unit: 'kg', tone: ['#E4ECF5', '#8FA3B8', '#18222D'] },
  ];
  return dev ? all.map((b) => ({ ...b, value: Math.max(b.value, b.goal) })) : all;
}

const HEX = 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

/** A single hexagonal medallion with a metal rim and a light sweep. */
export function Medal({ b, size = 38, delay = 0, onClick }: { b: BadgeDef; size?: number; delay?: number; onClick?: () => void }) {
  const earned = b.value >= b.goal;
  const Icon = b.icon;
  const [hi, mid, face] = b.tone;
  const style = { width: size, height: size, '--d': `${delay}s`, '--glow': mid } as CSSProperties;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${b.name}${earned ? ', earned' : ', locked'}`}
      className={cx('medal relative grid place-items-center transition-transform active:scale-90', earned ? 'medal-on' : 'medal-off')}
      style={style}
    >
      <span className="absolute inset-0" style={{ clipPath: HEX, background: earned ? `conic-gradient(from 210deg, ${hi}, ${mid}, ${face}, ${mid}, ${hi}, ${mid}, ${hi})` : 'conic-gradient(from 210deg, #4b5563, #27313a, #4b5563, #1f2937, #4b5563)' }} />
      <span
        className="absolute overflow-hidden"
        style={{ inset: size * 0.1, clipPath: HEX, background: earned ? `radial-gradient(120% 90% at 50% 15%, ${mid} 0%, ${face} 70%)` : 'radial-gradient(120% 90% at 50% 15%, #2a333b 0%, #11171c 70%)' }}
      >
        {earned && <span className="medal-shine" />}
      </span>
      <Icon size={size * 0.42} strokeWidth={2.2} className="relative" style={{ color: earned ? '#fff' : '#6b7785', filter: earned ? `drop-shadow(0 1px 2px ${face})` : undefined }} />
      {!earned && (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full border border-black bg-zinc-800" style={{ width: size * 0.38, height: size * 0.38 }}>
          <Lock size={size * 0.2} className="text-zinc-400" />
        </span>
      )}
    </button>
  );
}

/** Profile photo framed by a spinning halo and five workout medals. */
export function BadgeHalo({
  name,
  src,
  badges,
  dev,
  size = 104,
  onPhoto,
  onPick,
  onBadge,
}: {
  name: string;
  src?: string;
  badges: BadgeDef[];
  dev?: boolean;
  size?: number;
  onPhoto?: () => void;
  onPick?: () => void;
  onBadge?: (b: BadgeDef) => void;
}) {
  const box = Math.round(size * 1.74);
  const orbit = size * 0.73;
  const medal = Math.round(size * 0.36);
  const angles = [-126, -54, 18, 90, 162];
  const earned = badges.filter((b) => b.value >= b.goal).length;
  return (
    <div className="relative shrink-0" style={{ width: box, height: box }}>
      {/* soft glow, brighter as more badges are earned */}
      <span
        className="pointer-events-none absolute inset-[14%] rounded-full blur-2xl"
        style={{ background: dev ? 'radial-gradient(circle, rgba(163,230,53,.45), transparent 70%)' : 'radial-gradient(circle, rgba(94,214,180,.35), transparent 70%)', opacity: 0.4 + earned * 0.12 }}
      />
      {/* faint orbit track */}
      <span className="pointer-events-none absolute rounded-full border border-dashed border-white/10" style={{ inset: box / 2 - orbit }} />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: size + 12, height: size + 12 }}>
        <span className={cx('halo-ring absolute inset-0 rounded-full', dev && 'halo-dev')} />
        <button
          type="button"
          onClick={onPhoto}
          className="absolute inset-[5px] overflow-hidden rounded-full border-2 border-[#0b1311] transition-transform active:scale-95"
          aria-label="Profile photo"
        >
          <Avatar name={name} me size={size - 2} src={src} />
        </button>
        {onPick && (
          <button
            type="button"
            onClick={onPick}
            aria-label="Change profile photo"
            className="absolute grid place-items-center rounded-full border-2 border-[#0b1311] bg-white text-black shadow-lg transition-transform hover:scale-105 active:scale-90"
            style={{ width: size * 0.28, height: size * 0.28, left: '6%', bottom: '6%' }}
          >
            <Camera size={size * 0.14} />
          </button>
        )}
        {dev && (
          <span className="absolute drop-shadow-[0_2px_6px_rgba(0,0,0,.6)]" style={{ right: '3%', bottom: '3%' }}>
            <DevCheck size={Math.round(size * 0.3)} />
          </span>
        )}
      </div>
      {badges.slice(0, 5).map((b, i) => {
        const a = (angles[i] * Math.PI) / 180;
        return (
          <span key={b.id} className="absolute" style={{ left: box / 2 + orbit * Math.cos(a) - medal / 2, top: box / 2 + orbit * Math.sin(a) - medal / 2 }}>
            <Medal b={b} size={medal} delay={i * 0.45} onClick={() => onBadge?.(b)} />
          </span>
        );
      })}
    </div>
  );
}

/** Sheet listing every badge with its progress. */
export function BadgesSheet({ open, onClose, badges, dev, focus }: { open: boolean; onClose: () => void; badges: BadgeDef[]; dev?: boolean; focus?: string | null }) {
  const earned = useMemo(() => badges.filter((b) => b.value >= b.goal).length, [badges]);
  return (
    <Modal open={open} onClose={onClose} title="Badges" subtitle={`${earned} of ${badges.length} earned`} size="sm">
      <div className="grid gap-2.5 p-4">
        {dev && (
          <div className="flex items-center gap-3 rounded-2xl border border-lime/30 bg-lime/[0.07] p-3">
            <span className="grid h-12 w-12 place-items-center">
              <DevCheck size={40} />
            </span>
            <div className="min-w-0">
              <div className="t1">TRAAX Developer</div>
              <div className="t2">Verified creator of TRAAX</div>
            </div>
          </div>
        )}
        {badges.map((b, i) => {
          const done = b.value >= b.goal;
          const pct = Math.min(100, (b.value / b.goal) * 100);
          return (
            <div key={b.id} className={cx('flex items-center gap-3 rounded-2xl border p-3 transition-colors', focus === b.id ? 'border-white/25 bg-white/[0.05]' : 'border-line bg-raised/50')}>
              <Medal b={b} size={48} delay={i * 0.3} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="t1">{b.name}</span>
                  <span className={cx('text-[11px] font-semibold', done ? 'text-lime' : 'text-muted')}>{done ? 'Earned' : `${fmtNum(Math.min(b.value, b.goal), b.unit === 'km' ? 1 : 0)} / ${fmtNum(b.goal, b.unit === 'km' ? 1 : 0)} ${b.unit}`}</span>
                </div>
                <div className="mt-0.5 t2">{b.how}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                  <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${b.tone[1]}, ${b.tone[0]})` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/** Small helper so views can open the sheet on a given badge. */
export function useBadgeSheet() {
  const [focus, setFocus] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  return { open, focus, show: (id?: string) => (setFocus(id ?? null), setOpen(true)), close: () => setOpen(false) };
}
