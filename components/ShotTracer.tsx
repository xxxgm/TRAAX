'use client';

import { ArrowLeft, Camera, Crosshair, Check, ChevronLeft, ChevronRight, Download, Film, Loader2, Pause, Play, Send, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, errorText } from '@/lib/api';
import { pickMime } from '@/lib/chat';
import { uploadPostVideo, type VideoPick } from '@/lib/postVideo';
import type { TrackPt } from '@/lib/ballTrack';
import { roundCarry } from '@/lib/carry';
import { clipRange, drawMark, drawShade, drawTrace, followBall, labelAt, renderTrace, type Label, type Pt, type Trace } from '@/lib/shotTracer';
import { useStore } from '@/lib/store';
import { cx } from '@/lib/utils';
import { loadImage, saveBlob, WORDMARK_SVG } from './DualCamera';
import { useToast } from './ui';

const COLORS = ['#A3E635', '#FF3B30', '#2F6BFF', '#FFD60A', '#FFFFFF'];
const FRAME = 1 / 30;
type Step = 'pick' | 'hit' | 'follow' | 'path' | 'look' | 'render' | 'done';
export type GolfKind = 'Golf' | 'Driving Range';
type Spot = 'hit' | 'top' | 'land';
const LABEL: Record<Spot, string> = { hit: 'Ball', top: 'Highest', land: 'Landing' };

const bodyFont = () => getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';

/**
 * Draws the ball flight over a golf video. `onUse` hands the result back instead of posting it.
 * `kind` is the word on the video. Without it the person chooses between the two.
 */
