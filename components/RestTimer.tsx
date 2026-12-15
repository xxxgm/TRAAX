'use client';

import { BellOff, BellRing, Minus, Pause, Play, Plus, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playRestAlert, unlockAudio } from '@/lib/audio';
import { armRestAlarm, isRestAlarmPlaying, ringRestAlarm, stopRestAlarm, unlockRestAudio } from '@/lib/restAudio';
import { startRest } from '@/lib/actions';
import { useNow, useStore } from '@/lib/store';
import { cx, fmtClock } from '@/lib/utils';
import { Modal, useToast } from './ui';

export const REST_PRESETS = [
  { label: '30s', sec: 30 },
  { label: '60s', sec: 60 },
  { label: '90s', sec: 90 },
  { label: '2m', sec: 120 },
  { label: '3m', sec: 180 },
];

export function useRest() {
  const { state } = useStore();
  const now = useNow(250);
  const r = state.rest;
  const running = r.endsAt !== null;
  const paused = r.pausedLeft !== null;
  const remaining = running ? Math.max(0, (r.endsAt! - now) / 1000) : paused ? r.pausedLeft! : 0;
  return { remaining, running, paused, duration: r.duration, active: running || paused };
}

export function CircularTimer({ size = 220, remaining, duration, label = 'Rest Timer', accent = '#A3E635' }: { size?: number; remaining: number; duration: number; label?: string; accent?: string }) {
  const stroke = Math.max(8, size * 0.06);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = duration > 0 ? remaining / duration : 0;
  const secs = Math.ceil(remaining);
  const text = secs >= 60 ? fmtClock(secs) : `${secs}s`;
  return (
    <div className="relative grid place-items-center rounded-full" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#26262A" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: 'stroke-dashoffset .25s linear' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="tnum font-bold tracking-tight" style={{ fontSize: size * 0.22 }}>
            {text}
          </div>
          <div className="text-xs text-muted">{label}</div>
        </div>
      </div>
    </div>
  );
}

