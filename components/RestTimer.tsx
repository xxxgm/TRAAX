'use client';

import { BellOff, BellRing, Minus, Pause, Play, Plus, SkipForward, Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mixWithOtherAudio, playCountdownBeep, playRestAlert, unlockAudio } from '@/lib/audio';
import { startRest } from '@/lib/actions';
import { alarmActive, armAlarm, disarmAlarm, prepareAlarm } from '@/lib/bgAlarm';
import { readLang, translate } from '@/lib/i18n';
import { armRestPush, cancelRestPush, disablePush, enablePush, pushSupport, syncPush, testPush } from '@/lib/push';
import { useNow, useStore } from '@/lib/store';
import type { AppState } from '@/lib/types';
import { cx } from '@/lib/utils';
import { Modal, Toggle, useToast } from './ui';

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

// ---------------------------------------------------------------- sheet open state
const sheetListeners = new Set<(open: boolean) => void>();
let sheetOpen = false;
/** Opens the Rest Timer sheet from anywhere, for example after a set is checked. */
export function openRestSheet() {
  sheetOpen = true;
  sheetListeners.forEach((fn) => fn(true));
}
function closeRestSheet() {
  sheetOpen = false;
  sheetListeners.forEach((fn) => fn(false));
}
function useSheetOpen() {
  const [open, setOpen] = useState(sheetOpen);
  useEffect(() => {
    sheetListeners.add(setOpen);
    return () => void sheetListeners.delete(setOpen);
  }, []);
  return open;
}

/** Text for the remaining time, 1:46 style like the iPhone timer. */
const clock = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function CircularTimer({ size = 220, remaining, duration, label = 'Rest Timer', accent = '#A3E635' }: { size?: number; remaining: number; duration: number; label?: string; accent?: string }) {
  const stroke = Math.max(8, size * 0.06);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = duration > 0 ? remaining / duration : 0;
  return (
    <div className="relative grid place-items-center rounded-full" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#26262A" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: 'stroke-dashoffset .25s linear' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="tnum font-bold tracking-tight" style={{ fontSize: size * 0.22 }}>
            {clock(remaining)}
          </div>
          <div className="text-xs text-muted">{label}</div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- controls
type Update = ReturnType<typeof useStore>['update'];
type RingSettings = Pick<AppState['settings'], 'restRing' | 'sound' | 'soundType' | 'volume'>;
const ringOn = (s: RingSettings) => !!s.restRing && s.sound;

/** Arms the alarm that also rings with TRAAX in the background, when the person wants it. */
function ringAt(endsAt: number, s: RingSettings, update: Update) {
  if (!ringOn(s)) return;
  armAlarm(endsAt, { kind: s.soundType, volume: s.volume }, translate('Rest Timer', readLang()), () => update((d) => (d.rest.alertAt = null)));
}

function useRestActions() {
  const { state, update } = useStore();
  const start = (s: number) => {
    unlockAudio();
    mixWithOtherAudio();
    // the phone only lets a sound start from a tap, so the background alarm starts right here
    ringAt(Date.now() + Math.max(5, Math.round(s)) * 1000, state.settings, update);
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
      } else d.settings.restDefault = Math.max(15, Math.min(600, d.settings.restDefault + delta));
    });
  const togglePause = () =>
    update((d) => {
      if (d.rest.endsAt) {
        d.rest.pausedLeft = Math.max(0, (d.rest.endsAt - Date.now()) / 1000);
        d.rest.endsAt = null;
      } else if (d.rest.pausedLeft !== null) {
        d.rest.endsAt = Date.now() + d.rest.pausedLeft * 1000;
        d.rest.pausedLeft = null;
      }
    });
  const skip = () => update((d) => (d.rest = { endsAt: null, pausedLeft: null, duration: d.rest.duration, alertAt: null }));
  return { start, adjust, togglePause, skip };
}

/**
 * The Rest Timer settings and controls: the time with minus and plus, the three switches
 * and Start Rest. Nothing starts on its own, the user decides when the rest begins.
 */