export function ShotTracer({ file: given, kind: fixed, onClose, onUse }: { file?: File | null; kind?: GolfKind; onClose: () => void; onUse?: (v: VideoPick) => void }) {
  const { refreshSocial } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<Step>('pick');
  const [src, setSrc] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 9, h: 16 });
  const [dur, setDur] = useState(0);
  const [time, setTime] = useState(0);
  const [hit, setHit] = useState<Pt | null>(null);
  const [top, setTop] = useState<Pt | null>(null);
  const [land, setLand] = useState<Pt | null>(null);
  const [at, setAt] = useState(0);
  const [air, setAir] = useState(5);
  const [curve, setCurve] = useState(0);
  const [track, setTrack] = useState<TrackPt[] | null>(null);
  const [kind, setKind] = useState<GolfKind>(fixed ?? 'Golf');
  // metres, and whether it is our estimate or what the person typed
  const [far, setFar] = useState<{ m: number; est: boolean } | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [out, setOut] = useState<VideoPick | null>(null);
  const [posting, setPosting] = useState<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const loupe = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Spot | null>(null);
  const [held, setHeld] = useState<Pt | null>(null);
  const mark = useRef<HTMLImageElement | null>(null);
  const stop = useRef<AbortController | null>(null);
  const want = useRef<number | null>(null);

  const trace: Trace | null = hit && track ? { hit, top: hit, land: hit, at, air, curve, color, track } : hit && top && land ? { hit, top, land, at, air, curve, color } : null;
  const label: Label = { title: kind, sub: far ? `${far.est ? 'Est. ' : ''}${far.m} m` : '' };
  const live = useRef({ trace, step, dur, label });
  live.current = { trace, step, dur, label };

  const open = useCallback((f: File | null | undefined) => {
    if (!f) return;
    setSrc((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
    setHit(null);
    setTop(null);
    setLand(null);
    setCurve(0);
    setTrack(null);
    setFar(null);
    setTime(0);
    setDur(0);
    setStep('hit');
  }, []);

  useEffect(() => {
    void loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_SVG)}`).then((m) => (mark.current = m));
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      stop.current?.abort();
    };
  }, []);
  useEffect(() => open(given), [given, open]);
  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src]);

  const paint = useCallback(() => {
    const c = canvas.current;
    const v = video.current;
    if (!c || !v) return;
    const box = c.getBoundingClientRect();
    const k = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(box.width * k);
    const h = Math.round(box.height * k);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const s = live.current;
    if (s.step === 'path' && s.trace) drawTrace(ctx, w, h, s.trace, null);
    if (s.step === 'look' && s.trace) {
      drawShade(ctx, w, h);
      drawTrace(ctx, w, h, s.trace, v.currentTime);
      if (mark.current) drawMark(ctx, w, h, mark.current, s.label, v.paused ? 1 : labelAt(s.trace, s.dur, v.currentTime), bodyFont());
    }
  }, []);

  // follow the video while the result is being previewed
  useEffect(() => {
    paint();
    if (step !== 'look') return;
    let id = 0;
    const tick = () => {
      const v = video.current;
      const { trace: tr, dur: d } = live.current;
      if (v && tr) {
        const r = clipRange(tr, d);
        if (!v.paused && (v.currentTime >= r.to - 0.03 || v.ended)) v.currentTime = r.from;
      }
      paint();
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [step, paint]);
  useEffect(paint);

  /** Seeks one at a time, always ending on the newest position asked for. */
  const seek = useCallback((t: number) => {
    const v = video.current;
    const to = Math.max(0, Math.min(live.current.dur || 0, t));
    setTime(to);
    if (!v) return;
    if (v.seeking) want.current = to;
    else v.currentTime = to;
  }, []);

  const spots: [Spot, Pt | null][] = step === 'hit' ? [['hit', hit]] : step === 'path' ? [['hit', hit], ['top', top], ['land', land]] : [];
  const setSpot = (s: Spot, p: Pt) => (s === 'hit' ? setHit : s === 'top' ? setTop : setLand)(p);
  const need: Spot | null = step === 'hit' ? 'hit' : step === 'path' ? (!top ? 'top' : !land ? 'land' : null) : null;

  const move = (e: React.PointerEvent) => {
    const s = drag.current;
    const box = canvas.current?.getBoundingClientRect();
    if (!s || !box) return;
    const raw = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
    // the highest point may lie above the picture, everything else stays inside
    const p = { x: Math.max(0, Math.min(1, raw.x)), y: Math.max(s === 'top' ? -0.35 : 0, Math.min(1, raw.y)) };
    setSpot(s, p);
    setHeld(p);
    const l = loupe.current;
    const v = video.current;
    if (l && v && v.videoWidth) {
      const g = l.getContext('2d')!;
      const cut = (box.width / 4.5 / box.width) * v.videoWidth;
      g.fillStyle = '#000';
      g.fillRect(0, 0, l.width, l.height);
      g.drawImage(v, p.x * v.videoWidth - cut / 2, p.y * v.videoHeight - cut / 2, cut, cut, 0, 0, l.width, l.height);
    }
  };
  const down = (e: React.PointerEvent) => {
    if (step !== 'hit' && step !== 'path') return;
    const box = canvas.current!.getBoundingClientRect();
    let near: Spot | null = null;
    let best = 34;
    for (const [s, p] of spots) {
      if (!p) continue;
      const d = Math.hypot(p.x * box.width + box.left - e.clientX, p.y * box.height + box.top - e.clientY);
      if (d < best) {
        best = d;
        near = s;
      }
    }
    drag.current = need && !(need === 'hit' && !hit) ? near ?? need : near ?? need;
    if (!drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    move(e);
  };
  const up = () => {
    drag.current = null;
    setHeld(null);
  };

  const follow = async () => {
    if (!src || !hit) return;
    video.current?.pause();
    setPlaying(false);
    setAt(time);
    setProgress(0);
    setStep('follow');
    const ac = new AbortController();
    stop.current = ac;
    try {
      const r = await followBall(src, hit, time, setProgress, ac.signal);
      if (r) {
        setHit(r.hit);
        setTrack(r.track);
        setFar({ m: roundCarry(r.carry), est: true });
        play({ hit: r.hit, top: r.hit, land: r.hit, at: time, air, curve: 0, color, track: r.track });
        return;
      }
      toast('The ball could not be followed. Check the moment of the hit, or mark it by hand.', 'red');
    } catch (e) {
      const m = (e as Error).message;
      if (m === 'hidden') toast('Keep TRAAX open while the ball is being followed', 'red');
      else if (m !== 'cancelled') toast('The ball could not be followed. Check the moment of the hit, or mark it by hand.', 'red');
    }
    setStep('hit');
    seek(time);
  };
  const toPath = (when = time) => {
    video.current?.pause();
    setTrack(null);
    setFar((f) => (f?.est ? null : f));
    setPlaying(false);
    setAt(when);
    seek(when);
    setStep('path');
  };
  const play = (tr: Trace | null) => {
    const v = video.current;
    if (!v || !tr) return;
    v.muted = true;
    v.currentTime = clipRange(tr, dur).from;
    void v.play().catch(() => undefined);
    setPlaying(true);
    setStep('look');
  };
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
    setPlaying(!v.paused);
  };
  const back = () => {
    const v = video.current;
    v?.pause();
    setPlaying(false);
    if (step === 'look') {
      if (track) setTrack(null);
      setStep(track ? 'hit' : 'path');
      seek(at);
    } else if (step === 'path') {
      setStep('hit');
      seek(at);
    } else if (step === 'done') {
      setStep('look');
    } else setStep('pick');
  };

  const create = async () => {
    if (!src || !trace || !mark.current) return;
    const mime = pickMime('video');
    if (!mime || !('captureStream' in HTMLCanvasElement.prototype)) {
      toast('This browser cannot make the video. Try the newest Safari or Chrome.', 'red');
      return;
    }
    video.current?.pause();
    setPlaying(false);
    setProgress(0);
    setStep('render');
    const ac = new AbortController();
    stop.current = ac;
    try {
      const r = await renderTrace(src, trace, label, bodyFont(), mark.current, mime, setProgress, ac.signal);
      const type = r.blob.type || 'video/mp4';
      const f = new File([r.blob], `traax-shot.${type.includes('webm') ? 'webm' : 'mp4'}`, { type });
      setOut({ file: f, url: URL.createObjectURL(f), dur: r.dur, w: r.w, h: r.h, poster: r.poster, posterUrl: r.poster ? URL.createObjectURL(r.poster) : null });
      setStep('done');
    } catch (e) {
      const m = (e as Error).message;
      setStep('look');
      if (m === 'hidden') toast('Keep TRAAX open while the video is being made', 'red');
      else if (m !== 'cancelled') toast('The video could not be made. Try again.', 'red');
    }
  };

  const post = async () => {
    if (!out || posting !== null) return;
    if (onUse) {
      onUse(out);
      return;
    }
    setPosting(0);
    try {
      const r = await api<{ id: string }>('POST', '/api/posts', { title: 'Clip', caption: '', kind: 'gym', durationMin: 0, volume: 0, exercises: [], privacy: 'mutuals', location: '', scene: 'gym' });
      await uploadPostVideo(r.id, out, (p) => setPosting(Math.round(p * 100)));
      await refreshSocial();
      toast('Posted to your mutuals');
      onClose();
      router.push('/feed');
    } catch (e) {
      toast(errorText(e), 'red');
      setPosting(null);
    }
  };
  const save = async () => {
    if (!out) return;
    try {
      if ((await saveBlob(out.file, out.file.name)) === 'downloaded') toast('Video saved');
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  const hint =
    step === 'hit'
      ? !hit
        ? ['Find the hit', 'Slide to the moment the club meets the ball, then tap the ball']
        : ['Fine tune it', 'Drag the dot onto the ball']
      : !top
        ? ['Tap the highest point', 'Where the ball reached the top of its flight']
        : !land
          ? ['Tap where it landed', 'The spot on the grass far away']
          : ['Shape the flight', 'Drag any dot to adjust the line'];
  const editing = step === 'hit' || step === 'path';
  const n = { pick: 0, hit: 1, follow: 2, path: 2, look: 3, render: 3, done: 4 }[step];
  const busy = step === 'render' || step === 'follow' || posting !== null;
  // longer than the rest of the video on purpose, a clip often ends before the ball lands
  const maxAir = 9;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#060908] text-white" role="dialog" aria-modal="true" aria-label="Shot Tracer">
      <div className="flex shrink-0 items-center gap-3 px-4 pb-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        <button onClick={step === 'pick' || (given && step === 'hit') ? onClose : back} disabled={busy} className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] disabled:opacity-30" aria-label={step === 'pick' ? 'Close' : 'Back'}>
          {step === 'pick' ? <X size={19} /> : <ArrowLeft size={19} />}
        </button>
        <div className="flex-1 text-center">
          <div className="text-[16px] font-semibold">Shot Tracer</div>
          <div className="mx-auto mt-1.5 flex w-24 gap-1" aria-hidden>
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={cx('h-1 flex-1 rounded-full', i <= n ? 'bg-lime' : 'bg-white/15')} />
            ))}
          </div>
        </div>
        {step === 'pick' ? (
          <span className="w-10" />
        ) : (
          <button onClick={onClose} disabled={busy} className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] disabled:opacity-30" aria-label="Close">
            <X size={19} />
          </button>
        )}
      </div>

      {step === 'pick' ? (
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 overflow-y-auto px-6 pb-10">
          <svg viewBox="0 0 320 190" className="w-full" aria-hidden>
            <path d="M0 168 Q80 150 160 160 T320 150 V190 H0Z" fill="#14271a" />
            <path d="M64 172 C92 20 178 -10 226 60 C242 84 248 116 251 152" fill="none" stroke="#A3E635" strokeWidth="5" strokeLinecap="round" />
            <circle cx="64" cy="172" r="7" fill="#fff" />
            <path d="M251 152 V126 l16 6 -16 6" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <div className="text-center">
            <h2 className="display text-[28px]">{fixed === 'Driving Range' ? 'Trace your range shot' : 'Trace your golf shot'}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">Put your phone on a tripod behind you and keep it still, so the line stays in place.</p>
          </div>
          <label className="btn-primary h-12 cursor-pointer text-base">
            <Film size={18} /> Choose a Video
            <input type="file" accept="video/*" className="sr-only" onChange={(e) => open(e.target.files?.[0])} />
          </label>
          <label className="btn-ghost -mt-2 h-12 cursor-pointer text-base">
            <Camera size={18} /> Record a Shot
            <input type="file" accept="video/*" capture="environment" className="sr-only" onChange={(e) => open(e.target.files?.[0])} />
          </label>
          <p className="text-center text-[13px] text-zinc-500">The video is made on your phone and is not uploaded until you post it.</p>
        </div>
      ) : (
        <>
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3">
            <div className="relative max-h-full" style={{ aspectRatio: `${size.w} / ${size.h}`, width: `min(100%, calc((100dvh - 380px) * ${size.w / size.h}))` }}>
              {step === 'done' && out ? (
                <video src={out.url} poster={out.posterUrl ?? undefined} controls autoPlay muted loop playsInline className="h-full w-full rounded-2xl bg-black object-contain" />
              ) : (
                <>
                  <video
                    ref={video}
                    src={src ?? undefined}
                    muted
                    playsInline
                    preload="auto"
                    className="h-full w-full rounded-2xl bg-black"
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      setSize({ w: v.videoWidth || 9, h: v.videoHeight || 16 });
                      setDur(Number.isFinite(v.duration) ? v.duration : 0);
                      // iPhone shows no picture until the video has played for a moment
                      void v
                        .play()
                        .then(() => v.pause())
                        .catch(() => undefined);
                    }}
                    onSeeked={(e) => {
                      if (want.current !== null) {
                        e.currentTarget.currentTime = want.current;
                        want.current = null;
                      }
                    }}
                    onError={() => {
                      if (!src) return;
                      toast('This video format cannot be played here. Try an MP4 or a clip from the camera.', 'red');
                      setStep('pick');
                    }}
                  />
                  <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none select-none rounded-2xl" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => step === 'look' && toggle()} />
                  {spots.map(
                    ([s, p]) =>
                      p && (
                        <span key={s} className="pointer-events-none absolute" style={{ left: `${p.x * 100}%`, top: `${Math.max(0, p.y) * 100}%` }}>
                          <span className="absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.5)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                          </span>
                          {step === 'path' && !held && (
                            <span className={cx('absolute top-5 whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium', p.x > 0.75 ? 'right-0' : '-translate-x-1/2')}>{LABEL[s]}</span>
                          )}
                        </span>
                      ),
                  )}
                  <div className={cx('pointer-events-none absolute top-3 h-28 w-28 overflow-hidden rounded-full border-2 border-white shadow-xl', held ? 'opacity-100' : 'opacity-0', held && held.x < 0.5 ? 'right-3' : 'left-3')}>
                    <canvas ref={loupe} width={224} height={224} className="h-full w-full" />
                    <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-lime" />
                  </div>
                  {step === 'look' && !playing && (
                    <span className="pointer-events-none absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/55">
                      <Play size={26} fill="currentColor" />
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="mx-auto flex min-h-[236px] w-full max-w-lg shrink-0 flex-col px-4 pt-4" style={{ paddingBottom: 'calc(max(16px, env(safe-area-inset-bottom)) + var(--nb, 0px))' }}>
            {editing && (
              <div className="mb-3 text-center">
                <div className="text-[17px] font-semibold">{hint[0]}</div>
                <div className="mt-0.5 text-[13px] text-zinc-400">{hint[1]}</div>
              </div>
            )}
            {step === 'hit' && (
              <div className="flex items-center gap-3">
                <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/[0.08]" onClick={() => seek(time - FRAME)} aria-label="One frame back">
                  <ChevronLeft size={20} />
                </button>
                <div className="min-w-0 flex-1">
                  <input type="range" min={0} max={dur || 1} step={0.01} value={time} onChange={(e) => seek(+e.target.value)} className="w-full accent-lime" aria-label="Position in the video" />
                  <div className="tnum text-center text-[12px] text-zinc-400">{`${time.toFixed(2)} / ${dur.toFixed(1)} s`}</div>
                </div>
                <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/[0.08]" onClick={() => seek(time + FRAME)} aria-label="One frame forward">
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
            {step === 'path' && (
              <div className={cx('transition-opacity', !trace && 'pointer-events-none opacity-30')}>
                <div className="flex items-center gap-3 text-[13px] text-zinc-300">
                  <span className="w-16 shrink-0">Curve</span>
                  <input type="range" min={-1} max={1} step={0.05} value={curve} onChange={(e) => setCurve(Math.abs(+e.target.value) < 0.08 ? 0 : +e.target.value)} className="min-w-0 flex-1 accent-lime" aria-label="Curve" />
                  <span className="w-10 text-right text-zinc-400">{curve === 0 ? 'Off' : `${Math.round(Math.abs(curve) * 100)}%`}</span>
                </div>
              </div>
            )}
            {step === 'follow' && (
              <div className="my-auto text-center">
                <div className="flex items-center justify-center gap-2 text-[17px] font-semibold">
                  <Loader2 size={18} className="animate-spin text-lime" /> Following the ball
                </div>
                <div className="mt-1 text-[13px] text-zinc-400">Keep TRAAX open, this takes a few seconds</div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-lime transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <button className="mt-4 text-sm font-semibold text-zinc-400" onClick={() => stop.current?.abort()}>
                  Cancel
                </button>
              </div>
            )}
            {step === 'look' && (
              <div className="grid gap-3">
                {!fixed && (
                  <div className="grid grid-cols-2 gap-1 rounded-full bg-white/[0.07] p-1" role="group" aria-label="Where was this?">
                    {(['Golf', 'Driving Range'] as const).map((k) => (
                      <button key={k} onClick={() => setKind(k)} aria-pressed={k === kind} className={cx('h-9 rounded-full text-[14px] font-semibold', k === kind ? 'bg-white text-black' : 'text-zinc-300')}>
                        {k}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-center gap-3">
                  <button className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08]" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                    {playing ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  {COLORS.map((c, i) => (
                    <button key={c} onClick={() => setColor(c)} aria-label={`Line colour ${i + 1}`} aria-pressed={c === color} className={cx('grid h-10 w-10 place-items-center rounded-full border-2', c === color ? 'border-white' : 'border-transparent')}>
                      <span className="h-7 w-7 rounded-full" style={{ background: c }} />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-[13px] text-zinc-300">
                  <span className="w-20 shrink-0">Distance</span>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      inputMode="numeric"
                      aria-label="Distance in metres"
                      placeholder="Optional"
                      value={far ? String(far.m) : ''}
                      onChange={(e) => {
                        const m = parseInt(e.target.value.replace(/\D/g, ''), 10);
                        setFar(m > 0 ? { m: Math.min(450, m), est: false } : null);
                      }}
                      className="tnum h-9 w-24 rounded-full border border-white/10 bg-white/[0.07] px-2 text-center text-[16px] font-semibold text-white outline-none placeholder:text-[14px] placeholder:font-normal focus:border-lime/60"
                    />
                    <span className="text-zinc-400">m</span>
                  </div>
                  {far?.est && <span className="shrink-0 text-[13px] text-zinc-400">Estimated</span>}
                </div>
                {!track && (
                  <div className="flex items-center gap-3 text-[13px] text-zinc-300">
                    <span className="w-20 shrink-0">Time in air</span>
                    <input type="range" min={1} max={maxAir} step={0.1} value={air} onChange={(e) => setAir(+e.target.value)} className="min-w-0 flex-1 accent-lime" aria-label="Time in air" />
                    <span className="tnum w-10 text-right text-zinc-400">{`${air.toFixed(1)} s`}</span>
                  </div>
                )}
              </div>
            )}
            {step === 'render' && (
              <div className="my-auto text-center">
                <div className="flex items-center justify-center gap-2 text-[17px] font-semibold">
                  <Loader2 size={18} className="animate-spin text-lime" /> Making your video
                </div>
                <div className="mt-1 text-[13px] text-zinc-400">Keep TRAAX open, it takes as long as the clip</div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-lime transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <button className="mt-4 text-sm font-semibold text-zinc-400" onClick={() => stop.current?.abort()}>
                  Cancel
                </button>
              </div>
            )}
            {step === 'done' && (
              <div className="mb-3 text-center">
                <div className="text-[17px] font-semibold">Your shot is ready</div>
                <div className="mt-0.5 text-[13px] text-zinc-400">{track ? 'The line follows the real ball' : 'The line is drawn from the points you marked'}</div>
              </div>
            )}
            <div className="mt-auto pt-4">
              {step === 'hit' && (
                <div className="grid gap-1">
                  <button className="btn-primary h-12 w-full text-base disabled:opacity-40" disabled={!hit} onClick={() => void follow()}>
                    <Crosshair size={18} /> Track the Ball
                  </button>
                  <button className="h-10 text-[14px] font-semibold text-zinc-300 disabled:opacity-40" disabled={!hit} onClick={() => toPath()}>
                    Mark it by hand
                  </button>
                </div>
              )}
              {step === 'path' && (
                <button className="btn-primary h-12 w-full text-base disabled:opacity-40" disabled={!trace} onClick={() => play(trace)}>
                  <Play size={17} /> See It Fly
                </button>
              )}
              {step === 'look' && (
                <div className="grid gap-1">
                  <button className="btn-primary h-12 w-full text-base" onClick={() => void create()}>
                    <Check size={18} /> Make Video
                  </button>
                  {track && (
                    <button className="h-10 text-[14px] font-semibold text-zinc-300" onClick={() => toPath(at)}>
                      Line not right? Mark it by hand
                    </button>
                  )}
                </div>
              )}
              {step === 'done' && (
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn-ghost h-12" onClick={() => void save()} disabled={posting !== null}>
                    <Download size={17} /> Save or Share
                  </button>
                  <button className="btn-primary h-12" onClick={() => void post()} disabled={posting !== null}>
                    {posting !== null ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                    {posting !== null ? `Uploading ${posting}%` : onUse ? 'Use This Video' : 'Post to Feed'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

/** Opens the tracer from a golf workout. */
export function ShotTracerButton({ kind }: { kind: GolfKind }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-lime/30 bg-lime/[0.06] px-4 py-3 text-left" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 40 28" width="40" height="28" className="shrink-0" aria-hidden>
          <path d="M5 25 C10 2 25 -2 32 10 C34 14 35 18 35 22" fill="none" stroke="#A3E635" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="5" cy="25" r="2.8" fill="#fff" />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Shot Tracer</span>
          <span className="block t2">Track the ball on your video</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-dim" />
      </button>
      {open && <ShotTracer kind={kind} onClose={() => setOpen(false)} />}
    </>
  );
}
