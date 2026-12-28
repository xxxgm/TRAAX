'use client';

import { ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Film, Globe2, Grid2x2, Images, Instagram, Loader2, MapPin, MessageCircle, Share, Tag, Trash2, Eye, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, errorText } from '@/lib/api';
import { uploadMedia } from '@/lib/chat';
import { downsample } from '@/lib/gps';
import { readVideo, uploadPostVideo, type VideoPick } from '@/lib/postVideo';
import { readLang, translate, useLang } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Post, WorkoutLog } from '@/lib/types';
import { cx, fmtNum, workoutDistance, workoutRunSec, workoutKind } from '@/lib/utils';
import { coverDraw, DualCamera, emojiOnly, fitLine, loadImage, roundRect, routePoints, runPace, saveBlob, WORDMARK_SVG, type CameraMode, type DualShot } from './DualCamera';
import { describeEntries } from './Share';
import { Avatar, avatarUrl, Modal, Toggle, useToast } from './ui';

/** Two templates. Posts made with the older ones ('photo', 'run', 'pr', 'list') show the closest of the two. */
export type VariantId = 'photo' | 'stats' | 'hero' | 'run' | 'pr' | 'list';
type Face = 'stats' | 'hero';
const FACES: Face[] = ['stats', 'hero'];
const faceOf = (v: VariantId): Face => (v === 'hero' || v === 'run' ? 'hero' : 'stats');

export interface CardData {
  title: string;
  durationMin: number;
  durationSec: number;
  volume: number;
  sets: number;
  exercises: { name: string; detail: string }[];
  distanceKm: number;
  route: [number, number][];
}

const CATEGORIES = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Full Body', 'Cardio', 'Sports', 'Mobility'];

interface Fig {
  v: string;
  l: string;
}

/** A match or an empty session has no sets, weight or distance, only a name and a time. */
const timeOnly = (d: CardData) => d.sets === 0 && d.volume === 0 && d.distanceKm === 0;

/** The figures left and right of the wordmark, always an even number so the wordmark stays in the middle. */
function figures(d: CardData): Fig[] {
  const time = { v: String(d.durationMin), l: 'min' };
  if (d.distanceKm > 0) {
    const km = { v: d.distanceKm.toFixed(2), l: 'km' };
    if (d.volume > 0) return [km, time, { v: fmtNum(d.volume), l: 'kg' }, { v: String(d.sets), l: 'sets' }];
    const speed = d.durationSec > 0 ? d.distanceKm / (d.durationSec / 3600) : 0;
    // the minutes belong to the run, so distance, pace and time agree
    if (d.durationSec > 0) time.v = String(Math.max(1, Math.round(d.durationSec / 60)));
    return [km, { v: runPace(d).replace(' /km', ''), l: 'per km' }, time, { v: speed.toFixed(1), l: 'km/h' }];
  }
  const moves = { v: String(d.exercises.length), l: d.exercises.length === 1 ? 'exercise' : 'exercises' };
  const sets = { v: String(d.sets), l: d.sets === 1 ? 'set' : 'sets' };
  if (d.volume > 0) return [time, { v: fmtNum(d.volume), l: 'kg' }, sets, moves];
  return [time, sets];
}

/** The one figure of the second template: distance outdoors, weight in the gym, time for a match. */
function hero(d: CardData): Fig {
  if (d.distanceKm > 0) return { v: d.distanceKm.toFixed(2), l: 'km' };
  if (d.volume > 0) return { v: fmtNum(d.volume), l: 'kg' };
  return { v: String(d.durationMin), l: 'min' };
}

// ---------------------------------------------------------------- the drawing
/** A piece of the card in pixels of a 1080 wide picture. The screen and the saved image both draw this list. */
interface Run {
  t: string;
  size: number;
  weight: number;
  alpha: number;
}
interface Words {
  x: number;
  y: number;
  runs: Run[];
}
interface Art {
  words: Words[];
  route: [number, number][];
  mark: { x: number; y: number; w: number; h: number };
}

const CARD_W = 1080;
const MARK_W = 232;
const MARK_H = MARK_W * (182 / 953);
const LIME = '#A3E635';
const bodyFont = () => (typeof document !== 'undefined' && getComputedStyle(document.body).fontFamily) || 'system-ui, sans-serif';

