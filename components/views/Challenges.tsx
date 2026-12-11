'use client';

import { Award, CalendarClock, Crown, Dumbbell, Flame, Footprints, Medal, MessageSquare, Mountain, Send, Star, Sunrise, Target, Trophy, Users, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { findExercise } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { Club } from '@/lib/types';
import { cx, fmtNum, MONTHS_LONG, timeAgo, uid, weeklyStreaks } from '@/lib/utils';
import { Avatar, CardHead, Modal, Progress, Toggle, useToast } from '../ui';

export function ChallengesView() {
  const { state, update } = useStore();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const [chat, setChat] = useState<Club | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);

  useEffect(() => {
    if (window.location.hash === '#clubs') {
      const el = document.getElementById('clubs');
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    }
  }, []);

  const monthWs = state.workouts.filter((w) => {
    const d = new Date(w.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const target = 12;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate();
  const monthVol = monthWs.reduce((a, w) => a + w.volume, 0);
  const monthKm = monthWs.reduce((a, w) => a + w.entries.reduce((b, e) => b + (e.cardio?.distanceKm ?? 0), 0), 0);
  const monthKcal = monthWs.reduce((a, w) => a + w.calories, 0);
  const exCount = new Map<string, number>();
  monthWs.forEach((w) => w.entries.forEach((e) => exCount.set(e.exerciseId, (exCount.get(e.exerciseId) ?? 0) + 1)));
  const topEx = [...exCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const monthPrs = monthWs.flatMap((w) => w.prs);
  const level = Math.floor(state.xp / 1000) + 1;
  const xpIn = state.xp % 1000;

  const board = [...state.friends.filter((f) => f.status === 'mutual').map((f) => ({ id: f.id, name: f.name, hue: f.hue, xp: f.xp, me: false })), { id: 'me', name: state.user?.name ?? 'You', hue: 90, xp: state.xp, me: true }].sort((a, b) => b.xp - a.xp);
  const myRank = board.findIndex((b) => b.me) + 1;

  const totalKm = state.workouts.reduce((a, w) => a + w.entries.reduce((b, e) => b + (e.cardio?.distanceKm ?? 0), 0), 0);
  const padel = state.workouts.filter((w) => w.entries.some((e) => e.exerciseId === 'padel')).length;
  const early = state.workouts.some((w) => new Date(w.date).getHours() < 7);
  const bigSession = Math.max(0, ...state.workouts.map((w) => w.volume));
  const prCount = state.workouts.reduce((a, w) => a + w.prs.length, 0);
  const streak = weeklyStreaks(state.workouts, now).longest;
  const badges = [
    { id: 'first', name: 'First Rep', desc: 'Log your first workout', icon: Star, got: state.workouts.length >= 1, color: '#A3E635' },
    { id: 'fifty', name: 'Half Century', desc: '50 workouts logged', icon: Dumbbell, got: state.workouts.length >= 50, color: '#A3E635', prog: state.workouts.length / 50 },
    { id: 'km', name: '100 km Club', desc: 'Run or ride 100 km total', icon: Footprints, got: totalKm >= 100, color: '#38BDF8', prog: totalKm / 100 },
    { id: 'padel', name: 'Padel Regular', desc: '5 padel matches', icon: Target, got: padel >= 5, color: '#38BDF8', prog: padel / 5 },
    { id: 'early', name: 'Early Bird', desc: 'Train before 7 AM', icon: Sunrise, got: early, color: '#F59E0B' },
    { id: 'ton', name: '10-Ton Session', desc: '10,000 kg in one session', icon: Mountain, got: bigSession >= 10000, color: '#F59E0B', prog: bigSession / 10000 },
    { id: 'pr', name: 'PR Hunter', desc: 'Set 10 personal records', icon: Trophy, got: prCount >= 10, color: '#EF4444', prog: prCount / 10 },
    { id: 'streak', name: 'Iron Habit', desc: '8-week streak', icon: Flame, got: streak >= 8, color: '#EF4444', prog: streak / 8 },
    { id: 'community', name: 'Community Contributor', desc: 'Share 3 workouts', icon: Users, got: state.posts.filter((p) => p.author === 'me').length >= 3, color: '#A3E635', prog: state.posts.filter((p) => p.author === 'me').length / 3 },
  ];
  const ev = state.events.find((e) => e.id === eventId) ?? null;

  return (
    <div className="grid gap-5 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Challenges & Community</h1>
        <p className="text-sm text-muted">Monthly challenges, leaderboard, badges, clubs and squads</p>
      </div>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="relative overflow-hidden rounded-3xl border border-lime/30 bg-gradient-to-br from-lime/[0.14] via-surface to-surface p-6">
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-lime/15 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="eyebrow text-lime">Monthly Community Challenge</span>
              <div className="flex items-center gap-2 text-xs text-muted">
                Joined <Toggle checked={state.challengeJoined} onChange={(v) => update((d) => (d.challengeJoined = v))} label="Join challenge" />
              </div>
            </div>
            <h2 className="mt-2 text-2xl font-bold">
              {MONTHS_LONG[now.getMonth()]} Grind · {target} sessions
            </h2>
            <p className="text-sm text-muted">Any mix of gym, cardio and sports counts. {daysLeft} days left.</p>
            <div className="tnum mt-5 flex items-end justify-between">
              <span className="text-4xl font-black">
                {Math.min(monthWs.length, target)}
                <span className="text-lg text-muted">/{target}</span>
              </span>
              <span className="text-sm font-semibold text-lime">{Math.min(100, Math.round((monthWs.length / target) * 100))}%</span>
            </div>
            <Progress className="mt-2" value={(monthWs.length / target) * 100} height={10} />
            <div className="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-obsidian/50 p-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-lime text-lg font-black text-obsidian">L{level}</span>
              <div className="flex-1">
                <div className="tnum flex justify-between text-sm">
                  <span className="font-semibold">Live XP</span>
                  <span className="text-muted">
                    {fmtNum(xpIn)} / 1,000 XP
                  </span>
                </div>
                <Progress className="mt-1.5" value={xpIn / 10} color="#38BDF8" />
              </div>
            </div>
            <div className="mt-5">
              <div className="eyebrow mb-2">Your month, day by day</div>
              <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1;
                  const has = monthWs.some((w) => new Date(w.date).getDate() === day);
                  const future = day > now.getDate();
                  return (
                    <span
                      key={day}
                      title={`${day} ${MONTHS_LONG[now.getMonth()]}`}
                      className={cx('tnum grid aspect-square place-items-center rounded-md text-[10px] font-semibold', has ? 'bg-lime text-obsidian' : future ? 'border border-dashed border-zinc-700 text-dim' : 'bg-raised text-zinc-500')}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              {[
                { l: 'Reward', v: '+500 XP', c: 'text-lime' },
                { l: 'Badge', v: 'Grinder', c: 'text-amber' },
                { l: 'Needed / week', v: daysLeft > 0 ? Math.max(0, Math.ceil(((target - monthWs.length) / daysLeft) * 7)) : 0, c: 'text-cyan' },
              ].map((x) => (
                <div key={x.l} className="rounded-xl border border-line bg-obsidian/40 py-2.5">
                  <div className={cx('tnum font-bold', x.c)}>{x.v}</div>
                  <div className="text-[11px] text-muted">{x.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card p-5">
          <CardHead title="Weekly Leaderboard" sub={`You’re #${myRank} among ${board.length} mutuals`} action={<Crown size={18} className="text-amber" />} />
          <div className="mb-4 grid grid-cols-3 items-end gap-2 text-center">
            {[board[1], board[0], board[2]].map((b, i) =>
              b ? (
                <div key={b.id} className="flex flex-col items-center">
                  <Avatar name={b.name} hue={b.hue} me={b.me} size={i === 1 ? 56 : 44} />
                  <div className="mt-1 w-full truncate text-xs font-semibold">{b.me ? 'You' : b.name}</div>
                  <div className={cx('tnum mt-1 w-full rounded-t-xl pt-2 font-black', i === 1 ? 'h-20 bg-amber/20 text-amber' : i === 0 ? 'h-14 bg-zinc-500/20 text-zinc-300' : 'h-10 bg-orange-800/30 text-orange-300')}>
                    {i === 1 ? 1 : i === 0 ? 2 : 3}
                  </div>
                </div>
              ) : null,
            )}
          </div>
          <ol className="grid gap-1.5">
            {board.slice(3).map((b, i) => (
              <li key={b.id} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', b.me && 'bg-lime/10')}>
                <span className="tnum w-5 text-center text-sm text-muted">{i + 4}</span>
                <Avatar name={b.name} hue={b.hue} me={b.me} size={28} />
                <span className="min-w-0 flex-1 truncate text-sm">{b.me ? 'You' : b.name}</span>
                <span className="tnum text-sm font-semibold">{fmtNum(b.xp)} XP</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="card p-5">
          <CardHead title="Achievement Badges" sub={`${badges.filter((b) => b.got).length} of ${badges.length} unlocked`} action={<Award size={18} className="text-lime" />} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {badges.map((b) => (
              <div key={b.id} className={cx('rounded-2xl border p-3 text-center', b.got ? 'border-line bg-raised' : 'border-dashed border-line opacity-70')}>
                <span
                  className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
                  style={{ background: b.got ? `${b.color}22` : '#1f1f23', color: b.got ? b.color : '#52525b', clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)' }}
                >
                  <b.icon size={24} />
                </span>
                <div className="mt-2 text-sm font-semibold">{b.name}</div>
                <div className="text-[11px] text-muted">{b.desc}</div>
                {!b.got && b.prog !== undefined && <Progress className="mt-2" value={b.prog * 100} color={b.color} height={4} />}
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <CardHead title={`${MONTHS_LONG[now.getMonth()]} Recap`} sub="Your monthly summary card" action={<Medal size={18} className="text-amber" />} />
          <div className="rounded-2xl bg-gradient-to-br from-zinc-800/80 to-surface p-4">
            <div className="tnum grid grid-cols-2 gap-4">
              <div>
                <div className="text-3xl font-black">{monthWs.length}</div>
                <div className="text-xs text-muted">Sessions</div>
              </div>
              <div>
                <div className="text-3xl font-black text-lime">{fmtNum(monthVol / 1000, 1)}t</div>
                <div className="text-xs text-muted">Volume lifted</div>
              </div>
              <div>
                <div className="text-3xl font-black text-cyan">{monthKm.toFixed(1)}</div>
                <div className="text-xs text-muted">km covered</div>
              </div>
              <div>
                <div className="text-3xl font-black text-amber">{fmtNum(monthKcal)}</div>
                <div className="text-xs text-muted">kcal burned</div>
              </div>
            </div>
            <div className="mt-4 grid gap-2 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Most logged</span>
                <span className="font-semibold">{topEx ? findExercise(topEx[0], state.customExercises).name : '–'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">New PRs</span>
                <span className="font-semibold">{monthPrs.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Leaderboard</span>
                <span className="font-semibold">#{myRank}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="clubs" className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <CardHead title="Community Hub" sub="Clubs, squads and gyms near you" />
          <ul className="grid gap-2">
            {state.clubs.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-3">
                <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl', c.kind === 'run' ? 'bg-cyan/15 text-cyan' : c.kind === 'padel' ? 'bg-lime/15 text-lime' : 'bg-amber/15 text-amber')}>
                  {c.kind === 'run' ? <Footprints size={20} /> : c.kind === 'padel' ? <Target size={20} /> : <Dumbbell size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{c.name}</div>
                  <div className="tnum truncate text-xs text-muted">
                    {c.members} members · {c.place}
                  </div>
                </div>
                {c.joined ? (
                  <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setChat(c)}>
                    <MessageSquare size={14} /> Chat
                  </button>
                ) : (
                  <button
                    className="btn-outline px-3 py-2 text-xs"
                    onClick={() => {
                      update((d) => {
                        const x = d.clubs.find((y) => y.id === c.id);
                        if (x) {
                          x.joined = true;
                          x.members += 1;
                        }
                      });
                      toast(`Welcome to ${c.name}!`);
                    }}
                  >
                    Join
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <CardHead title="Upcoming Events" sub="Weekend matches and group training" action={<CalendarClock size={18} className="text-cyan" />} />
          <ul className="grid gap-2">
            {[...state.events]
              .sort((a, b) => a.when.localeCompare(b.when))
              .map((e) => {
                const club = state.clubs.find((c) => c.id === e.clubId);
                return (
                  <li key={e.id}>
                    <button onClick={() => setEventId(e.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-raised p-3 text-left hover:border-zinc-600">
                      <span className="tnum grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface text-center leading-tight">
                        <span>
                          <span className="block text-[10px] uppercase text-muted">{new Date(e.when).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                          <span className="block text-lg font-bold">{new Date(e.when).getDate()}</span>
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{e.title}</span>
                        <span className="block truncate text-xs text-muted">
                          {club?.name} · {new Date(e.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      {e.registered ? <span className="rounded-full bg-lime/15 px-2 py-1 text-[11px] font-semibold text-lime">Going</span> : <span className="tnum text-xs text-muted">{e.slots - e.taken} left</span>}
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      </section>

      <Modal
        open={!!ev}
        onClose={() => setEventId(null)}
        title={ev?.title}
        subtitle={ev ? `${new Date(ev.when).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${new Date(ev.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : undefined}
        size="sm"
        footer={
          ev && (
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-ghost"
                onClick={() => {
                  const c = state.clubs.find((x) => x.id === ev.clubId) ?? null;
                  setEventId(null);
                  if (c?.joined) setChat(c);
                  else toast('Join the club to chat with the team', 'red');
                }}
              >
                <MessageSquare size={15} /> Chat with Team
              </button>
              <button
                className={ev.registered ? 'btn-danger' : 'btn-primary'}
                disabled={!ev.registered && ev.taken >= ev.slots}
                onClick={() => {
                  update((d) => {
                    const x = d.events.find((y) => y.id === ev.id);
                    if (!x) return;
                    x.registered = !x.registered;
                    x.taken += x.registered ? 1 : -1;
                    if (x.registered) d.xp += 20;
                  });
                  toast(ev.registered ? 'Registration cancelled' : 'You’re registered! +20 XP', ev.registered ? 'red' : 'lime');
                }}
              >
                {ev.registered ? 'Cancel' : 'Register'}
              </button>
            </div>
          )
        }
      >
        {ev && (
          <div className="grid gap-3 p-5 text-sm">
            <div className="flex items-center gap-2 text-muted">
              <Zap size={14} className="text-lime" /> {ev.place}
            </div>
            <p className="text-zinc-300">{ev.details}</p>
            <div>
              <div className="tnum mb-1 flex justify-between text-xs text-muted">
                <span>Spots taken</span>
                <span>
                  {ev.taken}/{ev.slots}
                </span>
              </div>
              <Progress value={(ev.taken / ev.slots) * 100} color="#38BDF8" />
            </div>
          </div>
        )}
      </Modal>
      <SquadChat club={chat} onClose={() => setChat(null)} />
    </div>
  );
}

function SquadChat({ club, onClose }: { club: Club | null; onClose: () => void }) {
  const { state, update } = useStore();
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const msgs = club ? state.chats.filter((m) => m.clubId === club.id).sort((a, b) => a.at.localeCompare(b.at)) : [];
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length, club]);
  const send = () => {
    if (!club || !text.trim()) return;
    const clubId = club.id;
    update((d) => d.chats.push({ id: uid('m'), clubId, author: 'me', text: text.trim(), at: new Date().toISOString() }));
    setText('');
    const replier = state.friends.filter((f) => f.status === 'mutual')[Math.floor(Math.random() * 5)];
    const replies = ['On it! 💪', 'See you there!', 'Count me in', 'Nice, let’s go', 'Bringing extra water'];
    window.setTimeout(() => {
      update((d) => d.chats.push({ id: uid('m'), clubId, author: replier?.id ?? 'f_benk', text: replies[Math.floor(Math.random() * replies.length)], at: new Date().toISOString() }));
    }, 1600);
  };
  return (
    <Modal
      open={!!club}
      onClose={onClose}
      title={club ? `${club.name} · Squad Chat` : ''}
      subtitle={club ? `${club.members} members` : undefined}
      size="sm"
      footer={
        <div className="flex gap-2">
          <input className="input" placeholder="Message the squad…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
          <button className="btn-primary px-4" onClick={send} disabled={!text.trim()} aria-label="Send">
            <Send size={16} />
          </button>
        </div>
      }
    >
      <div ref={listRef} className="grid max-h-[50dvh] gap-3 overflow-y-auto p-4">
        {msgs.map((m) => {
          const me = m.author === 'me';
          const f = state.friends.find((x) => x.id === m.author);
          return (
            <div key={m.id} className={cx('flex items-end gap-2', me && 'flex-row-reverse')}>
              <Avatar name={me ? state.user?.name ?? 'Me' : f?.name ?? 'Member'} hue={f?.hue ?? 90} me={me} size={28} />
              <div className={cx('max-w-[75%] rounded-2xl px-3 py-2 text-sm', me ? 'rounded-br-md bg-lime text-obsidian' : 'rounded-bl-md bg-raised')}>
                {!me && <div className="text-[11px] font-semibold text-lime">{f?.name}</div>}
                {m.text}
                <div className={cx('mt-0.5 text-[10px]', me ? 'text-obsidian/60' : 'text-muted')}>{timeAgo(m.at)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
