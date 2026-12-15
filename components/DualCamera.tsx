'use client';

import { Camera, ImagePlus, Loader2, RefreshCcw, RotateCcw, X, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/utils';
import { Monogram } from './Logo';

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
export function DualPhoto({ srcA, srcB, className }: { srcA: string; srcB?: string | null; className?: string }) {
  const [swap, setSwap] = useState(false);
  const main = swap && srcB ? srcB : srcA;
  const inset = swap ? srcA : srcB;
  return (
    <div className={cx('relative aspect-[4/5] w-full overflow-hidden bg-[#0b1311]', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={main} alt="Workout photo" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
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
    </div>
  );
}
