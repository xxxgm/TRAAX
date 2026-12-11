'use client';

import { useEffect, useState } from 'react';
import type { Exercise, Muscle, PoseKind } from '@/lib/types';

type P = [number, number];
interface Frame {
  h: P; // head
  s: P; // shoulder
  e: P; // elbow
  w: P; // wrist / hand
  p: P; // hip
  k: P; // knee
  a: P; // ankle
  e2?: P;
  w2?: P;
  k2?: P;
  a2?: P;
}

const STAND: Frame = { h: [100, 36], s: [100, 60], e: [101, 86], w: [102, 110], p: [100, 112], k: [101, 146], a: [100, 180] };

function f(over: Partial<Frame>, base: Frame = STAND): Frame {
  return { ...base, ...over };
}

const POSES: Record<PoseKind, [Frame, Frame]> = {
  bench: [
    { h: [44, 112], s: [60, 118], e: [74, 134], w: [62, 100], p: [120, 120], k: [148, 116], a: [156, 176] },
    { h: [44, 112], s: [60, 118], e: [60, 95], w: [60, 72], p: [120, 120], k: [148, 116], a: [156, 176] },
  ],
  fly: [
    { h: [44, 112], s: [60, 118], e: [46, 112], w: [36, 96], p: [120, 120], k: [148, 116], a: [156, 176] },
    { h: [44, 112], s: [60, 118], e: [62, 94], w: [62, 72], p: [120, 120], k: [148, 116], a: [156, 176] },
  ],
  squat: [
    f({ e: [88, 68], w: [96, 56] }),
    { h: [104, 64], s: [98, 82], e: [86, 90], w: [96, 80], p: [76, 128], k: [114, 138], a: [100, 180] },
  ],
  hinge: [
    { h: [134, 80], s: [122, 92], e: [120, 122], w: [118, 152], p: [84, 110], k: [108, 146], a: [100, 180] },
    f({ e: [100, 86], w: [101, 112] }),
  ],
  pulldown: [
    { h: [100, 62], s: [100, 82], e: [96, 54], w: [96, 26], p: [100, 132], k: [132, 134], a: [132, 176] },
    { h: [100, 62], s: [100, 82], e: [84, 104], w: [94, 74], p: [100, 132], k: [132, 134], a: [132, 176] },
  ],
  pullup: [
    { h: [106, 50], s: [100, 64], e: [100, 42], w: [100, 22], p: [100, 116], k: [100, 150], a: [98, 178] },
    { h: [104, 28], s: [100, 46], e: [84, 40], w: [100, 22], p: [100, 98], k: [100, 132], a: [98, 162] },
  ],
  overhead: [f({ e: [90, 78], w: [108, 60] }), f({ e: [110, 38], w: [112, 14] })],
  curl: [f({ e: [102, 86], w: [104, 112] }), f({ e: [102, 86], w: [116, 62] })],
  extension: [f({ e: [104, 84], w: [120, 74] }), f({ e: [104, 84], w: [108, 112] })],
  raise: [f({ e: [102, 86], w: [104, 112] }), f({ e: [124, 62], w: [148, 62] })],
  plank: [
    { h: [44, 134], s: [60, 140], e: [60, 168], w: [74, 172], p: [110, 146], k: [140, 154], a: [172, 166] },
    { h: [44, 132], s: [60, 139], e: [60, 168], w: [74, 172], p: [110, 142], k: [140, 152], a: [172, 166] },
  ],
  pushup: [
    { h: [44, 152], s: [60, 160], e: [76, 158], w: [62, 178], p: [112, 164], k: [142, 170], a: [172, 176] },
    { h: [44, 122], s: [60, 130], e: [61, 154], w: [62, 178], p: [112, 142], k: [142, 158], a: [172, 174] },
  ],
  crunch: [
    { h: [44, 164], s: [60, 168], e: [52, 150], w: [44, 158], p: [110, 170], k: [132, 140], a: [154, 172] },
    { h: [70, 128], s: [80, 142], e: [72, 126], w: [64, 134], p: [110, 170], k: [132, 140], a: [154, 172] },
  ],
  row: [
    { h: [140, 80], s: [128, 88], e: [128, 116], w: [128, 142], p: [84, 108], k: [102, 146], a: [98, 180] },
    { h: [140, 80], s: [128, 88], e: [110, 96], w: [118, 114], p: [84, 108], k: [102, 146], a: [98, 180] },
  ],
  lunge: [
    f({ k2: [100, 146], a2: [100, 180] }),
    { h: [100, 56], s: [100, 80], e: [101, 106], w: [102, 130], p: [100, 128], k: [130, 140], a: [130, 180], k2: [84, 170], a2: [62, 178] },
  ],
  bridge: [
    { h: [40, 168], s: [56, 170], e: [70, 172], w: [86, 172], p: [104, 172], k: [128, 140], a: [142, 176] },
    { h: [40, 168], s: [56, 168], e: [70, 172], w: [86, 172], p: [104, 140], k: [130, 132], a: [142, 176] },
  ],
  run: [
    { h: [106, 36], s: [104, 60], e: [92, 84], w: [104, 98], p: [100, 112], k: [122, 136], a: [114, 172], e2: [116, 82], w2: [128, 70], k2: [90, 146], a2: [70, 158] },
    { h: [106, 36], s: [104, 60], e: [116, 82], w: [128, 70], p: [100, 112], k: [90, 146], a: [70, 158], e2: [92, 84], w2: [104, 98], k2: [122, 136], a2: [114, 172] },
  ],
  cycle: [
    { h: [136, 52], s: [124, 66], e: [140, 80], w: [152, 88], p: [92, 102], k: [124, 118], a: [116, 140], k2: [110, 132], a2: [86, 160] },
    { h: [136, 52], s: [124, 66], e: [140, 80], w: [152, 88], p: [92, 102], k: [110, 132], a: [86, 160], k2: [124, 118], a2: [116, 140] },
  ],
  swim: [
    { h: [150, 102], s: [136, 104], e: [154, 98], w: [172, 98], p: [90, 108], k: [64, 110], a: [40, 106], e2: [116, 116], w2: [96, 116], k2: [64, 104], a2: [40, 112] },
    { h: [150, 102], s: [136, 104], e: [116, 116], w: [96, 116], p: [90, 108], k: [64, 104], a: [40, 112], e2: [154, 98], w2: [172, 98], k2: [64, 110], a2: [40, 106] },
  ],
  swing: [
    { h: [104, 46], s: [100, 66], e: [86, 64], w: [76, 46], p: [100, 116], k: [104, 148], a: [100, 180], k2: [94, 148], a2: [90, 180] },
    { h: [100, 46], s: [100, 66], e: [118, 60], w: [128, 40], p: [102, 116], k: [106, 148], a: [104, 180], k2: [96, 150], a2: [88, 178] },
  ],
  racket: [
    { h: [102, 40], s: [100, 62], e: [84, 76], w: [70, 92], p: [100, 114], k: [110, 146], a: [116, 180], k2: [90, 146], a2: [80, 180] },
    { h: [104, 40], s: [102, 62], e: [122, 66], w: [144, 60], p: [102, 114], k: [114, 146], a: [118, 180], k2: [92, 146], a2: [82, 180] },
  ],
  punch: [
    f({ e: [108, 82], w: [116, 60], k2: [92, 146], a2: [86, 180] }),
    f({ e: [130, 62], w: [158, 62], k2: [92, 146], a2: [86, 180] }),
  ],
  jump: [
    { h: [106, 72], s: [102, 92], e: [90, 112], w: [84, 128], p: [88, 128], k: [116, 144], a: [100, 180] },
    { h: [100, 24], s: [100, 46], e: [104, 26], w: [106, 6], p: [100, 98], k: [102, 130], a: [98, 162] },
  ],
  kick: [
    f({ k2: [100, 146], a2: [100, 180] }),
    f({ h: [94, 38], s: [96, 62], k2: [132, 108], a2: [164, 98], e: [84, 76], w: [80, 60] }),
  ],
  stretch: [f({}), { h: [132, 150], s: [124, 132], e: [122, 156], w: [120, 178], p: [100, 112], k: [101, 146], a: [100, 180] }],
  calf: [f({}), f({ h: [100, 26], s: [100, 50], e: [101, 76], w: [102, 100], p: [100, 102], k: [101, 136], a: [104, 172] })],
  carry: [
    f({ e: [101, 86], w: [102, 112], k2: [100, 146], a2: [100, 180] }),
    f({ e: [101, 86], w: [102, 112], k: [108, 146], a: [112, 180], k2: [94, 146], a2: [88, 180] }),
  ],
};