let ruler: CanvasRenderingContext2D | null = null;
/** Makes a line fit: a figure gets smaller, a name is cut with an ellipsis. */
function fit(runs: Run[], max: number, cut = false): Run[] {
  if (typeof document === 'undefined') return runs;
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return runs;
  const family = bodyFont();
  const width = (r: Run) => {
    ruler!.font = `${r.weight} ${r.size}px ${family}`;
    return ruler!.measureText(r.t).width;
  };
  const total = runs.reduce((n, r) => n + width(r), 0);
  if (total <= max) return runs;
  if (cut) {
    ruler.font = `${runs[0].weight} ${runs[0].size}px ${family}`;
    return [{ ...runs[0], t: fitLine(ruler, runs[0].t, max) }];
  }
  return runs.map((r) => ({ ...r, size: (r.size * max) / total }));
}

/**
 * Lays out a card. Everything is small and centred on the wordmark. Over a photo or video it
 * sits at the bottom, away from faces, on a plain card it takes the middle.
 */
function cardArt(face: Face, d: CardData, H: number, media: boolean, tr: (s: string) => string): Art {
  const cx0 = CARD_W / 2;
  const words: Words[] = [];
  const say = (x: number, y: number, runs: Run[], max: number, cut = false) => words.push({ x, y, runs: fit(runs, max, cut) });
  const big = emojiOnly(d.title);
  // a tall card is shown under the buttons of a story, so it keeps more room at the bottom
  const low = H - (H > 1500 ? 170 : 92) - MARK_H;
  let route: [number, number][] = [];
  let markY = low;

  if (face === 'stats') {
    if (!media) markY = H / 2 - MARK_H / 2;
    const mid = markY + MARK_H / 2;
    if (timeOnly(d)) {
      say(cx0, markY - 52, [{ t: `${d.durationMin} ${tr(d.durationMin === 1 ? 'minute' : 'minutes')}`, size: 35, weight: 400, alpha: 0.86 }], 760);
      say(cx0, markY - 103, [{ t: d.title, size: big ? 72 : 40, weight: 600, alpha: 1 }], 860, true);
    } else {
      const f = figures(d);
      const at = f.length === 4 ? [134, 298, 782, 946] : [298, 782];
      f.forEach((it, i) => {
        say(at[i], mid + 1, [{ t: it.v, size: 42, weight: 600, alpha: 1 }], 150);
        say(at[i], mid + 38, [{ t: tr(it.l), size: 28, weight: 400, alpha: 0.78 }], 158);
      });
      say(cx0, markY - 56, [{ t: d.title, size: big ? 72 : 38, weight: 600, alpha: 1 }], 860, true);
    }
  } else {
    // nothing but the figure, and the track when there is one
    const h = hero(d);
    const tall = d.route.length > 1;
    const size = media ? 76 : 98;
    const figY = media ? markY - 62 : H / 2 + (tall ? 270 : size * 0.36);
    say(
      cx0,
      figY,
      [
        { t: h.v, size, weight: 600, alpha: 1 },
        { t: ` ${tr(h.l)}`, size: size * 0.5, weight: 500, alpha: 0.92 },
      ],
      860,
    );
    if (tall) {
      const w = media ? 300 : 620;
      const hh = media ? 170 : 500;
      const top = figY - size * 0.74 - (media ? 44 : 76) - hh;
      route = routePoints(d.route, w, hh).map(([x, y]) => [x + cx0 - w / 2, y + top]);
    }
  }
  return { words, route, mark: { x: cx0 - MARK_W / 2, y: markY, w: MARK_W, h: MARK_H } };
}

