import { EXERCISES } from '@/lib/exercises';
import type { Exercise } from '@/lib/types';

const KNOWN = new Set(EXERCISES.map((e) => e.id));

/**
 * Solid pictogram of an exercise, one symbol per exercise in /public/exercise-icons.svg.
 * Font Awesome Free where it has the activity, Material Symbols next, the rest drawn for TRAAX
 * in the same style. Custom exercises fall back to the icon of their category.
 */
export function ExerciseIcon({ e, size = 28, className }: { e: Pick<Exercise, 'id' | 'category'>; size?: number | string; className?: string }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={className} aria-hidden focusable="false">
      <use href={`/exercise-icons.svg?v=1#${KNOWN.has(e.id) ? e.id : `_${e.category}`}`} />
    </svg>
  );
}
