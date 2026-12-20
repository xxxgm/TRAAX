'use client';

import { AlertTriangle, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/utils';

// ---------------- Modal / Sheet ----------------
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  footer,
  bare = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: ReactNode;
  bare?: boolean;
}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open || typeof document === 'undefined') return null;
  const w = { sm: 'md:max-w-md', md: 'md:max-w-xl', lg: 'md:max-w-3xl', xl: 'md:max-w-5xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <button aria-label="Close" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className={cx(
          'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] border border-white/[0.08] bg-[#0f1615]/[0.88] shadow-2xl backdrop-blur-2xl animate-sheet-up md:rounded-[28px] md:animate-scale-in',
          w,
        )}
      >
        <div className="pointer-events-none absolute left-1/2 top-2.5 z-10 h-1 w-10 -translate-x-1/2 rounded-full bg-zinc-600 md:hidden" aria-hidden />
        {!bare && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 pb-4 pt-7 md:pt-5">
            <div className="min-w-0">
              {title && <h2 className="display text-[22px]">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            </div>
            <button onClick={onClose} className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-zinc-400 hover:text-white" aria-label="Close dialog">
              <X size={18} />
            </button>
          </div>
        )}
        <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain', !footer && 'pb-[calc(env(safe-area-inset-bottom)+var(--nb))] md:pb-0')}>{children}</div>
        {footer && <div className="border-t border-line bg-[#0f1615] p-4 pb-[calc(max(1rem,env(safe-area-inset-bottom))+var(--nb))] md:pb-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------- Confirm ----------------
export interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

/**
 * Asks before a destructive action. Returns [confirm, dialog]: render the dialog once and
 * `await confirm({...})`, which resolves true for yes and false for no.
 */
export function useConfirm() {
  const [req, setReq] = useState<{ opts: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const confirm = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setReq({ opts, resolve })), []);
  const done = useCallback(
    (v: boolean) => {
      if (!req || leaving) return;
      setLeaving(true);
      // let the dialog play its exit before the action runs
      window.setTimeout(() => {
        req.resolve(v);
        setReq(null);
        setLeaving(false);
      }, 160);
    },
    [req, leaving],
  );
  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done(false);
      if (e.key === 'Enter') done(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [req, done]);

  const dialog =
    req && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed inset-0 z-[95] flex items-end justify-center p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label={req.opts.title}>
            <button aria-label="Dismiss" tabIndex={-1} className={cx('absolute inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-150', leaving ? 'opacity-0' : 'animate-fade-in')} onClick={() => done(false)} />
            <div
              className={cx(
                'relative w-full max-w-sm rounded-[28px] border border-white/[0.08] bg-[#0f1615]/95 p-5 text-center shadow-2xl backdrop-blur-2xl transition-all duration-150',
                leaving ? 'translate-y-2 scale-95 opacity-0' : 'animate-confirm-in',
              )}
            >
              <span className={cx('mx-auto grid h-12 w-12 place-items-center rounded-full', req.opts.danger ? 'bg-alert/15 text-alert' : 'bg-lime/15 text-lime')}>
                <AlertTriangle size={22} />
              </span>
              <h2 className="display mt-3 text-[21px] leading-tight">{req.opts.title}</h2>
              {req.opts.body && <div className="mt-1.5 text-sm text-muted">{req.opts.body}</div>}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button className="btn-ghost h-12" onClick={() => done(false)} autoFocus>
                  {req.opts.cancelLabel ?? 'No'}
                </button>
                <button className={cx('h-12 rounded-full font-semibold transition-transform active:scale-95', req.opts.danger ? 'bg-alert text-white' : 'btn-primary')} onClick={() => done(true)}>
                  {req.opts.confirmLabel ?? 'Yes'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;
  return [confirm, dialog] as const;
}

// ---------------- Toggle ----------------
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('focus-ring relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40', checked ? 'bg-lime' : 'bg-zinc-700')}
    >
      <span className={cx('absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-0')} />
    </button>
  );
}