export function RestControls({ onStarted }: { onStarted?: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const { remaining, running, paused, duration, active } = useRest();
  const { start, adjust, togglePause, skip } = useRestActions();
  const s = state.settings;
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState(false);
  // the switch follows the account, but only this device can say if notifications reach it
  const [device, setDevice] = useState(true);
  useEffect(() => {
    if (s.restPush) void syncPush().then(setDevice);
  }, [s.restPush]);
  const pushOn = !!s.restPush && device;
  useEffect(() => void prepareAlarm({ kind: s.soundType, volume: s.volume }), [s.soundType, s.volume]);
  const shown = active ? remaining : s.restDefault;

  const setPush = async (on: boolean) => {
    if (!on) {
      update((d) => (d.settings.restPush = false));
      await disablePush();
      return;
    }
    const sup = pushSupport();
    if (sup === 'needs-install') {
      setSteps(true);
      return;
    }
    if (sup === 'denied') {
      toast('Notifications are blocked for TRAAX. Allow them in your phone settings', 'red');
      return;
    }
    if (sup === 'unsupported') {
      toast('This browser cannot show notifications', 'red');
      return;
    }
    setBusy(true);
    try {
      const ok = await enablePush();
      update((d) => (d.settings.restPush = ok));
      setDevice(ok);
      toast(ok ? 'You will get a notification when your rest ends' : 'Notifications were not allowed', ok ? 'lime' : 'red');
    } catch {
      toast('Could not turn on notifications. Try again', 'red');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3">
      <div className="relative flex items-center justify-between overflow-hidden rounded-[24px] border border-white/[0.07] bg-raised/70 px-4 py-5">
        <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.08] transition-transform active:scale-90" onClick={() => adjust(-15)} aria-label="Minus 15 seconds">
          <Minus size={20} />
        </button>
        <div className="text-center">
          <div className={cx('num text-[56px] leading-none tracking-tight', active && 'text-lime')}>{clock(shown)}</div>
          <div className="mt-1 text-xs text-muted">{paused ? 'Paused' : running ? 'Resting' : 'Rest length'}</div>
        </div>
        <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.08] transition-transform active:scale-90" onClick={() => adjust(15)} aria-label="Plus 15 seconds">
          <Plus size={20} />
        </button>
        {active && <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-lime transition-transform duration-300" style={{ transform: `scaleX(${duration ? remaining / duration : 0})` }} />}
      </div>

      {!active && (
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          {REST_PRESETS.map((p) => (
            <button key={p.sec} className={cx('chip tnum shrink-0', s.restDefault === p.sec && 'chip-on')} onClick={() => update((d) => (d.settings.restDefault = p.sec))}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[22px] border border-white/[0.07] bg-raised/50">
        <label className="flex items-center gap-3 px-4 py-3.5">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Auto Rest Timer</span>
            <span className="block text-xs text-muted">Show after a completed set</span>
          </span>
          <Toggle checked={s.autoStart} onChange={(v) => update((d) => (d.settings.autoStart = v))} label="Auto Rest Timer" />
        </label>
        <label className="flex items-center gap-3 px-4 py-3.5">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Timer Sounds</span>
            <span className="block text-xs text-muted">Three countdown beeps, then a finish tone. Your music keeps playing</span>
          </span>
          <Toggle checked={s.sound} onChange={(v) => update((d) => (d.settings.sound = v))} label="Timer Sounds" />
        </label>
      </div>

      <div>
        <div className="flex items-center gap-2 px-1 pb-2">
          <BellRing size={15} className={pushOn || ringOn(s) ? 'text-lime' : 'text-muted'} />
          <span className="text-sm font-semibold">When You Leave TRAAX</span>
        </div>
        {!pushOn && !ringOn(s) && <p className="px-1 pb-2.5 text-xs text-amber">The timer is silent once you switch apps or lock your phone. Turn on one of these to hear it.</p>}
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[22px] border border-white/[0.07] bg-raised/50">
          <label className="flex items-center gap-3 px-4 py-3.5">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">TRAAX Alarm</span>
              <span className="block text-xs text-muted">Rings with the TRAAX tone. Keep the browser open in the background. Music from other apps pauses</span>
            </span>
            <Toggle
              checked={ringOn(s)}
              onChange={(v) => {
                // turned on during a rest, this tap may start the sound for it
                if (v && state.rest.endsAt) ringAt(state.rest.endsAt, { ...s, restRing: true, sound: true }, update);
                update((d) => {
                  d.settings.restRing = v;
                  if (v) d.settings.sound = true;
                });
              }}
              label="TRAAX Alarm"
            />
          </label>
          <div>
            <label className="flex items-center gap-3 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Push Notifications</span>
                <span className="block text-xs text-muted">Arrives even with TRAAX closed, with the sound of your phone. Your music keeps playing</span>
              </span>
              <Toggle checked={pushOn} onChange={(v) => void setPush(v)} label="Push Notifications" disabled={busy} />
            </label>
            {pushOn && (
              <div className="px-4 pb-3.5">
                <button
                  className="btn-ghost h-10 w-full text-sm"
                  onClick={() => {
                    void testPush(readLang()).catch(() => undefined);
                    toast('Lock your phone now. The test arrives in a few seconds', 'cyan');
                  }}
                >
                  Send a test
                </button>
              </div>
            )}
            {steps && !pushOn && (
              <ol className="grid gap-2 px-4 pb-4 text-sm text-zinc-300">
                {['Tap Share in Safari, then Add to Home Screen', 'Open TRAAX from the new icon and sign in', 'Start a rest there and turn on Push Notifications'].map((t, i) => (
                  <li key={t} className="flex items-center gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lime text-xs font-bold text-obsidian">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      {active ? (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost h-14 text-base" onClick={togglePause}>
            {running ? <Pause size={18} /> : <Play size={18} />} {running ? 'Pause' : 'Resume'}
          </button>
          <button className="btn-primary h-14 text-base" onClick={skip}>
            <SkipForward size={18} /> Skip Rest
          </button>
        </div>
      ) : (
        <button
          className="h-14 rounded-full bg-white text-base font-semibold text-obsidian transition-transform active:scale-[.98]"
          onClick={() => {
            start(s.restDefault);
            onStarted?.();
          }}
        >
          Start Rest
        </button>
      )}
    </div>
  );
}

/** Kept for the desktop side rail of a workout. */
export function RestTimerPanel() {
  return <RestControls />;
}

export function RestSheet() {
  const open = useSheetOpen();
  return (
    <Modal open={open} onClose={closeRestSheet} title="Rest Timer" size="sm">
      <div className="p-4 pt-3">
        <RestControls onStarted={closeRestSheet} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- island
/**
 * A floating timer styled after the iPhone Dynamic Island. Small it shows the time left,
 * tapped it opens to a big countdown with a skip button and a progress bar.
 */
export function RestIsland() {
  const { state } = useStore();
  const { remaining, running, paused, duration, active } = useRest();
  const { skip } = useRestActions();
  const [big, setBig] = useState(false);
  const sheet = useSheetOpen();
  useEffect(() => {
    if (!active) setBig(false);
  }, [active]);
  if (!active || sheet || state.rest.alertAt) return null;
  const p = duration ? remaining / duration : 0;
  const R = 9;
  const C = 2 * Math.PI * R;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-[60] flex justify-center px-3 lg:top-5">
      <div
        role="button"
        tabIndex={0}
        aria-label={big ? 'Shrink rest timer' : 'Open rest timer'}
        onClick={() => setBig((v) => !v)}
        onKeyDown={(e) => e.key === 'Enter' && setBig((v) => !v)}
        className={cx('pointer-events-auto relative cursor-pointer overflow-hidden bg-black text-white shadow-[0_10px_40px_rgba(0,0,0,.55)] ring-1 ring-white/[0.06]', 'transition-[width,height,border-radius] duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1.15)]')}
        style={{ width: big ? 'min(92vw, 380px)' : 136, height: big ? 150 : 40, borderRadius: big ? 38 : 22 }}
      >
        {/* small */}
        <div className={cx('absolute inset-0 flex items-center justify-between pl-4 pr-2.5 transition-opacity duration-200', big ? 'pointer-events-none opacity-0' : 'opacity-100')}>
          <span className="num text-[19px] leading-none text-lime">{clock(remaining)}</span>
          <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90" aria-hidden>
            <circle cx="12" cy="12" r={R} fill="none" stroke="rgba(163,230,53,.22)" strokeWidth="3" />
            <circle cx="12" cy="12" r={R} fill="none" stroke="#A3E635" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
          </svg>
        </div>
        {/* big */}
        <div className={cx('absolute inset-0 flex flex-col px-6 pb-5 pt-4 transition-opacity duration-300', big ? 'opacity-100 delay-100' : 'pointer-events-none opacity-0')}>
          <div className="relative flex flex-1 items-center justify-center">
            <div className="text-center">
              <div className="num text-[58px] leading-none text-lime">{clock(remaining)}</div>
              <div className="mt-1 text-sm text-zinc-400">{paused ? 'Paused' : running ? 'Rest' : ''}</div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                skip();
              }}
              className="absolute right-0 grid h-12 w-12 place-items-center rounded-full bg-lime/15 text-lime transition-transform active:scale-90"
              aria-label="Skip rest"
            >
              <SkipForward size={20} className="fill-lime" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openRestSheet();
              }}
              className="absolute left-0 grid h-12 w-12 place-items-center rounded-full bg-white/[0.07] text-zinc-300 transition-transform active:scale-90"
              aria-label="Rest timer settings"
            >
              <Timer size={19} />
            </button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-lime transition-[width] duration-300 ease-linear" style={{ width: `${p * 100}%` }} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- watcher
/**
 * Runs the rest in the app. While counting down TRAAX plays nothing, so Spotify or Apple Music
 * keep playing. The beeps at the end are short and mixed on top of the music. With another app
 * open or the phone locked the page is paused. Then the TRAAX alarm file rings, a push
 * notification from the server arrives, or both, whatever the person turned on.
 */
export function RestWatcher() {
  const { state, update } = useStore();
  const toast = useToast();
  const endsAt = state.rest.endsAt;
  const settingsRef = useRef(state.settings);
  settingsRef.current = state.settings;
  const endsRef = useRef(endsAt);
  endsRef.current = endsAt;

  // countdown beeps and the finish tone, only while TRAAX is on screen
  useEffect(() => {
    if (!endsAt) return;
    const timers: number[] = [];
    const left = endsAt - Date.now();
    for (const sec of [3, 2, 1]) {
      const at = left - sec * 1000;
      if (at > 0)
        timers.push(
          window.setTimeout(() => {
            const s = settingsRef.current;
            if (s.sound && !alarmActive() && document.visibilityState === 'visible') playCountdownBeep(s.volume);
          }, at),
        );
    }
    const fire = () => {
      const s = settingsRef.current;
      if (s.sound && !alarmActive() && document.visibilityState === 'visible') playRestAlert(s.soundType, s.volume);
      if ('vibrate' in navigator) {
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
    if (left <= 0) fire();
    else timers.push(window.setTimeout(fire, left));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [endsAt, update, toast]);

  // the server push for a locked phone follows the timer
  const restPush = !!state.settings.restPush;
  useEffect(() => {
    if (!restPush) return;
    if (endsAt && endsAt > Date.now() + 1500) void armRestPush(endsAt, readLang());
    // with TRAAX in the background the alarm may ring while nobody sees the page, keep the notification
    else if (document.visibilityState === 'visible') void cancelRestPush();
  }, [endsAt, restPush]);
  useEffect(() => {
    if (restPush) void syncPush();
  }, [restPush]);

  // the alarm file follows the timer too, plus and minus, pause and skip
  const alertAt = state.rest.alertAt;
  const { restRing, sound, soundType, volume } = state.settings;
  const ring = ringOn({ restRing, sound, soundType, volume });
  useEffect(() => {
    if (ring) void prepareAlarm({ kind: soundType, volume });
  }, [ring, soundType, volume]);
  useEffect(() => {
    if (ring && endsAt) {
      if (endsAt > Date.now()) ringAt(endsAt, settingsRef.current, update);
    } else if (!ring || alertAt === null) disarmAlarm();
  }, [ring, endsAt, alertAt, update]);

  useEffect(() => {
    const unlock = () => {
      mixWithOtherAudio();
      unlockAudio();
      // after a reload the phone refuses the alarm until the first tap
      const end = endsRef.current;
      if (end && end > Date.now() && !alarmActive()) ringAt(end, settingsRef.current, update);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [update]);

  return null;
}

/** An alarm nobody stopped is cleared after this. */
const ALARM_MAX_MS = 10 * 60_000;
/** The finish tone repeats for this long at most, then the card just waits. */
const RING_MS = 45_000;

export function RestAlertModal() {
  const { state, update } = useStore();
  const alertAt = state.rest.alertAt;
  const open = alertAt !== null && Date.now() - alertAt < ALARM_MAX_MS;
  const close = () => update((d) => (d.rest.alertAt = null));
  const settings = useRef(state.settings);
  settings.current = state.settings;

  useEffect(() => {
    if (alertAt === null) return;
    if (Date.now() - alertAt >= ALARM_MAX_MS) {
      update((d) => (d.rest.alertAt = null));
      return;
    }
    const t = window.setInterval(() => {
      const s = settings.current;
      if (Date.now() - alertAt > RING_MS) return;
      if (s.sound && !alarmActive() && document.visibilityState === 'visible') playRestAlert(s.soundType, s.volume);
    }, 2200);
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

