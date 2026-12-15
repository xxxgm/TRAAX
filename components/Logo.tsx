import { useId } from 'react';
import { cx } from '@/lib/utils';

export const BRAND_GREEN = '#A3E635';

/** The TRAAX "T" monogram. Geometry is traced from the official logo spec. */
export function Monogram({ size = 32, color = '#FFFFFF', accent = BRAND_GREEN, className }: { size?: number; color?: string; accent?: string; className?: string }) {
  return (
    <svg width={size} height={size * (257 / 310)} viewBox="155 205 310 257" className={className} aria-hidden>
      <polygon points="190,205 293,205 276,250 155,250" fill={color} />
      <polygon points="301,205 336,205 336,462 288,462 288,239.4" fill={color} />
      <polygon points="370,205 465,205 432,250 362,250" fill={accent} />
    </svg>
  );
}

/** Full TRAAX wordmark. `height` is the cap height in px. */
export function Wordmark({ height = 18, color = '#FFFFFF', accent = BRAND_GREEN, className }: { height?: number; color?: string; accent?: string; className?: string }) {
  const id = useId().replace(/:/g, '');
  const sw = 20;
  return (
    <svg height={height} width={height * (953 / 182)} viewBox="0 0 953 182" className={cx('shrink-0', className)} role="img" aria-label="TRAAX">
      <clipPath id={`wm${id}`}>
        <rect x="-2" y="0" width="960" height="182" />
      </clipPath>
      <g clipPath={`url(#wm${id})`} fill="none" stroke={color} strokeWidth={sw}>
        <polygon points="18,0 119,0 108,28 0,28" fill={color} stroke="none" />
        <rect x="73" y="10" width="30" height="172" fill={color} stroke="none" />
        <polygon points="129,0 177,0 159,28 111,28" fill={accent} stroke="none" />
        <path d="M210,192 V10 H278 a41.5,41.5 0 0 1 0,83 H210" />
        <path d="M278,93 L340,192" />
        <path d="M391,196 L470.5,-14 L550,196" strokeMiterlimit={12} />
        <path d="M593,196 L672.5,-14 L752,196" strokeMiterlimit={12} />
        <path d="M792,-8 L947,190 M947,-8 L792,190" />
      </g>
    </svg>
  );
}

/** Monogram + wordmark lockup used in the app chrome. */
export function Logo({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center', className)}>
      <Wordmark height={size} />
    </span>
  );
}

/** Rounded app tile, deep teal like the app icon. */
export function AppIcon({ size = 72 }: { size?: number }) {
  return (
    <span
      className="inline-grid place-items-center rounded-[28%] border border-white/10"
      style={{
        width: size,
        height: size,
        background: 'radial-gradient(120% 120% at 30% 20%, #1F5A52 0%, #0F3F3F 55%, #071F1F 100%)',
        boxShadow: '0 18px 50px rgba(15,63,63,.55), inset 0 1px 0 rgba(255,255,255,.08)',
      }}
    >
      <Monogram size={size * 0.5} />
    </span>
  );
}
