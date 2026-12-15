/**
 * Rest timer sound that survives the app going to the background.
 *
 * Browsers suspend JavaScript when the user leaves the page or locks the phone, so a
 * setTimeout cannot ring the alarm. A media element that is already playing keeps
 * playing though. So when a rest starts we render one audio track, silence for the
 * remaining rest followed by the alarm (3 beeps, 1 second pause, repeated), and play it.
 * The alarm then sounds on time even with the screen locked, and keeps ringing until the
 * user stops it.
 */
import { readLang, translate } from './i18n';
import type { SoundType } from './types';

const RATE = 8000;
/** How long the alarm keeps repeating inside one track. Past this it loops the alarm part. */
const ALARM_SEC = 15 * 60;
const BEEP_GAP = 0.32;
const PAUSE_SEC = 1;

let el: HTMLAudioElement | null = null;
let url: string | null = null;
let alarmStart = 0;
let unlocked = false;
/** what the lock screen and Dynamic Island show: the rest itself, then the alarm */
let phase: 'rest' | 'alarm' = 'rest';
let restTotal = 0;
let restEndsAt = 0;
let stopFn: (() => void) | null = null;

function audio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!el) {
    el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('x-webkit-airplay', 'deny');
    // When the alarm part runs out, keep ringing from the start of the alarm, not the silence.
    el.addEventListener('ended', () => {
      if (!el || !url) return;
      el.currentTime = alarmStart;
      void el.play().catch(() => undefined);
    });
    // switch the Now Playing card from the rest countdown to the alarm when it starts ringing
    el.addEventListener('timeupdate', () => {
      if (!el || !url || phase === 'alarm' || el.currentTime < alarmStart) return;
      phase = 'alarm';
      if (stopFn) setSession('Rest is over', stopFn);
      setPosition();
    });
  }
  return el;
}

/** One cycle of the alarm, 3 tones then a 1 second pause. */
function cycleSamples(kind: SoundType, volume: number): Float32Array {
  const beepLen = kind === 'chime' ? 0.28 : kind === 'whistle' ? 0.2 : 0.18;
  const total = BEEP_GAP * 2 + beepLen + PAUSE_SEC;
  const out = new Float32Array(Math.round(total * RATE));
  const v = Math.max(0, Math.min(1, volume)) * 0.9;
  for (let b = 0; b < 3; b++) {
    const start = Math.round(b * BEEP_GAP * RATE);
    const n = Math.round(beepLen * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      // short attack, exponential decay, like the Web Audio version
      const env = Math.min(1, t / 0.012) * Math.exp((-4.2 * t) / beepLen);
      let s: number;
      if (kind === 'beep') {
        // band limited square at 880 Hz
        s = 0;
        for (let h = 1; h * 880 < RATE / 2; h += 2) s += Math.sin(2 * Math.PI * 880 * h * t) / h;
        s *= 0.9;
      } else if (kind === 'chime') {
        s = Math.sin(2 * Math.PI * 1046.5 * t) * 0.75 + Math.sin(2 * Math.PI * 1568 * t) * 0.35;
      } else {
        const f = 1800 + (800 * t) / beepLen;
        s = Math.sin(2 * Math.PI * f * t) * 0.9;
      }
      out[start + i] += s * env * v;
    }
  }
  return out;
}

function wavHeader(n: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + n);
  const dv = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE, true);
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 8, true);
  w(36, 'data');
  dv.setUint32(40, n, true);
  return buf;
}

function silentWav(sec: number): Blob {
  const n = Math.round(sec * RATE);
  const buf = wavHeader(n);
  new Uint8Array(buf, 44).fill(128);
  return new Blob([buf], { type: 'audio/wav' });
}

/** 8 bit mono WAV, silence then the repeating alarm. */
function buildTrack(silenceSec: number, kind: SoundType, volume: number): Blob {
  const cycle = cycleSamples(kind, volume);
  const silence = Math.max(0, Math.round(silenceSec * RATE));
  const cycles = Math.ceil((ALARM_SEC * RATE) / cycle.length);
  const n = silence + cycles * cycle.length;
  const buf = wavHeader(n);
  const data = new Uint8Array(buf, 44);
  data.fill(128, 0, silence);
  const pcm = new Uint8Array(cycle.length);
  for (let i = 0; i < cycle.length; i++) pcm[i] = Math.max(0, Math.min(255, Math.round(128 + cycle[i] * 127)));
  for (let c = 0; c < cycles; c++) data.set(pcm, silence + c * cycle.length);
  return new Blob([buf], { type: 'audio/wav' });
}

