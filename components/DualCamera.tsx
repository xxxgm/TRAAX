'use client';

import { Camera, Check, Download, ImagePlus, Loader2, RefreshCcw, RotateCcw, X, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/utils';
import { BRAND_GREEN, Monogram, Wordmark } from './Logo';
import { useToast } from './ui';

export interface DualShot {
  a: string;
  b: string | null;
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
const WORDMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 953 182" width="953" height="182"><clipPath id="c"><rect x="-2" y="0" width="960" height="182"/></clipPath><g clip-path="url(#c)" fill="none" stroke="#fff" stroke-width="20"><polygon points="18,0 119,0 108,28 0,28" fill="#fff" stroke="none"/><rect x="73" y="10" width="30" height="172" fill="#fff" stroke="none"/><polygon points="129,0 177,0 159,28 111,28" fill="${BRAND_GREEN}" stroke="none"/><path d="M210,192 V10 H278 a41.5,41.5 0 0 1 0,83 H210"/><path d="M278,93 L340,192"/><path d="M391,196 L470.5,-14 L550,196" stroke-miterlimit="12"/><path d="M593,196 L672.5,-14 L752,196" stroke-miterlimit="12"/><path d="M792,-8 L947,190 M947,-8 L792,190"/></g></svg>`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the photo'));
    img.src = src;
  });
}

function coverDraw(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Soft blur without ctx.filter (Safari), by drawing small then scaling up. Padding lets the blur fade out. */
function softLayer(mark: HTMLImageElement, w: number, h: number, factor: number, pad: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((w + pad * 2) / factor));
  c.height = Math.max(1, Math.round((h + pad * 2) / factor));
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(mark, pad / factor, pad / factor, w / factor, h / factor);
  return c;
}

/** Flattens a dual photo into one 3:4 JPEG with the selfie inset and a soft TRAAX mark. */
export async function composeDual(srcA: string, srcB?: string | null): Promise<Blob> {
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
  const g = ctx.createLinearGradient(0, H - 300, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 300, W, 300);
  const mw = 250;
  const mh = mw * (182 / 953);
  const mx = (W - mw) / 2;
  const my = H - mh - 58;
  ctx.globalAlpha = 0.45;
  ctx.drawImage(softLayer(mark, mw, mh, 8, 48), mx - 48, my - 48, mw + 96, mh + 96);
  ctx.globalAlpha = 0.75;
  ctx.drawImage(softLayer(mark, mw, mh, 2.2, 10), mx - 10, my - 10, mw + 20, mh + 20);
  ctx.globalAlpha = 1;
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the photo'))), 'image/jpeg', 0.92));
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

/** Soft TRAAX wordmark that sits at the bottom of every dual photo. */
export function PhotoMark() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-1/4 items-end justify-center bg-gradient-to-t from-black/40 to-transparent pb-[4.2%]" aria-hidden>
      <span className="relative block">
        <Wordmark height={14} className="wm-glow absolute inset-0" />
        <Wordmark height={14} className="wm-soft relative" />
      </span>
    </div>
  );
}

function SaveButton({ srcA, srcB, name }: { srcA: string; srcB?: string | null; name: string }) {
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const pending = useRef<{ key: string; p: Promise<Blob> } | null>(null);
  const key = `${srcA}|${srcB ?? ''}`;
  const prepare = () => {
    if (!pending.current || pending.current.key !== key) {
      const p = composeDual(srcA, srcB);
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

export function DualPhoto({ srcA, srcB, className, saveName }: { srcA: string; srcB?: string | null; className?: string; saveName?: string }) {
  const [swap, setSwap] = useState(false);
  const main = swap && srcB ? srcB : srcA;
  const inset = swap ? srcA : srcB;
  return (
    <div className={cx('relative aspect-[4/5] w-full overflow-hidden bg-[#0b1311]', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={main} alt="Workout photo" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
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
      {saveName && <SaveButton srcA={main} srcB={inset} name={saveName} />}
    </div>
  );
}
