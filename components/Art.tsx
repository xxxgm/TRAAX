'use client';

import { useId, useMemo, type JSX } from 'react';
import type { Restaurant } from '@/lib/types';
import { mulberry32 } from '@/lib/utils';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const BG: Record<Restaurant['style'], [string, string]> = {
  salad: ['#1c2a12', '#0e1509'],
  bowl: ['#22301a', '#10160c'],
  cafe: ['#2a1f17', '#140f0b'],
  bakery: ['#2d2216', '#15100a'],
  seafood: ['#132634', '#0a131a'],
  balinese: ['#1d3016', '#0d170a'],
  western: ['#2e1c14', '#150d09'],
  asian: ['#2a1a1a', '#140c0c'],
};

/** Generated top-down plate illustration (no external images). */
export function FoodArt({ r, className }: { r: Restaurant; className?: string }) {
  const gid = useId().replace(/:/g, '');
  const rand = mulberry32(hash(r.id));
  const [c1, c2] = BG[r.style];
  const blobs = (n: number, colors: string[], cx: number, cy: number, rad: number, size: [number, number]) =>
    Array.from({ length: n }, (_, i) => {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * rad;
      const s = size[0] + rand() * (size[1] - size[0]);
      return <ellipse key={i} cx={cx + Math.cos(a) * d} cy={cy + Math.sin(a) * d} rx={s} ry={s * (0.7 + rand() * 0.3)} fill={colors[i % colors.length]} transform={`rotate(${rand() * 180} ${cx + Math.cos(a) * d} ${cy + Math.sin(a) * d})`} />;
    });

  let plate: JSX.Element;
  switch (r.style) {
    case 'salad':
    case 'bowl':
      plate = (
        <g>
          <circle cx="62" cy="52" r="38" fill="#e7e5e4" />
          <circle cx="62" cy="52" r="33" fill="#2f4a1d" />
          {blobs(14, ['#65a30d', '#84cc16', '#4d7c0f'], 62, 52, 24, [5, 9])}
          {blobs(5, ['#dc2626', '#f97316'], 62, 52, 20, [3.5, 5])}
          <ellipse cx="72" cy="44" rx="10" ry="7" fill="#a3e635" stroke="#3f6212" strokeWidth="2" />
          <circle cx="50" cy="60" r="6" fill="#fef3c7" />
          <circle cx="50" cy="60" r="2.8" fill="#f59e0b" />
          {blobs(4, ['#7c3aed'], 62, 52, 18, [3, 4])}
          <rect x="112" y="18" width="30" height="64" rx="8" fill="#14532d" opacity=".9" />
          <rect x="112" y="18" width="30" height="20" rx="8" fill="#4ade80" opacity=".8" />
        </g>
      );
      break;
    case 'seafood':
      plate = (
        <g>
          <ellipse cx="74" cy="54" rx="56" ry="34" fill="#0b0b0b" />
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} d={`M${34 + i * 16},${44 + (i % 2) * 14} q10,-12 18,0 q-4,10 -18,4`} fill="#ea580c" stroke="#7c2d12" strokeWidth="1.5" />
          ))}
          <ellipse cx="96" cy="70" rx="22" ry="8" fill="#9a3412" />
          {blobs(5, ['#84cc16'], 74, 54, 30, [3, 5])}
          <path d="M130,30 l12,-6 l-2,14 z" fill="#a3e635" />
        </g>
      );
      break;
    case 'balinese':
      plate = (
        <g>
          <circle cx="70" cy="52" r="42" fill="#166534" />
          <circle cx="70" cy="52" r="36" fill="#15803d" opacity=".7" />
          <ellipse cx="58" cy="50" rx="16" ry="13" fill="#f5f5f4" />
          <path d="M78,34 l18,6 l-4,16 l-16,-4 z" fill="#d97706" />
          <rect x="74" y="60" width="26" height="6" rx="3" fill="#b45309" transform="rotate(-20 87 63)" />
          <rect x="72" y="68" width="24" height="5" rx="2.5" fill="#92400e" transform="rotate(-15 84 70)" />
          {blobs(6, ['#dc2626', '#ef4444'], 52, 70, 8, [2, 3.5])}
          {blobs(6, ['#65a30d', '#a3e635'], 88, 48, 8, [2.5, 4])}
          <circle cx="132" cy="40" r="14" fill="#7c2d12" stroke="#f5f5f4" strokeWidth="2" />
        </g>
      );
      break;
    case 'cafe':
    case 'bakery':
      plate = (
        <g>
          <circle cx="54" cy="52" r="30" fill="#f5f5f4" />
          <circle cx="54" cy="52" r="24" fill="#78350f" />
          <path d="M54,40 c-10,4 -10,18 0,24 c10,-6 10,-20 0,-24z" fill="#fde68a" opacity=".85" />
          <path d="M100,68 q18,-36 40,-8 q-6,-6 -14,-2 q-4,-8 -12,-2 q-8,-4 -14,12z" fill="#d97706" stroke="#92400e" strokeWidth="1.5" />
          {r.style === 'cafe' && <rect x="98" y="22" width="44" height="22" rx="6" fill="#a3e635" opacity=".85" />}
          {r.style === 'cafe' && blobs(4, ['#3f6212'], 120, 33, 12, [2, 3])}
        </g>
      );
      break;
    case 'western':
      plate = (
        <g>
          <circle cx="70" cy="52" r="40" fill="#fbbf24" />
          <circle cx="70" cy="52" r="34" fill="#dc2626" />
          {blobs(9, ['#fef3c7', '#fde68a'], 70, 52, 26, [5, 8])}
          {blobs(6, ['#7f1d1d', '#991b1b'], 70, 52, 24, [3, 5])}
          {blobs(5, ['#4d7c0f'], 70, 52, 24, [2.5, 4])}
          <rect x="120" y="22" width="22" height="58" rx="10" fill="#f59e0b" opacity=".85" />
        </g>
      );
      break;
    case 'asian':
    default:
      plate = (
        <g>
          <circle cx="66" cy="52" r="40" fill="#fafaf9" />
          <circle cx="66" cy="52" r="34" fill="#b91c1c" />
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M${40 + i * 7},${34 + (i % 3) * 3} q8,10 0,18 q-8,8 0,18`} stroke="#fde68a" strokeWidth="3" fill="none" />
          ))}
          {blobs(5, ['#65a30d', '#f5f5f4'], 66, 52, 20, [3, 5])}
          <line x1="104" y1="16" x2="150" y2="70" stroke="#a16207" strokeWidth="3" />
          <line x1="112" y1="14" x2="154" y2="64" stroke="#a16207" strokeWidth="3" />
        </g>
      );
  }

  const grain = Array.from({ length: 9 }, (_, i) => {
    const y = 6 + i * 11 + rand() * 4;
    return <path key={i} d={`M0,${y} C40,${y + (rand() - 0.5) * 6} 110,${y + (rand() - 0.5) * 8} 160,${y + (rand() - 0.5) * 6}`} stroke="#000" strokeOpacity={0.18 + rand() * 0.12} strokeWidth={0.6 + rand() * 1.2} fill="none" />;
  });

  return (
    <svg viewBox="0 0 160 100" className={className} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${r.name} dish illustration`}>
      <defs>
        <radialGradient id={gid} cx="40%" cy="35%" r="85%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </radialGradient>
        <radialGradient id={`${gid}l`} cx="30%" cy="20%" r="80%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".16" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity=".55" />
        </radialGradient>
        <filter id={`${gid}s`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="3" dy="5" stdDeviation="4" floodColor="#000" floodOpacity=".55" />
        </filter>
        <filter id={`${gid}n`}>
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0" />
        </filter>
      </defs>
      <rect width="160" height="100" fill={`url(#${gid})`} />
      <g>{grain}</g>
      <g filter={`url(#${gid}s)`}>{plate}</g>
      <rect width="160" height="100" fill={`url(#${gid}l)`} />
      <rect width="160" height="100" filter={`url(#${gid}n)`} opacity=".09" style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
}