function clock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * The progress bar on the lock screen and in the Dynamic Island. While resting it covers
 * only the rest, so it shows the time left (for example 0:42 and -0:48), not the whole
 * 15 minute track. Once the alarm rings it counts how long it has been ringing.
 */
function setPosition() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !el) return;
  const ms = navigator.mediaSession as MediaSession & { setPositionState?: (s?: MediaPositionState) => void };
  if (!ms.setPositionState) return;
  try {
    if (phase === 'rest' && restTotal > 0) {
      const pos = Math.min(restTotal, Math.max(0, restTotal - (restEndsAt - Date.now()) / 1000));
      ms.setPositionState({ duration: restTotal, position: pos, playbackRate: 1 });
    } else {
      const pos = Math.max(0, el.currentTime - alarmStart);
      ms.setPositionState({ duration: ALARM_SEC, position: Math.min(ALARM_SEC, pos), playbackRate: 1 });
    }
  } catch {
    /* not supported */
  }
}

function setSession(title: string, onStop: () => void) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  stopFn = onStop;
  const lang = readLang();
  const resting = title === 'Resting';
  // The title is fixed text, because the page is paused in the background and cannot update it.
  // The bar under it counts the time down by itself.
  const head = resting ? translate('Resting', lang) : translate(title, lang);
  const sub = resting ? `${translate('Ends at', lang)} ${clock(restEndsAt)} · TRAAX` : 'TRAAX';
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: head, artist: sub, album: translate('Rest Timer', lang), artwork: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('pause', onStop);
    navigator.mediaSession.setActionHandler('stop', onStop);
  } catch {
    /* not supported */
  }
}

/** Call from any tap so later plays are allowed, mainly for iPhone. */
export function unlockRestAudio() {
  const a = audio();
  if (!a || unlocked) return;
  unlocked = true;
  if (!a.src) {
    a.src = URL.createObjectURL(silentWav(0.1));
    a.muted = true;
    void a
      .play()
      .then(() => {
        a.pause();
        a.muted = false;
      })
      .catch(() => {
        a.muted = false;
        unlocked = false;
      });
  }
}

/** Starts the track so the alarm rings in `secondsLeft`, even in the background. */
export function armRestAlarm(secondsLeft: number, kind: SoundType, volume: number, onStop: () => void, totalSec?: number) {
  const a = audio();
  if (!a) return;
  stopRestAlarm();
  alarmStart = Math.max(0, secondsLeft);
  phase = alarmStart > 0 ? 'rest' : 'alarm';
  restTotal = Math.max(alarmStart, totalSec ?? alarmStart);
  restEndsAt = Date.now() + alarmStart * 1000;
  url = URL.createObjectURL(buildTrack(alarmStart, kind, volume));
  a.muted = false;
  a.loop = false;
  a.src = url;
  a.currentTime = 0;
  setSession(phase === 'rest' ? 'Resting' : 'Rest is over', onStop);
  void a
    .play()
    .then(() => setPosition())
    .catch(() => undefined);
  a.addEventListener('loadedmetadata', setPosition, { once: true });
}

/** Rings right now, for when the rest already ended while the page was asleep. */
export function ringRestAlarm(kind: SoundType, volume: number, onStop: () => void) {
  const a = audio();
  if (!a) return;
  if (url && !a.paused && a.currentTime >= alarmStart - 0.5) return; // already ringing
  armRestAlarm(0, kind, volume, onStop);
  setSession('Rest is over', onStop);
}

export function isRestAlarmPlaying(): boolean {
  return !!el && !!url && !el.paused;
}

export function stopRestAlarm() {
  if (el) {
    el.pause();
    if (url) el.removeAttribute('src');
    try {
      el.load();
    } catch {
      /* ignore */
    }
  }
  if (url) URL.revokeObjectURL(url);
  url = null;
  stopFn = null;
  phase = 'rest';
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = null;
    } catch {
      /* ignore */
    }
  }
}