const MARK_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_SVG)}`;
const routeWidth = (media: boolean) => (media ? 9 : 13);

/** The card as shown on screen. */
export function CardFace({ variant, d, shot, video, className, live = true }: { variant: VariantId; d: CardData; shot: DualShot | null; video: VideoPick | null; className?: string; live?: boolean }) {
  const { lang } = useLang();
  const face = faceOf(variant);
  const media = !!shot || !!video;
  const H = shot && !video ? 1440 : 1920;
  const art = cardArt(face, d, H, media, (s) => translate(s, lang));
  const label = art.words.map((w) => w.runs.map((r) => r.t).join('')).join(', ');
  return (
    <div data-card={face} translate="no" className={cx('relative w-full overflow-hidden bg-[#060a09] text-white [container-type:inline-size]', H === 1440 ? 'aspect-[3/4]' : 'aspect-[9/16]', className)}>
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
            <img src={shot.b} alt="" className="absolute left-[3.15cqw] top-[3.15cqw] aspect-[3/4] w-[29.1cqw] rounded-[3.7cqw] border-[0.55cqw] border-black bg-black object-cover shadow-xl" />
          )}
        </>
      ) : (
        <div className="absolute inset-0" style={{ background: 'radial-gradient(76cqw 76cqw at 50% 50%, rgba(163,230,53,.13), rgba(163,230,53,0))' }} />
      )}
      {media && <div className="absolute inset-x-0 bottom-0 h-[56cqw] bg-gradient-to-t from-black/65 to-transparent" />}
      <svg viewBox={`0 0 ${CARD_W} ${H}`} className="absolute inset-0 h-full w-full" style={media ? { filter: 'drop-shadow(0 .2cqw 1.1cqw rgba(0,0,0,.45))' } : undefined} role="img" aria-label={label}>
        {art.route.length > 1 && (
          <>
            <polyline points={art.route.map((p) => p.join(',')).join(' ')} fill="none" stroke={LIME} strokeWidth={routeWidth(media)} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={art.route[0][0]} cy={art.route[0][1]} r={routeWidth(media)} fill="#fff" />
          </>
        )}
        {art.words.map((w, i) => (
          <text key={i} x={w.x} y={w.y} textAnchor="middle" fill="#fff" xmlSpace="preserve">
            {w.runs.map((r, j) => (
              <tspan key={j} fontSize={r.size} fontWeight={r.weight} fillOpacity={r.alpha}>
                {r.t}
              </tspan>
            ))}
          </text>
        ))}
        <image href={MARK_SRC} x={art.mark.x} y={art.mark.y} width={art.mark.w} height={art.mark.h} />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- the card as an image
export async function composeCard(variant: VariantId, d: CardData, shot: DualShot | null, poster: Blob | null): Promise<Blob> {
  const media = !!shot || !!poster;
  // a photo keeps its own 3:4 shape so nothing is cut off, a video poster and the plain card are 9:16
  const W = CARD_W;
  const H = shot && !poster ? 1440 : 1920;
  const u = W / 100;
  const lang = readLang();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const family = bodyFont();
  await document.fonts?.ready;
  const art = cardArt(faceOf(variant), d, H, media, (s) => translate(s, lang));
  const bgSrc = poster ? URL.createObjectURL(poster) : shot?.a;
  try {
    const [bg, inset, mark] = await Promise.all([bgSrc ? loadImage(bgSrc) : Promise.resolve(null), shot?.b && !poster ? loadImage(shot.b) : Promise.resolve(null), loadImage(MARK_SRC)]);
    if (bg) coverDraw(ctx, bg, 0, 0, W, H);
    else {
      ctx.fillStyle = '#060a09';
      ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 76 * u);
      glow.addColorStop(0, 'rgba(163,230,53,.13)');
      glow.addColorStop(1, 'rgba(163,230,53,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }
    if (inset) {
      const iw = 28 * u;
      const ih = iw * (4 / 3);
      const x = 3.7 * u;
      const y = 3.7 * u;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.4)';
      ctx.shadowBlur = 24;
      roundRect(ctx, x - 0.55 * u, y - 0.55 * u, iw + 1.1 * u, ih + 1.1 * u, 3.7 * u);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
      ctx.save();
      roundRect(ctx, x, y, iw, ih, 3.15 * u);
      ctx.clip();
      coverDraw(ctx, inset, x, y, iw, ih);
      ctx.restore();
    }
    if (media) {
      const sh = ctx.createLinearGradient(0, H - 56 * u, 0, H);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,0,.65)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, H - 56 * u, W, 56 * u);
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 2;
    }
    if (art.route.length > 1) {
      const w = routeWidth(media);
      ctx.strokeStyle = LIME;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      art.route.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(art.route[0][0], art.route[0][1], w, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (const w of art.words) {
      const font = (r: Run) => `${r.weight} ${r.size}px ${family}`;
      const widths = w.runs.map((r) => ((ctx.font = font(r)), ctx.measureText(r.t).width));
      let x = w.x - widths.reduce((n, v) => n + v, 0) / 2;
      w.runs.forEach((r, i) => {
        ctx.font = font(r);
        ctx.fillStyle = `rgba(255,255,255,${r.alpha})`;
        ctx.fillText(r.t, x, w.y);
        x += widths[i];
      });
    }
    ctx.drawImage(mark, art.mark.x, art.mark.y, art.mark.w, art.mark.h);
  } finally {
    if (bgSrc && poster) URL.revokeObjectURL(bgSrc);
  }
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the card'))), 'image/jpeg', 0.92));
}

// ---------------------------------------------------------------- the flow
/**
 * After a workout: a full screen card to swipe through, share or save, then a page with
 * the caption, tags, who sees the photo and the category before it goes to the feed.
 */
export function LiftCardFlow({ log, onClose }: { log: WorkoutLog; onClose: (posted?: unknown) => void }) {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const router = useRouter();
  const kind = workoutKind(log, state.customExercises);
  const dist = workoutDistance(log);
  const segs = log.entries.flatMap((e) => e.cardio?.segments ?? []).filter((x) => x.length > 1);
  const route = useMemo(() => downsample(segs.flat(), 250), [segs]);
  const sportish = log.entries.some((e) => e.racket || e.court || e.golf);
  const exercises = useMemo(() => describeEntries(log, state.customExercises), [log, state.customExercises]);
  // the workout exactly as it will be posted. The preview is drawn from this same data by the
  // same function as the feed, so the card in the feed cannot differ from the one shown here
  const fields = {
    title: log.title.trim().slice(0, 120),
    kind: (kind === 'gym' || kind === 'both' ? 'gym' : sportish ? 'sports' : 'cardio') as Post['kind'],
    durationMin: Math.round(log.durationSec / 60),
    durationSec: workoutRunSec(log),
    volume: log.volume,
    distanceKm: dist || undefined,
    exercises,
    route: route.length > 1 ? route : undefined,
    pr: log.prs[0],
    card: { sets: log.entries.reduce((a, e) => a + e.sets.filter((s) => s.done !== false).length, 0), prs: log.prs.slice(0, 5) },
  };
  const d = cardDataOf(fields);
  const [step, setStep] = useState<'card' | 'details'>('card');
  const [vi, setVi] = useState(0);
  const [shot, setShot] = useState<DualShot | null>(null);
  const [video, setVideo] = useState<VideoPick | null>(null);
  const { lang } = useLang();
  const photo = !!shot && !video;
  const variant = FACES[vi % FACES.length];
  const [camera, setCamera] = useState<CameraMode | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [global, setGlobal] = useState(false);
  const [mediaMutuals, setMediaMutuals] = useState(true);
  const [category, setCategory] = useState<string>(sportish ? 'Sports' : kind === 'cardio' ? 'Cardio' : '');
  const [location, setLocation] = useState(state.user.gym);
  const [busy, setBusy] = useState<null | string>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const swipe = useRef<number | null>(null);
  const mutuals = state.friends.filter((f) => f.status === 'mutual');

  // the image is made ahead of time, iPhone only opens the share sheet straight from a tap
  const ready = useRef<{ key: string; blob: Promise<Blob> } | null>(null);
  const key = `${variant}|${lang}|${shot?.a.length ?? 0}|${video?.url ?? ''}`;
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

  const go = (dir: number) => setVi((i) => (i + dir + FACES.length) % FACES.length);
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
      await uploadMedia(t.thread.id, 'photo', blob, { w: 1080, h: shot && !video ? 1440 : 1920 });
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
        ...fields,
        caption: caption.trim() || `${log.title} ${lang === 'id' ? 'selesai' : 'done'}`,
        privacy: global ? 'public' : 'mutuals',
        location: location.trim(),
        scene: (kind === 'gym' ? 'gym' : log.entries.some((e) => e.racket) ? 'padel' : log.entries.some((e) => e.court) ? 'court' : 'run') as Post['scene'],
        media: shot && !video ? { a: shot.a, b: shot.b } : undefined,
        tags,
        category: category || undefined,
        mediaPrivacy: global && mediaMutuals ? 'mutuals' : undefined,
        card: { v: variant, ...fields.card },
      });
      if (video) {
        setBusy('upload:0');
        await uploadPostVideo(r.id, video, (p) => setBusy(`upload:${Math.round(p * 100)}`));
      }
      update((s) => {
        const w = s.workouts.find((x) => x.id === log.id);
        if (w?.postedAt) return;
        s.xp += 10;
        if (w) w.postedAt = new Date().toISOString();
      });
      await refreshSocial();
      toast('Shared to your Social Feed', 'cyan');
      onClose(true);
      router.push('/feed');
    } catch (e) {
      toast(errorText(e), 'red');
      setBusy(null);
    }
  };

  const body =
    step === 'card' ? (
      <div className="flex h-full flex-col">
        <div className="relative mx-auto flex min-h-0 w-full max-w-[460px] flex-1 items-center justify-center px-3" style={{ paddingTop: `calc(max(10px, env(safe-area-inset-top)) + ${photo ? 52 : 0}px)` }}>
          {photo && (
            <button onClick={onClose} className="absolute left-3 grid h-11 w-11 place-items-center rounded-full bg-white/[0.1] text-white" style={{ top: 'max(10px, env(safe-area-inset-top))' }} aria-label="Close">
              <X size={20} />
            </button>
          )}
          <div
            className="relative w-full overflow-hidden rounded-[30px] shadow-2xl"
            style={{ maxWidth: photo ? 'min(100%, calc((100dvh - 250px) * 3 / 4))' : 'min(100%, calc((100dvh - 190px) * 9 / 16))' }}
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
            {!photo && (
              <button onClick={onClose} className="absolute left-[4%] top-[3%] grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur" aria-label="Close">
                <X size={20} />
              </button>
            )}
            <button onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur md:grid" aria-label="Previous card">
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => go(1)} className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur md:grid" aria-label="Next card">
              <ChevronRight size={20} />
            </button>
            <div className="absolute bottom-[1.6%] left-1/2 flex -translate-x-1/2 gap-1.5">
              {FACES.map((v, i) => (
                <button key={v} onClick={() => setVi(i)} className={cx('h-1.5 rounded-full transition-all', i === vi ? 'w-5 bg-white' : 'w-1.5 bg-white/45')} aria-label={`Card ${i + 1}`} />
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[460px] px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
          <div className="mb-3 flex justify-center gap-2">
            <button onClick={() => setCamera('single')} className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-medium min-[390px]:px-3.5', shot && !shot.b ? 'bg-lime text-obsidian' : 'bg-white/[0.08] text-white')}>
              <Camera size={15} /> Photo
            </button>
            <button onClick={() => setCamera('dual')} className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-medium min-[390px]:px-3.5', shot?.b ? 'bg-lime text-obsidian' : 'bg-white/[0.08] text-white')}>
              <Images size={15} /> Dual Photo
            </button>
            <button onClick={() => fileRef.current?.click()} disabled={busy === 'video'} className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-medium min-[390px]:px-3.5', video ? 'bg-lime text-obsidian' : 'bg-white/[0.08] text-white')}>
              {busy === 'video' ? <Loader2 size={14} className="animate-spin" /> : <Film size={14} />} Video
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
                <span className="block t1">Post to global feed</span>
                <span className="block t2">{global ? 'Everyone who follows you can see it' : 'Only your mutuals see it'}</span>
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
        open={camera !== null}
        mode={camera ?? 'dual'}
        onClose={() => setCamera(null)}
        onDone={(s) => {
          setShot(s);
          setVideo(null);
          setCamera(null);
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
type CardFields = Pick<Post, 'title' | 'durationMin' | 'volume' | 'exercises' | 'distanceKm' | 'route' | 'durationSec'> & { card?: { sets?: number; prs?: string[] } };

/** What the card shows, for the preview before posting and for the post in the feed alike. */
export function cardDataOf(p: CardFields): CardData {
  const dist = p.distanceKm ?? 0;
  return {
    title: p.title,
    durationMin: p.durationMin,
    durationSec: p.durationSec ?? p.durationMin * 60,
    volume: p.volume,
    sets: p.card?.sets ?? 0,
    exercises: p.exercises,
    distanceKm: dist,
    route: p.route && p.route.length > 1 ? p.route : [],
  };
}

/** The same card the author saw before posting, rebuilt from the post. */
export function postCardData(p: Post): { variant: VariantId; d: CardData } {
  const d = cardDataOf(p);
  return { variant: faceOf(p.card?.v ?? (d.route.length > 1 ? 'hero' : 'stats')), d };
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
      <button type="button" onClick={() => void save()} className={cx('absolute grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md', 'right-6 top-3 sm:right-3')} aria-label="Save card">
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Share size={16} />}
      </button>
    </div>
  );
}