// ---------------- GPS route map ----------------
export function routePoints(seed: string, n = 46): [number, number][] {
  const rand = mulberry32(hash(seed));
  const pts: [number, number][] = [];
  const cx = 150;
  const cy = 110;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rx = 92 + Math.sin(a * 3 + rand()) * 18 + rand() * 6;
    const ry = 70 + Math.cos(a * 2 + rand()) * 14 + rand() * 6;
    // snap to a street grid feel
    const x = Math.round((cx + Math.cos(a) * rx) / 6) * 6;
    const y = Math.round((cy + Math.sin(a) * ry) / 6) * 6;
    pts.push([x, y]);
  }
  pts.push(pts[0]);
  return pts;
}

export function RouteMap({
  seed,
  progress = 1,
  color = '#38BDF8',
  className,
  live = false,
}: {
  seed: string;
  progress?: number;
  color?: string;
  className?: string;
  live?: boolean;
}) {
  const pts = useMemo(() => routePoints(seed), [seed]);
  const grid = useMemo(() => {
    const rand = mulberry32(hash(seed + 'grid'));
    const lines: JSX.Element[] = [];
    for (let i = 0; i < 14; i++) {
      const y = 8 + i * 16 + rand() * 6;
      lines.push(<line key={`h${i}`} x1="0" x2="300" y1={y} y2={y + (rand() - 0.5) * 20} stroke="#1c2330" strokeWidth={rand() > 0.8 ? 4 : 1.5} />);
    }
    for (let i = 0; i < 18; i++) {
      const x = 6 + i * 17 + rand() * 6;
      lines.push(<line key={`v${i}`} y1="0" y2="220" x1={x} x2={x + (rand() - 0.5) * 24} stroke="#1c2330" strokeWidth={rand() > 0.8 ? 4 : 1.5} />);
    }
    return lines;
  }, [seed]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  let total = 0;
  const segLens: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segLens.push(l);
    total += l;
  }
  const p = Math.max(0, Math.min(1, progress));
  let target = total * p;
  let pos: [number, number] = pts[0];
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i]) {
      const t = segLens[i] ? target / segLens[i] : 0;
      pos = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      break;
    }
    target -= segLens[i];
    pos = pts[i + 1];
  }
  return (
    <svg viewBox="0 0 300 220" className={className} preserveAspectRatio="xMidYMid slice" role="img" aria-label="GPS route map">
      <rect width="300" height="220" fill="#0d1117" />
      <path d="M0,170 C60,150 90,200 160,190 S260,150 300,170 L300,220 L0,220 Z" fill="#0f1c26" />
      <rect x="196" y="18" width="56" height="34" rx="6" fill="#11201a" />
      {grid}
      <path d={d} fill="none" stroke={color} strokeOpacity=".18" strokeWidth="9" strokeLinejoin="round" />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - p}
        style={{ filter: `drop-shadow(0 0 4px ${color})` }}
      />
      <circle cx={pts[0][0]} cy={pts[0][1]} r="6" fill="#A3E635" stroke="#0d1117" strokeWidth="2" />
      {p > 0 && (
        <g>
          {live && <circle cx={pos[0]} cy={pos[1]} r="12" fill={color} opacity=".25" className="animate-pulse2" />}
          <circle cx={pos[0]} cy={pos[1]} r="6" fill="#fff" stroke={color} strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}

// ---------------- Feed scene graphics ----------------
export function SceneArt({ scene, seed, className }: { scene: 'gym' | 'padel' | 'run' | 'court' | 'cycle'; seed: string; className?: string }) {
  if (scene === 'run' || scene === 'cycle') return <RouteMap seed={seed} className={className} color={scene === 'run' ? '#38BDF8' : '#A3E635'} />;
  if (scene === 'padel' || scene === 'court') {
    const isPadel = scene === 'padel';
    return (
      <svg viewBox="0 0 300 180" className={className} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${scene} court`}>
        <rect width="300" height="180" fill={isPadel ? '#0c2340' : '#2a1608'} />
        <rect x="40" y="20" width="220" height="140" rx="4" fill={isPadel ? '#1d4ed8' : '#b45309'} opacity=".55" />
        <g stroke="#e2e8f0" strokeWidth="2" fill="none" opacity=".85">
          <rect x="40" y="20" width="220" height="140" />
          <line x1="150" y1="20" x2="150" y2="160" />
          {isPadel ? (
            <>
              <line x1="80" y1="20" x2="80" y2="160" />
              <line x1="220" y1="20" x2="220" y2="160" />
              <line x1="80" y1="90" x2="220" y2="90" />
            </>
          ) : (
            <>
              <circle cx="150" cy="90" r="22" />
              <path d="M40,60 h34 a30,30 0 0 1 0,60 h-34" />
              <path d="M260,60 h-34 a30,30 0 0 0 0,60 h34" />
            </>
          )}
        </g>
        {isPadel && <line x1="150" y1="14" x2="150" y2="166" stroke="#f8fafc" strokeWidth="4" />}
        <circle cx={isPadel ? 196 : 120} cy={isPadel ? 62 : 104} r="6" fill={isPadel ? '#d9f99d' : '#f97316'} stroke="#0A0A0B" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 300 180" className={className} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Gym session">
      <defs>
        <linearGradient id="gymbg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#1a1d14" />
          <stop offset="1" stopColor="#0b0c09" />
        </linearGradient>
      </defs>
      <rect width="300" height="180" fill="url(#gymbg)" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={i * 52 - 6} y="0" width="2" height="180" fill="#ffffff08" />
      ))}
      <rect x="40" y="86" width="220" height="7" rx="3" fill="#a1a1aa" />
      {[52, 66, 226, 240].map((x, i) => (
        <rect key={x} x={x - (i % 2 ? 4 : 6)} y={i % 2 ? 62 : 52} width={i % 2 ? 9 : 12} height={i % 2 ? 56 : 76} rx="3" fill={i % 2 ? '#A3E635' : '#27272a'} stroke="#3f3f46" />
      ))}
      <rect x="110" y="126" width="80" height="10" rx="4" fill="#3f3f46" />
      <rect x="118" y="136" width="6" height="30" fill="#27272a" />
      <rect x="176" y="136" width="6" height="30" fill="#27272a" />
    </svg>
  );
}
