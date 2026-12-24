import { holdPlayback, restTones, tone } from './audio';
import type { SoundType } from './types';

/**
 * The rest alarm for when TRAAX is not on screen. A phone pauses the page as soon as another
 * app opens or the screen locks, so a timer in the page cannot ring. A playing sound file does
 * go on. So the whole rest is made into one file, silence first and the TRAAX tone at the end,
 * and it starts together with the rest. The browser has to stay open in the background, and
 * the phone pauses music from other apps while the file plays, so this is a choice.
 */
export interface AlarmSound {
  kind: SoundType;
  volume: number;
}

/** Beeps at 0, 1 and 2 s, the finish tone from 3 s on, repeated. */
const LEAD = 3;
const RINGS = 12;
const EVERY = 2.2;
const RATE = 22050;

let el: HTMLAudioElement | null = null;
let url: string | null = null;
let armedFor = 0;
let clip: { key: string; pcm: Int16Array } | null = null;
let onStop: (() => void) | null = null;

const keyOf = (s: AlarmSound) => `${s.kind}|${s.volume}`;

/** Draws the tones once, ahead of the tap that starts a rest. */
export async function prepareAlarm(s: AlarmSound): Promise<void> {
  if (typeof OfflineAudioContext === 'undefined' || clip?.key === keyOf(s)) return;
  const key = keyOf(s);
  const c = new OfflineAudioContext(1, Math.ceil((LEAD + RINGS * EVERY) * RATE), RATE);
  // louder than on screen, it has to be heard from a bag or a bench
  const v = Math.max(0, Math.min(1, s.volume)) * 0.8;
  for (let i = 0; i < LEAD; i++) tone(c, 784, i + 0.01, 0.12, v * 0.8, 'sine');
  for (let i = 0; i < RINGS; i++) restTones(c, s.kind, LEAD + i * EVERY + 0.01, v);
  const buf = (await c.startRendering()).getChannelData(0);
  const pcm = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) pcm[i] = Math.max(-1, Math.min(1, buf[i])) * 32000;
  clip = { key, pcm };
}

/** One mono WAV, `silence` seconds long before the tones start. Long rests use half the rate. */
function wav(silence: number, tones: Int16Array): Blob {
  const step = silence > 200 ? 2 : 1;
  const rate = RATE / step;
  const lead = Math.round(silence * rate);
  const n = lead + Math.floor(tones.length / step);
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o: number, t: string) => [...t].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  out.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  str(36, 'data');
  out.setUint32(40, n * 2, true);
  const pcm = new Int16Array(out.buffer, 44);
  // one step of noise nobody can hear, so the wait does not count as an empty track
  for (let i = 0; i < lead; i++) pcm[i] = i & 1;
  for (let i = lead; i < n; i++) pcm[i] = tones[(i - lead) * step];
  return new Blob([out.buffer], { type: 'audio/wav' });
}

/** True while the file is playing, the page itself then stays quiet. */
export function alarmActive(): boolean {
  return armedFor > 0 && !!el && !el.paused && !el.ended;
}

/** Starts the file for a rest that ends at `endsAt`. The first call has to come from a tap. */
export function armAlarm(endsAt: number, s: AlarmSound, title: string, stop: () => void) {
  onStop = stop;
  if (alarmActive() && Math.abs(armedFor - endsAt) < 400) return;
  if (clip?.key !== keyOf(s)) {
    void prepareAlarm(s).then(() => clip && endsAt > Date.now() && armAlarm(endsAt, s, title, stop));
    return;
  }
  const silence = (endsAt - Date.now()) / 1000 - LEAD;
  if (silence < -LEAD) return;
  if (!el) {
    el = new Audio();
    el.setAttribute('playsinline', '');
    el.onended = () => disarmAlarm();
  }
  if (url) URL.revokeObjectURL(url);
  const lead = Math.max(0, silence);
  url = URL.createObjectURL(wav(lead, clip.pcm));
  armedFor = endsAt;
  holdPlayback(true);
  // the tone has to land on the end of the rest, also when the file started a moment late
  const sync = () => {
    if (!el || armedFor !== endsAt) return;
    const at = lead + LEAD - (endsAt - Date.now()) / 1000;
    if (at > 0 && Math.abs(el.currentTime - at) > 0.15) el.currentTime = at;
  };
  el.onplaying = () => {
    if (el) el.onplaying = null;
    sync();
  };
  el.src = url;
  el.play().catch(() => armedFor === endsAt && disarmAlarm());
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'TRAAX', artwork: [{ src: '/traax-app-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('pause', () => (Date.now() >= endsAt ? onStop?.() : el?.pause()));
    navigator.mediaSession.setActionHandler('play', () => {
      void el?.play().catch(() => undefined);
      sync();
    });
  } catch {
    /* no lock screen controls here */
  }
}

export function disarmAlarm() {
  if (!armedFor) return;
  armedFor = 0;
  if (el) {
    el.pause();
    el.removeAttribute('src');
    el.load();
  }
  if (url) URL.revokeObjectURL(url);
  url = null;
  try {
    navigator.mediaSession.metadata = null;
    navigator.mediaSession.setActionHandler('pause', null);
    navigator.mediaSession.setActionHandler('play', null);
  } catch {
    /* no lock screen controls here */
  }
  holdPlayback(false);
}
