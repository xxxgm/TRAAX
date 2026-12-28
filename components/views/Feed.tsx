'use client';

import { Camera, Copy, Film, Images, Globe2, Hand, Loader2, MapPin, MessageCircle, MoreHorizontal, Pencil, Search, Send, Swords, Trash2, Trophy, UserCheck, UserMinus, UserPlus, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { readVideo, uploadPostVideo, type VideoPick } from '@/lib/postVideo';
import { toFriend } from '@/lib/seed';
import { buildHeat } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Friend, Post, Routine } from '@/lib/types';
import { addDays, cx, fmtNum, isWorkoutPost, startOfWeek, timeAgo, uid } from '@/lib/utils';
import { DualCamera, DualPhoto, emojiOnly, type CameraMode, type DualShot } from '../DualCamera';
import { LiveMutuals } from '../LiveTracking';
import { WorkoutRecap } from '../WorkoutRecap';
import { EditPostModal } from '../EditPost';
import { ShotTracer } from '../ShotTracer';
import { PostVideo } from '../PostVideo';
import { PostCard } from '../LiftCard';
import { Monogram } from '../Logo';
import { Heatmap, type HeatCell } from '../charts';
import { Reveal, SplitText } from '../motion';
import { NameWithCheck } from '../Badges';
import { Avatar, avatarUrl, CardHead, Modal, Segmented, useConfirm, useToast } from '../ui';

export function FeedView() {
  const [tab, setTab] = useState<'feed' | 'mutuals'>('feed');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const sync = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (h.startsWith('people=')) {
        setTab('mutuals');
        setQuery(h.slice(7));
      } else setTab(h === 'mutuals' ? 'mutuals' : 'feed');
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="display-i text-[40px] md:text-[50px]">
            <SplitText text="Social Feed" />
          </h1>
        </div>
        <Segmented
          value={tab}
          onChange={(v) => {
            setTab(v);
            history.replaceState(null, '', v === 'mutuals' ? '#mutuals' : '#');
          }}
          options={[
            { value: 'feed', label: 'Feed' },
            { value: 'mutuals', label: 'Mutuals & Partners' },
          ]}
        />
      </div>
      {tab === 'feed' ? <FeedList onFind={() => setTab('mutuals')} /> : <MutualsPanel initialQuery={query} />}
    </div>
  );
}

export function usePerson() {
  const { state } = useStore();
  return useCallback(
    (id: string) => {
      if (id === 'me') return { name: state.user.name, hue: state.user.hue, me: true, src: avatarUrl(state.user.id, state.user.avatarV), dev: state.user.dev };
      const f = state.friends.find((x) => x.id === id);
      const p = state.people[id];
      return { name: f?.name ?? p?.name ?? 'TRAAX athlete', hue: f?.hue ?? p?.hue ?? 200, me: false, src: avatarUrl(id, f?.av || p?.av), dev: !!(f?.dev || p?.dev) };
    },
    [state.user, state.friends, state.people],
  );
}

