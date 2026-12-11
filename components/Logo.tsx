import { cx } from '@/lib/utils';

/** Symmetrical Dumbbell-T monogram: the T crossbar is a barbell with plates on both ends. */
export function Monogram({ size = 32, color = '#A3E635', glow = false }: { size?: number; color?: string; glow?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden style={glow ? { filter: `drop-shadow(0 0 8px ${color}99)` } : undefined}>
      <rect x="3" y="14" width="5" height="22" rx="2" fill={color} />
      <rect x="10" y="10" width="6" height="30" rx="2.2" fill={color} />
      <rect x="48" y="10" width="6" height="30" rx="2.2" fill={color} />
      <rect x="56" y="14" width="5" height="22" rx="2" fill={color} />
      <rect x="16" y="21.5" width="32" height="7" rx="2" fill={color} />
      <path d="M27.5 28h9v26.5a3 3 0 0 1-3 3h-3a3 3 0 0 1-3-3V28Z" fill={color} />
    </svg>
  );
}

export function Wordmark({ className, outline = false }: { className?: string; outline?: boolean }) {
  return (
    <span className={cx('select-none font-black tracking-[-0.02em]', className)} style={outline ? { WebkitTextStroke: '1px #fff', color: 'transparent' } : undefined}>
      TR<span className="text-lime">AA</span>X
    </span>
  );
}

export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <Monogram size={size} />
      <Wordmark className="text-[22px] leading-none" />
    </span>
  );
}

export function AppIcon({ size = 72 }: { size?: number }) {
  return (
    <span
      className="inline-grid place-items-center rounded-[26%] border border-white/10"
      style={{
        width: size,
        height: size,
        background: 'radial-gradient(120% 120% at 30% 20%, #26262a 0%, #0f0f11 60%)',
        boxShadow: '0 12px 40px rgba(163,230,53,.18), inset 0 1px 0 rgba(255,255,255,.06)',
      }}
    >
      <Monogram size={size * 0.62} glow />
    </span>
  );
}
