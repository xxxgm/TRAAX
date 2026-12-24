'use client';

import { useMemo, type JSX } from 'react';
import { mulberry32 } from '@/lib/utils';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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
  color = '#5ED6B4',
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
  if (scene === 'run' || scene === 'cycle') return <RouteMap seed={seed} className={className} color={scene === 'run' ? '#5ED6B4' : '#A3E635'} />;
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
