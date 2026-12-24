'use client';

import { Camera, Film, Loader2, Lock, MapPin, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { readVideo, uploadPostVideo, type VideoPick } from '@/lib/postVideo';
import { useStore } from '@/lib/store';
import type { Post } from '@/lib/types';
import { cx, isWorkoutPost } from '@/lib/utils';
import { DualCamera, type DualShot } from './DualCamera';
import { Modal, Toggle, useToast } from './ui';

const CATEGORIES = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Full Body', 'Cardio', 'Sports', 'Mobility'];

type MediaChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'photo'; shot: DualShot } | { kind: 'video'; pick: VideoPick };

/**
 * Edit a post you made. Caption, title, place, category, who sees it and the photo or video
 * can change. The workout numbers stay as they were logged.
 */
export function EditPostModal({ post, onClose }: { post: Post | null; onClose: () => void }) {
  return (
    <Modal open={!!post} onClose={onClose} title="Edit Post" size="md">
      {post && <EditBody key={post.id} post={post} onClose={onClose} />}
    </Modal>
  );
}

function EditBody({ post, onClose }: { post: Post; onClose: () => void }) {
  const { refreshSocial } = useStore();
  const toast = useToast();
  const [caption, setCaption] = useState(post.caption);
  const [title, setTitle] = useState(post.title);
  const [location, setLocation] = useState(post.location);
  const [category, setCategory] = useState(post.category ?? '');
  const [global, setGlobal] = useState(post.privacy === 'public');
  const [mediaMutuals, setMediaMutuals] = useState(post.mediaPrivacy === 'mutuals');
  const [media, setMedia] = useState<MediaChange>({ kind: 'keep' });
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isWorkout = isWorkoutPost(post);
  const hadMedia = !!post.media?.includes('a') || !!post.video;

  const preview =
    media.kind === 'photo' ? media.shot.a : media.kind === 'video' ? media.pick.posterUrl : media.kind === 'remove' ? null : post.video ? `/api/posts/${post.id}/video/poster?v=${post.video.v}` : post.media?.includes('a') ? `/api/posts/${post.id}/media/a?v=${post.mediaV ?? 0}` : null;

  const save = async () => {
    if (busy) return;
    setBusy('save');
    try {
      const body: Record<string, unknown> = { caption, title, location, category: category || null, privacy: global ? 'public' : 'mutuals', mediaPrivacy: global && mediaMutuals ? 'mutuals' : null };
      if (media.kind === 'photo') body.media = { a: media.shot.a, b: media.shot.b };
      if (media.kind === 'remove' && post.media?.includes('a')) body.media = null;
      await api('PATCH', `/api/posts/${post.id}`, body);
      if (media.kind === 'remove' && post.video) await api('DELETE', `/api/posts/${post.id}/video`);
      if (media.kind === 'video') {
        setBusy('upload:0');
        await uploadPostVideo(post.id, media.pick, (p) => setBusy(`upload:${Math.round(p * 100)}`));
      }
      await refreshSocial();
      toast('Post updated', 'lime');
      onClose();
    } catch (e) {
      toast(errorText(e), 'red');
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4 p-5">
      <div className="flex gap-3">
        <div className="relative aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-raised">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center p-2 text-center text-[11px] text-muted">No photo or video</div>
          )}
          {(media.kind === 'video' || (media.kind === 'keep' && post.video)) && <Film size={14} className="absolute right-2 top-2 text-white drop-shadow" />}
        </div>
        <div className="grid flex-1 content-start gap-2">
          <button className="btn-ghost h-10 justify-start text-sm" onClick={() => setCamera(true)}>
            <Camera size={15} /> {hadMedia || media.kind === 'photo' ? 'New Dual Photo' : 'Add Dual Photo'}
          </button>
          <button className="btn-ghost h-10 justify-start text-sm" onClick={() => fileRef.current?.click()} disabled={busy === 'video'}>
            {busy === 'video' ? <Loader2 size={15} className="animate-spin" /> : <Film size={15} />} {post.video || media.kind === 'video' ? 'New Video' : 'Add Video'}
          </button>
          {(hadMedia || media.kind === 'photo' || media.kind === 'video') && media.kind !== 'remove' && (
            <button className="btn-ghost h-10 justify-start text-sm text-alert" onClick={() => setMedia({ kind: 'remove' })}>
              <Trash2 size={15} /> Remove
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setBusy('video');
              try {
                setMedia({ kind: 'video', pick: await readVideo(f) });
              } catch (err) {
                toast(errorText(err), 'red');
              } finally {
                setBusy(null);
              }
            }}
          />
        </div>
      </div>

      {isWorkout && (
        <div>
          <label className="label" htmlFor="ep-title">
            Title
          </label>
          <input id="ep-title" className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </div>
      )}
      <div>
        <label className="label" htmlFor="ep-cap">
          Caption
        </label>
        <textarea id="ep-cap" className="input min-h-[90px] resize-none" value={caption} maxLength={500} onChange={(e) => setCaption(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="ep-loc">
            Place
          </label>
          <div className="relative">
            <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-lime" />
            <input id="ep-loc" className="input pl-9" value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ep-cat">
            Category
          </label>
          <select id="ep-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">None</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-raised/50">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Post to global feed</span>
            <span className="block text-xs text-muted">{global ? 'Everyone who follows you can see it' : 'Only your mutuals see it'}</span>
          </span>
          <Toggle checked={global} onChange={setGlobal} label="Post to global feed" />
        </div>
        <div className={cx('flex items-center gap-3 px-4 py-3', !global && 'opacity-50')}>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Photo and video for mutuals only</span>
            <span className="block text-xs text-muted">Others still see the workout</span>
          </span>
          <Toggle checked={mediaMutuals} onChange={setMediaMutuals} label="Photo and video for mutuals only" disabled={!global} />
        </div>
      </div>
      {isWorkout && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <Lock size={13} /> Workout results stay as they were logged and cannot be edited.
        </p>
      )}
      <button className="btn-primary h-12" onClick={() => void save()} disabled={!!busy}>
        {busy?.startsWith('upload') ? `Uploading video ${busy.split(':')[1]}%` : busy === 'save' ? 'Saving' : 'Save Changes'}
      </button>
      <DualCamera
        open={camera}
        onClose={() => setCamera(false)}
        onDone={(s) => {
          setMedia({ kind: 'photo', shot: s });
          setCamera(false);
        }}
      />
    </div>
  );
}
