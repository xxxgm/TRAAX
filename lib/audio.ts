import type { SoundType } from './types';

type AudioCtor = typeof AudioContext;
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) return ctx;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  mixWithOtherAudio();
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** The background alarm needs a real playback session, a mixed one goes quiet off screen. */
let held = false;
export function holdPlayback(on: boolean) {
  held = on;
  mixWithOtherAudio();
}

/**
 * TRAAX sounds are short beeps, so they should play over Spotify or Apple Music instead
 * of stopping it. Safari 17+ lets a page ask for that with the Audio Session API.
 */
export function mixWithOtherAudio() {
  if (typeof navigator === 'undefined') return;
  const n = navigator as Navigator & { audioSession?: { type: string } };
  const type = held ? 'playback' : 'ambient';
  try {
    if (n.audioSession && n.audioSession.type !== type) n.audioSession.type = type;
  } catch {
    /* not supported */
  }
}

/** One short beep for the last seconds of a rest, like a stopwatch. */
export function playCountdownBeep(volume = 0.7) {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  tone(c, 784, c.currentTime + 0.01, 0.12, Math.max(0, Math.min(1, volume)) * 0.3, 'sine');
}

/** Must be called from a user gesture at least once so browsers allow playback later. */
export function unlockAudio() {
  const c = getCtx();
  if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
}

export function tone(c: BaseAudioContext, freq: number, start: number, dur: number, vol: number, type: OscillatorType) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** Three-beep rest-complete signal synthesised with the Web Audio API. */
export function playRestAlert(kind: SoundType = 'beep', volume = 0.7) {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  restTones(c, kind, c.currentTime + 0.02, Math.max(0, Math.min(1, volume)) * 0.35);
}

/** The three finish tones from time t on, at loudness v. */
export function restTones(c: BaseAudioContext, kind: SoundType, t: number, v: number) {
  for (let i = 0; i < 3; i++) {
    const s = t + i * 0.32;
    if (kind === 'beep') tone(c, 880, s, 0.18, v, 'square');
    else if (kind === 'chime') {
      tone(c, 1046.5, s, 0.28, v, 'sine');
      tone(c, 1568, s, 0.28, v * 0.5, 'sine');
    } else {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1800, s);
      osc.frequency.exponentialRampToValueAtTime(2600, s + 0.16);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
      osc.connect(g).connect(c.destination);
      osc.start(s);
      osc.stop(s + 0.22);
    }
  }
}

export function playTick(volume = 0.4) {
  const c = getCtx();
  if (!c) return;
  tone(c, 1320, c.currentTime + 0.01, 0.06, volume * 0.2, 'sine');
}
