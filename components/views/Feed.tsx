'use client';

import { Copy, Globe2, Hand, MapPin, MessageCircle, Search, Send, Trophy, UserPlus, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildHeat } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Friend, Post } from '@/lib/types';
import { addDays, cx, fmtNum, startOfWeek, timeAgo, uid } from '@/lib/utils';
import { SceneArt } from '../Art';
import { Heatmap, type HeatCell } from '../charts';
import { Avatar, CardHead, Modal, Segmented, useToast } from '../ui';

export function FeedView() {
  const [tab, setTab] = useState<'feed' | 'mutuals'>('feed');
  useEffect(() => {
    const sync = () => setTab(window.location.hash === '#mutuals' ? 'mutuals' : 'feed');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Social Feed</h1>
          <p className="text-sm text-muted">Workouts from your mutuals and gym partners</p>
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
      {tab === 'feed' ? <FeedList /> : <MutualsPanel />}
    </div>
  );
}

function author(state: ReturnType<typeof useStore>['state'], id: string) {
  if (id === 'me') return { name: state.user?.name ?? 'You', hue: 90, me: true, handle: state.user?.handle ?? 'me' };
  const f = state.friends.find((x) => x.id === id);
  return { name: f?.name ?? 'Athlete', hue: f?.hue ?? 200, me: false, handle: f?.handle ?? '' };
}

function FeedList() {
  const { state, update } = useStore();
  const toast = useToast();
  const [detail, setDetail] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [profile, setProfile] = useState<Friend | null>(null);
  const posts = [...state.posts].sort((a, b) => b.at.localeCompare(a.at));
  const online = state.friends.filter((f) => f.status === 'mutual');
  const board = [...state.friends.filter((f) => f.status === 'mutual'), { id: 'me', name: state.user?.name ?? 'You', xp: state.xp, hue: 90 } as Friend].sort((a, b) => b.xp - a.xp).slice(0, 6);

  const clap = (p: Post) =>
    update((d) => {
      const x = d.posts.find((y) => y.id === p.id);
      if (!x) return;
      x.clapped = !x.clapped;
      x.claps += x.clapped ? 1 : -1;
    });
  const copyRoutine = (p: Post) => {
    if (!p.routine) return;
    update((d) => {
      d.routines.push({ ...p.routine!, id: uid('r'), source: `Copied from ${author(state, p.author).name}` });
    });
    toast(`${p.routine.name} copied to your routines`);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto grid w-full max-w-2xl content-start gap-4">
        <div className="card flex items-center gap-3 p-3">
          <Avatar name={state.user?.name ?? 'Me'} me size={36} />
          <input className="input border-transparent bg-transparent px-1" placeholder="How is your training going?" value={status} onChange={(e) => setStatus(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && document.getElementById('post-btn')?.click()} />
          <button
            id="post-btn"
            className="btn-primary px-3 py-2"
            disabled={!status.trim()}
            onClick={() => {
              update((d) =>
                d.posts.unshift({
                  id: uid('p'),
                  author: 'me',
                  at: new Date().toISOString(),
                  title: 'Status update',
                  caption: status.trim(),
                  kind: 'gym',
                  durationMin: 0,
                  volume: 0,
                  exercises: [],
                  claps: 0,
                  clapped: false,
                  comments: [],
                  privacy: 'mutuals',
                  location: '',
                  scene: 'gym',
                }),
              );
              setStatus('');
              toast('Posted to your mutuals');
            }}
            aria-label="Post"
          >
            <Send size={16} />
          </button>
        </div>
        {posts.map((p) => {
          const a = author(state, p.author);
          const isStatus = p.exercises.length === 0;
          return (
            <article key={p.id} className="card overflow-hidden">
              <header className="flex items-center gap-3 p-4 pb-3">
                <button onClick={() => !a.me && setProfile(state.friends.find((f) => f.id === p.author) ?? null)} aria-label={`Open ${a.name}`}>
                  <Avatar name={a.name} hue={a.hue} me={a.me} size={40} />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{a.name}</div>
                  <div className="flex items-center gap-1.5 truncate text-xs text-muted">
                    {timeAgo(p.at)}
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
              </header>
              <div className="px-4 pb-3">
                {!isStatus && <h3 className="font-semibold">{p.title}</h3>}
                <p className="text-sm text-zinc-300">{p.caption}</p>
              </div>
              {!isStatus && (
                <>
                  <button className="block w-full" onClick={() => setDetail(p.id)} aria-label="Open post">
                    <SceneArt scene={p.scene} seed={p.id} className="h-48 w-full md:h-60" />
                  </button>
                  <div className="tnum grid grid-cols-3 divide-x divide-line border-b border-line text-center">
                    <div className="py-3">
                      <div className="font-bold">{p.durationMin} min</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted">Duration</div>
                    </div>
                    <div className="py-3">
                      <div className="font-bold" style={{ color: p.kind === 'gym' ? '#A3E635' : '#38BDF8' }}>
                        {p.distanceKm ? `${p.distanceKm} km` : p.volume ? `${fmtNum(p.volume)} kg` : p.exercises[0]?.detail.split('·')[0]}
                      </div>
                      <div className="text-[10px] uppercase tracking-wide text-muted">{p.distanceKm ? 'Distance' : p.volume ? 'Volume' : 'Result'}</div>
                    </div>
                    <div className="py-3">
                      <div className="font-bold">{p.exercises.length}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted">Exercises</div>
                    </div>
                  </div>
                </>
              )}
              <footer className="flex items-center gap-1 p-2">
                <button onClick={() => clap(p)} className={cx('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors', p.clapped ? 'text-lime' : 'text-zinc-400 hover:bg-white/5')}>
                  <Hand size={17} className={p.clapped ? 'fill-lime/30' : ''} /> <span className="tnum">{p.claps}</span>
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
          );
        })}
      </div>

      <aside className="hidden content-start gap-5 xl:grid">
        <section className="card p-5">
          <CardHead title="Online Mutuals" sub={`${online.filter((o) => o.online).length} active`} />
          <div className="flex flex-wrap gap-3">
            {online.map((f) => (
              <button key={f.id} onClick={() => setProfile(f)} className="flex w-14 flex-col items-center gap-1 text-center">
                <Avatar name={f.name} hue={f.hue} size={44} online={f.online} />
                <span className="w-full truncate text-[11px] text-muted">{f.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="card p-5">
          <CardHead title="Weekly Leaderboard" sub="XP among mutuals" />
          <ol className="grid gap-2">
            {board.map((f, i) => (
              <li key={f.id} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', f.id === 'me' && 'bg-lime/10')}>
                <span className={cx('tnum w-5 text-center text-sm font-bold', i < 3 ? 'text-amber' : 'text-muted')}>{i + 1}</span>
                <Avatar name={f.name} hue={f.hue} size={30} me={f.id === 'me'} />
                <span className="min-w-0 flex-1 truncate text-sm">{f.id === 'me' ? 'You' : f.name}</span>
                <span className="tnum text-sm font-semibold">{fmtNum(f.xp)}</span>
              </li>
            ))}
          </ol>
        </section>
      </aside>

      <PostDetail postId={detail} onClose={() => setDetail(null)} onCopy={copyRoutine} />
      <FriendProfile friend={profile} onClose={() => setProfile(null)} />
    </div>
  );
}

function PostDetail({ postId, onClose, onCopy }: { postId: string | null; onClose: () => void; onCopy: (p: Post) => void }) {
  const { state, update } = useStore();
  const [text, setText] = useState('');
  const p = state.posts.find((x) => x.id === postId) ?? null;
  const a = p ? author(state, p.author) : null;
  const send = () => {
    if (!text.trim() || !p) return;
    update((d) => d.posts.find((x) => x.id === p.id)?.comments.push({ id: uid('c'), author: 'me', text: text.trim(), at: new Date().toISOString() }));
    setText('');
  };
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      title={a ? `${a.name}’s Post` : ''}
      subtitle={p?.title}
      size="md"
      footer={
        <div className="flex gap-2">
          <input className="input" placeholder="Add a comment…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
          <button className="btn-primary px-4" onClick={send} disabled={!text.trim()} aria-label="Send comment">
            <Send size={16} />
          </button>
        </div>
      }
    >
      {p && (
        <div className="p-5">
          <p className="text-sm text-zinc-300">{p.caption}</p>
          {p.exercises.length > 0 && (
            <>
              <div className="eyebrow mb-2 mt-4">Full exercise breakdown</div>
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
              const ca = author(state, c.author);
              return (
                <li key={c.id} className="flex gap-3">
                  <Avatar name={ca.name} hue={ca.hue} me={ca.me} size={32} />
                  <div className="min-w-0 flex-1 rounded-2xl bg-raised px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">{ca.me ? 'You' : ca.name}</span>
                      <span className="text-muted">{timeAgo(c.at)}</span>
                    </div>
                    <p className="text-sm text-zinc-300">{c.text}</p>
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

function MutualsPanel() {
  const { state, update } = useStore();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'mutual' | 'following' | 'follower' | 'partners'>('mutual');
  const [profile, setProfile] = useState<Friend | null>(null);
  const list = state.friends.filter((f) => (tab === 'partners' ? f.status === 'mutual' && f.online : f.status === tab) && (!q || f.name.toLowerCase().includes(q.toLowerCase()) || f.handle.includes(q.toLowerCase())));
  const invite = (f: Friend) => {
    update((d) => {
      d.notifications.unshift({ id: uid('n'), kind: 'invite', text: `You invited ${f.name} to work out together`, at: new Date().toISOString(), read: true, from: f.id });
      if (d.active) {
        d.active.together = true;
        d.active.partnerId = f.id;
      }
    });
    toast(state.active ? `${f.name} joined your live session` : `Workout invite sent to ${f.name}`, 'cyan');
  };
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
        <input className="input pl-9" placeholder="Search friends by name or @handle" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            ['mutual', 'Mutuals'],
            ['following', 'Following'],
            ['follower', 'Followers'],
            ['partners', 'Gym Partners'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} className={cx('chip', tab === id && 'chip-on')} onClick={() => setTab(id)}>
            {l} <span className="tnum opacity-60">{id === 'partners' ? state.friends.filter((f) => f.status === 'mutual' && f.online).length : state.friends.filter((f) => f.status === id).length}</span>
          </button>
        ))}
      </div>
      <ul className="grid gap-2">
        {list.length === 0 && <li className="py-10 text-center text-sm text-muted">No one here yet.</li>}
        {list.map((f) => (
          <li key={f.id} className="card flex items-center gap-3 p-3">
            <button onClick={() => setProfile(f)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Avatar name={f.name} hue={f.hue} size={44} online={f.online} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{f.name}</span>
                <span className="block truncate text-xs text-muted">
                  @{f.handle} · {f.gym}
                </span>
                <span className="tnum block text-xs text-lime">{f.streak} day streak</span>
              </span>
            </button>
            {f.status === 'follower' ? (
              <button
                className="btn-outline px-3 py-2 text-xs"
                onClick={() => {
                  update((d) => {
                    const x = d.friends.find((y) => y.id === f.id);
                    if (x) x.status = 'mutual';
                  });
                  toast(`You and ${f.name} are now mutuals`);
                }}
              >
                <UserPlus size={14} /> Follow back
              </button>
            ) : f.status === 'following' ? (
              <span className="rounded-full border border-line px-3 py-1.5 text-xs text-muted">Following</span>
            ) : (
              <button className="btn-primary px-3 py-2 text-xs" onClick={() => invite(f)}>
                Invite Workout
              </button>
            )}
          </li>
        ))}
      </ul>
      <FriendProfile friend={profile} onClose={() => setProfile(null)} />
    </div>
  );
}

function friendCells(f: Friend, now: Date): HeatCell[] {
  const start = addDays(startOfWeek(now), -11 * 7);
  return f.heat.map((v, i) => {
    const d = addDays(start, i);
    const cardio = (i * 7 + f.hue) % 3 === 0;
    return { key: `${f.id}-${i}`, label: d.toDateString(), gym: cardio ? 0 : v, cardio: cardio ? v : 0, future: d.getTime() > now.getTime() };
  });
}

function FriendProfile({ friend, onClose }: { friend: Friend | null; onClose: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const mine = useMemo(() => buildHeat(state.workouts, now, 12, state.customExercises), [state.workouts, now, state.customExercises]);
  const myWeekVol = state.workouts.filter((w) => new Date(w.date).getTime() >= startOfWeek(now).getTime() - 7 * 86400000 && new Date(w.date).getTime() < startOfWeek(now).getTime()).reduce((a, w) => a + w.volume, 0);
  const shared = friend ? state.posts.filter((p) => p.author === friend.id && p.routine).map((p) => p.routine!) : [];
  const sessions = friend ? friend.heat.filter((v) => v > 0).length : 0;
  return (
    <Modal open={!!friend} onClose={onClose} title={friend?.name} subtitle={friend ? `@${friend.handle} · Mutual friend` : undefined} size="lg">
      {friend && (
        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div className="grid content-start gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={friend.name} hue={friend.hue} size={64} online={friend.online} />
              <div className="tnum grid flex-1 grid-cols-3 text-center">
                <div>
                  <div className="text-xl font-bold">{sessions}</div>
                  <div className="text-[11px] text-muted">Workouts</div>
                </div>
                <div>
                  <div className="text-xl font-bold">{friend.streak}</div>
                  <div className="text-[11px] text-muted">Streak</div>
                </div>
                <div>
                  <div className="text-xl font-bold">{fmtNum(friend.xp)}</div>
                  <div className="text-[11px] text-muted">XP</div>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-raised p-3 text-sm text-muted">
              Trains at <span className="text-zinc-200">{friend.gym}</span> · {friend.online ? <span className="text-lime">{friend.activity}</span> : 'Offline'}
            </div>
            <div>
              <div className="eyebrow mb-2">Weekly volume comparison</div>
              {[
                { l: friend.name.split(' ')[0], v: friend.weeklyVolume, c: '#38BDF8' },
                { l: 'You', v: myWeekVol, c: '#A3E635' },
              ].map((x) => (
                <div key={x.l} className="mb-2">
                  <div className="tnum mb-1 flex justify-between text-sm">
                    <span>{x.l}</span>
                    <span className="font-semibold">{fmtNum(x.v)} kg</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800">
                    <div className="h-full rounded-full" style={{ width: `${(x.v / Math.max(friend.weeklyVolume, myWeekVol, 1)) * 100}%`, background: x.c }} />
                  </div>
                </div>
              ))}
            </div>
            {shared.length > 0 && (
              <div>
                <div className="eyebrow mb-2">Shared routines</div>
                {shared.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-2xl border border-line bg-raised p-3">
                    <div>
                      <div className="text-sm font-semibold">{r.name}</div>
                      <div className="text-xs text-muted">{r.items.length} exercises</div>
                    </div>
                    <button
                      className="btn-outline px-3 py-1.5 text-xs"
                      onClick={() => {
                        update((d) => d.routines.push({ ...r, id: uid('r'), source: `Copied from ${friend.name}` }));
                        toast(`${r.name} copied`);
                      }}
                    >
                      <Copy size={13} /> Copy
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="grid content-start gap-4">
            <div>
              <div className="eyebrow mb-2">{friend.name.split(' ')[0]}’s 3-month activity</div>
              <Heatmap cells={friendCells(friend, now)} compact />
            </div>
            <div>
              <div className="eyebrow mb-2">Your 3-month activity</div>
              <Heatmap cells={mine} compact />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
