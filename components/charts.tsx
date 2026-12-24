'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/lib/utils';

// ---------------- Ring gauge ----------------
export function Ring({
  value,
  max = 100,
  size = 120,
  stroke = 10,
  color = '#A3E635',
  track = '#26262A',
  children,
  className,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  return (
    <div className={cx('relative inline-grid place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

// ---------------- Donut ----------------
export function Donut({
  segments,
  size = 160,
  thickness = 18,
  children,
}: {
  segments: { value: number; color: string; label?: string }[];
  size?: number;
  thickness?: number;
  children?: ReactNode;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 4 : 0;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#26262A" strokeWidth={thickness} fill="none" />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={s.color}
              strokeWidth={thickness}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
              strokeDashoffset={-acc}
            />
          );
          acc += len;
          return s.value > 0 ? el : null;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Measure the rendered width so chart text stays at a fixed pixel size. */
function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => setW(Math.max(220, Math.round(el.getBoundingClientRect().width)));
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

// ---------------- Line chart ----------------
export interface LineSeries {
  values: number[];
  color: string;
  label?: string;
  fill?: boolean;
  dashed?: boolean;
}

/** Space for the figures on the left, wide enough for the longest one. */
const axisWidth = (labels: string[]) => Math.max(34, Math.max(...labels.map((l) => l.length)) * 6.8 + 12);

export function LineChart({
  series,
  labels,
  height = 200,
  yFormat = (v: number) => String(Math.round(v)),
  dots = true,
  minZero = false,
  refLine,
}: {
  series: LineSeries[];
  labels: string[];
  height?: number;
  yFormat?: (v: number) => string;
  dots?: boolean;
  minZero?: boolean;
  refLine?: { value: number; label: string; color: string };
}) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const H = height;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const all = series.flatMap((s) => s.values).filter((v) => isFinite(v));
  if (refLine) all.push(refLine.value);
  if (!all.length) return <div className="grid h-40 place-items-center text-sm text-muted">No data yet</div>;
  let lo = minZero ? 0 : Math.min(...all);
  let hi = Math.max(...all);
  const minSpan = Math.max(1, Math.abs(hi) * 0.08);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    hi = mid + minSpan / 2;
    lo = mid - minSpan / 2;
  }
  const span = hi - lo;
  lo -= span * 0.08;
  hi += span * 0.08;
  if (minZero) lo = 0;
  const n = Math.max(...series.map((s) => s.values.length));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => lo + t * (hi - lo));
  const padL = axisWidth(ticks.map(yFormat));
  const x = (i: number) => padL + (n <= 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const labelEvery = Math.max(1, Math.ceil(labels.length / Math.max(3, Math.floor(W / 72))));
  return (
    <div className="relative" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`${gid}-g${i}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.32" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#1d2826" strokeDasharray="3 5" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b6b73" className="tnum">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          (labels.length - 1 - i) % labelEvery === 0 ? (
            <text key={i} x={i === labels.length - 1 && labels.length > 1 ? W : x(i)} y={H - 6} textAnchor={i === labels.length - 1 && labels.length > 1 ? 'end' : 'middle'} fontSize="11" fill="#6b6b73">
              {l}
            </text>
          ) : null,
        )}
        {refLine && (
          <g>
            <line x1={padL} x2={W - padR} y1={y(refLine.value)} y2={y(refLine.value)} stroke={refLine.color} strokeDasharray="6 4" strokeWidth="1.5" />
            <text x={W - padR} y={y(refLine.value) - 6} textAnchor="end" fontSize="11" fill={refLine.color} fontWeight="600">
              {refLine.label}
            </text>
          </g>
        )}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => [x(i), y(v)] as const).filter(([, py]) => isFinite(py));
          if (!pts.length) return null;
          const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
          return (
            <g key={si}>
              {s.fill && <path d={`${d} L${pts[pts.length - 1][0]},${H - padB} L${pts[0][0]},${H - padB} Z`} fill={`url(#${gid}-g${si})`} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '6 5' : undefined} />
              {dots &&
                pts.map(([px, py], i) => (
                  <circle key={i} cx={px} cy={py} r={hover === i ? 5 : 3} fill="#0A0A0B" stroke={s.color} strokeWidth="2" />
                ))}
            </g>
          );
        })}
        {Array.from({ length: n }).map((_, i) => (
          <rect key={i} x={x(i) - (W - padL - padR) / Math.max(1, n - 1) / 2} y={0} width={(W - padL - padR) / Math.max(1, n - 1)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#3f3f46" />}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-xl" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 50px), calc(100% - 110px))` }}>
          <div className="text-muted">{labels[hover]}</div>
          {series.map((s, i) =>
            s.values[hover] !== undefined && isFinite(s.values[hover]) ? (
              <div key={i} className="tnum font-semibold" style={{ color: s.color }}>
                {s.label ? `${s.label} ` : ''}
                {yFormat(s.values[hover])}
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- Bar chart ----------------
export interface BarDatum {
  label: string;
  value: number;
  color?: string;
  stack?: { value: number; color: string }[];
}

export function BarChart({
  data,
  height = 180,
  color = '#A3E635',
  yFormat = (v: number) => String(Math.round(v)),
  refLine,
  showValues = false,
  allLabels = false,
}: {
  data: BarDatum[];
  height?: number;
  color?: string;
  yFormat?: (v: number) => string;
  refLine?: { value: number; label: string; color: string };
  showValues?: boolean;
  /** names every bar, for a few bars with short names */
  allLabels?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const H = height;
  const padB = 24;
  const padT = 16;
  const totals = data.map((d) => (d.stack ? d.stack.reduce((a, s) => a + s.value, 0) : d.value));
  const top = Math.max(1, ...totals, refLine?.value ?? 0);
  // round tick steps (1, 2 or 5 times a power of ten) so axis labels read cleanly
  const raw = top / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * Math.max(1, mag);
  const max = Math.ceil((top * 1.05) / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  const padL = axisWidth(ticks.map(yFormat));
  const bw = (W - padL - 8) / Math.max(1, data.length);
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  // show only as many x labels as fit, always keeping the latest one
  const longest = Math.max(1, ...data.map((d) => d.label.length));
  const every = allLabels ? 1 : Math.max(1, Math.ceil((longest * 6.4 + 10) / Math.max(1, bw)));
  const showLabel = (i: number) => (data.length - 1 - i) % every === 0;
  return (
    <div className="relative" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#1d2826" strokeDasharray="3 5" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b6b73" className="tnum">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = padL + i * bw + bw * 0.18;
          const w = bw * 0.64;
          const segs = d.stack ?? [{ value: d.value, color: d.color ?? color }];
          let base = 0;
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * bw} y={0} width={bw} height={H} fill="transparent" />
              {segs.map((s, j) => {
                const top = y(base + s.value);
                const h = y(base) - top;
                base += s.value;
                return <rect key={j} x={x0} y={top} width={w} height={Math.max(0, h)} rx={j === segs.length - 1 ? 5 : 0} fill={s.color} opacity={hover === null || hover === i ? 1 : 0.45} />;
              })}
              {showValues && totals[i] > 0 && (
                <text x={x0 + w / 2} y={y(totals[i]) - 6} textAnchor="middle" fontSize="11" fill="#a1a1aa" className="tnum">
                  {yFormat(totals[i])}
                </text>
              )}
              {(showLabel(i) || hover === i) && (
                <text x={x0 + w / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill={hover === i ? '#eef1e8' : '#6b7771'}>
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
        {refLine && (
          <g>
            <line x1={padL} x2={W} y1={y(refLine.value)} y2={y(refLine.value)} stroke={refLine.color} strokeDasharray="6 4" strokeWidth="1.5" />
            <text x={W - 4} y={y(refLine.value) - 6} textAnchor="end" fontSize="11" fill={refLine.color} fontWeight="600">
              {refLine.label}
            </text>
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-xl"
          style={{ left: `clamp(0px, calc(${((padL + (hover + 0.5) * bw) / W) * 100}% - 45px), calc(100% - 100px))` }}
        >
          <div className="text-muted">{data[hover].label}</div>
          <div className="tnum font-semibold">{yFormat(totals[hover])}</div>
        </div>
      )}
    </div>
  );
}

// ---------------- Radar ----------------
export function Radar({
  axes,
  values,
  compare,
  size = 280,
  color = '#A3E635',
  compareColor = '#5ED6B4',
}: {
  axes: string[];
  values: number[];
  compare?: number[];
  size?: number;
  color?: string;
  compareColor?: string;
}) {
  const cx0 = size / 2;
  const cy0 = size / 2;
  const R = size / 2 - 38;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [cx0 + Math.cos(a) * R * v, cy0 + Math.sin(a) * R * v] as const;
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, Math.max(0.04, Math.min(1, v))).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-auto w-full max-w-[320px]">
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <polygon key={r} points={poly(axes.map(() => r))} fill="none" stroke="#2c2c31" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.2);
        return (
          <g key={a}>
            <line x1={cx0} y1={cy0} x2={x} y2={y} stroke="#2c2c31" />
            <text x={lx} y={ly + 4} textAnchor="middle" fontSize="11" fill="#a1a1aa" fontWeight="600">
              {a}
            </text>
          </g>
        );
      })}
      {compare && <polygon points={poly(compare)} fill={`${compareColor}22`} stroke={compareColor} strokeWidth="1.5" strokeDasharray="4 3" />}
      <polygon points={poly(values)} fill={`${color}40`} stroke={color} strokeWidth="2" />
      {values.map((v, i) => {
        const [x, y] = pt(i, Math.max(0.04, Math.min(1, v)));
        return <circle key={i} cx={x} cy={y} r="3.5" fill={color} />;
      })}
    </svg>
  );
}

// ---------------- Activity heatmap ----------------
export interface HeatCell {
  key: string;
  label: string;
  gym: number;
  cardio: number;
  future?: boolean;
}

export function Heatmap({ cells, onSelect, compact = false }: { cells: HeatCell[]; onSelect?: (key: string) => void; compact?: boolean }) {
  // cells are ordered oldest -> newest and aligned to Monday-start columns of 7
  const weeks: HeatCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const gap = compact ? 3 : 4;
  const shade = (base: string, n: number) => {
    const a = [0, 0.38, 0.68, 1][Math.min(3, n)];
    return base === 'lime' ? `rgba(163,230,53,${a})` : `rgba(94,214,180,${a})`;
  };
  return (
    <div className="w-full">
      <div className="flex w-full" style={{ gap }}>
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-1 flex-col" style={{ gap }}>
            {w.map((c) => {
              const both = c.gym > 0 && c.cardio > 0;
              const bg = c.future
                ? 'transparent'
                : both
                  ? `linear-gradient(135deg, ${shade('lime', Math.max(c.gym, 2))} 50%, ${shade('cyan', Math.max(c.cardio, 2))} 50%)`
                  : c.gym > 0
                    ? shade('lime', c.gym)
                    : c.cardio > 0
                      ? shade('cyan', c.cardio)
                      : '#1f1f23';
              return (
                <button
                  key={c.key}
                  type="button"
                  title={c.label}
                  disabled={c.future || !onSelect}
                  onClick={() => onSelect?.(c.key)}
                  className={cx('aspect-square w-full rounded-[4px] transition-transform', !c.future && onSelect && 'hover:scale-110 hover:ring-1 hover:ring-white/40', c.future && 'border border-dashed border-zinc-800')}
                  style={{ background: bg }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-lime" /> Gym
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-cyan" /> Cardio / Sports
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'linear-gradient(135deg,#A3E635 50%,#5ED6B4 50%)' }} /> Both
        </span>
      </div>
    </div>
  );
}

// ---------------- Sparkline ----------------
export function Sparkline({ values, color = '#A3E635', height = 36 }: { values: number[]; color?: string; height?: number }) {
  const gid = useId().replace(/:/g, '');
  if (values.length < 2) return null;
  const W = 120;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const y = (v: number) => 3 + (1 - (v - lo) / (hi - lo || 1)) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${W},${height} L0,${height} Z`} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
