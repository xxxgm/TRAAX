'use client';

import { ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Film, Globe2, Grid2x2, Instagram, Loader2, MapPin, MessageCircle, Share, Tag, Trash2, Eye, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, errorText } from '@/lib/api';
import { uploadMedia } from '@/lib/chat';
import { downsample } from '@/lib/gps';
import { readVideo, uploadPostVideo, type VideoPick } from '@/lib/postVideo';
import { useStore } from '@/lib/store';
import type { Post, WorkoutLog } from '@/lib/types';
import { cx, fmtNum, workoutDistance, workoutKind } from '@/lib/utils';
import { coverDraw, DualCamera, loadImage, roundRect, routePoints, runPace, runTime, saveBlob, WORDMARK_SVG, type DualShot } from './DualCamera';
import { Wordmark } from './Logo';
import { describeEntries } from './Share';
import { Avatar, avatarUrl, Modal, Toggle, useToast } from './ui';

export type VariantId = 'stats' | 'hero' | 'run' | 'pr' | 'list';
export const CARD_VARIANTS: VariantId[] = ['stats', 'hero', 'run', 'pr', 'list'];

export interface CardData {
  title: string;
  cardio: boolean;
  durationMin: number;
  durationSec: number;
  volume: number;
  sets: number;
  exercises: { name: string; detail: string }[];
  distanceKm: number;
  route: [number, number][];
  prs: string[];
}

const CATEGORIES = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Full Body', 'Cardio', 'Sports', 'Mobility'];

function stats(d: CardData): { l: string; v: string }[] {
  if (d.cardio && d.distanceKm > 0)
    return [
      { l: 'Distance', v: `${d.distanceKm.toFixed(2)} km` },
      { l: 'Pace', v: runPace({ distanceKm: d.distanceKm, durationSec: d.durationSec }) },
      { l: 'Time', v: runTime({ distanceKm: d.distanceKm, durationSec: d.durationSec }) },
      { l: 'Exercises', v: String(d.exercises.length) },
    ];
  return [
    { l: 'Time', v: `${d.durationMin} min` },
    { l: 'Volume', v: `${fmtNum(d.volume)} KG` },
    ...(d.sets > 0 ? [{ l: 'Sets', v: String(d.sets) }] : []),
    { l: 'Exercises', v: String(d.exercises.length) },
  ];
}

function hero(d: CardData): { v: string; l: string } {
  if (d.distanceKm > 0) return { v: `${d.distanceKm.toFixed(2)} KM`, l: 'Total distance' };
  if (d.volume > 0) return { v: `${fmtNum(d.volume)} KG`, l: 'Total volume' };
  return { v: `${d.durationMin} MIN`, l: 'Total time' };
}

