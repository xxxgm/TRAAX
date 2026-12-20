import { api, ApiError } from './api';

export const POST_VIDEO_MAX = 30 * 1024 * 1024;
export const POST_VIDEO_MAX_SEC = 60;

export interface VideoPick {
  file: File;
  url: string;
  dur: number;
  w: number;
  h: number;
  poster: Blob | null;
  posterUrl: string | null;
}

/** Reads length and size of a picked video and grabs a frame for the poster. */
export function readVideo(file: File): Promise<VideoPick> {
  return new Promise((resolve, reject) => {
    if (!/^video\//.test(file.type) && !/\.(mov|mp4|m4v|webm)$/i.test(file.name)) return reject(new ApiError(400, 'Pick a video file.', null));
    if (file.size > POST_VIDEO_MAX) return reject(new ApiError(413, 'Videos can be up to 30 MB. Trim it or record a shorter clip.', null));
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    let done = false;
    const finish = (poster: Blob | null) => {
      if (done) return;
      done = true;
      resolve({ file, url, dur: Number.isFinite(v.duration) ? v.duration : 0, w: v.videoWidth, h: v.videoHeight, poster, posterUrl: poster ? URL.createObjectURL(poster) : null });
    };
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration) && v.duration > POST_VIDEO_MAX_SEC + 0.5) {
        done = true;
        URL.revokeObjectURL(url);
        reject(new ApiError(400, 'Videos can be up to 60 seconds. Trim it first.', null));
        return;
      }
      v.currentTime = Math.min(0.3, (v.duration || 1) / 2);
    };
    v.onseeked = () => {
      try {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => finish(b), 'image/jpeg', 0.8);
      } catch {
        finish(null);
      }
    };
    v.onerror = () => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      reject(new ApiError(400, 'This video format cannot be played here. Try an MP4 or a clip from the camera.', null));
    };
    // some phones never fire seeked for a paused video, so give up waiting for the poster
    window.setTimeout(() => finish(null), 6000);
  });
}

const mimeOf = (f: File) => (f.type && /^video\/(mp4|quicktime|webm)$/.test(f.type) ? f.type : /\.mov$/i.test(f.name) ? 'video/quicktime' : /\.webm$/i.test(f.name) ? 'video/webm' : 'video/mp4');

/** Sends a video to a post in pieces, because one request can carry at most about 4 MB. */
export async function uploadPostVideo(postId: string, pick: VideoPick, onProgress?: (p: number) => void) {
  const mime = mimeOf(pick.file);
  const start = await api<{ chunk: number; chunks: number }>('POST', `/api/posts/${postId}/video?mime=${encodeURIComponent(mime)}&bytes=${pick.file.size}`);
  for (let i = 0; i < start.chunks; i++) {
    const part = pick.file.slice(i * start.chunk, Math.min(pick.file.size, (i + 1) * start.chunk));
    let tries = 0;
    for (;;) {
      try {
        await api('PUT', `/api/posts/${postId}/video/${i}`, undefined, { body: part, headers: { 'content-type': 'application/octet-stream' } });
        break;
      } catch (e) {
        if (++tries >= 3) throw e;
        await new Promise((r) => setTimeout(r, 800 * tries));
      }
    }
    onProgress?.((i + 1) / start.chunks);
  }
  if (pick.poster) await api('PUT', `/api/posts/${postId}/video/poster`, undefined, { body: pick.poster, headers: { 'content-type': 'image/jpeg' } }).catch(() => undefined);
  const qs = new URLSearchParams();
  if (pick.dur) qs.set('dur', String(Math.round(pick.dur * 10) / 10));
  if (pick.w) qs.set('w', String(pick.w));
  if (pick.h) qs.set('h', String(pick.h));
  return api<{ video: { dur?: number; w?: number; h?: number; v: number } }>('POST', `/api/posts/${postId}/video/done?${qs}`);
}
