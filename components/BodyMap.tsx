'use client';

import type { Muscle } from '@/lib/types';
import { MUSCLE_LABEL } from '@/lib/exercises';
import { cx } from '@/lib/utils';

/**
 * Stylised anatomical body (front + back) drawn as SVG paths.
 * Shapes are defined for the left half and mirrored to keep perfect symmetry.
 */

const SILHOUETTE =
  'M100,56 L91,58 C84,64 76,68 66,72 C54,75 47,86 46,102 L42,150 C40,170 38,190 40,212 C42,222 50,224 52,212 L56,170 L62,130 L68,116 L70,190 C66,222 66,262 72,298 C68,330 68,362 74,398 C74,410 80,414 92,414 C96,410 96,404 94,398 C96,362 96,330 94,300 C98,270 100,236 100,210 Z';

type Shape = { m: Muscle; d: string };

const FRONT: Shape[] = [
  { m: 'traps', d: 'M90,61 C84,66 76,70 68,73 L86,76 C90,72 92,66 90,61 Z' },
  { m: 'frontDelts', d: 'M70,74 C57,74 49,84 49,101 C56,100 63,96 69,90 C74,85 75,78 70,74 Z' },
  { m: 'sideDelts', d: 'M50,100 C48,90 52,80 60,76 C54,84 52,92 53,102 Z' },
  { m: 'chest', d: 'M98,80 L74,79 C67,86 64,98 67,110 C74,120 90,121 98,115 Z' },
  { m: 'biceps', d: 'M51,108 C47,122 47,138 51,150 C57,148 61,138 62,126 C62,116 59,108 51,108 Z' },
  { m: 'forearms', d: 'M49,156 C43,172 41,190 43,206 C47,208 50,208 52,206 C56,190 58,172 58,156 C55,153 52,153 49,156 Z' },
  { m: 'abs', d: 'M87,121 L97,121 L97,136 L87,136 Z' },
  { m: 'abs', d: 'M87,139 L97,139 L97,154 L87,154 Z' },
  { m: 'abs', d: 'M87,157 L97,157 L97,172 L87,172 Z' },
  { m: 'abs', d: 'M87,175 L97,175 L97,197 C92,193 88,186 87,175 Z' },
  { m: 'obliques', d: 'M84,120 C76,121 72,132 72,146 C72,162 76,176 84,188 Z' },
  { m: 'quads', d: 'M96,206 C86,200 76,204 72,216 C68,242 70,270 77,292 C84,297 91,295 95,289 C99,262 99,232 96,206 Z' },
  { m: 'adductors', d: 'M99,208 C96,222 95,240 97,258 L99.5,258 L99.5,208 Z' },
  { m: 'calves', d: 'M75,312 C71,332 73,356 78,382 C83,385 88,383 90,378 C92,352 92,330 89,312 C84,308 79,308 75,312 Z' },
];

const BACK: Shape[] = [
  { m: 'traps', d: 'M100,58 L90,62 C84,68 76,72 68,75 L86,82 L100,96 Z' },
  { m: 'rearDelts', d: 'M70,76 C57,76 49,86 49,102 C56,101 63,97 69,91 C74,86 75,80 70,76 Z' },
  { m: 'sideDelts', d: 'M50,101 C48,91 52,81 60,77 C54,85 52,93 53,103 Z' },
  { m: 'upperBack', d: 'M86,85 L99.5,99 L99.5,130 C93,124 86,114 83.5,101 C83.5,95 84,89 86,85 Z' },
  { m: 'lats', d: 'M81,92 C72,99 68,115 71,134 C76,152 86,165 98,173 L98,136 C89,129 83,119 80.5,105 Z' },
  { m: 'triceps', d: 'M51,107 C46,121 46,138 50,150 C56,149 61,139 62,126 C62,115 59,107 51,107 Z' },
  { m: 'forearms', d: 'M49,156 C43,172 41,190 43,206 C47,208 50,208 52,206 C56,190 58,172 58,156 C55,153 52,153 49,156 Z' },
  { m: 'lowerBack', d: 'M98,174 C93,173 88,175 86,180 L86,198 L98,200 Z' },
  { m: 'glutes', d: 'M98,203 C84,199 73,207 71,224 C71,241 83,251 98,249 Z' },
  { m: 'hamstrings', d: 'M97,254 C86,251 75,255 73,267 C71,286 74,300 80,306 C88,307 94,303 96,297 C99,282 99,268 97,254 Z' },
  { m: 'calves', d: 'M76,312 C70,326 70,346 76,362 C82,368 88,366 92,358 C94,340 92,322 88,312 C84,308 80,308 76,312 Z' },
];

