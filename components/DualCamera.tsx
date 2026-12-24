'use client';

import { Camera, Check, Download, ImagePlus, Loader2, RefreshCcw, RotateCcw, X, Zap } from 'lucide-react';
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

type Step = 'back' | 'front' | 'review' | 'upload';

/** BeReal style capture, back camera first, then the front camera after a short countdown. */
export function DualCamera({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (shot: DualShot) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [step, setStep] = useState<Step>('back');
  const [shot, setShot] = useState<DualShot>({ a: '', b: null });
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [swap, setSwap] = useState(false);
  const [flash, setFlash] = useState(false);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const start = useCallback(
    async (facing: 'environment' | 'user') => {
      stop();
      setError('');
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        setStep('upload');
        return false;
      }
      setStarting(true);
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play().catch(() => undefined);
        }
        return true;
      } catch (e) {
        const name = (e as DOMException)?.name;
        setError(name === 'NotAllowedError' ? 'Camera access is blocked. Allow the camera for this site, or upload two photos instead.' : 'No camera found on this device. Upload two photos instead.');
        setStep('upload');
        return false;
      } finally {
        setStarting(false);
      }
    },
    [stop],
  );

  useEffect(() => {
    if (!open) {
      stop();
      return;
    }
    setShot({ a: '', b: null });
    setSwap(false);
    setStep('back');
    void start('environment');
    return stop;
  }, [open, start, stop]);

  const blink = () => {
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
  };

  const captureBack = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    blink();
    const a = frame(v, false, false);
    setShot({ a, b: null });
    setStep('front');
    const ok = await start('user');
    if (!ok) return;
    let n = 3;
    setCount(n);
    const t = window.setInterval(() => {
      n -= 1;
      if (n > 0) setCount(n);
      else {
        window.clearInterval(t);
        setCount(null);
        captureFront(a);
      }
    }, 800);
  };

  const captureFront = (a: string) => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    blink();
    const b = frame(v, true, true);
    stop();
    setShot({ a, b });
    setStep('review');
  };

  if (!open || typeof document === 'undefined') return null;

  const live = step === 'back' || step === 'front';
  const main = swap ? shot.b : shot.a;
  const inset = swap ? shot.a : shot.b;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Dual camera">
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Close camera">
          <X size={20} />
        </button>
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <Monogram size={16} /> Dual Cam
        </span>
        <span className="w-10 text-right text-xs text-white/60">{step === 'back' ? '1 of 2' : step === 'front' ? '2 of 2' : ''}</span>
      </div>

      <div className="relative mx-auto aspect-[3/4] w-full max-w-[min(100vw,calc((100dvh-190px)*0.75))] overflow-hidden rounded-[28px] bg-[#0b1311]">
        {live && <video ref={video} playsInline muted autoPlay className={cx('absolute inset-0 h-full w-full object-cover', step === 'front' && '-scale-x-100')} />}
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
        {step === 'upload' && <UploadPair error={error} onDone={(s) => { setShot(s); setStep('review'); }} />}
        {starting && <Loader2 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin text-white/70" />}
        {count !== null && <div className="absolute inset-0 z-[3] grid place-items-center"><span key={count} className="num animate-scale-in text-[120px] text-white drop-shadow-lg">{count}</span></div>}
        {step === 'front' && count !== null && <div className="absolute inset-x-0 bottom-4 z-[3] text-center text-sm font-semibold text-white drop-shadow">Front camera, smile</div>}
        <div className={cx('pointer-events-none absolute inset-0 z-[4] bg-white transition-opacity duration-150', flash ? 'opacity-80' : 'opacity-0')} />
      </div>

      <div className="flex flex-1 items-center justify-center gap-6 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
        {step === 'back' && (
          <>
            <button onClick={() => setStep('upload')} className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white" aria-label="Upload photos instead">
              <ImagePlus size={20} />
            </button>
            <button onClick={() => void captureBack()} disabled={starting} className="grid h-[78px] w-[78px] place-items-center rounded-full border-[5px] border-white transition-transform active:scale-90 disabled:opacity-40" aria-label="Take photo">
              <span className="h-[58px] w-[58px] rounded-full bg-white" />
            </button>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-lime">
              <Zap size={20} />
            </span>
          </>
        )}
        {step === 'front' && (
          <button onClick={() => { setCount(null); captureFront(shot.a); }} className="rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white">
            Capture now
          </button>
        )}
        {step === 'review' && (
          <div className="grid w-full max-w-sm grid-cols-2 gap-2">
            <button
              className="btn-ghost h-12"
              onClick={() => {
                setSwap(false);
                setStep('back');
                void start('environment');
              }}
            >
              <RotateCcw size={16} /> Retake
            </button>
            <button className="btn-primary h-12" onClick={() => onDone(swap && shot.b ? { a: shot.b, b: shot.a } : shot)}>
              <Camera size={16} /> Use photos
            </button>
          </div>
        )}
        {step === 'upload' && (
          <button
            className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white"
            onClick={() => {
              setStep('back');
              void start('environment');
            }}
          >
            <RefreshCcw size={16} /> Try the camera again
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

function UploadPair({ error, onDone }: { error: string; onDone: (s: DualShot) => void }) {
  const [a, setA] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (f: File | undefined, inset: boolean) => {
    if (!f) return;
    setBusy(true);
    try {
      const data = await fileToJpeg(f, inset);
      if (!inset) setA(data);
      else onDone({ a: a!, b: data });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
      {error && <p className="text-sm text-amber">{error}</p>}
      <p className="text-sm text-white/70">{a ? 'Now pick the selfie that goes in the corner.' : 'Pick the main photo of your session first.'}</p>
      <label className="btn-primary cursor-pointer">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />} {a ? 'Choose Selfie' : 'Choose Main Photo'}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0], !!a)} />
      </label>
      {a && (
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
function fitLine(ctx: CanvasRenderingContext2D, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  const ch = Array.from(s);
  while (ch.length > 1 && ctx.measureText(`${ch.join('').trimEnd()}…`).width > max) ch.pop();
  return `${ch.join('').trimEnd()}…`;
}

/**
 * Flattens a dual photo into one 3:4 JPEG with the selfie inset and the TRAAX wordmark.
 * A label puts the workout name and its duration right above the wordmark. A tall picture
 * is 9:16, for the poster of a video.
 */
export async function composeDual(srcA: string, srcB?: string | null, run?: RunStats | null, label?: { title: string; line: string } | null, tall = false): Promise<Blob> {
  const [main, inset, mark] = await Promise.all([
    loadImage(srcA),
    srcB ? loadImage(srcB) : Promise.resolve(null),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_SVG)}`),
  ]);
  const W = MAIN_W;
  const H = tall ? 1920 : MAIN_H;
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
  const sh = label ? 620 : 300;
  const g = ctx.createLinearGradient(0, H - sh, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, label ? 'rgba(0,0,0,.62)' : 'rgba(0,0,0,.38)');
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
  if (label) {
    const family = `'Outfit Variable', ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${emojiOnly(label.title) ? 74 : 46}px ${family}`;
    ctx.fillText(fitLine(ctx, label.title.toUpperCase(), W * 0.86), W / 2, my - 109);
    ctx.font = `500 37px ${family}`;
    ctx.fillText(label.line.toUpperCase(), W / 2, my - 60);
  }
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
