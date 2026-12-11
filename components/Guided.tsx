'use client';

import { Check, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playRestAlert, playTick, unlockAudio } from '@/lib/audio';
import { useStore } from '@/lib/store';
import { cx, fmtClock } from '@/lib/utils';
import { Progress } from './ui';

export interface GuidedItem {
  name: string;
  seconds: number;
  sub?: string;
}

/** Sequential guided timer used for dynamic warm-ups and post-workout stretching. */
export function GuidedRoutine({ items, title, accent = '#A3E635' }: { items: GuidedItem[]; title: string; accent?: string }) {
  const { state } = useStore();
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(items[0]?.seconds ?? 0);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  const settings = useRef(state.settings);
  settings.current = state.settings;

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setLeft((l) => {
        if (l > 1) {
          if (l <= 4 && settings.current.sound) playTick(settings.current.volume);
          return l - 1;
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (!running || left > 0) return;
    setDone((d) => d.map((v, i) => (i === idx ? true : v)));
    if (idx < items.length - 1) {
      const n = idx + 1;
      setIdx(n);
      setLeft(items[n].seconds);
    } else {
      setRunning(false);
      if (settings.current.sound) playRestAlert(settings.current.soundType, settings.current.volume);
    }
  }, [left, running, idx, items]);

  const reset = () => {
    setRunning(false);
    setIdx(0);
    setLeft(items[0]?.seconds ?? 0);
    setDone(items.map(() => false));
  };
  const skip = () => {
    setDone((d) => d.map((v, i) => (i === idx ? true : v)));
    if (idx < items.length - 1) {
      setIdx(idx + 1);
      setLeft(items[idx + 1].seconds);
    } else setRunning(false);
  };
  const allDone = done.every(Boolean);
  const cur = items[idx];

  return (
    <div>
      <div className="rounded-2xl border border-line bg-raised p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow">{title}</div>
            <div className="mt-1 truncate text-lg font-semibold">{allDone ? 'Routine complete' : cur?.name}</div>
            {!allDone && cur?.sub && <div className="text-xs text-muted">{cur.sub}</div>}
          </div>
          <div className="tnum text-3xl font-bold" style={{ color: accent }}>
            {fmtClock(left)}
          </div>
        </div>
        <Progress className="mt-3" value={cur ? ((cur.seconds - left) / cur.seconds) * 100 : 100} color={accent} />
        <div className="mt-3 flex gap-2">
          <button
            className="btn-primary flex-1"
            onClick={() => {
              unlockAudio();
              if (allDone) reset();
              setRunning((r) => !r);
            }}
          >
            {running ? <Pause size={16} /> : <Play size={16} />}
            {running ? 'Pause' : allDone ? 'Restart' : 'Start'}
          </button>
          <button className="btn-ghost" onClick={skip} aria-label="Skip">
            <SkipForward size={16} />
          </button>
          <button className="btn-ghost" onClick={reset} aria-label="Reset">
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <ul className="mt-3 grid gap-1.5">
        {items.map((it, i) => (
          <li key={it.name}>
            <button
              onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
              className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors', i === idx && running ? 'border-lime/60 bg-lime/5' : 'border-line bg-surface')}
            >
              <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md border', done[i] ? 'border-lime bg-lime text-obsidian' : 'border-zinc-600')}>{done[i] && <Check size={14} />}</span>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate text-sm font-medium', done[i] && 'text-muted line-through')}>{it.name}</span>
                {it.sub && <span className="block text-xs text-muted">{it.sub}</span>}
              </span>
              <span className="tnum text-xs text-muted">{it.seconds}s</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
