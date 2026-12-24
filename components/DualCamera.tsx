'use client';

import { Camera, Check, Download, ImagePlus, Loader2, RefreshCcw, RotateCcw, SwitchCamera, X, Zap, ZapOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/utils';
import { BRAND_GREEN, Monogram, Wordmark, WM_T_GREEN, WM_T_WHITE } from './Logo';
import { useToast } from './ui';

export interface DualShot {
  a: string;
  b: string | null;
}

/** A run or ride drawn on top of the dual photo, like a race photo with your stats. */
export interface RunStats {
  distanceKm: number;
  durationSec: number;
  route?: [number, number][];
}

export function runPace(r: RunStats): string {
  if (!r.distanceKm) return '-';
  const sec = Math.round(r.durationSec / r.distanceKm);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /km`;
}

export function runTime(r: RunStats): string {
  const t = Math.round(r.durationSec);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
}

/** Fits a GPS route into a w by h box, keeping its real shape. */
export function routePoints(route: [number, number][], w: number, h: number): [number, number][] {
  if (route.length < 2) return [];
  const lat0 = (route.reduce((a, p) => a + p[0], 0) / route.length) * (Math.PI / 180);
  const pts = route.map(([la, lo]) => [lo * Math.cos(lat0), -la] as [number, number]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const sw = Math.max(...xs) - minX || 1e-9;
  const sh = Math.max(...ys) - minY || 1e-9;
  const k = Math.min(w / sw, h / sh);
  const ox = (w - sw * k) / 2;
  const oy = (h - sh * k) / 2;
  return pts.map(([x, y]) => [ox + (x - minX) * k, oy + (y - minY) * k]);
}

const RUN_GREEN = '#A3E635';

/** The stats and route laid over the photo in the feed. Sizes follow the photo width. */
export function RunOverlay({ run }: { run: RunStats }) {
  const pts = run.route ? routePoints(run.route, 100, 40) : [];
  const shadow = { textShadow: '0 2px 14px rgba(0,0,0,.55), 0 1px 2px rgba(0,0,0,.5)' };
  return (
    <div className="pointer-events-none absolute inset-0 text-white [container-type:inline-size]" aria-label={`${run.distanceKm.toFixed(2)} km, pace ${runPace(run)}, time ${runTime(run)}`} translate="no">
      <div className="absolute inset-x-0 top-[35%] flex flex-col items-center leading-none" style={shadow}>
        <div className="font-bold tracking-tight" style={{ fontSize: '9.5cqw' }}>
          {run.distanceKm.toFixed(2)} km
        </div>
        <div className="font-semibold opacity-95" style={{ fontSize: '3.3cqw', marginTop: '3.4cqw' }}>
          Pace
        </div>
        <div className="font-bold tracking-tight" style={{ fontSize: '7.6cqw', marginTop: '1cqw' }}>
          {runPace(run)}
        </div>
        <div className="font-semibold opacity-95" style={{ fontSize: '3.3cqw', marginTop: '3.4cqw' }}>
          Time
        </div>
        <div className="font-bold tracking-tight" style={{ fontSize: '7.6cqw', marginTop: '1cqw' }}>
          {runTime(run)}
        </div>
      </div>
      {pts.length > 1 && (
        <svg viewBox="-4 -4 108 48" className="absolute left-1/2 top-[68%] w-[44%] -translate-x-1/2 overflow-visible" style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,.45))' }}>
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={RUN_GREEN} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={pts[0][0]} cy={pts[0][1]} r={2.4} fill="#fff" />
          <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.4} fill={RUN_GREEN} stroke="#fff" strokeWidth={1} />
        </svg>
      )}
    </div>
  );
}

const MAIN_W = 1080;
const MAIN_H = 1440;
const INSET_W = 540;
const INSET_H = 720;

/** Draws a source into a 3:4 canvas with a centred cover crop. */
function toJpeg(src: CanvasImageSource, sw: number, sh: number, w: number, h: number, mirror: boolean): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.82);
}

function frame(video: HTMLVideoElement, inset: boolean, mirror: boolean) {
  return toJpeg(video, video.videoWidth, video.videoHeight, inset ? INSET_W : MAIN_W, inset ? INSET_H : MAIN_H, mirror);
}

function fileToJpeg(file: File, inset: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(toJpeg(img, img.naturalWidth, img.naturalHeight, inset ? INSET_W : MAIN_W, inset ? INSET_H : MAIN_H, false));
    };
    img.onerror = () => reject(new Error('Could not read that image'));
    img.src = url;
  });
}

export type CameraMode = 'single' | 'dual';
type Facing = 'environment' | 'user';
type Step = 'back' | 'front' | 'single' | 'review' | 'upload';
type TorchCaps = { torch?: boolean | boolean[] };

const FLASH_KEY = 'traax-camera-flash';
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** The light next to the back camera. Browsers without it ignore the request. */
async function setTorch(track: MediaStreamTrack | undefined, on: boolean) {
  try {
    await track?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
  } catch {
    /* no light on this camera */
  }
}

/**
 * The TRAAX camera. Dual takes the back camera first and then a selfie after a short countdown.
 * Single takes one photo with the front or the back camera. The flash uses the light on the back
 * of the phone, and for a selfie the screen turns white, because the front camera has no light.
 */
export function DualCamera({ open, mode: startMode = 'dual', onClose, onDone }: { open: boolean; mode?: CameraMode; onClose: () => void; onDone: (shot: DualShot) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const run = useRef(0);
  const timer = useRef<number | null>(null);
  const [mode, setMode] = useState<CameraMode>(startMode);
  const [facing, setFacing] = useState<Facing>('environment');
  const [step, setStep] = useState<Step>('back');
  const [shot, setShot] = useState<DualShot>({ a: '', b: null });
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [swap, setSwap] = useState(false);
  const [blinkOn, setBlinkOn] = useState(false);
  const [flash, setFlash] = useState(false);
  const [screenLight, setScreenLight] = useState(false);
  const [torch, setTorchSupport] = useState(false);
  const flashRef = useRef(flash);
  flashRef.current = flash;

  const stop = useCallback(() => {
    run.current++;
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const start = useCallback(
    async (side: Facing) => {
      stop();
      const mine = run.current;
      setError('');
      setTorchSupport(false);
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        setStep('upload');
        return false;
      }
      setStarting(true);
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: side }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        // the camera was closed or switched again while the phone was still opening it
        if (mine !== run.current) {
          s.getTracks().forEach((t) => t.stop());
          return false;
        }
        stream.current = s;
        const caps = s.getVideoTracks()[0]?.getCapabilities?.() as TorchCaps | undefined;
        setTorchSupport(Array.isArray(caps?.torch) ? caps.torch.includes(true) : !!caps?.torch);
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play().catch(() => undefined);
        }
        return true;
      } catch (e) {
        if (mine !== run.current) return false;
        const name = (e as DOMException)?.name;
        setError(name === 'NotAllowedError' ? 'Camera access is blocked. Allow the camera for this site, or upload a photo instead.' : 'No camera found on this device. Upload a photo instead.');
        setStep('upload');
        return false;
      } finally {
        if (mine === run.current) setStarting(false);
      }
    },
    [stop],
  );

  const begin = useCallback(
    (m: CameraMode, side: Facing) => {
      setMode(m);
      setFacing(side);
      setShot({ a: '', b: null });
      setSwap(false);
      setCount(null);
      setBusy(false);
      setScreenLight(false);
      setStep(m === 'single' ? 'single' : 'back');
      void start(side);
    },
    [start],
  );

  useEffect(() => {
    if (!open) {
      stop();
      return;
    }
    try {
      setFlash(localStorage.getItem(FLASH_KEY) === '1');
    } catch {
      /* private mode */
    }
    begin(startMode, 'environment');
    return stop;
  }, [open, startMode, begin, stop]);

  const toggleFlash = () => {
    const next = !flash;
    setFlash(next);
    try {
      localStorage.setItem(FLASH_KEY, next ? '1' : '0');
    } catch {
      /* private mode */
    }
  };

  const blink = () => {
    setBlinkOn(true);
    window.setTimeout(() => setBlinkOn(false), 180);
  };

  /** One picture from the live camera, with the light on when the flash is on. */
  const grab = async (side: Facing, inset: boolean): Promise<string | null> => {
    const v = video.current;
    const mine = run.current;
    if (!v || !v.videoWidth) return null;
    const track = stream.current?.getVideoTracks()[0];
    const lit = flashRef.current;
    // the light needs a moment, the camera sets its exposure again once it is on
    if (lit && side === 'environment') {
      await setTorch(track, true);
      await wait(450);
    } else if (lit) {
      setScreenLight(true);
      await wait(480);
    }
    if (mine !== run.current || !v.videoWidth) {
      setScreenLight(false);
      return null;
    }
    const data = frame(v, inset, side === 'user');
    if (lit && side === 'environment') void setTorch(track, false);
    setScreenLight(false);
    if (!lit) blink();
    return data;
  };

  const captureSingle = async () => {
    if (busy) return;
    setBusy(true);
    const a = await grab(facing, false);
    setBusy(false);
    if (!a) return;
    stop();
    setShot({ a, b: null });
    setStep('review');
  };

  const captureBack = async () => {
    if (busy) return;
    setBusy(true);
    const a = await grab('environment', false);
    if (!a) {
      setBusy(false);
      return;
    }
    setShot({ a, b: null });
    setStep('front');
    const ok = await start('user');
    setBusy(false);
    if (!ok) return;
    let n = 3;
    setCount(n);
    timer.current = window.setInterval(() => {
      n -= 1;
      if (n > 0) setCount(n);
      else void captureFront(a);
    }, 800);
  };

  const captureFront = async (a: string) => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    setCount(null);
    const b = await grab('user', true);
    if (!b) return;
    stop();
    setShot({ a, b });
    setStep('review');
  };

  if (!open || typeof document === 'undefined') return null;

  const live = step === 'back' || step === 'front' || step === 'single';
  const main = swap ? shot.b : shot.a;
  const inset = swap ? shot.a : shot.b;
  const mirrored = step === 'front' || (step === 'single' && facing === 'user');
  // the light of the phone sits next to the back camera only
  const noLight = flash && !torch && !starting && (step === 'back' || (step === 'single' && facing === 'environment'));
  const round = 'grid h-12 w-12 place-items-center rounded-full transition-colors';

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Camera">
      <div className="grid grid-cols-[88px_minmax(0,1fr)_88px] items-center px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Close camera">
          <X size={20} />
        </button>
        {step === 'back' || step === 'single' || (step === 'upload' && !shot.a) ? (
          <div className="mx-auto flex rounded-full bg-white/10 p-1" role="tablist" aria-label="Photo type">
            {(['single', 'dual'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                disabled={busy}
                onClick={() => mode !== m && begin(m, 'environment')}
                className={cx('rounded-full px-4 py-1.5 text-[14px] font-medium leading-[17px] transition-colors', mode === m ? 'bg-white text-black' : 'text-white/70')}
              >
                {m === 'single' ? 'Single' : 'Dual'}
              </button>
            ))}
          </div>
        ) : (
          <span className="flex items-center justify-center gap-2 text-white t1">
            <Monogram size={16} /> {mode === 'single' ? 'Single Photo' : 'Dual Photo'}
          </span>
        )}
        <span className="flex justify-end">
          {live && (
            <button onClick={toggleFlash} disabled={busy} aria-pressed={flash} aria-label={flash ? 'Turn the flash off' : 'Turn the flash on'} className={cx('flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium leading-[17px] transition-colors', flash ? 'bg-lime text-black' : 'bg-white/10 text-white')}>
              {flash ? <Zap size={17} fill="currentColor" /> : <ZapOff size={17} />}
              <span>{flash ? 'On' : 'Off'}</span>
            </button>
          )}
        </span>
      </div>

      <div className="relative mx-auto aspect-[3/4] w-full max-w-[min(100vw,calc((100dvh-190px)*0.75))] overflow-hidden rounded-[28px] bg-[#0b1311]">
        {live && <video ref={video} playsInline muted autoPlay className={cx('absolute inset-0 h-full w-full object-cover', mirrored && '-scale-x-100')} />}
        {step === 'front' && shot.a && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.a} alt="Back camera photo" className="absolute left-3 top-3 z-[2] aspect-[3/4] w-[30%] rounded-2xl border-2 border-black object-cover" />
        )}
        {step === 'review' && main && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={main} alt="Main photo" className="absolute inset-0 h-full w-full object-cover" />
            {inset && (
              <button onClick={() => setSwap((v) => !v)} className="absolute left-3 top-3 z-[2] aspect-[3/4] w-[30%] overflow-hidden rounded-2xl border-2 border-black" aria-label="Swap photos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={inset} alt="Inset photo" className="h-full w-full object-cover" />
              </button>
            )}
          </>
        )}
        {step === 'upload' && (
          <UploadPair
            key={mode}
            error={error}
            single={mode === 'single'}
            onDone={(s) => {
              setShot(s);
              setStep('review');
            }}
          />
        )}
        {starting && <Loader2 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin text-white/70" />}
        {count !== null && <div className="absolute inset-0 z-[3] grid place-items-center"><span key={count} className="num animate-scale-in text-[120px] text-white drop-shadow-lg">{count}</span></div>}
        {step === 'front' && count !== null && <div className="absolute inset-x-0 bottom-4 z-[3] text-center text-sm font-semibold text-white drop-shadow">Front camera, smile</div>}
        {step === 'back' && !noLight && <div className="absolute inset-x-0 bottom-4 z-[3] text-center text-sm font-medium text-white drop-shadow">Back camera first, then your selfie</div>}
        {noLight && <div className="absolute inset-x-4 bottom-4 z-[3] rounded-2xl bg-black/60 px-4 py-2.5 text-center text-sm font-medium text-white backdrop-blur">This browser cannot turn on the light of the back camera</div>}
        <div className={cx('pointer-events-none absolute inset-0 z-[4] bg-white transition-opacity duration-150', blinkOn ? 'opacity-80' : 'opacity-0')} />
      </div>

      <div className="flex flex-1 items-center justify-center px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
        {(step === 'back' || step === 'single') && (
          <div className="grid w-full max-w-[320px] grid-cols-[48px_minmax(0,1fr)_48px] items-center">
            <button
              onClick={() => {
                stop();
                setStep('upload');
              }}
              disabled={busy}
              className={cx(round, 'bg-white/10 text-white')}
              aria-label="Upload photos instead"
            >
              <ImagePlus size={20} />
            </button>
            <button onClick={() => void (step === 'single' ? captureSingle() : captureBack())} disabled={starting || busy} className="mx-auto grid h-[78px] w-[78px] place-items-center rounded-full border-[5px] border-white transition-transform active:scale-90 disabled:opacity-40" aria-label="Take photo">
              <span className="h-[58px] w-[58px] rounded-full bg-white" />
            </button>
            {step === 'single' ? (
              <button onClick={() => begin('single', facing === 'user' ? 'environment' : 'user')} disabled={starting || busy} className={cx(round, 'bg-white/10 text-white')} aria-label={facing === 'user' ? 'Use the back camera' : 'Use the front camera'}>
                <SwitchCamera size={21} />
              </button>
            ) : (
              <span />
            )}
          </div>
        )}
        {step === 'front' && (
          <button onClick={() => void captureFront(shot.a)} disabled={starting || count === null} className="rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">
            Capture now
          </button>
        )}
        {step === 'review' && (
          <div className="grid w-full max-w-sm grid-cols-2 gap-2">
            <button className="btn-ghost h-12" onClick={() => begin(mode, mode === 'single' ? facing : 'environment')}>
              <RotateCcw size={16} /> Retake
            </button>
            <button className="btn-primary h-12" onClick={() => onDone(swap && shot.b ? { a: shot.b, b: shot.a } : shot)}>
              <Camera size={16} /> {shot.b ? 'Use photos' : 'Use photo'}
            </button>
          </div>
        )}
        {step === 'upload' && (
          <button className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white" onClick={() => begin(mode, facing)}>
            <RefreshCcw size={16} /> Try the camera again
          </button>
        )}
      </div>
      {/* the screen itself is the flash for a selfie */}
      {screenLight && <div className="absolute inset-0 z-[5] bg-white" data-screen-light aria-hidden />}
    </div>,
    document.body,
  );
}

function UploadPair({ error, single, onDone }: { error: string; single: boolean; onDone: (s: DualShot) => void }) {
  const [a, setA] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const pick = async (f: File | undefined, inset: boolean) => {
    if (!f) return;
    setBusy(true);
    setBad('');
    try {
      const data = await fileToJpeg(f, inset);
      if (single) onDone({ a: data, b: null });
      else if (!inset) setA(data);
      else onDone({ a: a!, b: data });
    } catch {
      setBad('Could not read that image');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
      {(bad || error) && <p className="text-sm text-amber">{bad || error}</p>}
      <p className="text-sm text-white/70">{single ? 'Pick a photo from your gallery.' : a ? 'Now pick the selfie that goes in the corner.' : 'Pick the main photo of your session first.'}</p>
      <label className="btn-primary cursor-pointer">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />} {single ? 'Choose Photo' : a ? 'Choose Selfie' : 'Choose Main Photo'}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0], !!a)} />
      </label>
      {a && !single && (
        <button className="text-xs text-white/60 underline underline-offset-4" onClick={() => onDone({ a, b: null })}>
          Skip the selfie
        </button>
      )}
    </div>
  );
}

/** Feed display, main photo with the inset selfie in the corner. Tap the inset to swap. */
// ---------------------------------------------------------------- watermark and saving
export const WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 953 182" width="953" height="182"><clipPath id="c"><rect x="-2" y="0" width="960" height="182"/></clipPath><g clip-path="url(#c)" fill="none" stroke="#fff" stroke-width="20"><polygon points="${WM_T_WHITE}" fill="#fff" stroke="none"/><polygon points="${WM_T_GREEN}" fill="${BRAND_GREEN}" stroke="none"/><path d="M210,192 V10 H278 a41.5,41.5 0 0 1 0,83 H210"/><path d="M278,93 L340,192"/><path d="M391,196 L470.5,-14 L550,196" stroke-miterlimit="12"/><path d="M593,196 L672.5,-14 L752,196" stroke-miterlimit="12"/><path d="M792,-8 L947,190 M947,-8 L792,190"/></g></svg>`;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the photo'));
    img.src = src;
  });
}

