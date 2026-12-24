'use client';

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { cx } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/** Fades and lifts its children into view the first time they scroll on screen. */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
  id,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: ElementType;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} id={id} className={cx('reveal', className)} data-shown={shown} style={{ '--d': delay } as CSSProperties}>
      {children}
    </Tag>
  );
}

/** Headline whose words rise out of a mask one after another. */
export function SplitText({ text: raw, className, delay = 0, keep = false }: { text: string; className?: string; delay?: number; /** keep the English text in every language */ keep?: boolean }) {
  const t = useT();
  const text = keep ? raw : t(raw);
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text} translate="no">
      {words.map((w, i) => (
        <span key={`${w}-${i}`} className="split-word" aria-hidden>
          <span style={{ '--w': i + delay } as CSSProperties}>{w}</span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}

/** Counts up to a value when it becomes visible. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-US'), duration = 1200, className }: { value: number; format?: (n: number) => string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const run = () => {
      if (reduce) {
        setN(value);
        from.current = value;
        return;
      }
      const start = performance.now();
      const a = from.current;
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / duration);
        const e = 1 - Math.pow(2, -10 * p);
        setN(a + (value - a) * (p === 1 ? 1 : e));
        if (p < 1) raf = requestAnimationFrame(tick);
        else from.current = value;
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        run();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);
  return (
    <span ref={ref} className={className}>
      {format(n)}
    </span>
  );
}

/** Endless ticker strip. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-8">
          <span>{t}</span>
          <span className="h-1.5 w-1.5 rotate-45 bg-lime" />
        </span>
      ))}
    </div>
  );
  return (
    <div className={cx('relative flex overflow-hidden', className)} aria-hidden>
      <div className="flex w-max animate-marquee">
        {row}
        {row}
      </div>
    </div>
  );
}

/** Desktop-only custom cursor with a lagging ring, plus card spotlight tracking. */
/** Soft light that follows the mouse inside cards. The system cursor stays normal. */
export function CardSpotlight() {
  useEffect(() => {
    let lastCard: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const card = (e.target as HTMLElement | null)?.closest?.('.card') as HTMLElement | null;
      if (lastCard && lastCard !== card) {
        lastCard.style.removeProperty('--mx');
        lastCard.style.removeProperty('--my');
      }
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      lastCard = card;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);
  return null;
}

/** Heart-rate style line that draws itself on a loop. */
export function PulseLine({ className, color = '#A3E635' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 600 120" className={className} preserveAspectRatio="none" aria-hidden>
      <path d="M0 70 H170 L190 70 L205 30 L222 104 L240 14 L258 86 L270 70 H600" fill="none" stroke={color} strokeOpacity=".16" strokeWidth="2" />
      <path
        d="M0 70 H170 L190 70 L205 30 L222 104 L240 14 L258 86 L270 70 H600"
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className="line-draw"
        style={{ filter: `drop-shadow(0 0 6px ${color})` }}
      />
    </svg>
  );
}

/** Large numbered section heading, e.g. "01 Routines". */
export function SectionHead({ index, title, sub, action }: { index: string; title: string; sub?: string; action?: ReactNode }) {
  return (
    <Reveal className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <span className="num text-sm text-lime">{index}</span>
          <h2 className="display text-[28px] md:text-[34px]">{title}</h2>
        </div>
        {sub && <p className="mt-1 t2">{sub}</p>}
      </div>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </Reveal>
  );
}