// ---------------- Segmented ----------------
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  accent = 'lime',
}: {
  options: readonly T[] | { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  accent?: 'lime' | 'cyan';
}) {
  const opts = (options as (T | { value: T; label: ReactNode })[]).map((o) => (typeof o === 'string' ? { value: o as T, label: o as ReactNode } : o));
  return (
    <div className={cx('inline-flex rounded-xl border border-line bg-raised p-1', className)}>
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'focus-ring flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors',
            value === o.value ? (accent === 'lime' ? 'bg-lime text-obsidian' : 'bg-cyan text-obsidian') : 'text-zinc-400 hover:text-zinc-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------- Avatar ----------------
/** URL of a user's profile photo, or undefined when they have none. */
export function avatarUrl(id: string | undefined, v: number | undefined): string | undefined {
  return id && v ? `/api/users/${id}/avatar?v=${v}` : undefined;
}

export function Avatar({
  name,
  hue = 90,
  size = 36,
  online,
  me = false,
  src,
}: {
  name: string;
  hue?: number;
  size?: number;
  online?: boolean;
  me?: boolean;
  src?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const ini = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  const showImg = !!src && broken !== src;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} loading="lazy" decoding="async" onError={() => setBroken(src!)} className="h-full w-full rounded-full bg-raised object-cover" />
      ) : (
        <span
          className="grid h-full w-full place-items-center rounded-full font-bold"
          style={{
            background: me ? '#A3E635' : `linear-gradient(140deg, hsl(${hue} 55% 46%), hsl(${hue + 30} 50% 30%))`,
            color: me ? '#0A0A0B' : '#fff',
            fontSize: size * 0.36,
          }}
        >
          {ini}
        </span>
      )}
      {online !== undefined && (
        <span
          className={cx('absolute bottom-0 right-0 rounded-full border-2 border-[#161618]', online ? 'bg-lime' : 'bg-zinc-600')}
          style={{ width: size * 0.3, height: size * 0.3 }}
        />
      )}
    </span>
  );
}

// ---------------- Progress ----------------
export function Progress({ value, color = '#A3E635', className, height = 6 }: { value: number; color?: string; className?: string; height?: number }) {
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-zinc-800', className)} style={{ height }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

// ---------------- Card header ----------------
export function CardHead({ title, action, sub }: { title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="min-w-0">
        <h3 className="section-title">{title}</h3>
        {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, unit, accent, small }: { label: string; value: ReactNode; unit?: string; accent?: string; small?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={cx('tnum mt-0.5 truncate font-bold tracking-tight', small ? 'text-lg' : 'text-2xl')} style={{ color: accent }}>
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-muted">{unit}</span>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-raised text-muted">{icon}</div>
      <div className="font-semibold">{title}</div>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pill({ children, color = '#A3E635', className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide', className)}
      style={{ color, background: `${color}1F`, border: `1px solid ${color}40` }}
    >
      {children}
    </span>
  );
}

export function NumberStepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix,
  className,
  ariaLabel,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className={cx('relative', className)}>
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const t = e.target.value.replace(',', '.');
          if (!/^\d*\.?\d*$/.test(t)) return;
          setText(t);
          const n = parseFloat(t);
          if (!isNaN(n)) onChange(Math.max(min, Math.min(max, n)));
        }}
        onBlur={() => setText(String(value))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(Math.min(max, +(value + step).toFixed(2)));
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(Math.max(min, +(value - step).toFixed(2)));
          }
        }}
        className="tnum w-full rounded-lg border border-line bg-raised px-2 py-2 text-center font-semibold text-zinc-100 outline-none focus:border-lime/70"
      />
      {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-dim">{suffix}</span>}
    </div>
  );
}

// ---------------- Toasts ----------------
interface Toast {
  id: number;
  text: string;
  tone: 'lime' | 'cyan' | 'red';
}
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'lime') => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 2800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 md:top-20 md:items-end md:pr-6">
        {items.map((t) => (
          <div
            key={t.id}
            className="glass pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-2xl border border-white/10 px-4 py-3 text-sm font-medium shadow-2xl animate-fade-up"
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.tone === 'lime' ? '#A3E635' : t.tone === 'cyan' ? '#5ED6B4' : '#EF4444' }} />
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