export function coverDraw(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A name made of emoji alone is drawn larger, at text size it is hard to see on a photo. */
export function emojiOnly(s: string): boolean {
  return /\p{Extended_Pictographic}/u.test(s) && !/[\p{L}\p{N}]/u.test(s);
}

/** Cuts a line so it fits the width, with an ellipsis. */
export function fitLine(ctx: CanvasRenderingContext2D, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  const ch = Array.from(s);
  while (ch.length > 1 && ctx.measureText(`${ch.join('').trimEnd()}…`).width > max) ch.pop();
  return `${ch.join('').trimEnd()}…`;
}

/** Flattens a photo into one 3:4 JPEG with the selfie inset and the TRAAX wordmark. */
export async function composeDual(srcA: string, srcB?: string | null, run?: RunStats | null): Promise<Blob> {
  const [main, inset, mark] = await Promise.all([
    loadImage(srcA),
    srcB ? loadImage(srcB) : Promise.resolve(null),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_SVG)}`),
  ]);
  const W = MAIN_W;
  const H = MAIN_H;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  coverDraw(ctx, main, 0, 0, W, H);
  if (inset) {
    const iw = Math.round(W * 0.28);
    const ih = Math.round(iw * (4 / 3));
    const x = 40;
    const y = 40;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 24;
    roundRect(ctx, x - 6, y - 6, iw + 12, ih + 12, 40);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, iw, ih, 34);
    ctx.clip();
    coverDraw(ctx, inset, x, y, iw, ih);
    ctx.restore();
  }
  // gentle shade so the mark reads on bright photos
  const sh = 300;
  const g = ctx.createLinearGradient(0, H - sh, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H - sh, W, sh);
  if (run) drawRun(ctx, run, W, H);
  // solid TRAAX wordmark, a little above the bottom edge
  const mw = 340;
  const mh = mw * (182 / 953);
  const mx = (W - mw) / 2;
  const my = H - mh - 118;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(mark, mx, my, mw, mh);
  ctx.restore();
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the photo'))), 'image/jpeg', 0.92));
}

function drawRun(ctx: CanvasRenderingContext2D, run: RunStats, W: number, H: number) {
  const family = (typeof document !== 'undefined' && getComputedStyle(document.body).fontFamily) || 'system-ui, sans-serif';
  // soft shade behind the numbers so they read on bright photos
  const shade = ctx.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, W * 0.62);
  shade.addColorStop(0, 'rgba(0,0,0,.28)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,.5)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 3;
  let y = Math.round(H * 0.335);
  const line = (text: string, size: number, weight: number, gap: number) => {
    ctx.font = `${weight} ${Math.round(size)}px ${family}`;
    ctx.fillText(text, W / 2, y);
    y += size + gap;
  };
  line(`${run.distanceKm.toFixed(2)} km`, W * 0.095, 700, W * 0.036);
  line('Pace', W * 0.033, 600, W * 0.01);
  line(runPace(run), W * 0.076, 700, W * 0.036);
  line('Time', W * 0.033, 600, W * 0.01);
  line(runTime(run), W * 0.076, 700, W * 0.04);
  ctx.restore();
  const bw = W * 0.44;
  const bh = Math.min(H * 0.14, H - 300 - y);
  const pts = run.route ? routePoints(run.route, bw, Math.max(60, bh)) : [];
  if (pts.length > 1) {
    const x0 = (W - bw) / 2;
    const y0 = y;
    ctx.save();
    ctx.translate(x0, y0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = RUN_GREEN;
    ctx.lineWidth = W * 0.012;
    ctx.beginPath();
    pts.forEach(([x, py], i) => (i ? ctx.lineTo(x, py) : ctx.moveTo(x, py)));
    ctx.stroke();
    ctx.shadowBlur = 0;
    const dot = (p: [number, number], fill: string) => {
      ctx.beginPath();
      ctx.arc(p[0], p[1], W * 0.011, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = W * 0.004;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    };
    dot(pts[0], '#fff');
    dot(pts[pts.length - 1], RUN_GREEN);
    ctx.restore();
  }
}

/** Opens the share sheet on phones (Save Image puts it in the gallery), downloads elsewhere. */
export async function saveBlob(blob: Blob, filename: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      if ((e as Error).name === 'NotAllowedError') throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** Solid TRAAX wordmark that sits near the bottom of every dual photo. */
export function PhotoMark() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-1/3 items-end justify-center bg-gradient-to-t from-black/35 to-transparent pb-[8%]" aria-hidden>
      <Wordmark height={20} className="wm-solid" />
    </div>
  );
}

function SaveButton({ srcA, srcB, name, run }: { srcA: string; srcB?: string | null; name: string; run?: RunStats | null }) {
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const pending = useRef<{ key: string; p: Promise<Blob> } | null>(null);
  const key = `${srcA}|${srcB ?? ''}|${run ? `${run.distanceKm}:${run.durationSec}` : ''}`;
  const prepare = () => {
    if (!pending.current || pending.current.key !== key) {
      const p = composeDual(srcA, srcB, run);
      p.catch(() => undefined);
      pending.current = { key, p };
    }
    return pending.current.p;
  };
  return (
    <button
      type="button"
      aria-label="Save photo"
      onPointerDown={() => void prepare()}
      onClick={async (e) => {
        e.stopPropagation();
        if (state === 'busy') return;
        setState('busy');
        try {
          const blob = await prepare();
          const r = await saveBlob(blob, `${name}.jpg`);
          if (r === 'cancelled') {
            setState('idle');
            return;
          }
          setState('done');
          if (r === 'downloaded') toast('Photo saved', 'lime');
          setTimeout(() => setState('idle'), 1800);
        } catch (err) {
          setState('idle');
          if ((err as Error).name === 'NotAllowedError') toast('Photo ready. Tap save again', 'cyan');
          else {
            pending.current = null;
            toast((err as Error).message || 'Could not save the photo', 'red');
          }
        }
      }}
      className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition-transform hover:bg-black/60 active:scale-90"
    >
      {state === 'busy' ? <Loader2 size={16} className="animate-spin" /> : state === 'done' ? <Check size={16} className="text-lime" /> : <Download size={16} />}
    </button>
  );
}

export function DualPhoto({ srcA, srcB, className, saveName, run }: { srcA: string; srcB?: string | null; className?: string; saveName?: string; run?: RunStats | null }) {
  const [swap, setSwap] = useState(false);
  const main = swap && srcB ? srcB : srcA;
  const inset = swap ? srcA : srcB;
  return (
    <div className={cx('relative aspect-[4/5] w-full overflow-hidden bg-[#0b1311]', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={main} alt="Workout photo" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      {run && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_45%_at_50%_52%,rgba(0,0,0,.28),transparent)]" aria-hidden />
      )}
      {run && <RunOverlay run={run} />}
      <PhotoMark />
      {inset && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSwap((v) => !v);
          }}
          className="absolute left-3 top-3 aspect-[3/4] w-[28%] overflow-hidden rounded-2xl border-2 border-black shadow-lg transition-transform active:scale-95"
          aria-label="Swap photos"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={inset} alt="Selfie" loading="lazy" className="h-full w-full object-cover" />
        </button>
      )}
      {saveName && <SaveButton srcA={main} srcB={inset} name={saveName} run={run} />}
    </div>
  );
}