export const FRONT_MUSCLES: Muscle[] = ['traps', 'frontDelts', 'sideDelts', 'chest', 'biceps', 'forearms', 'abs', 'obliques', 'quads', 'adductors', 'calves'];
export const BACK_MUSCLES: Muscle[] = ['traps', 'rearDelts', 'sideDelts', 'upperBack', 'lats', 'triceps', 'forearms', 'lowerBack', 'glutes', 'hamstrings', 'calves'];

export function BodyFigure({
  view,
  colorFor,
  theme = 'dark',
  onSelect,
  selected,
  className,
  showLabel = true,
}: {
  view: 'front' | 'back';
  colorFor: (m: Muscle) => string | undefined;
  theme?: 'dark' | 'light';
  onSelect?: (m: Muscle) => void;
  selected?: Muscle | null;
  className?: string;
  showLabel?: boolean;
}) {
  const shapes = view === 'front' ? FRONT : BACK;
  const base = theme === 'dark' ? '#25252b' : '#e2e8f0';
  const idle = theme === 'dark' ? '#3a3a42' : '#cbd5e1';
  const stroke = theme === 'dark' ? '#0A0A0B' : '#94a3b8';
  const neutral = theme === 'dark' ? '#2c2c33' : '#d8dee8';
  const mirror = 'translate(200,0) scale(-1,1)';
  const render = (s: Shape, i: number, flip: boolean) => {
    const c = colorFor(s.m);
    const isSel = selected === s.m;
    return (
      <path
        key={`${flip ? 'r' : 'l'}${i}`}
        d={s.d}
        transform={flip ? mirror : undefined}
        fill={c ?? idle}
        stroke={isSel ? '#ffffff' : stroke}
        strokeWidth={isSel ? 1.6 : 0.7}
        className={cx(onSelect && 'cursor-pointer transition-opacity hover:opacity-80')}
        onClick={onSelect ? () => onSelect(s.m) : undefined}
      >
        <title>{MUSCLE_LABEL[s.m]}</title>
      </path>
    );
  };
  return (
    <svg viewBox="0 0 200 424" className={cx('h-auto w-full', className)} role="img" aria-label={`${view} body muscle map`}>
      <ellipse cx="100" cy="32" rx="17" ry="21" fill={neutral} />
      <path d={SILHOUETTE} fill={base} />
      <path d={SILHOUETTE} fill={base} transform={mirror} />
      {/* hands and feet */}
      <ellipse cx="46" cy="219" rx="6" ry="10" fill={neutral} />
      <ellipse cx="154" cy="219" rx="6" ry="10" fill={neutral} />
      {shapes.map((s, i) => render(s, i, false))}
      {shapes.map((s, i) => render(s, i, true))}
      {showLabel && (
        <text x="100" y="421" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="2" fill={theme === 'dark' ? '#5c5c64' : '#64748b'}>
          {view.toUpperCase()}
        </text>
      )}
    </svg>
  );
}

export function BodyPair({
  colorFor,
  theme = 'dark',
  onSelect,
  selected,
  className,
}: {
  colorFor: (m: Muscle) => string | undefined;
  theme?: 'dark' | 'light';
  onSelect?: (m: Muscle) => void;
  selected?: Muscle | null;
  className?: string;
}) {
  return (
    <div className={cx('grid grid-cols-2 gap-3', className)}>
      <BodyFigure view="front" colorFor={colorFor} theme={theme} onSelect={onSelect} selected={selected} />
      <BodyFigure view="back" colorFor={colorFor} theme={theme} onSelect={onSelect} selected={selected} />
    </div>
  );
}