// ---------------------------------------------------------------- the card itself
/** The card as shown on screen. Sizes follow the card width, so the small preview matches. */
export function CardFace({ variant, d, shot, video, className, live = true }: { variant: VariantId; d: CardData; shot: DualShot | null; video: VideoPick | null; className?: string; live?: boolean }) {
  const pts = d.route.length > 1 ? routePoints(d.route, 100, 56) : [];
  const shade = { textShadow: '0 2px 16px rgba(0,0,0,.45)' };
  return (
    <div className={cx('relative aspect-[9/16] w-full overflow-hidden bg-[#07110e] text-white [container-type:inline-size]', className)}>
      {video ? (
        live ? (
          <video src={video.url} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          video.posterUrl && <img src={video.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )
      ) : shot ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.a} alt="" className="absolute inset-0 h-full w-full object-cover" />
          {shot.b && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot.b} alt="" className="absolute right-[5cqw] top-[15cqw] aspect-[3/4] w-[26cqw] rounded-[4cqw] border-[0.8cqw] border-black object-cover shadow-xl" />
          )}
        </>
      ) : (
        <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 55% at 85% 8%, rgba(163,230,53,.38), transparent 60%), radial-gradient(80% 50% at 0% 70%, rgba(94,214,180,.22), transparent 65%), linear-gradient(170deg, #11241d 0%, #081310 55%, #050b09 100%)' }}>
          <svg viewBox="11 21 102 107" className="absolute -right-[12cqw] top-[22cqw] w-[95cqw] opacity-[0.07]" aria-hidden>
            <polygon points="21,21 80,21 74,37 71,37 71,128 54,128 54,37 11,37" fill="#fff" />
            <polygon points="86,21 113,21 103,37 77,37" fill="#A3E635" />
          </svg>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
      <div className="absolute right-[5cqw] top-[5cqw] text-[2.9cqw] font-semibold uppercase tracking-[0.32em] text-white/85">TRAAX Card</div>

      <div className="absolute inset-x-[7cqw] bottom-[9cqw]" style={shade}>
        {variant === 'run' && pts.length > 1 && (
          <svg viewBox="-4 -4 108 64" className="mb-[5cqw] w-[62cqw] overflow-visible" aria-hidden>
            <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#A3E635" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={pts[0][0]} cy={pts[0][1]} r="2.6" fill="#fff" />
            <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.6" fill="#A3E635" stroke="#fff" strokeWidth="1" />
          </svg>
        )}
        <div className="truncate text-[8.4cqw] font-bold leading-[1.1] tracking-tight" translate="no">
          {d.title}
        </div>
        {variant === 'stats' && (
          <div className="mt-[4cqw] grid grid-cols-2 gap-x-[6cqw] gap-y-[4cqw]">
            {stats(d).map((s) => (
              <div key={s.l}>
                <div className="text-[3.7cqw] font-medium text-white/85">{s.l}</div>
                <div className="tnum mt-[0.6cqw] text-[7.6cqw] font-bold leading-none">{s.v}</div>
              </div>
            ))}
          </div>
        )}
        {variant === 'hero' && (
          <div className="mt-[4cqw]">
            <div className="tnum text-[16cqw] font-bold leading-[0.95] tracking-tight">{hero(d).v}</div>
            <div className="mt-[1.6cqw] text-[3.9cqw] font-medium text-white/85">{hero(d).l}</div>
          </div>
        )}
        {variant === 'run' && (
          <div className="mt-[3cqw] grid grid-cols-3 gap-[3cqw]">
            {stats(d)
              .slice(0, 3)
              .map((s) => (
                <div key={s.l}>
                  <div className="text-[3.4cqw] font-medium text-white/85">{s.l}</div>
                  <div className="tnum mt-[0.6cqw] text-[6cqw] font-bold leading-none">{s.v}</div>
                </div>
              ))}
          </div>
        )}
        {variant === 'pr' && (
          <div className="mt-[4cqw]">
            <span className="inline-flex items-center gap-[1.5cqw] rounded-full bg-amber px-[3cqw] py-[1.2cqw] text-[3.4cqw] font-bold uppercase tracking-wide text-black">New PR</span>
            <div className="mt-[3cqw] text-[6.4cqw] font-bold leading-tight" translate="no">
              {d.prs[0]}
            </div>
            {d.prs.length > 1 && <div className="mt-[1.5cqw] text-[3.6cqw] text-white/80">{`+${d.prs.length - 1} more`}</div>}
          </div>
        )}
        {variant === 'list' && (
          <div className="mt-[4cqw] grid gap-[2.4cqw]">
            {d.exercises.slice(0, 5).map((e, i) => (
              <div key={i} className="flex items-baseline justify-between gap-[3cqw]">
                <span className="truncate text-[4.4cqw] font-semibold" translate="no">
                  {e.name}
                </span>
                <span className="tnum shrink-0 text-[3.5cqw] text-white/80">{e.detail}</span>
              </div>
            ))}
            {d.exercises.length > 5 && <div className="text-[3.5cqw] text-white/75">{`+${d.exercises.length - 5} more`}</div>}
          </div>
        )}
      </div>
      <Wordmark height={0} className="absolute bottom-[4cqw] right-[7cqw] h-[3.2cqw] w-auto opacity-90" />
    </div>
  );
}

