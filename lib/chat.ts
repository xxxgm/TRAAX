/** Chat types and browser helpers for recording and uploading media. */
import { ApiError } from './api';

export interface ChatStreak {
  count: number;
  atRisk: boolean;
  sentToday: boolean;
  theirToday: boolean;
}
export interface SquadStreak {
  weeks: number;
  thisWeekDone: boolean;
  meThisWeek: boolean;
  themThisWeek: boolean;
  canFreeze: boolean;
  freezeWeek: string;
  freezeUsedThisMonth: boolean;
}
export interface DmSummary {
  other: string;
  threadId: string | null;
  last: { kind: DmKind; text: string; mine: boolean; at: string } | null;
  unread: number;
  streak: ChatStreak;
  squad: SquadStreak;
}
export type DmKind = 'text' | 'photo' | 'video' | 'voice' | 'videonote' | 'duel';
export interface DmMessage {
  id: string;
  sender: string;
  kind: DmKind;
  text: string;
  meta: { dur?: number; w?: number; h?: number; duelId?: string; expired?: boolean };
  at: string;
  media: string | null;
  /** local only, while uploading */
  pending?: boolean;
  localUrl?: string;
}
export type DuelMetric = 'sessions' | 'km' | 'volume' | 'minutes';
export interface Duel {
  id: string;
  challenger: string;
  opponent: string;
  metric: DuelMetric;
  days: number;
  stake: string;
  status: 'pending' | 'active' | 'declined' | 'done';
  startsAt: string | null;
  endsAt: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winner: string | null;
  createdAt: string;
}
export interface ThreadState {
  id: string;
  other: string;
  theirReadAt: string;
  streak: ChatStreak;
  squad: SquadStreak;
  mutual: boolean;
}

export const METRIC_INFO: Record<DuelMetric, { label: string; unit: string }> = {
  sessions: { label: 'Most sessions', unit: 'sessions' },
  km: { label: 'Most kilometres', unit: 'km' },
  volume: { label: 'Most volume lifted', unit: 'kg' },
  minutes: { label: 'Most active minutes', unit: 'min' },
};

export const MAX_UPLOAD = 4_200_000;

/** First recording format this browser supports, mp4 first so iPhone can play it back. */
export function pickMime(kind: 'audio' | 'video'): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const list =
    kind === 'audio'
      ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
      : ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
}

export const baseMime = (m: string) => m.split(';')[0].trim().toLowerCase();

/** Uploads a file or recording as the raw request body. */
export async function uploadMedia(threadId: string, kind: 'photo' | 'video' | 'voice' | 'videonote', blob: Blob, meta: { dur?: number; w?: number; h?: number; caption?: string } = {}): Promise<DmMessage> {
  if (blob.size > MAX_UPLOAD) throw new ApiError(413, 'That file is too large. Keep it under 4 MB.', null);
  const qs = new URLSearchParams({ kind });
  if (meta.dur) qs.set('dur', String(meta.dur));
  if (meta.w) qs.set('w', String(meta.w));
  if (meta.h) qs.set('h', String(meta.h));
  if (meta.caption) qs.set('caption', meta.caption);
  const r = await fetch(`/api/dm/threads/${threadId}/media?${qs}`, {
    method: 'POST',
    headers: { 'content-type': baseMime(blob.type || 'application/octet-stream') },
    body: blob,
    credentials: 'same-origin',
  });
  const j = (await r.json().catch(() => ({}))) as { message?: DmMessage; error?: string };
  if (!r.ok || !j.message) throw new ApiError(r.status, j.error || 'Could not send that file.', j);
  return j.message;
}

/** Shrinks a photo to at most 1600 px on the long side, as JPEG. */
export function compressPhoto(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * s);
      const h = Math.round(img.naturalHeight * s);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      c.toBlob((b) => (b ? resolve({ blob: b, w, h }) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that photo. Try a JPEG or PNG.'));
    };
    img.src = url;
  });
}

/** Reads duration and size of a video file before uploading. */
export function videoInfo(file: File): Promise<{ dur: number; w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      resolve({ dur: Number.isFinite(v.duration) ? v.duration : 0, w: v.videoWidth, h: v.videoHeight });
      URL.revokeObjectURL(url);
    };
    v.onerror = () => {
      resolve({ dur: 0, w: 0, h: 0 });
      URL.revokeObjectURL(url);
    };
    v.src = url;
  });
}

export function fmtDur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Short preview text for the inbox. */
export function previewText(last: DmSummary['last']): string {
  if (!last) return '';
  if (last.kind === 'text') return last.text;
  if (last.kind === 'photo') return 'Photo';
  if (last.kind === 'video') return 'Video';
  if (last.kind === 'voice') return 'Voice note';
  if (last.kind === 'videonote') return 'Video note';
  return 'Duel challenge';
}
