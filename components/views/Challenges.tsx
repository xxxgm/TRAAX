'use client';

import { Award, CalendarClock, CalendarPlus, Crown, Dumbbell, Flame, Footprints, Loader2, LogOut, Medal, MessageSquare, Mountain, Plus, Send, Star, Sunrise, Target, Trophy, Users, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { findExercise } from '@/lib/exercises';
import { useStore } from '@/lib/store';
import type { ChatMessage, Club, Person } from '@/lib/types';
import { cx, fmtNum, MONTHS_LONG, timeAgo, weeklyStreaks } from '@/lib/utils';
import { CountUp, Reveal, SectionHead, SplitText } from '../motion';
import { Avatar, avatarUrl, CardHead, Modal, NumberStepper, Progress, Segmented, Toggle, useToast } from '../ui';

export function ChallengesView() {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const [chat, setChat] = useState<Club | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [newClub, setNewClub] = useState(false);
  const [newEvent, setNewEvent] = useState<Club | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void refreshSocial();
    if (window.location.hash === '#clubs') {
      window.setTimeout(() => {
        const el = document.getElementById('clubs');
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
      }, 200);
    }
  }, [refreshSocial]);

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

  const board = [...state.friends.filter((f) => f.status === 'mutual').map((f) => ({ id: f.id, name: f.name, hue: f.hue, xp: f.xp, me: false, src: avatarUrl(f.id, f.av) })), { id: 'me', name: state.user.name, hue: state.user.hue, xp: state.xp, me: true, src: avatarUrl(state.user.id, state.user.avatarV) }].sort((a, b) => b.xp - a.xp);
  const myRank = board.findIndex((b) => b.me) + 1;

  const totalKm = state.workouts.reduce((a, w) => a + w.entries.reduce((b, e) => b + (e.cardio?.distanceKm ?? 0), 0), 0);
  const padel = state.workouts.filter((w) => w.entries.some((e) => e.exerciseId === 'padel')).length;
  const early = state.workouts.some((w) => new Date(w.date).getHours() < 7);
  const bigSession = Math.max(0, ...state.workouts.map((w) => w.volume));
  const prCount = state.workouts.reduce((a, w) => a + w.prs.length, 0);
  const streak = weeklyStreaks(state.workouts, now).longest;
  const myPosts = state.posts.filter((p) => p.author === 'me' && p.exercises.length > 0).length;
  const badges = [
    { id: 'first', name: 'First Rep', desc: 'Log your first workout', icon: Star, got: state.workouts.length >= 1, color: '#A3E635', prog: state.workouts.length },
    { id: 'fifty', name: 'Half Century', desc: '50 workouts logged', icon: Dumbbell, got: state.workouts.length >= 50, color: '#A3E635', prog: state.workouts.length / 50 },
    { id: 'km', name: '100 km Club', desc: 'Run or ride 100 km total', icon: Footprints, got: totalKm >= 100, color: '#5ED6B4', prog: totalKm / 100 },
    { id: 'padel', name: 'Padel Regular', desc: '5 padel matches', icon: Target, got: padel >= 5, color: '#5ED6B4', prog: padel / 5 },
    { id: 'early', name: 'Early Bird', desc: 'Train before 7 AM', icon: Sunrise, got: early, color: '#F59E0B', prog: early ? 1 : 0 },
    { id: 'ton', name: '10-Ton Session', desc: '10,000 kg in one session', icon: Mountain, got: bigSession >= 10000, color: '#F59E0B', prog: bigSession / 10000 },
    { id: 'pr', name: 'PR Hunter', desc: 'Set 10 personal records', icon: Trophy, got: prCount >= 10, color: '#EF4444', prog: prCount / 10 },
    { id: 'streak', name: 'Iron Habit', desc: '8 week streak', icon: Flame, got: streak >= 8, color: '#EF4444', prog: streak / 8 },
    { id: 'community', name: 'Community Contributor', desc: 'Share 3 workouts', icon: Users, got: myPosts >= 3, color: '#A3E635', prog: myPosts / 3 },
  ];
  const ev = state.events.find((e) => e.id === eventId) ?? null;
  const evClub = ev ? state.clubs.find((c) => c.id === ev.clubId) : null;

  const joinClub = async (c: Club, join: boolean) => {
    setBusy(c.id);
    try {
      await api(join ? 'POST' : 'DELETE', `/api/clubs/${c.id}/join`);
      await refreshSocial();
      toast(join ? `Welcome to ${c.name}` : `You left ${c.name}`, join ? 'lime' : 'red');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
    }
  };
  const register = async (id: string, wasRegistered: boolean) => {
    setBusy(id);
    try {
      const r = await api<{ registered: boolean }>('POST', `/api/events/${id}/register`);
      if (r.registered && !wasRegistered) update((d) => void (d.xp += 20));
      await refreshSocial();
      toast(r.registered ? 'You are registered, +20 XP' : 'Registration cancelled', r.registered ? 'lime' : 'red');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-7">
      <div>
        <div className="eyebrow">Monthly challenges, leaderboard and squads</div>
        <h1 className="display-i mt-1 text-[40px] md:text-[50px]">
          <SplitText text="Challenges" />
        </h1>
      </div>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Reveal className="relative overflow-hidden rounded-[28px] border border-lime/30 bg-gradient-to-br from-lime/[0.14] via-surface to-surface p-6">
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-lime/15 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="eyebrow text-lime">Monthly Community Challenge</span>
              <div className="flex items-center gap-2 text-xs text-muted">
                {state.challengeJoined ? 'Joined' : 'Join'}
                <Toggle checked={state.challengeJoined} onChange={(v) => update((d) => void (d.challengeJoined = v))} label="Join challenge" />
              </div>
            </div>
            <h2 className="display mt-2 text-[38px]">
              {MONTHS_LONG[now.getMonth()]} Grind · {target} sessions
            </h2>
            <p className="text-sm text-muted">Any mix of gym, cardio and sports counts. {daysLeft} days left.</p>
            <div className="mt-5 flex items-end justify-between">
              <span className="num text-6xl">
                <CountUp value={Math.min(monthWs.length, target)} />
                <span className="text-2xl text-muted">/{target}</span>
              </span>
              <span className="num text-2xl text-lime">{Math.min(100, Math.round((monthWs.length / target) * 100))}%</span>
            </div>
            <Progress className="mt-2" value={(monthWs.length / target) * 100} height={10} />
            <div className="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-obsidian/50 p-3">
              <span className="num grid h-12 w-12 place-items-center rounded-xl bg-lime text-2xl text-obsidian">L{level}</span>
              <div className="flex-1">
                <div className="tnum flex justify-between text-sm">
                  <span className="font-semibold">Live XP</span>
                  <span className="text-muted">{fmtNum(xpIn)} of 1,000 XP</span>
                </div>
                <Progress className="mt-1.5" value={xpIn / 10} color="#5ED6B4" />
              </div>
            </div>
            <div className="mt-5">
              <div className="eyebrow mb-2">Your Month, Day by Day</div>
              <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1;
                  const has = monthWs.some((w) => new Date(w.date).getDate() === day);
                  const future = day > now.getDate();
                  return (
                    <span
                      key={day}
                      title={`${day} ${MONTHS_LONG[now.getMonth()]}`}
                      style={{ animationDelay: `${i * 18}ms` }}
                      className={cx('tnum grid aspect-square place-items-center rounded-md text-[10px] font-semibold animate-scale-in', has ? 'bg-lime text-obsidian' : future ? 'border border-dashed border-zinc-700 text-dim' : 'bg-raised text-zinc-500')}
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
                { l: 'Needed per Week', v: daysLeft > 0 ? Math.max(0, Math.ceil(((target - monthWs.length) / daysLeft) * 7)) : 0, c: 'text-cyan' },
              ].map((x) => (
                <div key={x.l} className="rounded-xl border border-line bg-obsidian/40 py-2.5">
                  <div className={cx('num text-2xl', x.c)}>{x.v}</div>
                  <div className="text-[11px] text-muted">{x.l}</div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={1} className="card p-5">
          <CardHead title="Weekly Leaderboard" sub={board.length > 1 ? `You are #${myRank} among ${board.length} athletes` : 'Become mutuals to compete'} action={<Crown size={18} className="text-amber" />} />
          <div className="mb-4 grid grid-cols-3 items-end gap-2 text-center">
            {[board[1], board[0], board[2]].map((b, i) =>
              b ? (
                <div key={b.id} className="flex flex-col items-center">
                  <Avatar name={b.name} hue={b.hue} me={b.me} size={i === 1 ? 56 : 44} src={b.src} />
                  <div className="mt-1 w-full truncate text-xs font-semibold">{b.me ? 'You' : b.name}</div>
                  <div
                    style={{ animationDelay: `${300 + i * 120}ms` }}
                    className={cx('num mt-1 w-full origin-bottom rounded-t-xl pt-2 text-2xl animate-scale-in', i === 1 ? 'h-20 bg-amber/20 text-amber' : i === 0 ? 'h-14 bg-zinc-500/20 text-zinc-300' : 'h-10 bg-orange-800/30 text-orange-300')}
                  >
                    {i === 1 ? 1 : i === 0 ? 2 : 3}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex flex-col items-center opacity-40">
                  <span className="grid h-11 w-11 place-items-center rounded-full border border-dashed border-zinc-600 text-zinc-600">?</span>
                  <div className={cx('mt-6 w-full rounded-t-xl border border-dashed border-zinc-700', i === 0 ? 'h-14' : 'h-10')} />
                </div>
              ),
            )}
          </div>
          <ol className="grid gap-1.5">
            {board.slice(3).map((b, i) => (
              <li key={b.id} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', b.me && 'bg-lime/10')}>
                <span className="num w-5 text-center text-lg text-muted">{i + 4}</span>
                <Avatar name={b.name} hue={b.hue} me={b.me} size={28} src={b.src} />
                <span className="min-w-0 flex-1 truncate text-sm">{b.me ? 'You' : b.name}</span>
                <span className="num text-lg">{fmtNum(b.xp)} XP</span>
              </li>
            ))}
          </ol>
          {board.length === 1 && <p className="text-sm text-muted">Earn XP by finishing workouts, sharing them and joining events. Your mutuals appear here.</p>}
        </Reveal>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Reveal className="card p-5">
          <CardHead title="Achievement Badges" sub={`${badges.filter((b) => b.got).length} of ${badges.length} unlocked`} action={<Award size={18} className="text-lime" />} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {badges.map((b, i) => (
              <div key={b.id} style={{ animationDelay: `${i * 50}ms` }} className={cx('group rounded-2xl border p-3 text-center animate-fade-up', b.got ? 'border-line bg-raised' : 'border-dashed border-line')}>
                <span
                  className={cx('mx-auto grid h-14 w-14 place-items-center transition-transform duration-500', b.got && 'group-hover:rotate-[360deg]')}
                  style={{ background: b.got ? `${b.color}22` : '#1f1f23', color: b.got ? b.color : '#52525b', clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)' }}
                >
                  <b.icon size={24} />
                </span>
                <div className={cx('mt-2 text-sm font-semibold', !b.got && 'text-zinc-400')}>{b.name}</div>
                <div className="text-[11px] text-muted">{b.desc}</div>
                {!b.got && <Progress className="mt-2" value={Math.min(1, b.prog) * 100} color={b.color} height={4} />}
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={1} className="card p-5">
          <CardHead title={`${MONTHS_LONG[now.getMonth()]} Recap`} sub="Your monthly summary card" action={<Medal size={18} className="text-amber" />} />
          <div className="rounded-2xl bg-gradient-to-br from-zinc-800/80 to-surface p-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <CountUp value={monthWs.length} className="num block text-5xl" />
                <div className="text-xs text-muted">Sessions</div>
              </div>
              <div>
                <CountUp value={monthVol / 1000} format={(n) => `${n.toFixed(1)}t`} className="num block text-5xl text-lime" />
                <div className="text-xs text-muted">Volume lifted</div>
              </div>
              <div>
                <CountUp value={monthKm} format={(n) => n.toFixed(1)} className="num block text-5xl text-cyan" />
                <div className="text-xs text-muted">km covered</div>
              </div>
              <div>
                <CountUp value={monthKcal} className="num block text-5xl text-amber" />
                <div className="text-xs text-muted">kcal burned</div>
              </div>
            </div>
            <div className="mt-4 grid gap-2 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Most logged</span>
                <span className="font-semibold">{topEx ? findExercise(topEx[0], state.customExercises).name : 'Nothing yet'}</span>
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
        </Reveal>
      </section>

      <section id="clubs">
        <SectionHead
          index="04"
          title="Clubs & Events"
          sub="Run clubs, padel squads and gyms created by TRAAX athletes"
          action={
            <button className="btn-outline px-3 py-2 text-xs" onClick={() => setNewClub(true)}>
              <Plus size={14} /> New club
            </button>
          }
        />
        <div className="grid gap-5 lg:grid-cols-2">
          <Reveal className="card p-5">
            <CardHead title="Community Hub" sub={`${state.clubs.length} clubs`} />
            {state.clubs.length === 0 ? (
              <button onClick={() => setNewClub(true)} className="flex w-full flex-col items-center rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted hover:border-lime/50 hover:text-zinc-200">
                <Users className="mb-2 text-zinc-700" size={28} />
                No clubs yet. Start the first one for your gym, run crew or padel squad.
              </button>
            ) : (
              <ul className="grid gap-2">
                {state.clubs.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-3">
                    <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl', c.kind === 'run' ? 'bg-cyan/15 text-cyan' : c.kind === 'padel' ? 'bg-lime/15 text-lime' : 'bg-amber/15 text-amber')}>
                      {c.kind === 'run' ? <Footprints size={20} /> : c.kind === 'padel' ? <Target size={20} /> : <Dumbbell size={20} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{c.name}</div>
                      <div className="tnum truncate text-xs text-muted">
                        {c.members === 1 ? '1 member' : `${c.members} members`}
                        {c.place ? ` · ${c.place}` : ''}
                      </div>
                    </div>
                    {c.joined ? (
                      <div className="flex gap-1.5">
                        <button className="btn-ghost px-2.5 py-2 text-xs" onClick={() => setNewEvent(c)} title="New Event" aria-label={`New event for ${c.name}`}>
                          <CalendarPlus size={14} />
                        </button>
                        <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setChat(c)}>
                          <MessageSquare size={14} /> Chat
                        </button>
                        <button className="btn-ghost px-2.5 py-2 text-xs" disabled={busy === c.id} onClick={() => void joinClub(c, false)} title="Leave Club" aria-label={`Leave ${c.name}`}>
                          <LogOut size={14} />
                        </button>
                      </div>
                    ) : (
                      <button className="btn-outline px-3 py-2 text-xs" disabled={busy === c.id} onClick={() => void joinClub(c, true)}>
                        {busy === c.id ? <Loader2 size={14} className="animate-spin" /> : null} Join
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
          <Reveal delay={1} className="card p-5">
            <CardHead title="Upcoming Events" sub="Weekend matches and group training" action={<CalendarClock size={18} className="text-cyan" />} />
            {state.events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
                <CalendarPlus className="mx-auto mb-2 text-zinc-700" size={28} />
                No events yet. Join a club and tap the calendar icon to schedule one.
              </div>
            ) : (
              <ul className="grid gap-2">
                {[...state.events]
                  .sort((a, b) => a.when.localeCompare(b.when))
                  .map((e) => {
                    const club = state.clubs.find((c) => c.id === e.clubId);
                    return (
                      <li key={e.id}>
                        <button onClick={() => setEventId(e.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-raised p-3 text-left transition-colors hover:border-zinc-600">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface text-center leading-tight">
                            <span>
                              <span className="block text-[10px] uppercase text-muted">{new Date(e.when).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                              <span className="num block text-2xl">{new Date(e.when).getDate()}</span>
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{e.title}</span>
                            <span className="block truncate text-xs text-muted">
                              {club?.name ?? 'Club'} · {new Date(e.when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </span>
                          {e.registered ? <span className="rounded-full bg-lime/15 px-2 py-1 text-[11px] font-semibold text-lime">Going</span> : <span className="tnum text-xs text-muted">{Math.max(0, e.slots - e.taken)} left</span>}
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
          </Reveal>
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
                  setEventId(null);
                  if (evClub?.joined) setChat(evClub);
                  else toast('Join the club to chat with the team', 'red');
                }}
              >
                <MessageSquare size={15} /> Chat with Team
              </button>
              <button className={ev.registered ? 'btn-danger' : 'btn-primary'} disabled={busy === ev.id || (!ev.registered && ev.taken >= ev.slots)} onClick={() => void register(ev.id, ev.registered)}>
                {busy === ev.id ? <Loader2 size={15} className="animate-spin" /> : null}
                {ev.registered ? 'Cancel' : ev.taken >= ev.slots ? 'Full' : 'Register'}
              </button>
            </div>
          )
        }
      >
        {ev && (
          <div className="grid gap-3 p-5 text-sm">
            <div className="flex items-center gap-2 text-muted">
              <Zap size={14} className="text-lime" /> {ev.place || 'Place to be announced'} · {evClub?.name}
            </div>
            {ev.details && <p className="text-zinc-300">{ev.details}</p>}
            <div>
              <div className="tnum mb-1 flex justify-between text-xs text-muted">
                <span>Spots taken</span>
                <span>
                  {ev.taken} of {ev.slots}
                </span>
              </div>
              <Progress value={(ev.taken / ev.slots) * 100} color="#5ED6B4" />
            </div>
          </div>
        )}
      </Modal>
      <SquadChat club={chat} onClose={() => setChat(null)} />
      <NewClubModal open={newClub} onClose={() => setNewClub(false)} />
      <NewEventModal key={newEvent?.id ?? 'none'} club={newEvent} onClose={() => setNewEvent(null)} />
    </div>
  );
}

function NewClubModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { refreshSocial } = useStore();
  const toast = useToast();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'run' | 'padel' | 'gym'>('gym');
  const [place, setPlace] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api('POST', '/api/clubs', { name, kind, place });
      await refreshSocial();
      toast(`${name.trim()} is live`);
      setName('');
      setPlace('');
      onClose();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Club"
      subtitle="Anyone on TRAAX can find and join it"
      size="sm"
      footer={
        <button className="btn-primary w-full" disabled={busy || name.trim().length < 3} onClick={() => void save()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Create club
        </button>
      }
    >
      <div className="grid gap-3 p-5">
        <div>
          <label className="label" htmlFor="club-name">
            Club name
          </label>
          <input id="club-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Renon Sunday Runners" />
        </div>
        <div>
          <span className="label">Type</span>
          <Segmented
            className="w-full"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'gym', label: 'Gym' },
              { value: 'run', label: 'Run' },
              { value: 'padel', label: 'Padel' },
            ]}
          />
        </div>
        <div>
          <label className="label" htmlFor="club-place">
            Home base
          </label>
          <input id="club-place" className="input" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={100} placeholder="Gym, park or court" />
        </div>
      </div>
    </Modal>
  );
}

function NewEventModal({ club, onClose }: { club: Club | null; onClose: () => void }) {
  const { refreshSocial } = useStore();
  const toast = useToast();
  const defaultWhen = useMemo(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    d.setHours(7, 0, 0, 0);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }, []);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState(defaultWhen);
  const [place, setPlace] = useState(club?.place ?? '');
  const [slots, setSlots] = useState(12);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!club) return;
    setBusy(true);
    try {
      await api('POST', `/api/clubs/${club.id}/events`, { title, when: new Date(when).toISOString(), place, slots, details });
      await refreshSocial();
      toast('Event scheduled, you are registered');
      onClose();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={!!club}
      onClose={onClose}
      title="New Event"
      subtitle={club?.name}
      size="sm"
      footer={
        <button className="btn-primary w-full" disabled={busy || title.trim().length < 3 || !when} onClick={() => void save()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <CalendarPlus size={16} />} Schedule event
        </button>
      }
    >
      <div className="grid gap-3 p-5">
        <div>
          <label className="label" htmlFor="ev-title">
            Title
          </label>
          <input id="ev-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Padel Sunday Smash" />
        </div>
        <div className="grid grid-cols-[1fr_110px] gap-2">
          <div>
            <label className="label" htmlFor="ev-when">
              Date and time
            </label>
            <input id="ev-when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <label className="text-xs text-muted">
            <span className="label">Spots</span>
            <NumberStepper value={slots} min={1} max={500} onChange={(v) => setSlots(Math.round(v))} />
          </label>
        </div>
        <div>
          <label className="label" htmlFor="ev-place">
            Place
          </label>
          <input id="ev-place" className="input" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={100} />
        </div>
        <div>
          <label className="label" htmlFor="ev-details">
            Details
          </label>
          <textarea id="ev-details" className="input min-h-[80px] resize-none" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} placeholder="Format, level, what to bring" />
        </div>
      </div>
    </Modal>
  );
}

function SquadChat({ club, onClose }: { club: Club | null; onClose: () => void }) {
  const { state } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const meIdRef = useRef<string>(state.user.id);

  const load = useCallback(async () => {
    if (!club) return;
    try {
      const r = await api<{ messages: ChatMessage[]; people: Record<string, Person> }>('GET', `/api/clubs/${club.id}/messages`);
      setMessages(r.messages);
      setPeople(r.people);
    } catch (e) {
      toast(errorText(e), 'red');
    }
  }, [club, toast]);

  useEffect(() => {
    setMessages([]);
    if (!club) return;
    setLoading(true);
    void load().finally(() => setLoading(false));
    const t = window.setInterval(() => void load(), 6000);
    return () => window.clearInterval(t);
  }, [club, load]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async () => {
    if (!club || !text.trim()) return;
    const t = text.trim();
    setText('');
    try {
      const m = await api<ChatMessage>('POST', `/api/clubs/${club.id}/messages`, { text: t });
      setMessages((s) => [...s, m]);
    } catch (e) {
      setText(t);
      toast(errorText(e), 'red');
    }
  };

  return (
    <Modal
      open={!!club}
      onClose={onClose}
      title={club ? `${club.name}` : ''}
      subtitle={club ? `Squad chat · ${club.members} member${club.members === 1 ? '' : 's'}` : undefined}
      size="sm"
      footer={
        <div className="flex gap-2">
          <input className="input" placeholder="Message the squad" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void send()} maxLength={500} />
          <button className="btn-primary px-4" onClick={() => void send()} disabled={!text.trim()} aria-label="Send">
            <Send size={16} />
          </button>
        </div>
      }
    >
      <div ref={listRef} className="grid max-h-[50dvh] min-h-[200px] content-start gap-3 overflow-y-auto p-4">
        {loading && messages.length === 0 && <Loader2 className="mx-auto mt-10 animate-spin text-muted" />}
        {!loading && messages.length === 0 && <p className="py-10 text-center text-sm text-muted">No messages yet. Say hi to the squad.</p>}
        {messages.map((m) => {
          const me = m.author === meIdRef.current;
          const p = people[m.author];
          return (
            <div key={m.id} className={cx('flex items-end gap-2 animate-fade-up', me && 'flex-row-reverse')}>
              <Avatar name={me ? state.user.name : p?.name ?? 'Member'} hue={p?.hue ?? 90} me={me} size={28} src={me ? avatarUrl(state.user.id, state.user.avatarV) : avatarUrl(m.author, p?.av)} />
              <div className={cx('max-w-[75%] rounded-2xl px-3 py-2 text-sm', me ? 'rounded-br-md bg-lime text-obsidian' : 'rounded-bl-md bg-raised')}>
                {!me && <div className="text-[11px] font-semibold text-lime">{p?.name}</div>}
                <span translate="no">{m.text}</span>
                <div className={cx('mt-0.5 text-[10px]', me ? 'text-obsidian/60' : 'text-muted')}>{timeAgo(m.at)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