// ---------------------------------------------------------------- the card as an image
export async function composeCard(variant: VariantId, d: CardData, shot: DualShot | null, poster: Blob | null): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const u = W / 100; // one cqw
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const bgSrc = poster ? URL.createObjectURL(poster) : shot?.a;
  const [bg, inset, mark] = await Promise.all([bgSrc ? loadImage(bgSrc) : Promise.resolve(null), shot?.b && !poster ? loadImage(shot.b) : Promise.resolve(null), loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_SVG)}`)]);
  if (bg) coverDraw(ctx, bg, 0, 0, W, H);
  else {
    const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, '#11241d');
    g.addColorStop(0.55, '#081310');
    g.addColorStop(1, '#050b09');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const r1 = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, W * 0.9);
    r1.addColorStop(0, 'rgba(163,230,53,.38)');
    r1.addColorStop(1, 'rgba(163,230,53,0)');
    ctx.fillStyle = r1;
    ctx.fillRect(0, 0, W, H);
    const r2 = ctx.createRadialGradient(0, H * 0.7, 0, 0, H * 0.7, W * 0.8);
    r2.addColorStop(0, 'rgba(94,214,180,.22)');
    r2.addColorStop(1, 'rgba(94,214,180,0)');
    ctx.fillStyle = r2;
    ctx.fillRect(0, 0, W, H);
  }
  if (inset) {
    const iw = 26 * u;
    const ih = iw * (4 / 3);
    const x = W - 5 * u - iw;
    const y = 15 * u;
    ctx.save();
    roundRect(ctx, x - 0.8 * u, y - 0.8 * u, iw + 1.6 * u, ih + 1.6 * u, 4.6 * u);
    ctx.fillStyle = '#000';
    ctx.fill();
    roundRect(ctx, x, y, iw, ih, 4 * u);
    ctx.clip();
    coverDraw(ctx, inset, x, y, iw, ih);
    ctx.restore();
  }
  const sh = ctx.createLinearGradient(0, H * 0.3, 0, H);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(0.5, 'rgba(0,0,0,.35)');
  sh.addColorStop(1, 'rgba(0,0,0,.8)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, H * 0.3, W, H * 0.7);

  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = `600 ${2.9 * u}px ${family}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  // letter spacing by hand, canvas has no tracking in older Safari
  const label = 'TRAAX CARD'.split('').join(String.fromCharCode(8202));
  ctx.fillText(label, W - 5 * u, 5 * u);

  // the text block is laid out from the bottom up
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 24;
  const x0 = 7 * u;
  let y = H - 9 * u;
  const text = (t: string, size: number, weight: number, color = '#fff', x = x0, align: CanvasTextAlign = 'left') => {
    ctx.font = `${weight} ${size * u}px ${family}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
  };
  const colW = 43 * u;
  if (variant === 'stats') {
    const s = stats(d);
    for (let row = 1; row >= 0; row--) {
      text(s[row * 2].v, 7.6, 700);
      text(s[row * 2 + 1].v, 7.6, 700, '#fff', x0 + colW);
      y -= 8.6 * u;
      text(s[row * 2].l, 3.7, 500, 'rgba(255,255,255,.85)');
      text(s[row * 2 + 1].l, 3.7, 500, 'rgba(255,255,255,.85)', x0 + colW);
      y -= 6 * u;
    }
    y -= 1 * u;
  } else if (variant === 'hero') {
    const h = hero(d);
    text(h.l, 3.9, 500, 'rgba(255,255,255,.85)');
    y -= 6 * u;
    text(h.v, 16, 700);
    y -= 19 * u;
  } else if (variant === 'run') {
    const s = stats(d).slice(0, 3);
    s.forEach((it, i) => text(it.v, 6, 700, '#fff', x0 + i * 29 * u));
    y -= 7 * u;
    s.forEach((it, i) => text(it.l, 3.4, 500, 'rgba(255,255,255,.85)', x0 + i * 29 * u));
    y -= 6 * u;
  } else if (variant === 'pr') {
    if (d.prs.length > 1) {
      text(`+${d.prs.length - 1} more`, 3.6, 400, 'rgba(255,255,255,.8)');
      y -= 6 * u;
    }
    text(d.prs[0] ?? '', 6.4, 700);
    y -= 9 * u;
    ctx.shadowBlur = 0;
    ctx.font = `700 ${3.4 * u}px ${family}`;
    const pw = ctx.measureText('NEW PR').width + 6 * u;
    roundRect(ctx, x0, y - 4.6 * u, pw, 6.4 * u, 3.2 * u);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    text('NEW PR', 3.4, 700, '#000', x0 + 3 * u);
    ctx.shadowBlur = 24;
    y -= 9 * u;
  } else if (variant === 'list') {
    const rows = d.exercises.slice(0, 5);
    if (d.exercises.length > 5) {
      text(`+${d.exercises.length - 5} more`, 3.5, 400, 'rgba(255,255,255,.75)');
      y -= 6.6 * u;
    }
    for (let i = rows.length - 1; i >= 0; i--) {
      text(rows[i].detail, 3.5, 400, 'rgba(255,255,255,.8)', W - 7 * u, 'right');
      text(rows[i].name.length > 26 ? `${rows[i].name.slice(0, 25)}…` : rows[i].name, 4.4, 600);
      y -= 6.8 * u;
    }
    y -= 1 * u;
  }
  text(d.title.length > 24 ? `${d.title.slice(0, 23)}…` : d.title, 8.4, 700);
  y -= 12 * u;
  if (variant === 'run' && d.route.length > 1) {
    const bw = 62 * u;
    const bh = 34 * u;
    const pts = routePoints(d.route, bw, bh);
    ctx.save();
    ctx.translate(x0, y - bh);
    ctx.strokeStyle = '#A3E635';
    ctx.lineWidth = 1.5 * u;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  const mw = 22 * u;
  const mh = mw * (182 / 953);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(mark, W - 7 * u - mw, H - 4 * u - mh, mw, mh);
  ctx.globalAlpha = 1;
  if (bgSrc && poster) URL.revokeObjectURL(bgSrc);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the card'))), 'image/jpeg', 0.9));
}

// ---------------------------------------------------------------- the flow
/**
 * After a workout: a full screen card to swipe through, share or save, then a page with
 * the caption, tags, who sees the photo and the category before it goes to the feed.
 */
export function LiftCardFlow({ log, onClose }: { log: WorkoutLog; onClose: () => void }) {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const router = useRouter();
  const kind = workoutKind(log, state.customExercises);
  const dist = workoutDistance(log);
  const segs = log.entries.flatMap((e) => e.cardio?.segments ?? []).filter((x) => x.length > 1);
  const route = useMemo(() => downsample(segs.flat(), 250), [segs]);
  const sportish = log.entries.some((e) => e.racket || e.court || e.golf);
  const exercises = useMemo(() => describeEntries(log, state.customExercises), [log, state.customExercises]);
  const d: CardData = {
    title: log.title,
    cardio: kind === 'cardio' || (kind !== 'gym' && dist > 0),
    durationMin: Math.round(log.durationSec / 60),
    durationSec: log.durationSec,
    volume: log.volume,
    sets: log.entries.reduce((a, e) => a + e.sets.filter((s) => s.done !== false).length, 0),
    exercises,
    distanceKm: dist,
    route,
    prs: log.prs,
  };
  const variants: VariantId[] = ['stats', 'hero'];
  if (route.length > 1) variants.splice(1, 0, 'run');
  if (log.prs.length) variants.push('pr');
  if (exercises.length > 1) variants.push('list');

  const [step, setStep] = useState<'card' | 'details'>('card');
  const [vi, setVi] = useState(0);
  const variant = variants[Math.min(vi, variants.length - 1)];
  const [shot, setShot] = useState<DualShot | null>(null);
  const [video, setVideo] = useState<VideoPick | null>(null);
  const [camera, setCamera] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [global, setGlobal] = useState(false);
  const [mediaMutuals, setMediaMutuals] = useState(true);
  const [category, setCategory] = useState<string>(kind === 'cardio' ? 'Cardio' : sportish ? 'Sports' : '');
  const [location, setLocation] = useState(state.user.gym);
  const [busy, setBusy] = useState<null | string>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const swipe = useRef<number | null>(null);
  const mutuals = state.friends.filter((f) => f.status === 'mutual');

  // the image is made ahead of time, iPhone only opens the share sheet straight from a tap
  const ready = useRef<{ key: string; blob: Promise<Blob> } | null>(null);
  const key = `${variant}|${shot?.a.length ?? 0}|${video?.url ?? ''}`;
  const cardBlob = () => {
    if (!ready.current || ready.current.key !== key) ready.current = { key, blob: composeCard(variant, d, shot, video?.poster ?? null) };
    return ready.current.blob;
  };
  useEffect(() => {
    const t = window.setTimeout(() => void cardBlob().catch(() => undefined), 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // an open picker or the camera handles Escape itself
      if (e.key === 'Escape' && document.querySelectorAll('[role="dialog"]').length <= 1) closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (dir: number) => setVi((i) => (i + dir + variants.length) % variants.length);
  const fileName = `TRAAX-${log.title.replace(/[^\w]+/g, '-').slice(0, 30)}.jpg`;

  const shareTo = async (where: 'instagram' | 'share') => {
    try {
      const blob = await cardBlob();
      const r = await saveBlob(blob, fileName);
      if (r === 'downloaded') toast(where === 'instagram' ? 'Card saved. Open Instagram and add it to your story' : 'Card saved to your downloads', 'lime');
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  const sendToChat = async (userId: string) => {
    setBusy('chat');
    try {
      const blob = await cardBlob();
      const t = await api<{ thread: { id: string } }>('POST', '/api/dm/threads', { userId });
      await uploadMedia(t.thread.id, 'photo', blob, { w: 1080, h: 1920 });
      toast('Card sent', 'lime');
      setChatOpen(false);
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
    }
  };

  const pickVideo = async (f: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    setBusy('video');
    try {
      const v = await readVideo(f);
      setVideo(v);
      setShot(null);
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
    }
  };

  const post = async () => {
    if (busy) return;
    setBusy('post');
    try {
      const r = await api<{ id: string }>('POST', '/api/posts', {
        title: log.title,
        caption: caption.trim() || `${log.title} done`,
        kind: kind === 'gym' || kind === 'both' ? 'gym' : sportish ? 'sports' : 'cardio',
        durationMin: d.durationMin,
        volume: log.volume,
        distanceKm: dist || undefined,
        exercises,
        privacy: global ? 'public' : 'mutuals',
        location: location.trim(),
        scene: (kind === 'gym' ? 'gym' : log.entries.some((e) => e.racket) ? 'padel' : log.entries.some((e) => e.court) ? 'court' : 'run') as Post['scene'],
        pr: log.prs[0],
        route: route.length > 1 ? route : undefined,
        durationSec: log.durationSec,
        media: shot && !video ? { a: shot.a, b: shot.b } : undefined,
        tags,
        category: category || undefined,
        mediaPrivacy: global && mediaMutuals ? 'mutuals' : undefined,
        card: { v: variant, sets: d.sets, prs: log.prs.slice(0, 5) },
      });
      if (video) {
        setBusy('upload:0');
        await uploadPostVideo(r.id, video, (p) => setBusy(`upload:${Math.round(p * 100)}`));
      }
      update((s) => void (s.xp += 10));
      await refreshSocial();
      toast('Shared to your Social Feed', 'cyan');
      onClose();
      router.push('/feed');
    } catch (e) {
      toast(errorText(e), 'red');
      setBusy(null);
    }
  };

  const body =
    step === 'card' ? (
      <div className="flex h-full flex-col">
        <div className="relative mx-auto flex min-h-0 w-full max-w-[460px] flex-1 items-center justify-center px-3 pt-[max(10px,env(safe-area-inset-top))]">
          <div
            className="relative w-full overflow-hidden rounded-[30px] shadow-2xl"
            style={{ maxWidth: 'min(100%, calc((100dvh - 190px) * 9 / 16))' }}
            onPointerDown={(e) => (swipe.current = e.clientX)}
            onPointerUp={(e) => {
              const s = swipe.current;
              swipe.current = null;
              if (s !== null && Math.abs(e.clientX - s) > 40) go(e.clientX < s ? 1 : -1);
            }}
          >
            <div key={variant} className="animate-fade-in">
              <CardFace variant={variant} d={d} shot={shot} video={video} />
            </div>
            <button onClick={onClose} className="absolute left-[4%] top-[3%] grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur" aria-label="Close">
              <X size={20} />
            </button>
            {variants.length > 1 && (
              <>
                <button onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur md:grid" aria-label="Previous card">
                  <ChevronLeft size={20} />
                </button>
                <button onClick={() => go(1)} className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur md:grid" aria-label="Next card">
                  <ChevronRight size={20} />
                </button>
              </>
            )}
            <div className="absolute bottom-[1.6%] left-1/2 flex -translate-x-1/2 gap-1.5">
              {variants.map((v, i) => (
                <button key={v} onClick={() => setVi(i)} className={cx('h-1.5 rounded-full transition-all', i === vi ? 'w-5 bg-white' : 'w-1.5 bg-white/45')} aria-label={`Card ${i + 1}`} />
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[460px] px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
          <div className="mb-3 flex justify-center gap-2">
            <button onClick={() => setCamera(true)} className={cx('flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold', shot ? 'bg-lime text-obsidian' : 'bg-white/[0.08] text-zinc-200')}>
              <Camera size={14} /> {shot ? 'Retake Dual Photo' : 'Dual Photo'}
            </button>
            <button onClick={() => fileRef.current?.click()} disabled={busy === 'video'} className={cx('flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold', video ? 'bg-lime text-obsidian' : 'bg-white/[0.08] text-zinc-200')}>
              {busy === 'video' ? <Loader2 size={14} className="animate-spin" /> : <Film size={14} />} {video ? 'Change Video' : 'Video'}
            </button>
            {(shot || video) && (
              <button
                onClick={() => {
                  setShot(null);
                  setVideo(null);
                }}
                className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-zinc-300"
                aria-label="Remove photo or video"
              >
                <Trash2 size={14} />
              </button>
            )}
            <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={(e) => void pickVideo(e.target.files?.[0])} />
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => void shareTo('instagram')} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[0.08]" aria-label="Share to Instagram">
              <Instagram size={22} />
            </button>
            <button onClick={() => setChatOpen(true)} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[0.08]" aria-label="Send in a chat">
              <MessageCircle size={22} />
            </button>
            <button onClick={() => void shareTo('share')} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[0.08]" aria-label="Share or save the card">
              <Share size={21} />
            </button>
            <button onClick={() => setStep('details')} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-white text-base font-semibold text-obsidian transition-transform active:scale-[.98]">
              Continue <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    ) : (
      <div className="mx-auto flex h-full w-full max-w-[560px] flex-col px-4 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between py-2">
          <button onClick={() => setStep('card')} className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.07]" aria-label="Back to the card">
            <ChevronLeft size={20} />
          </button>
          <button onClick={onClose} className="px-2 text-sm text-muted">
            Skip
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-6">
          <div className="flex gap-4 border-b border-white/[0.07] pb-5 pt-2">
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={280} placeholder="Add a caption" className="min-h-[120px] flex-1 resize-none bg-transparent text-[16px] outline-none placeholder:text-zinc-500" />
            <button onClick={() => setStep('card')} className="w-[92px] shrink-0 overflow-hidden rounded-2xl" aria-label="Preview of the card">
              <CardFace variant={variant} d={d} shot={shot} video={video} live={false} />
            </button>
          </div>
          <div className="divide-y divide-white/[0.07]">
            <button onClick={() => setTagOpen(true)} className="flex w-full items-center gap-3 py-4 text-left">
              <Tag size={20} className="text-zinc-300" />
              <span className="flex-1 font-medium">Tag workout partners</span>
              <span className="flex -space-x-2">
                {tags.slice(0, 3).map((id) => {
                  const f = mutuals.find((m) => m.id === id);
                  return f ? <Avatar key={id} name={f.name} hue={f.hue} size={26} src={avatarUrl(f.id, f.av)} /> : null;
                })}
              </span>
              <ChevronRight size={18} className="text-zinc-500" />
            </button>
            <label className="flex items-center gap-3 py-4">
              <Eye size={20} className="text-zinc-300" />
              <span className="flex-1 font-medium">Media visibility</span>
              <select value={mediaMutuals ? 'mutuals' : 'all'} onChange={(e) => setMediaMutuals(e.target.value === 'mutuals')} className="bg-transparent text-right text-sm text-zinc-400 outline-none" disabled={!global}>
                <option value="mutuals">Mutuals only</option>
                <option value="all">Everyone who sees the post</option>
              </select>
            </label>
            <label className="flex items-center gap-3 py-4">
              <Grid2x2 size={20} className="text-zinc-300" />
              <span className="flex-1 font-medium">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-transparent text-right text-sm text-zinc-400 outline-none">
                <option value="">Select</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 py-4">
              <MapPin size={20} className="text-zinc-300" />
              <span className="font-medium">Place</span>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Gym or court" className="min-w-0 flex-1 bg-transparent text-right text-sm text-zinc-300 outline-none placeholder:text-zinc-600" maxLength={80} />
            </label>
            <div className="flex items-center gap-3 py-4">
              <Globe2 size={20} className="text-zinc-300" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Post to global feed</span>
                <span className="block text-xs text-muted">{global ? 'Everyone who follows you can see it' : 'Only your mutuals see it'}</span>
              </span>
              <Toggle checked={global} onChange={setGlobal} label="Post to global feed" />
            </div>
          </div>
        </div>
        <div className="flex justify-center pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          <button onClick={() => void post()} disabled={!!busy} className="flex h-14 min-w-[200px] items-center justify-center gap-2 rounded-full bg-white px-10 text-base font-semibold text-obsidian transition-transform active:scale-[.98] disabled:opacity-80">
            {busy?.startsWith('upload') ? (
              <>
                <Loader2 size={18} className="animate-spin" /> {`Uploading video ${busy.split(':')[1]}%`}
              </>
            ) : busy === 'post' ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Posting
              </>
            ) : (
              'Done'
            )}
          </button>
        </div>
      </div>
    );

  return createPortal(
    <div className="fixed inset-0 z-[80] bg-[#050807]/95 text-white backdrop-blur-xl animate-fade-in" role="dialog" aria-modal="true" aria-label="Workout card">
      {body}
      <DualCamera
        open={camera}
        onClose={() => setCamera(false)}
        onDone={(s) => {
          setShot(s);
          setVideo(null);
          setCamera(false);
        }}
      />
      <Modal open={chatOpen} onClose={() => setChatOpen(false)} title="Send to a Mutual" size="sm">
        <div className="p-3">
          {mutuals.length === 0 && <p className="p-4 text-center text-sm text-muted">Chats open with mutuals. Follow a friend and ask them to follow you back.</p>}
          <ul className="grid gap-1">
            {mutuals.map((f) => (
              <li key={f.id}>
                <button onClick={() => void sendToChat(f.id)} disabled={busy === 'chat'} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-white/[0.05]">
                  <Avatar name={f.name} hue={f.hue} size={40} src={avatarUrl(f.id, f.av)} />
                  <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                  {busy === 'chat' ? <Loader2 size={16} className="animate-spin text-muted" /> : <ArrowRight size={16} className="text-muted" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
      <Modal open={tagOpen} onClose={() => setTagOpen(false)} title="Tag Workout Partners" size="sm">
        <div className="p-3">
          {mutuals.length === 0 && <p className="p-4 text-center text-sm text-muted">You can tag mutuals you trained with.</p>}
          <ul className="grid gap-1">
            {mutuals.map((f) => {
              const on = tags.includes(f.id);
              return (
                <li key={f.id}>
                  <button onClick={() => setTags((t) => (on ? t.filter((x) => x !== f.id) : [...t, f.id].slice(0, 10)))} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:bg-white/[0.05]">
                    <Avatar name={f.name} hue={f.hue} size={40} src={avatarUrl(f.id, f.av)} />
                    <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                    <span className={cx('grid h-6 w-6 place-items-center rounded-full border-2 transition-colors', on ? 'border-lime bg-lime text-obsidian' : 'border-zinc-600')}>{on && <Check size={14} strokeWidth={3} />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button className="btn-primary mt-3 h-12 w-full" onClick={() => setTagOpen(false)}>
            Done
          </button>
        </div>
      </Modal>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- the card in the feed
/** The same card the author saw before posting, rebuilt from the post. */
export function postCardData(p: Post): { variant: VariantId; d: CardData } {
  const route = p.route && p.route.length > 1 ? p.route : [];
  const dist = p.distanceKm ?? 0;
  const prs = p.card?.prs ?? (p.pr ? [p.pr] : []);
  const d: CardData = {
    title: p.title,
    cardio: p.kind === 'cardio' || (p.kind !== 'gym' && dist > 0),
    durationMin: p.durationMin,
    durationSec: p.durationSec ?? p.durationMin * 60,
    volume: p.volume,
    sets: p.card?.sets ?? 0,
    exercises: p.exercises,
    distanceKm: dist,
    route,
    prs,
  };
  let variant: VariantId = p.card?.v && CARD_VARIANTS.includes(p.card.v) ? p.card.v : route.length > 1 ? 'run' : 'stats';
  // a choice that needs data the post no longer has falls back to the stats card
  if ((variant === 'run' && route.length < 2) || (variant === 'pr' && !prs.length) || (variant === 'list' && p.exercises.length < 2)) variant = 'stats';
  return { variant, d };
}

export function PostCard({ post, onOpen }: { post: Post; onOpen?: () => void }) {
  const toast = useToast();
  const { variant, d } = postCardData(post);
  const box = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [saving, setSaving] = useState(false);
  const v = post.mediaV ?? 0;
  const shot: DualShot | null = !post.video && post.media?.includes('a') ? { a: `/api/posts/${post.id}/media/a?v=${v}`, b: post.media.includes('b') ? `/api/posts/${post.id}/media/b?v=${v}` : null } : null;
  const vid = post.video
    ? ({ url: `/api/posts/${post.id}/video?v=${post.video.v}`, posterUrl: `/api/posts/${post.id}/video/poster?v=${post.video.v}`, dur: post.video.dur ?? 0, w: post.video.w ?? 0, h: post.video.h ?? 0, poster: null } as unknown as VideoPick)
    : null;
  useEffect(() => {
    if (!vid || !box.current) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting && e.intersectionRatio > 0.5), { threshold: [0, 0.5, 1] });
    io.observe(box.current);
    return () => io.disconnect();
  }, [vid]);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const poster = vid ? await fetch(`/api/posts/${post.id}/video/poster?v=${post.video?.v ?? 0}`).then((r) => (r.ok ? r.blob() : null)) : null;
      const blob = await composeCard(variant, d, shot, poster);
      const r = await saveBlob(blob, `TRAAX-${post.at.slice(0, 10)}-${post.id.slice(0, 6)}.jpg`);
      if (r === 'downloaded') toast('Card saved to your downloads', 'lime');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div ref={box} className="relative mx-auto w-full max-w-[420px] px-3 pb-3 sm:px-0">
      <button type="button" onClick={onOpen} className="block w-full overflow-hidden rounded-[22px] text-left" aria-label="Open post">
        <CardFace variant={variant} d={d} shot={shot} video={vid} live={!!vid && inView} />
      </button>
      <button type="button" onClick={() => void save()} className="absolute left-6 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md sm:left-3" aria-label="Save card">
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Share size={16} />}
      </button>
    </div>
  );
}