export function RestTimerPanel({ compact = false }: { compact?: boolean }) {
  const { update, state } = useStore();
  const { remaining, running, paused, duration } = useRest();
  const [min, setMin] = useState(Math.floor(state.settings.restDefault / 60));
  const [sec, setSec] = useState(state.settings.restDefault % 60);

  const start = (s: number) => {
    unlockAudio();
    update((d) => startRest(d, s));
  };
  const adjust = (delta: number) =>
    update((d) => {
      if (d.rest.endsAt) {
        const left = Math.max(1, (d.rest.endsAt - Date.now()) / 1000 + delta);
        d.rest.endsAt = Date.now() + left * 1000;
        d.rest.duration = Math.max(d.rest.duration + delta, Math.ceil(left));
      } else if (d.rest.pausedLeft !== null) {
        d.rest.pausedLeft = Math.max(1, d.rest.pausedLeft + delta);
        d.rest.duration = Math.max(d.rest.duration + delta, Math.ceil(d.rest.pausedLeft));
      } else {
        startRest(d, Math.max(15, d.settings.restDefault + delta));
      }
    });
  const togglePause = () =>
    update((d) => {
      if (d.rest.endsAt) {
        d.rest.pausedLeft = Math.max(0, (d.rest.endsAt - Date.now()) / 1000);
        d.rest.endsAt = null;
      } else if (d.rest.pausedLeft !== null) {
        d.rest.endsAt = Date.now() + d.rest.pausedLeft * 1000;
        d.rest.pausedLeft = null;
      } else startRest(d, d.settings.restDefault);
    });
  const reset = () => update((d) => (d.rest = { endsAt: null, pausedLeft: null, duration: d.rest.duration, alertAt: null }));

  const shown = running || paused ? remaining : state.settings.restDefault;
  const total = running || paused ? duration : state.settings.restDefault;

  return (
    <div className="flex flex-col items-center">
      <CircularTimer size={compact ? 170 : 210} remaining={shown} duration={total} label={paused ? 'Paused' : running ? 'Resting' : 'Ready'} />
      <div className="mt-4 flex items-center gap-2">
        <button className="btn-ghost h-11 w-14 px-0 tnum" onClick={() => adjust(-15)} aria-label="Minus 15 seconds">
          <Minus size={14} />
          15s
        </button>
        <button className="btn-primary h-12 w-12 rounded-full px-0" onClick={togglePause} aria-label={running ? 'Pause rest timer' : 'Start rest timer'}>
          {running ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button className="btn-ghost h-11 w-14 px-0 tnum" onClick={() => adjust(15)} aria-label="Plus 15 seconds">
          <Plus size={14} />
          15s
        </button>
        <button className="btn-ghost h-11 w-11 px-0" onClick={reset} aria-label="Reset rest timer">
          <RotateCcw size={16} />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {REST_PRESETS.map((p) => (
          <button key={p.sec} className={cx('chip tnum', running && Math.round(duration) === p.sec && 'chip-on')} onClick={() => start(p.sec)}>
            {p.label}
          </button>
        ))}
      </div>
      {!compact && (
        <div className="mt-4 flex items-center gap-2 text-sm">
          <span className="text-muted">Custom</span>
          <input className="input tnum w-14 px-2 text-center" inputMode="numeric" value={min} onChange={(e) => setMin(Math.min(30, Math.max(0, parseInt(e.target.value || '0', 10) || 0)))} aria-label="Minutes" />
          <span className="text-muted">m</span>
          <input className="input tnum w-14 px-2 text-center" inputMode="numeric" value={sec} onChange={(e) => setSec(Math.min(59, Math.max(0, parseInt(e.target.value || '0', 10) || 0)))} aria-label="Seconds" />
          <span className="text-muted">s</span>
          <button className="btn-outline px-3 py-2" onClick={() => start(Math.max(5, min * 60 + sec))}>
            Start
          </button>
        </div>
      )}
    </div>
  );
}

/** Global watcher: fires the Web Audio alert once the rest countdown hits zero. */
export function RestWatcher() {
  const { state, update } = useStore();
  const toast = useToast();
  const endsAt = state.rest.endsAt;
  const settingsRef = useRef(state.settings);
  settingsRef.current = state.settings;

  useEffect(() => {
    if (!endsAt) return;
    const fire = () => {
      const s = settingsRef.current;
      // The background track rings on its own. Web Audio is only a fallback.
      if (s.sound && !isRestAlarmPlaying()) playRestAlert(s.soundType, s.volume);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([180, 120, 180, 120, 180]);
        } catch {
          /* ignore */
        }
      }
      update((d) => {
        if (d.rest.endsAt === endsAt) d.rest = { ...d.rest, endsAt: null, pausedLeft: null, alertAt: Date.now() };
      });
      toast('Rest complete. Next set!', 'lime');
    };
    const ms = endsAt - Date.now();
    if (ms <= 0) {
      fire();
      return;
    }
    const t = window.setTimeout(fire, ms);
    return () => window.clearTimeout(t);
  }, [endsAt, update, toast]);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      unlockRestAudio();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Keep the background alarm track in step with the timer.
  const { pausedLeft, alertAt, duration: restDuration } = state.rest;
  const { sound, soundType, volume } = state.settings;
  const updateRef = useRef(update);
  updateRef.current = update;
  useEffect(() => {
    const onStop = () =>
      updateRef.current((d) => {
        if (d.rest.endsAt && d.rest.endsAt > Date.now()) {
          d.rest.pausedLeft = Math.max(0, (d.rest.endsAt - Date.now()) / 1000);
          d.rest.endsAt = null;
        } else {
          d.rest = { ...d.rest, endsAt: null, pausedLeft: null, alertAt: null };
        }
      });
    if (!sound) {
      stopRestAlarm();
      return;
    }
    const fresh = alertAt !== null && Date.now() - alertAt < ALARM_MAX_MS;
    if (endsAt) {
      const left = (endsAt - Date.now()) / 1000;
      if (left > 0) armRestAlarm(left, soundType, volume, onStop, restDuration);
      else ringRestAlarm(soundType, volume, onStop);
    } else if (fresh) ringRestAlarm(soundType, volume, onStop);
    else stopRestAlarm();
  }, [endsAt, pausedLeft, alertAt, restDuration, sound, soundType, volume]);

  useEffect(() => () => stopRestAlarm(), []);

  return null;
}

/** An alarm nobody stopped is cleared after this, so it never rings days later. */
const ALARM_MAX_MS = 30 * 60_000;

export function RestAlertModal() {
  const { state, update } = useStore();
  const alertAt = state.rest.alertAt;
  const open = alertAt !== null && Date.now() - alertAt < ALARM_MAX_MS;
  const close = () => update((d) => (d.rest.alertAt = null));
  const settings = useRef(state.settings);
  settings.current = state.settings;

  // Clear a stale alarm, and keep ringing in the foreground if the track could not play.
  useEffect(() => {
    if (alertAt === null) return;
    if (Date.now() - alertAt >= ALARM_MAX_MS) {
      update((d) => (d.rest.alertAt = null));
      return;
    }
    const t = window.setInterval(() => {
      const s = settings.current;
      if (s.sound && !isRestAlarmPlaying()) playRestAlert(s.soundType, s.volume);
    }, 1900);
    return () => window.clearInterval(t);
  }, [alertAt, update]);
  return (
    <Modal open={open} onClose={close} size="sm" bare>
      <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-lime/15 text-lime">
          <BellRing size={30} />
        </div>
        <h2 className="text-xl font-bold">Rest Timer Finished</h2>
        <p className="mt-1 text-sm text-muted">Rest is over. Time for the next set.</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-lime">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" /> Ringing until you stop it
        </p>
        <div className="mt-6 grid w-full grid-cols-2 gap-2">
          <button
            className="btn-ghost"
            onClick={() =>
              update((d) => {
                d.rest.alertAt = null;
                startRest(d, 30);
              })
            }
          >
            <Timer size={16} /> +30s
          </button>
          <button className="btn-primary" onClick={close}>
            <BellOff size={16} /> Stop
          </button>
        </div>
      </div>
    </Modal>
  );
}
