'use client';

/**
 * Liquid glass tab bar, adapted from the 21st.dev "LiquidGlassTabBar" for TRAAX.
 *
 * The original draws a fixed 1920x1080 stage with three tabs. Here the same idea, a glass
 * lens that springs between tabs with a little overshoot, runs on a real responsive bar
 * with any number of tabs. The lens refracts what is behind it (backdrop filter), has a
 * bright rim and a teal and lime colour fringe on its sides, and stretches while it moves
 * so it feels liquid.
 */
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { cx } from '@/lib/utils';

export interface LiquidTab {
  key: string;
  label: string;
  icon: ReactNode;
  href?: string;
  onSelect?: () => void;
  /** Draws the tab as a solid accent button, like the start workout button. */
  accent?: boolean;
  ariaLabel?: string;
}

// damped spring, about 14 percent overshoot, peak near 0.33 s (same curve as the original)
const Z = 0.53;
const WN = 11.1;
const WD = WN * Math.sqrt(1 - Z * Z);
const K = Z / Math.sqrt(1 - Z * Z);
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-Z * WN * t) * (Math.cos(WD * t) + K * Math.sin(WD * t)));

export function LiquidGlassTabBar({ tabs, activeIndex, className }: { tabs: LiquidTab[]; activeIndex: number; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const slots = useRef<(HTMLElement | null)[]>([]);
  const pos = useRef({ x: 0, w: 0, shown: false });
  const raf = useRef(0);
  const pressed = useRef(false);

  const target = useCallback(() => {
    const b = bar.current;
    const el = activeIndex >= 0 ? slots.current[activeIndex] : null;
    if (!b || !el) return null;
    const br = b.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const w = Math.min(r.width + 10, 86);
    return { x: r.left - br.left + r.width / 2 - w / 2, w };
  }, [activeIndex]);

  const paint = useCallback((x: number, w: number, v: number) => {
    const l = lens.current;
    if (!l) return;
    const stretch = Math.min(0.32, Math.abs(v) / 2600);
    const squash = Math.min(0.1, Math.abs(v) / 9000);
    const press = pressed.current ? 1.07 : 1;
    l.style.width = `${w}px`;
    l.style.transform = `translate3d(${x}px,-50%,0) scale(${(1 + stretch) * press}, ${(1 - squash) * press})`;
  }, []);

  // jump into place on first layout and on resize, spring on tab changes
  useLayoutEffect(() => {
    const t = target();
    const l = lens.current;
    if (!l) return;
    if (!t) {
      l.style.opacity = '0';
      pos.current.shown = false;
      return;
    }
    l.style.opacity = '1';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!pos.current.shown || reduce) {
      pos.current = { x: t.x, w: t.w, shown: true };
      paint(t.x, t.w, 0);
      return;
    }
    const from = { ...pos.current };
    const t0 = performance.now();
    let last = from.x;
    let lastT = t0;
    cancelAnimationFrame(raf.current);
    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      const p = s > 1.2 ? 1 : spring(s);
      const x = from.x + (t.x - from.x) * p;
      const w = from.w + (t.w - from.w) * p;
      const v = ((x - last) / Math.max(1, now - lastT)) * 1000;
      last = x;
      lastT = now;
      pos.current = { x, w, shown: true };
      paint(x, w, p === 1 ? 0 : v);
      if (p !== 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, paint]);

  useEffect(() => {
    const b = bar.current;
    if (!b) return;
    const ro = new ResizeObserver(() => {
      const t = target();
      if (!t) return;
      pos.current = { x: t.x, w: t.w, shown: true };
      paint(t.x, t.w, 0);
    });
    ro.observe(b);
    return () => ro.disconnect();
  }, [target, paint]);

  const press = (on: boolean) => {
    pressed.current = on;
    paint(pos.current.x, pos.current.w, 0);
  };

  return (
    <div
      ref={bar}
      className={cx('lgt-bar relative flex h-[62px] w-full items-center justify-between rounded-full px-1.5', className)}
      onPointerDown={() => press(true)}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onPointerLeave={() => press(false)}
    >
      <span ref={lens} className="lgt-lens" aria-hidden>
        <span className="lgt-fringe" />
      </span>
      {tabs.map((t, i) => {
        const on = i === activeIndex;
        const inner = t.accent ? (
          <span className={cx('lgt-accent relative grid h-11 w-11 place-items-center rounded-full', on && 'lgt-accent-on')}>{t.icon}</span>
        ) : (
          <>
            <span className="lgt-ic">{t.icon}</span>
            <span className="lgt-lbl">{t.label}</span>
          </>
        );
        const cls = cx('lgt-item relative z-[2] flex h-full flex-1 flex-col items-center justify-center', on && 'on');
        const ref = (el: HTMLElement | null) => {
          slots.current[i] = el;
        };
        return t.href ? (
          <Link key={t.key} ref={ref} href={t.href} className={cls} aria-label={t.ariaLabel ?? t.label} aria-current={on ? 'page' : undefined} onClick={t.onSelect}>
            {inner}
          </Link>
        ) : (
          <button key={t.key} ref={ref} type="button" className={cls} aria-label={t.ariaLabel ?? t.label} aria-pressed={on} onClick={t.onSelect}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

export default LiquidGlassTabBar;
