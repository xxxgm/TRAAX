import { useId } from 'react';
import { cx } from '@/lib/utils';

export const BRAND_GREEN = '#A3E635';

/**
 * The TRAAX "T" monogram, traced from the official mark: one white shape (slanted bar with
 * the stem hanging under it) and the lime slanted tab on the right.
 */
export const MONO_WHITE = '21,21 80,21 74,37 71,37 71,128 54,128 54,37 11,37';
export const MONO_GREEN = '86,21 113,21 103,37 77,37';
export const MONO_VIEWBOX = '11 21 102 107';

export function Monogram({ size = 32, color = '#FFFFFF', accent = BRAND_GREEN, className }: { size?: number; color?: string; accent?: string; className?: string }) {
  return (
    <svg width={size} height={size * (107 / 102)} viewBox={MONO_VIEWBOX} className={className} aria-hidden>
      <polygon points={MONO_WHITE} fill={color} />
      <polygon points={MONO_GREEN} fill={accent} />
    </svg>
  );
}

/** The monogram scaled to the wordmark cap height (182), so both T are identical. */
export const WM_T_WHITE = '17,0 117.4,0 107.2,27.2 102.1,27.2 102.1,182 73.1,182 73.1,27.2 0,27.2';
export const WM_T_GREEN = '127.6,0 173.5,0 156.5,27.2 112.3,27.2';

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
        <polygon points={WM_T_WHITE} fill={color} stroke="none" />
        <polygon points={WM_T_GREEN} fill={accent} stroke="none" />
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

/** Rounded app tile, black with a soft slanted light like the app icon. */
export function AppIcon({ size = 72 }: { size?: number }) {
  return (
    <span
      className="inline-grid place-items-center rounded-[28%] border border-white/10"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(112deg, #090909 0%, #171717 28%, #2E2E2E 50%, #171717 72%, #060606 100%)',
        boxShadow: '0 18px 50px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08)',
      }}
    >
      <Monogram size={size * 0.5} />
    </span>
  );
}