function lerp(a: P, b: P, t: number): P {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function mix(A: Frame, B: Frame, t: number): Frame {
  const g = (k: keyof Frame, fb: keyof Frame): P => lerp((A[k] ?? A[fb]) as P, (B[k] ?? B[fb]) as P, t);
  return {
    h: g('h', 'h'),
    s: g('s', 's'),
    e: g('e', 'e'),
    w: g('w', 'w'),
    p: g('p', 'p'),
    k: g('k', 'k'),
    a: g('a', 'a'),
    e2: g('e2', 'e'),
    w2: g('w2', 'w'),
    k2: g('k2', 'k'),
    a2: g('a2', 'a'),
  };
}

export type PostureMode = 'animated' | 'start' | 'peak';

export function PoseFigure({ ex, mode = 'animated' }: { ex: Exercise; mode?: PostureMode }) {
  const [t, setT] = useState(mode === 'peak' ? 1 : 0);
  useEffect(() => {
    if (mode !== 'animated') {
      setT(mode === 'peak' ? 1 : 0);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setT(0.5);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const ph = ((now - t0) / 2600) * Math.PI * 2;
      setT((1 - Math.cos(ph)) / 2);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  const [A, B] = POSES[ex.pose];
  const F = mix(A, B, t);
  const tone = (ms: Muscle[]) => {
    if (ms.some((m) => ex.primary.includes(m))) return '#EF4444';
    if (ms.some((m) => ex.secondary.includes(m))) return '#F59E0B';
    return '#94a3b8';
  };
  const torso = tone(['chest', 'abs', 'obliques', 'lats', 'upperBack', 'lowerBack', 'traps']);
  const upperArm = tone(['biceps', 'triceps', 'frontDelts', 'sideDelts', 'rearDelts']);
  const foreArm = tone(['forearms']);
  const thigh = tone(['quads', 'hamstrings', 'glutes', 'adductors']);
  const shin = tone(['calves']);

  const seg = (a: P, b: P, w: number, c: string, o = 1) => (
    <g opacity={o}>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#334155" strokeWidth={w + 3} strokeLinecap="round" />
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />
    </g>
  );
  // neck point slightly towards the head from the shoulder
  const neck: P = [F.s[0] + (F.h[0] - F.s[0]) * 0.45, F.s[1] + (F.h[1] - F.s[1]) * 0.45];
  const bw = !/bodyweight|mat|ball|gps|track|pool|board|wall|racket|paddle|clubs|gloves|rope|ropes/i.test(ex.equipment);
  const isBench = ex.pose === 'bench' || ex.pose === 'fly';
  const cable = /cable|machine/i.test(ex.equipment) && (ex.pose === 'pulldown' || ex.pose === 'extension');

  return (
    <svg viewBox="0 0 200 200" className="h-auto w-full" role="img" aria-label={`${ex.name} posture`}>
      <line x1="10" y1="183" x2="190" y2="183" stroke="#cbd5e1" strokeWidth="2" />
      {isBench && <rect x="40" y="126" width="94" height="8" rx="3" fill="#475569" />}
      {isBench && <rect x="56" y="134" width="6" height="48" fill="#64748b" />}
      {isBench && <rect x="114" y="134" width="6" height="48" fill="#64748b" />}
      {ex.pose === 'pulldown' && <rect x="84" y="132" width="34" height="8" rx="3" fill="#64748b" />}
      {ex.pose === 'pullup' && <line x1="70" y1="20" x2="130" y2="20" stroke="#475569" strokeWidth="5" strokeLinecap="round" />}
      {ex.pose === 'cycle' && (
        <g stroke="#64748b" strokeWidth="3" fill="none">
          <circle cx="58" cy="158" r="22" />
          <circle cx="158" cy="158" r="22" />
          <path d="M58,158 L92,104 L150,96 L158,158 M92,104 L100,150 L150,96" />
        </g>
      )}
      {ex.pose === 'swim' && <path d="M10,96 Q30,90 50,96 T90,96 T130,96 T170,96 T190,96" stroke="#38BDF8" strokeWidth="2.5" fill="none" opacity=".7" />}
      {cable && <line x1={F.w[0]} y1={F.w[1]} x2={F.w[0]} y2="0" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 3" />}

      {/* far limbs */}
      {seg(F.s, F.e2 ?? F.e, 9, upperArm, 0.45)}
      {seg(F.e2 ?? F.e, F.w2 ?? F.w, 7, foreArm, 0.45)}
      {seg(F.p, F.k2 ?? F.k, 13, thigh, 0.45)}
      {seg(F.k2 ?? F.k, F.a2 ?? F.a, 10, shin, 0.45)}

      {/* torso + head */}
      {seg(F.s, F.p, 22, torso)}
      {seg(F.s, neck, 8, '#94a3b8')}
      <circle cx={F.h[0]} cy={F.h[1]} r="12" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />

      {/* near limbs */}
      {seg(F.p, F.k, 15, thigh)}
      {seg(F.k, F.a, 11, shin)}
      <circle cx={F.k[0]} cy={F.k[1]} r="3.5" fill="#f8fafc" opacity=".8" />
      {seg(F.s, F.e, 11, upperArm)}
      {seg(F.e, F.w, 8, foreArm)}
      <circle cx={F.e[0]} cy={F.e[1]} r="2.5" fill="#f8fafc" opacity=".8" />

      {/* equipment in hand */}
      {bw && !cable && ex.pose !== 'cycle' && ex.track !== 'bodyweight' && (
        <g>
          <circle cx={F.w[0]} cy={F.w[1]} r={/barbell|landmine|ez/i.test(ex.equipment) ? 13 : 8} fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <circle cx={F.w[0]} cy={F.w[1]} r="3" fill="#94a3b8" />
        </g>
      )}
      {ex.pose === 'racket' && (
        <g transform={`translate(${F.w[0]},${F.w[1]})`}>
          <line x1="0" y1="0" x2={F.w[0] < 100 ? -12 : 12} y2="-12" stroke="#0f172a" strokeWidth="3" />
          <ellipse cx={F.w[0] < 100 ? -18 : 18} cy="-20" rx="9" ry="11" fill="#38BDF8" stroke="#0f172a" strokeWidth="2" />
        </g>
      )}
      {ex.pose === 'swing' && <line x1={F.w[0]} y1={F.w[1]} x2={F.w[0] + (F.w[0] < 100 ? -30 : 30)} y2={F.w[1] - 26} stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />}
      {ex.pose === 'jump' && ex.category === 'sports' && <circle cx={F.w[0]} cy={F.w[1] - 10} r="9" fill="#F59E0B" stroke="#0f172a" strokeWidth="1.5" />}
      {ex.pose === 'kick' && ex.category === 'sports' && /ball/i.test(ex.equipment) && <circle cx={(F.a2 ?? F.a)[0] + 10} cy={(F.a2 ?? F.a)[1]} r="8" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />}
    </svg>
  );
}