function FeedList({ onFind }: { onFind: () => void }) {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const person = usePerson();
  const [detail, setDetail] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [posting, setPosting] = useState(false);
  const [camera, setCamera] = useState<CameraMode | null>(null);
  const [shot, setShot] = useState<DualShot | null>(null);
  const [clip, setClip] = useState<VideoPick | null>(null);
  const [clipProgress, setClipProgress] = useState<number | null>(null);
  const [tracing, setTracing] = useState(false);
  const clipRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<Friend | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [leaving, setLeaving] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const router = useRouter();
  const openProfile = async (id: string) => {
    if (id === 'me' || id === state.user.id) {
      router.push('/profile');
      return;
    }
    const f = state.friends.find((x) => x.id === id);
    if (f) {
      setProfile(f);
      return;
    }
    try {
      const r = await api<{ user: Parameters<typeof toFriend>[0] }>('GET', `/api/users/${id}`);
      setProfile(toFriend(r.user));
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };
  const removePost = async (p: Post) => {
    const yes = await confirm({ title: 'Delete this post?', body: 'It disappears from your feed and your mutuals’ feeds. This cannot be undone.', confirmLabel: 'Delete', cancelLabel: 'Cancel', danger: true });
    if (!yes) return;
    setLeaving(p.id);
    try {
      await Promise.all([api('DELETE', `/api/posts/${p.id}`), new Promise((r) => setTimeout(r, 320))]);
      update((d) => {
        d.posts = d.posts.filter((x) => x.id !== p.id);
      });
      toast('Post deleted');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setLeaving(null);
    }
  };
  const posts = [...state.posts].sort((a, b) => b.at.localeCompare(a.at));
  const mutuals = state.friends.filter((f) => f.status === 'mutual');
  const board = [...mutuals.map((f) => ({ id: f.id, name: f.name, hue: f.hue, xp: f.xp, me: false, src: avatarUrl(f.id, f.av), dev: f.dev })), { id: 'me', name: state.user.name, hue: state.user.hue, xp: state.xp, me: true, src: avatarUrl(state.user.id, state.user.avatarV), dev: state.user.dev }].sort((a, b) => b.xp - a.xp).slice(0, 6);

  useEffect(() => {
    void refreshSocial();
  }, [refreshSocial]);

  const clap = async (p: Post) => {
    update((d) => {
      const x = d.posts.find((y) => y.id === p.id);
      if (!x) return;
      x.clapped = !x.clapped;
      x.claps += x.clapped ? 1 : -1;
    });
    try {
      const r = await api<{ clapped: boolean; claps: number }>('POST', `/api/posts/${p.id}/clap`);
      update((d) => {
        const x = d.posts.find((y) => y.id === p.id);
        if (x) {
          x.clapped = r.clapped;
          x.claps = r.claps;
        }
      });
    } catch (e) {
      toast(errorText(e), 'red');
      void refreshSocial();
    }
  };
  const copyRoutine = (p: Post) => {
    if (!p.routine) return;
    update((d) => {
      d.routines.push({ ...structuredClone(p.routine!), id: uid('r'), source: `Copied from ${person(p.author).name}` });
    });
    toast(`${p.routine.name} copied to your routines`);
  };
  const postStatus = async () => {
    if ((!status.trim() && !shot && !clip) || posting) return;
    setPosting(true);
    try {
      const r = await api<{ id: string }>('POST', '/api/posts', { title: clip && !status.trim() ? 'Clip' : '', caption: status.trim(), kind: 'gym', durationMin: 0, volume: 0, exercises: [], privacy: 'mutuals', location: '', scene: 'gym', media: shot && !clip ? { a: shot.a, b: shot.b } : undefined });
      if (clip) await uploadPostVideo(r.id, clip, (p) => setClipProgress(Math.round(p * 100)));
      setStatus('');
      setShot(null);
      setClip(null);
      setClipProgress(null);
      await refreshSocial();
      toast('Posted to your mutuals');
    } catch (e) {
      toast(errorText(e), 'red');
      setClipProgress(null);
    } finally {
      setPosting(false);
    }
  };
  const pickClip = async (f: File | undefined) => {
    if (clipRef.current) clipRef.current.value = '';
    if (!f) return;
    try {
      setClip(await readVideo(f));
      setShot(null);
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto grid w-full max-w-2xl content-start gap-4">
        <LiveMutuals />
        <div className="card p-3">
          <div className="flex items-center gap-3">
            <Avatar name={state.user.name} me size={36} src={avatarUrl(state.user.id, state.user.avatarV)} />
            <input className="input min-w-0 flex-1 border-transparent bg-transparent px-0 placeholder:text-[15px]" placeholder={shot || clip ? 'Add a caption' : 'How is your training going?'} value={status} onChange={(e) => setStatus(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void postStatus()} maxLength={500} />
            <button className="btn-primary h-10 w-10 shrink-0 px-0 py-0" disabled={(!status.trim() && !shot && !clip) || posting} onClick={() => void postStatus()} aria-label="Post">
              {posting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button className="btn-ghost h-10 whitespace-nowrap gap-1.5 px-1.5 py-0 text-[13px] font-medium min-[390px]:gap-2 min-[390px]:text-sm" onClick={() => setCamera('single')} disabled={posting}>
              <Camera size={17} className="shrink-0 text-lime" /> Photo
            </button>
            <button className="btn-ghost h-10 whitespace-nowrap gap-1.5 px-1.5 py-0 text-[13px] font-medium min-[390px]:gap-2 min-[390px]:text-sm" onClick={() => setCamera('dual')} disabled={posting}>
              <Images size={17} className="shrink-0 text-lime" /> Dual Photo
            </button>
            <button className="btn-ghost h-10 whitespace-nowrap gap-1.5 px-1.5 py-0 text-[13px] font-medium min-[390px]:gap-2 min-[390px]:text-sm" onClick={() => clipRef.current?.click()} disabled={posting}>
              <Film size={17} className="shrink-0 text-lime" /> Video
            </button>
          </div>
          <input ref={clipRef} type="file" accept="video/*" className="hidden" onChange={(e) => void pickClip(e.target.files?.[0])} />
          {clip && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-raised p-2">
              <video src={clip.url} muted playsInline autoPlay loop className="h-20 w-16 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1 t2">{clipProgress !== null ? `Uploading video ${clipProgress}%` : `Video ready, ${Math.round(clip.dur)} s. Add a caption or post it as it is.`}
                {clipProgress === null && !/^traax-shot/.test(clip.file.name) && (
                  <button className="mt-1 block text-[13px] font-semibold text-lime" onClick={() => setTracing(true)} disabled={posting}>
                    Trace a golf ball
                  </button>
                )}
              </div>
              <button className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/5" onClick={() => setClip(null)} aria-label="Remove video" disabled={posting}>
                <X size={15} />
              </button>
            </div>
          )}
          {tracing && clip && (
            <ShotTracer
              file={clip.file}
              onClose={() => setTracing(false)}
              onUse={(v) => {
                setClip(v);
                setTracing(false);
              }}
            />
          )}
          {shot && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-raised p-2">
              <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot.a} alt="Main photo" className="h-full w-full object-cover" />
                {shot.b && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shot.b} alt="Selfie" className="absolute left-1 top-1 h-7 w-[22px] rounded-md border border-black object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1 t2">{shot.b ? 'Dual photo ready. Add a caption or post it as it is.' : 'Photo ready. Add a caption or post it as it is.'}</div>
              <button className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/5" onClick={() => setShot(null)} aria-label="Remove photo">
                <X size={15} />
              </button>
            </div>
          )}
        </div>
        <DualCamera
          open={camera !== null}
          mode={camera ?? 'single'}
          onClose={() => setCamera(null)}
          onDone={(s) => {
            setShot(s);
            setClip(null);
            setCamera(null);
          }}
        />
        {posts.length === 0 && (
          <Reveal className="card flex flex-col items-center px-6 py-14 text-center">
            <div className="relative mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-lime/10 text-lime">
              <span className="absolute inset-0 animate-ping2 rounded-2xl border border-lime/30" />
              <Users size={28} />
            </div>
            <div className="display text-3xl">Your feed is quiet</div>
            <p className="mt-2 max-w-sm text-sm text-muted">Finish a workout and share it, or follow people by username. Posts from mutuals land here.</p>
            <button className="btn-primary mt-5" onClick={onFind}>
              <UserPlus size={16} /> Find people
            </button>
          </Reveal>
        )}
        {posts.map((p, i) => {
          const a = person(p.author);
          const isStatus = !isWorkoutPost(p);
          return (
            <Reveal key={p.id} delay={Math.min(i, 4)}>
              <article className={cx('card overflow-hidden', leaving === p.id && 'pointer-events-none animate-post-out')}>
                <header className="flex items-center gap-3 p-4 pb-3">
                  <button onClick={() => void openProfile(p.author)} aria-label={`Open ${a.me ? 'your profile' : a.name}`} className="rounded-full transition-transform active:scale-90">
                    <Avatar name={a.name} hue={a.hue} me={a.me} size={40} src={a.src} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button onClick={() => void openProfile(p.author)} className="block max-w-full text-left">
                      <NameWithCheck name={a.me ? 'You' : a.name} dev={a.dev} className="max-w-full t1" />
                    </button>
                    <div className="flex items-center gap-1.5 truncate t2">
                      <span>{timeAgo(p.at)}</span>
                      {p.editedAt && <span className="text-dim">(edited)</span>}
                      {p.location && (
                        <>
                          · <MapPin size={11} /> {p.location}
                        </>
                      )}
                      · {p.privacy === 'public' ? <Globe2 size={11} /> : <Users size={11} />}
                    </div>
                  </div>
                  {p.pr && (
                    <span className="flex items-center gap-1 rounded-full bg-amber/15 px-2 py-1 text-[11px] font-semibold text-amber">
                      <Trophy size={12} /> PR
                    </span>
                  )}
                  {a.me && (
                    <div className="relative">
                      <button className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-zinc-200" aria-label="Post options" onClick={() => setMenuFor(menuFor === p.id ? null : p.id)}>
                        <MoreHorizontal size={17} />
                      </button>
                      {menuFor === p.id && (
                        <>
                          <button className="fixed inset-0 z-20 cursor-default" aria-label="Close post options" tabIndex={-1} onClick={() => setMenuFor(null)} />
                          <div className="absolute right-0 top-9 z-30 w-44 overflow-hidden rounded-2xl border border-white/10 bg-[#141b19] p-1 shadow-2xl animate-scale-in">
                            <button
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/[0.06]"
                              onClick={() => {
                                setMenuFor(null);
                                setEditing(p);
                              }}
                            >
                              <Pencil size={15} /> Edit post
                            </button>
                            <button
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-alert hover:bg-alert/10"
                              aria-label="Delete post"
                              onClick={() => {
                                setMenuFor(null);
                                void removePost(p);
                              }}
                            >
                              <Trash2 size={15} /> Delete post
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </header>
                <div className="px-4 pb-3">
                  {!isStatus && p.title && <h3 className={cx('text-white', emojiOnly(p.title) ? 'text-2xl leading-[30px]' : 'text-[17px] font-semibold leading-[22px]')}>{p.title}</h3>}
                  <p className="mt-0.5 t2" translate="no">{p.caption}</p>
                  {(p.category || (p.tags && p.tags.length > 0)) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                      {p.category && <span className="rounded-full bg-white/[0.07] px-2.5 py-1 font-semibold text-zinc-300">{p.category}</span>}
                      {p.tags && p.tags.length > 0 && (
                        <span className="text-muted">
                          with{' '}
                          <span className="text-zinc-200" translate="no">
                            {p.tags.map((t) => (t === state.user.id ? 'you' : person(t).name)).join(', ')}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {!isStatus && <PostCard post={p} onOpen={() => setDetail(p.id)} />}
                {isStatus && p.video && (
                  <div className="block w-full">
                    <PostVideo post={p} />
                  </div>
                )}
                {isStatus && !p.video && p.media?.includes('a') && (
                  <button className="block w-full text-left" onClick={() => setDetail(p.id)} aria-label="Open post">
                    <DualPhoto
                      srcA={`/api/posts/${p.id}/media/a?v=${p.mediaV ?? 0}`}
                      srcB={p.media.includes('b') ? `/api/posts/${p.id}/media/b?v=${p.mediaV ?? 0}` : null}
                      saveName={`TRAAX-${p.at.slice(0, 10)}-${p.id.slice(0, 6)}`}
                      run={null}
                    />
                  </button>
                )}
                {!isStatus && p.exercises.length > 0 && (
                  <button className="block w-full border-y border-white/[0.05] text-left" onClick={() => setDetail(p.id)} aria-label="Open workout recap">
                    <WorkoutRecap data={p} maxRows={3} stats={false} />
                  </button>
                )}
                {isStatus && (p.media?.includes('a') || p.video) && (
                  <div className="flex items-center justify-between border-b border-white/[0.05] px-4 py-2">
                    <span className="flex items-center gap-1.5 text-[12px] text-muted">
                      <Monogram size={11} /> {p.media?.includes('a') || p.video ? 'Shot on TRAAX' : 'Tracked on TRAAX'}
                    </span>
                  </div>
                )}
                <footer className="flex items-center gap-1 p-2">
                  <button onClick={() => void clap(p)} className={cx('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors', p.clapped ? 'text-lime' : 'text-zinc-400 hover:bg-white/5')}>
                    <Hand size={17} className={cx('transition-transform duration-300', p.clapped && 'scale-110 fill-lime/30')} /> <span className="tnum">{p.claps}</span>
                  </button>
                  <button onClick={() => setDetail(p.id)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-400 hover:bg-white/5">
                    <MessageCircle size={17} /> <span className="tnum">{p.comments.length}</span>
                  </button>
                  {p.routine && p.author !== 'me' && (
                    <button onClick={() => copyRoutine(p)} className="btn-outline ml-auto px-3 py-1.5 text-xs">
                      <Copy size={14} /> Copy Routine
                    </button>
                  )}
                </footer>
              </article>
            </Reveal>
          );
        })}
      </div>

      <aside className="hidden content-start gap-5 xl:grid">
        <section className="card p-5">
          <CardHead title="Mutuals" sub={mutuals.length ? `${mutuals.filter((o) => o.online).length} online` : 'None yet'} />
          {mutuals.length === 0 ? (
            <button onClick={onFind} className="w-full rounded-2xl border border-dashed border-line p-4 text-left text-sm text-muted hover:border-lime/50 hover:text-zinc-200">
              Follow someone and ask them to follow back. Mutuals see each other’s workouts.
            </button>
          ) : (
            <div className="flex flex-wrap gap-3">
              {mutuals.map((f) => (
                <button key={f.id} onClick={() => setProfile(f)} className="flex w-14 flex-col items-center gap-1 text-center">
                  <Avatar name={f.name} hue={f.hue} size={44} online={f.online} src={avatarUrl(f.id, f.av)} />
                  <span className="w-full truncate text-[12px] text-muted">{f.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="card p-5">
          <CardHead title="Weekly Leaderboard" sub="XP among mutuals" />
          <ol className="grid gap-2">
            {board.map((f, i) => (
              <li key={f.id} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', f.me && 'bg-lime/10')}>
                <span className={cx('num w-5 text-center text-lg', i < 3 ? 'text-amber' : 'text-muted')}>{i + 1}</span>
                <Avatar name={f.name} hue={f.hue} size={30} me={f.me} src={f.src} />
                <NameWithCheck name={f.me ? 'You' : f.name} dev={f.dev} size={13} className="min-w-0 flex-1 text-sm" />
                <span className="num text-lg">{fmtNum(f.xp)}</span>
              </li>
            ))}
          </ol>
        </section>
      </aside>

      <PostDetail postId={detail} onClose={() => setDetail(null)} onCopy={copyRoutine} />
      <FriendProfile friend={profile} onClose={() => setProfile(null)} />
      <EditPostModal post={editing} onClose={() => setEditing(null)} />
      {confirmDialog}
    </div>
  );
}

function PostDetail({ postId, onClose, onCopy }: { postId: string | null; onClose: () => void; onCopy: (p: Post) => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const person = usePerson();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const p = state.posts.find((x) => x.id === postId) ?? null;
  const a = p ? person(p.author) : null;
  const send = async () => {
    if (!text.trim() || !p || busy) return;
    setBusy(true);
    try {
      const c = await api<{ id: string; text: string; at: string }>('POST', `/api/posts/${p.id}/comments`, { text: text.trim() });
      update((d) => d.posts.find((x) => x.id === p.id)?.comments.push({ id: c.id, author: 'me', text: c.text, at: c.at }));
      setText('');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      title={a ? (a.me ? 'Your post' : `${a.name}’s post`) : ''}
      subtitle={p?.title || undefined}
      size="md"
      footer={
        <div className="flex gap-2">
          <input className="input" placeholder="Add a comment" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void send()} maxLength={500} />
          <button className="btn-primary px-4" onClick={() => void send()} disabled={!text.trim() || busy} aria-label="Send comment">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      }
    >
      {p && (
        <div className="p-5">
          <p className="mt-0.5 t2" translate="no">{p.caption}</p>
          {p.exercises.length > 0 && (
            <>
              <div className="eyebrow mb-2 mt-4">Full Exercise Breakdown</div>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-raised">
                {p.exercises.map((e, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="font-medium">{e.name}</span>
                    <span className="tnum text-muted">{e.detail}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.routine && p.author !== 'me' && (
            <button className="btn-outline mt-3 w-full" onClick={() => onCopy(p)}>
              <Copy size={15} /> Copy Routine · {p.routine.name}
            </button>
          )}
          <div className="eyebrow mb-2 mt-5">Comments ({p.comments.length})</div>
          <ul className="grid gap-3">
            {p.comments.length === 0 && <li className="text-sm text-muted">Be the first to comment.</li>}
            {p.comments.map((c) => {
              const ca = person(c.author);
              return (
                <li key={c.id} className="flex gap-3 animate-fade-up">
                  <Avatar name={ca.name} hue={ca.hue} me={ca.me} size={32} src={ca.src} />
                  <div className="min-w-0 flex-1 rounded-2xl bg-raised px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <NameWithCheck name={ca.me ? 'You' : ca.name} dev={ca.dev} size={13} className="font-semibold" />
                      <span className="text-muted">{timeAgo(c.at)}</span>
                    </div>
                    <p className="text-sm text-zinc-300" translate="no">{c.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function MutualsPanel({ initialQuery }: { initialQuery: string }) {
  const { state, refreshSocial } = useStore();
  const toast = useToast();
  const [q, setQ] = useState(initialQuery);
  const [tab, setTab] = useState<'mutual' | 'following' | 'follower' | 'partners'>('mutual');
  const [profile, setProfile] = useState<Friend | null>(null);
  const [results, setResults] = useState<Friend[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => setQ(initialQuery), [initialQuery]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const r = await api<{ users: Parameters<typeof toFriend>[0][] }>('GET', `/api/users/search?q=${encodeURIComponent(term)}`);
        setResults(r.users.map(toFriend));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const follow = async (f: Friend, on: boolean) => {
    if (!on) {
      const yes = await confirm({
        title: `Unfollow ${f.name}?`,
        body: f.status === 'mutual' ? 'You will stop being mutuals, so their workouts leave your feed and chats and duels pause.' : 'Their workouts will no longer show up in your feed.',
        confirmLabel: 'Unfollow',
        cancelLabel: 'Cancel',
        danger: true,
      });
      if (!yes) return;
      if (q.trim().length < 2) {
        setGone(f.id);
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    setBusy(f.id);
    try {
      const r = await api<{ mutual?: boolean }>(on ? 'POST' : 'DELETE', `/api/follow/${f.id}`);
      await refreshSocial();
      setResults((rs) => rs.map((x) => (x.id === f.id ? { ...x, status: on ? (r.mutual ? 'mutual' : 'following') : x.status === 'mutual' ? 'follower' : 'none' } : x)));
      toast(on ? (r.mutual ? `You and ${f.name} are now mutuals` : `Following ${f.name}`) : `Unfollowed ${f.name}`);
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
      setGone(null);
    }
  };
  const invite = async (f: Friend) => {
    setBusy(f.id);
    try {
      await api('POST', `/api/invite/${f.id}`);
      toast(`Workout invite sent to ${f.name}`, 'cyan');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
    }
  };

  const list = q.trim().length >= 2 ? results : state.friends.filter((f) => (tab === 'partners' ? f.status === 'mutual' && f.online : f.status === tab));
  const counts = {
    mutual: state.friends.filter((f) => f.status === 'mutual').length,
    following: state.friends.filter((f) => f.status === 'following').length,
    follower: state.friends.filter((f) => f.status === 'follower').length,
    partners: state.friends.filter((f) => f.status === 'mutual' && f.online).length,
  };

  const action = (f: Friend) => {
    const loading = busy === f.id;
    if (f.status === 'mutual')
      return (
        <div className="flex w-full gap-2 sm:w-auto">
          <button className="btn-primary h-10 flex-1 whitespace-nowrap px-4 py-0" disabled={loading} onClick={() => void invite(f)}>
            Invite Workout
          </button>
          <Link href={`/chat#${f.id}`} className="btn-ghost h-10 w-12 shrink-0 px-0 py-0" aria-label={`Message ${f.name}`} title="Message">
            <MessageCircle size={17} />
          </Link>
          <button className="btn-ghost h-10 w-12 shrink-0 px-0 py-0" disabled={loading} onClick={() => void follow(f, false)} aria-label={`Unfollow ${f.name}`} title="Unfollow">
            <UserMinus size={17} />
          </button>
        </div>
      );
    if (f.status === 'following')
      return (
        <button className="btn-ghost px-3 py-2 text-xs" disabled={loading} onClick={() => void follow(f, false)}>
          <UserCheck size={14} /> Following
        </button>
      );
    return (
      <button className="btn-outline px-3 py-2 text-xs" disabled={loading} onClick={() => void follow(f, true)}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} {f.status === 'follower' ? 'Follow back' : 'Follow'}
      </button>
    );
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
        <input className="input pl-9" placeholder="Search name or @username" value={q} onChange={(e) => setQ(e.target.value)} />
        {searching && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" />}
      </div>
      {q.trim().length < 2 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['mutual', 'Mutuals'],
              ['following', 'Following'],
              ['follower', 'Followers'],
              ['partners', 'Online now'],
            ] as const
          ).map(([id, l]) => (
            <button key={id} className={cx('chip', tab === id && 'chip-on')} onClick={() => setTab(id)}>
              {l} <span className="tnum opacity-60">{counts[id]}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="grid gap-2">
        {list.length === 0 && (
          <li className="card flex flex-col items-center px-6 py-12 text-center">
            <UserPlus className="mb-3 text-zinc-700" size={30} />
            <p className="max-w-sm text-sm text-muted">
              {q.trim().length >= 2
                ? searching
                  ? 'Searching'
                  : `No one found for “${q.trim()}”`
                : tab === 'mutual'
                  ? 'No mutuals yet. Search a friend’s username above, follow them and ask them to follow you back.'
                  : 'Nobody here yet.'}
            </p>
          </li>
        )}
        {list.map((f, i) => (
          <li key={f.id} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} className={cx('card flex items-center gap-3 p-3', f.status === 'mutual' && 'flex-wrap sm:flex-nowrap', gone === f.id ? 'pointer-events-none animate-post-out' : 'animate-fade-up')}>
            <button onClick={() => setProfile(f)} className={cx('flex min-w-0 flex-1 items-center gap-3 text-left transition-transform active:scale-[.98]', f.status === 'mutual' && 'basis-full sm:basis-0')} aria-label={`Open ${f.name}`}>
              <Avatar name={f.name} hue={f.hue} size={44} online={f.status === 'mutual' ? f.online : undefined} src={avatarUrl(f.id, f.av)} />
              <span className="min-w-0 flex-1">
                <NameWithCheck name={f.name} dev={f.dev} className="flex t1" />
                <span className="block truncate t2">
                  @{f.handle}
                  {f.gym ? ` · ${f.gym}` : ''}
                </span>
                {f.status === 'mutual' && <span className={cx('tnum block truncate t2', f.online && 'text-lime')}>{f.activity}</span>}
              </span>
            </button>
            {action(f)}
          </li>
        ))}
      </ul>
      <FriendProfile friend={profile} onClose={() => setProfile(null)} />
      {confirmDialog}
    </div>
  );
}

function friendCells(f: Friend, now: Date): HeatCell[] {
  const start = addDays(startOfWeek(now), -11 * 7);
  return f.heat.map((v, i) => {
    const d = addDays(start, i);
    return { key: `${f.id}-${i}`, label: d.toDateString(), gym: v, cardio: 0, future: d.getTime() > now.getTime() };
  });
}

function FriendProfile({ friend, onClose }: { friend: Friend | null; onClose: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const mine = useMemo(() => buildHeat(state.workouts, now, 12, state.customExercises), [state.workouts, now, state.customExercises]);
  const myWeekVol = state.workouts.filter((w) => new Date(w.date).getTime() >= now.getTime() - 7 * 86400000).reduce((a, w) => a + w.volume, 0);

  useEffect(() => {
    setRoutines([]);
    if (!friend) return;
    let alive = true;
    api<{ routines: Routine[] }>('GET', `/api/users/${friend.id}`)
      .then((r) => alive && setRoutines(r.routines))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [friend]);

  return (
    <Modal open={!!friend} onClose={onClose} title={friend ? <NameWithCheck name={friend.name} dev={friend.dev} size={20} /> : undefined} subtitle={friend ? `@${friend.handle} · ${friend.status === 'mutual' ? 'Mutual' : 'Following'}` : undefined} size="lg">
      {friend && (
        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div className="grid content-start gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={friend.name} hue={friend.hue} size={64} online={friend.online} src={avatarUrl(friend.id, friend.av)} />
              <div className="grid flex-1 grid-cols-3 text-center">
                {[
                  [friend.workouts, 'Workouts'],
                  [friend.streak, 'Week Streak'],
                  [fmtNum(friend.xp), 'XP'],
                ].map(([v, l]) => (
                  <div key={l}>
                    <div className="num text-[20px] leading-[26px]">{v}</div>
                    <div className="text-[12px] text-muted">{l}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-raised p-3 text-sm text-muted">
              {friend.gym ? (
                <>
                  Trains at <span className="text-zinc-200">{friend.gym}</span> ·{' '}
                </>
              ) : null}
              <span className={friend.online ? 'text-lime' : ''}>{friend.activity}</span>
            </div>
            {friend.status === 'mutual' && (
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/chat#${friend.id}`} onClick={onClose} className="btn-primary h-11">
                  <MessageCircle size={16} /> Message
                </Link>
                <Link href={`/chat#${friend.id}:duel`} onClick={onClose} className="btn-ghost h-11 border-amber/30 text-amber">
                  <Swords size={16} /> Duel
                </Link>
              </div>
            )}
            <div>
              <div className="eyebrow mb-2">Volume in the Last 7 Days</div>
              {[
                { l: friend.name.split(' ')[0], v: friend.weeklyVolume, c: '#5ED6B4' },
                { l: 'You', v: myWeekVol, c: '#A3E635' },
              ].map((x) => (
                <div key={x.l} className="mb-2">
                  <div className="tnum mb-1 flex justify-between text-sm">
                    <span>{x.l}</span>
                    <span className="font-semibold">{fmtNum(x.v)} kg</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800">
                    <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(x.v / Math.max(friend.weeklyVolume, myWeekVol, 1)) * 100}%`, background: x.c }} />
                  </div>
                </div>
              ))}
            </div>
            {routines.length > 0 && (
              <div>
                <div className="eyebrow mb-2">Shared Routines</div>
                <div className="grid gap-2">
                  {routines.map((r, i) => (
                    <div key={`${r.id}-${i}`} className="flex items-center justify-between rounded-2xl border border-line bg-raised p-3">
                      <div>
                        <div className="t1">{r.name}</div>
                        <div className="t2">{r.items.length} {r.items.length === 1 ? 'exercise' : 'exercises'}</div>
                      </div>
                      <button
                        className="btn-outline px-3 py-1.5 text-xs"
                        onClick={() => {
                          update((d) => d.routines.push({ ...structuredClone(r), id: uid('r'), source: `Copied from ${friend.name}` }));
                          toast(`${r.name} copied`);
                        }}
                      >
                        <Copy size={13} /> Copy
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="grid content-start gap-4">
            <div>
              <div className="eyebrow mb-2">{friend.name.split(' ')[0]}’s 3-Month Activity</div>
              <Heatmap cells={friendCells(friend, now)} compact />
            </div>
            <div>
              <div className="eyebrow mb-2">Your 3-Month Activity</div>
              <Heatmap cells={mine} compact />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
