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

/**
 * TRAAX sounds are short beeps, so they should play over Spotify or Apple Music instead
 * of stopping it. Safari lets a page ask for that with the Audio Session API. Never use the
 * 'playback' type or an <audio> element for a timer, iPhone then stops the music of the person
 * and does not start it again.
 */
export function mixWithOtherAudio() {
  if (typeof navigator === 'undefined') return;
  const n = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (n.audioSession && n.audioSession.type !== 'ambient') n.audioSession.type = 'ambient';
  } catch {
    /* not supported */
  }
}

let everRan = false;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The sound output is let go shortly after the last tone, so TRAAX holds nothing during a rest. */
let idle = 0;
function releaseSoon(ms = 2600) {
  window.clearTimeout(idle);
  idle = window.setTimeout(() => {
    if (ctx?.state === 'running') void ctx.suspend().catch(() => undefined);
  }, ms);
}

async function running(c: AudioContext): Promise<boolean> {
  if (c.state !== 'running') await Promise.race([c.resume().catch(() => undefined), pause(400)]);
  // after being in the background an iPhone may say "running" while its clock stands still
  const t = c.currentTime;
  for (let i = 0; i < 5 && c.currentTime <= t; i++) await pause(30);
  const ok = c.state === 'running' && c.currentTime > t;
  everRan ||= ok;
  return ok;
}

/** A sound output that really plays, or null. A stuck one is replaced once. */
async function ready(): Promise<AudioContext | null> {
  let c = getCtx();
  if (!c) return null;
  window.clearTimeout(idle);
  mixWithOtherAudio();
  if (!(await running(c))) {
    if (!everRan) return null; // still waiting for the first tap
    void c.close().catch(() => undefined);
    ctx = null;
    c = getCtx();
    if (!c || !(await running(c))) return null;
  }
  releaseSoon();
  return c;
}

/** One short beep for the last seconds of a rest, like a stopwatch. */
export async function playCountdownBeep(volume = 0.7) {
  const c = await ready();
  if (c) tone(c, 784, c.currentTime + 0.01, 0.12, Math.max(0, Math.min(1, volume)) * 0.3, 'sine');
}

/** Must be called from a tap at least once so browsers allow playback later. */
export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  mixWithOtherAudio();
  void c.resume().then(
    () => (everRan = true),
    () => undefined,
  );
  releaseSoon(800);
}

function tone(c: AudioContext, freq: number, start: number, dur: number, vol: number, type: OscillatorType) {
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

/** Three-beep rest-complete signal synthesised with the Web Audio API. Tells whether it could play. */
export async function playRestAlert(kind: SoundType = 'beep', volume = 0.7): Promise<boolean> {
  const c = await ready();
  if (!c) return false;
  const t = c.currentTime + 0.02;
  const v = Math.max(0, Math.min(1, volume)) * 0.35;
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
  return true;
}

export async function playTick(volume = 0.4) {
  const c = await ready();
  if (c) tone(c, 1320, c.currentTime + 0.01, 0.06, volume * 0.2, 'sine');
}
