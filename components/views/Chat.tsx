'use client';

import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  Crown,
  Dumbbell,
  Flame,
  Hourglass,
  ImagePlus,
  Info,
  Loader2,
  MessageCircle,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Snowflake,
  Square,
  Swords,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api, errorText } from '@/lib/api';
import {
  compressPhoto,
  fmtDur,
  MAX_UPLOAD,
  METRIC_INFO,
  pickMime,
  previewText,
  uploadMedia,
  videoInfo,
  type DmMessage,
  type DmSummary,
  type Duel,
  type DuelMetric,
  type ThreadState,
} from '@/lib/chat';
import { useStore } from '@/lib/store';
import { cx, timeAgo } from '@/lib/utils';
import { NameWithCheck } from '../Badges';
import { Reveal, SplitText } from '../motion';
import { Avatar, Modal, useToast } from '../ui';
import { usePerson } from './Feed';

// ---------------------------------------------------------------- shared bits
function StreakChip({ count, atRisk, className }: { count: number; atRisk?: boolean; className?: string }) {
  if (!count) return null;
  return (
    <span className={cx('inline-flex items-center gap-0.5 rounded-full bg-orange-500/15 px-1.5 py-0.5 text-[11px] font-bold text-orange-300', className)} title="Chat streak, days in a row you both chatted">
      <Flame size={12} className="fill-orange-400 text-orange-400" />
      {count}
      {atRisk && <Hourglass size={11} className="ml-0.5 text-amber" />}
    </span>
  );
}

function SquadChip({ weeks, className }: { weeks: number; className?: string }) {
  if (!weeks) return null;
  return (
    <span className={cx('inline-flex items-center gap-0.5 rounded-full bg-lime/15 px-1.5 py-0.5 text-[11px] font-bold text-lime', className)} title="Squad streak, weeks in a row you both trained">
      <Dumbbell size={12} />
      {weeks}
    </span>
  );
}

function usePolling(fn: () => Promise<boolean | void>, fast: number, slow: number, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let idleSince = Date.now();
    let t = 0;
    const loop = async () => {
      if (!alive) return;
      if (document.visibilityState === 'visible') {
        try {
          const changed = await ref.current();
          if (changed) idleSince = Date.now();
        } catch {
          /* try again next round */
        }
      }
      const delay = Date.now() - idleSince > 45_000 ? slow : fast;
      t = window.setTimeout(loop, delay);
    };
    t = window.setTimeout(loop, fast);
    const wake = () => {
      if (document.visibilityState === 'visible') {
        idleSince = Date.now();
        window.clearTimeout(t);
        void loop();
      }
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      alive = false;
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [fast, slow, enabled]);
}

// ---------------------------------------------------------------- view
export function ChatView() {
  const { state } = useStore();
  const person = usePerson();
  const toast = useToast();
  const [inbox, setInbox] = useState<{ threads: DmSummary[]; duels: Duel[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [wantDuel, setWantDuel] = useState(false);
  const [help, setHelp] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ threads: DmSummary[]; duels: Duel[] }>('GET', '/api/dm/threads');
    setInbox(r);
    return false;
  }, []);
  useEffect(() => {
    load().catch((e) => toast(errorText(e), 'red'));
  }, [load, toast]);
  usePolling(load, 12_000, 30_000, !open);

  // open a chat from a link like /chat#<userId>
  useEffect(() => {
    const sync = () => {
      const m = /^([0-9a-f-]{36})(:duel)?$/i.exec(window.location.hash.slice(1));
      if (m) {
        setOpen(m[1]);
        setWantDuel(!!m[2]);
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const close = () => {
    setOpen(null);
    setWantDuel(false);
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
    void load();
  };

  const mutualCount = state.friends.filter((f) => f.status === 'mutual').length;
  const activeDuels = (inbox?.duels ?? []).filter((d) => d.status !== 'declined');

  return (
    <div className="grid gap-5">
      <Reveal>
        <div className="eyebrow">Mutuals only</div>
        <div className="flex items-end justify-between gap-3">
          <h1 className="display-i text-[40px] md:text-[52px]">
            <SplitText text="Chats" />
          </h1>
          <button onClick={() => setHelp(true)} className="btn-ghost mb-1 px-3 py-2 text-xs">
            <Info size={14} /> How streaks work
          </button>
        </div>
      </Reveal>

      {activeDuels.length > 0 && (
        <section className="grid gap-2">
          <div className="eyebrow">Duels</div>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {activeDuels.map((d) => {
              const other = d.challenger === state.user.id ? d.opponent : d.challenger;
              return (
                <button key={d.id} onClick={() => setOpen(other)} className="w-[280px] shrink-0 text-left">
                  <DuelCard duel={d} compact onChanged={() => void load()} />
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="card overflow-hidden p-0">
        {!inbox && (
          <div className="grid place-items-center py-16 text-muted">
            <Loader2 className="animate-spin" />
          </div>
        )}
        {inbox && inbox.threads.length === 0 && (
          <div className="grid place-items-center gap-3 px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lime/10 text-lime">
              <MessageCircle size={26} />
            </span>
            <div className="display text-2xl">No mutuals yet</div>
            <p className="max-w-sm text-sm text-muted">Chats open with mutuals. Follow a friend and ask them to follow you back.</p>
            <Link href="/feed" className="btn-primary mt-1">
              Find people
            </Link>
          </div>
        )}
        <ul className="divide-y divide-line">
          {inbox?.threads.map((t) => {
            const p = person(t.other);
            return (
              <li key={t.other}>
                <button onClick={() => setOpen(t.other)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]">
                  <Avatar name={p.name} hue={p.hue} size={48} src={p.src} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <NameWithCheck name={p.name} dev={p.dev} size={14} className="min-w-0 font-semibold" />
                      <StreakChip count={t.streak.count} atRisk={t.streak.atRisk} />
                      <SquadChip weeks={t.squad.weeks} />
                    </span>
                    <span className={cx('mt-0.5 block truncate text-sm', t.unread ? 'font-semibold text-zinc-100' : 'text-muted')}>
                      {t.last ? (
                        <>
                          {t.last.mine && 'You · '}
                          <span translate={t.last.kind === 'text' ? 'no' : undefined}>{previewText(t.last)}</span>
                        </>
                      ) : (
                        'Say hi and start a streak'
                      )}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    {t.last && <span className="text-[11px] text-dim">{timeAgo(t.last.at)}</span>}
                    {t.unread > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 text-[11px] text-obsidian">{t.unread}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {mutualCount > 0 && <p className="text-center text-xs text-dim">Photos, videos and voice notes are kept for 30 days.</p>}

      {open && <ThreadScreen key={open} otherId={open} startDuel={wantDuel} onClose={close} />}
      <StreakHelp open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

function StreakHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How Streaks Work" size="sm">
      <div className="grid gap-3 p-5 text-sm">
        <div className="flex gap-3 rounded-2xl border border-line bg-raised/50 p-3">
          <Flame className="mt-0.5 shrink-0 fill-orange-400 text-orange-400" size={20} />
          <div>
            <div className="font-semibold">Chat Streak</div>
            <p className="text-muted">Both of you send at least one message every day. Miss a day and it goes back to zero. The hourglass means it ends at midnight unless you both chat today.</p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl border border-line bg-raised/50 p-3">
          <Dumbbell className="mt-0.5 shrink-0 text-lime" size={20} />
          <div>
            <div className="font-semibold">Squad Streak</div>
            <p className="text-muted">Both of you log at least one workout every week. The week still running never breaks it.</p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl border border-line bg-raised/50 p-3">
          <Snowflake className="mt-0.5 shrink-0 text-cyan" size={20} />
          <div>
            <div className="font-semibold">Streak Freeze</div>
            <p className="text-muted">Missed a week because of exams or being sick? Use one freeze a month per chat to save the squad streak.</p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl border border-line bg-raised/50 p-3">
          <Swords className="mt-0.5 shrink-0 text-amber" size={20} />
          <div>
            <div className="font-semibold">Duels</div>
            <p className="text-muted">Challenge a mutual on sessions, kilometres, volume or active minutes. Scores come from your logged workouts.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- thread
function ThreadScreen({ otherId, startDuel = false, onClose }: { otherId: string; startDuel?: boolean; onClose: () => void }) {
  const { state } = useStore();
  const person = usePerson();
  const toast = useToast();
  const p = person(otherId);
  const me = state.user.id;
  const [thread, setThread] = useState<ThreadState | null>(null);
  const [msgs, setMsgs] = useState<DmMessage[]>([]);
  const [duels, setDuels] = useState<Record<string, Duel>>({});
  const [error, setError] = useState('');
  const [duelOpen, setDuelOpen] = useState(startDuel);
  const [viewer, setViewer] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastAt = useRef<string | null>(null);

  const autoScroll = useRef(0);
  const scrollDown = (smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    stick.current = true;
    autoScroll.current = Date.now() + (smooth ? 700 : 120);
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
  };

  // open or create the thread
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await api<{ thread: ThreadState }>('POST', '/api/dm/threads', { userId: otherId });
        if (!alive) return;
        setThread(r.thread);
        const m = await api<{ thread: ThreadState; messages: DmMessage[]; duels: Record<string, Duel>; hasMore: boolean }>('GET', `/api/dm/threads/${r.thread.id}/messages`);
        if (!alive) return;
        setThread(m.thread);
        setMsgs(m.messages);
        setDuels(m.duels);
        setHasMore(m.hasMore);
        lastAt.current = m.messages.at(-1)?.at ?? null;
        requestAnimationFrame(() => scrollDown());
      } catch (e) {
        if (alive) setError(errorText(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [otherId]);

  const poll = useCallback(async () => {
    if (!thread) return false;
    const qs = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : '';
    const r = await api<{ thread: ThreadState; messages: DmMessage[]; duels: Record<string, Duel> }>('GET', `/api/dm/threads/${thread.id}/messages${qs}`);
    setThread(r.thread);
    if (Object.keys(r.duels).length) setDuels((d) => ({ ...d, ...r.duels }));
    if (r.messages.length) {
      setMsgs((cur) => {
        const ids = new Set(cur.map((x) => x.id));
        return [...cur.filter((x) => !x.pending), ...r.messages.filter((x) => !ids.has(x.id))].concat(cur.filter((x) => x.pending));
      });
      lastAt.current = r.messages.at(-1)!.at;
      if (stick.current) requestAnimationFrame(() => scrollDown(true));
      return true;
    }
    return false;
  }, [thread]);
  usePolling(poll, 3000, 8000, !!thread);

  // refresh duel scores now and then
  const refreshDuels = useCallback(async () => {
    if (!thread) return;
    const r = await api<{ duels: Record<string, Duel> }>('GET', `/api/dm/threads/${thread.id}/messages?after=${encodeURIComponent(new Date().toISOString())}`);
    if (Object.keys(r.duels).length) setDuels((d) => ({ ...d, ...r.duels }));
  }, [thread]);

  const loadOlder = async () => {
    if (!thread || !msgs.length) return;
    const el = listRef.current;
    const before = el?.scrollHeight ?? 0;
    const r = await api<{ messages: DmMessage[]; duels: Record<string, Duel>; hasMore: boolean }>('GET', `/api/dm/threads/${thread.id}/messages?before=${encodeURIComponent(msgs[0].at)}`);
    setMsgs((cur) => [...r.messages, ...cur]);
    setDuels((d) => ({ ...d, ...r.duels }));
    setHasMore(r.hasMore);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - before;
    });
  };

  const addLocal = (m: DmMessage) => {
    setMsgs((cur) => [...cur, m]);
    stick.current = true;
    requestAnimationFrame(() => scrollDown(true));
  };
  const replaceLocal = (tempId: string, m: DmMessage | null) => {
    setMsgs((cur) => (m ? cur.map((x) => (x.id === tempId ? m : x)) : cur.filter((x) => x.id !== tempId)));
    if (m && (!lastAt.current || m.at > lastAt.current)) lastAt.current = m.at;
  };

  const sendText = async (text: string) => {
    if (!thread) return;
    const temp: DmMessage = { id: `tmp-${Date.now()}`, sender: me, kind: 'text', text, meta: {}, at: new Date().toISOString(), media: null, pending: true };
    addLocal(temp);
    try {
      const r = await api<{ message: DmMessage }>('POST', `/api/dm/threads/${thread.id}/messages`, { text });
      replaceLocal(temp.id, r.message);
      void poll();
    } catch (e) {
      replaceLocal(temp.id, null);
      toast(errorText(e), 'red');
    }
  };

  const sendMedia = async (kind: 'photo' | 'video' | 'voice' | 'videonote', blob: Blob, meta: { dur?: number; w?: number; h?: number }) => {
    if (!thread) return;
    const localUrl = URL.createObjectURL(blob);
    const temp: DmMessage = { id: `tmp-${Date.now()}`, sender: me, kind, text: '', meta, at: new Date().toISOString(), media: null, pending: true, localUrl };
    addLocal(temp);
    try {
      const m = await uploadMedia(thread.id, kind, blob, meta);
      replaceLocal(temp.id, { ...m, localUrl });
      void poll();
    } catch (e) {
      replaceLocal(temp.id, null);
      URL.revokeObjectURL(localUrl);
      toast(errorText(e), 'red');
    }
  };

  const remove = async (m: DmMessage) => {
    try {
      await api('DELETE', `/api/dm/messages/${m.id}`);
      setMsgs((cur) => cur.filter((x) => x.id !== m.id));
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  const freeze = async () => {
    if (!thread) return;
    try {
      const r = await api<{ thread: ThreadState }>('POST', `/api/dm/threads/${thread.id}/freeze`);
      setThread(r.thread);
      toast('Streak Freeze used, your squad streak is safe', 'cyan');
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  // keep pinned to the newest message while photos and videos load in
  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stick.current) scrollDown();
    });
    ro.observe(el);
    if (listRef.current) ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [thread?.id]);

  // lock page scroll behind the full screen chat
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !viewer && !duelOpen && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, viewer, duelOpen]);

  const lastMine = [...msgs].reverse().find((m) => m.sender === me && !m.pending);
  const read = !!(thread && lastMine && thread.theirReadAt >= lastMine.at);
  const squad = thread?.squad;

  const body = (
    <div className="fixed inset-0 z-[70] flex justify-center bg-black/60 backdrop-blur-sm lg:p-6" role="dialog" aria-modal="true" aria-label={`Chat with ${p.name}`}>
      <div className="relative flex h-full w-full max-w-2xl flex-col overflow-hidden border-white/[0.08] bg-[#0b1110]/[0.94] backdrop-blur-2xl animate-page-in lg:rounded-[28px] lg:border">
        {/* header */}
        <header className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full text-zinc-300 hover:bg-white/5" aria-label="Back to chats">
            <ArrowLeft size={20} />
          </button>
          <Avatar name={p.name} hue={p.hue} size={40} src={p.src} />
          <div className="min-w-0 flex-1">
            <NameWithCheck name={p.name} dev={p.dev} className="max-w-full font-semibold" />
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
              {thread ? (
                <>
                  {thread.streak.count > 0 ? <StreakChip count={thread.streak.count} atRisk={thread.streak.atRisk} /> : <span>Chat daily to start a streak</span>}
                  <SquadChip weeks={squad?.weeks ?? 0} />
                </>
              ) : (
                <span>Loading</span>
              )}
            </div>
          </div>
          <button onClick={() => setDuelOpen(true)} disabled={!thread} className="grid h-10 w-10 place-items-center rounded-full bg-amber/15 text-amber transition-transform active:scale-90" aria-label="Challenge to a duel" title="Duel">
            <Swords size={18} />
          </button>
        </header>

        {/* squad status */}
        {squad && (
          <div className="flex items-center gap-2 border-b border-line bg-lime/[0.04] px-4 py-2 text-xs">
            <Dumbbell size={14} className="shrink-0 text-lime" />
            <span className="min-w-0 flex-1 text-zinc-300">
              {squad.thisWeekDone ? 'You both trained this week. Squad streak kept.' : squad.meThisWeek ? `Waiting for ${p.name.split(' ')[0]} to train this week` : squad.themThisWeek ? 'Your turn, log a workout this week' : 'Both of you still need a workout this week'}
            </span>
            {squad.canFreeze && (
              <button onClick={() => void freeze()} className="flex shrink-0 items-center gap-1 rounded-full bg-cyan/15 px-2.5 py-1 font-semibold text-cyan">
                <Snowflake size={12} /> Use Freeze
              </button>
            )}
          </div>
        )}

        {/* messages */}
        <div
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
            // ignore the scroll events our own scrolling makes, only the user can unpin
            if (Date.now() < autoScroll.current && !near) return;
            stick.current = near;
          }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4"
          style={{ overflowAnchor: 'none' }}
        >
          {error && <p className="py-10 text-center text-sm text-alert">{error}</p>}
          {!thread && !error && (
            <div className="grid place-items-center py-16 text-muted">
              <Loader2 className="animate-spin" />
            </div>
          )}
          {hasMore && (
            <div className="mb-3 text-center">
              <button onClick={() => void loadOlder()} className="chip text-xs">
                Load earlier messages
              </button>
            </div>
          )}
          {thread && msgs.length === 0 && (
            <div className="grid place-items-center gap-2 py-16 text-center">
              <Flame size={30} className="fill-orange-400 text-orange-400" />
              <p className="max-w-xs text-sm text-muted">Send the first message. Chat every day to grow your streak.</p>
            </div>
          )}
          <div ref={innerRef} className="grid gap-1.5">
            {msgs.map((m, i) => {
              const mine = m.sender === me;
              const prev = msgs[i - 1];
              const newDay = !prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString();
              return (
                <div key={m.id}>
                  {newDay && (
                    <div className="my-3 text-center text-[11px] text-dim">
                      {new Date(m.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                    </div>
                  )}
                  <Bubble
                    m={m}
                    mine={mine}
                    duel={m.meta.duelId ? duels[m.meta.duelId] : undefined}
                    onOpenPhoto={setViewer}
                    onDelete={mine && !m.pending && m.kind !== 'duel' ? () => void remove(m) : undefined}
                    onDuelChanged={() => void refreshDuels()}
                  />
                </div>
              );
            })}
          </div>
          {lastMine && (
            <div className="mt-1 flex justify-end pr-1 text-[10px] text-dim">
              {read ? (
                <span className="flex items-center gap-0.5 text-lime">
                  <CheckCheck size={12} /> Read
                </span>
              ) : (
                <span className="flex items-center gap-0.5">
                  <Check size={12} /> Sent
                </span>
              )}
            </div>
          )}
        </div>

        {thread && thread.mutual ? (
          <Composer onText={sendText} onMedia={sendMedia} />
        ) : thread ? (
          <p className="border-t border-line p-4 text-center text-sm text-muted">You are no longer mutuals, so new messages are paused.</p>
        ) : null}
      </div>

      {viewer && (
        <button className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-4" onClick={() => setViewer(null)} aria-label="Close photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewer} alt="Photo" className="max-h-full max-w-full rounded-2xl object-contain" />
          <X className="absolute right-4 top-4 text-white" />
        </button>
      )}
      <DuelCreate
        open={duelOpen}
        onClose={() => setDuelOpen(false)}
        opponent={otherId}
        name={p.name}
        onCreated={() => {
          setDuelOpen(false);
          void poll();
        }}
      />
    </div>
  );
  return typeof document === 'undefined' ? null : createPortal(body, document.body);
}

// ---------------------------------------------------------------- bubbles
function Bubble({
  m,
  mine,
  duel,
  onOpenPhoto,
  onDelete,
  onDuelChanged,
}: {
  m: DmMessage;
  mine: boolean;
  duel?: Duel;
  onOpenPhoto: (src: string) => void;
  onDelete?: () => void;
  onDuelChanged: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const press = useRef(0);
  const src = m.localUrl ?? m.media ?? undefined;
  const time = new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const holders = {
    onContextMenu: (e: MouseEvent) => {
      if (!onDelete) return;
      e.preventDefault();
      setMenu(true);
    },
    onPointerDown: () => {
      if (!onDelete) return;
      press.current = window.setTimeout(() => setMenu(true), 500);
    },
    onPointerUp: () => window.clearTimeout(press.current),
    onPointerLeave: () => window.clearTimeout(press.current),
  };

  let content: ReactNode;
  if (m.kind === 'duel') {
    content = duel ? <DuelCard duel={duel} onChanged={onDuelChanged} /> : <div className="rounded-2xl bg-raised p-4 text-sm text-muted">Duel challenge</div>;
  } else if (m.meta.expired || (!src && m.kind !== 'text')) {
    content = <div className="rounded-2xl bg-raised px-3 py-2 text-xs italic text-muted">{m.pending ? 'Sending' : 'This media has expired'}</div>;
  } else if (m.kind === 'photo') {
    content = (
      <button onClick={() => src && onOpenPhoto(src)} className="block overflow-hidden rounded-2xl border border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Photo" loading="lazy" className="max-h-80 w-[240px] object-cover sm:w-[260px]" style={{ aspectRatio: m.meta.w && m.meta.h ? `${m.meta.w}/${m.meta.h}` : '4/5' }} />
      </button>
    );
  } else if (m.kind === 'video') {
    content = <video src={src} controls playsInline preload="metadata" className="max-h-80 w-[240px] rounded-2xl border border-white/10 bg-black sm:w-[260px]" style={{ aspectRatio: m.meta.w && m.meta.h ? `${m.meta.w}/${m.meta.h}` : '9/16' }} />;
  } else if (m.kind === 'voice') {
    content = <VoiceBubble src={src!} dur={m.meta.dur ?? 0} mine={mine} seed={m.id} />;
  } else if (m.kind === 'videonote') {
    content = <VideoNoteBubble src={src!} dur={m.meta.dur ?? 0} />;
  } else {
    content = (
      <div className={cx('max-w-[78%] whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug', mine ? 'rounded-br-md bg-lime text-obsidian' : 'rounded-bl-md bg-raised text-zinc-100')} translate="no">
        {m.text}
      </div>
    );
  }

  return (
    <div className={cx('group flex flex-col', mine ? 'items-end' : 'items-start', m.pending && 'opacity-60')} {...holders}>
      {m.kind === 'text' ? content : <div className={cx(m.kind === 'duel' ? 'w-full max-w-[320px]' : '')}>{content}</div>}
      {m.text && m.kind !== 'text' && (
        <div className={cx('mt-1 max-w-[260px] rounded-2xl px-3 py-1.5 text-sm', mine ? 'bg-lime text-obsidian' : 'bg-raised')} translate="no">
          {m.text}
        </div>
      )}
      <span className="mt-0.5 px-1 text-[10px] text-dim">{m.pending ? <Loader2 size={10} className="inline animate-spin" /> : time}</span>
      {menu && onDelete && (
        <div className="mt-1 flex gap-1.5 animate-fade-up">
          <button
            onClick={() => {
              setMenu(false);
              onDelete();
            }}
            className="flex items-center gap-1 rounded-full bg-alert/15 px-2.5 py-1 text-xs font-semibold text-alert"
          >
            <Trash2 size={12} /> Delete
          </button>
          <button onClick={() => setMenu(false)} className="rounded-full bg-raised px-2.5 py-1 text-xs">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

function bars(seed: string, n = 28): number[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    return 0.25 + ((h >>> 16) % 100) / 133 + (i % 5 === 0 ? 0.1 : 0);
  });
}

function VoiceBubble({ src, dur, mine, seed }: { src: string; dur: number; mine: boolean; seed: string }) {
  const a = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [len, setLen] = useState(dur);
  const wave = useMemo(() => bars(seed), [seed]);
  const p = len ? t / len : 0;
  return (
    <div className={cx('flex w-[240px] items-center gap-2.5 rounded-[20px] px-3 py-2.5', mine ? 'rounded-br-md bg-lime text-obsidian' : 'rounded-bl-md bg-raised')}>
      <button
        onClick={() => {
          const el = a.current;
          if (!el) return;
          if (el.paused) void el.play();
          else el.pause();
        }}
        className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full', mine ? 'bg-obsidian text-lime' : 'bg-lime text-obsidian')}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      >
        {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
      </button>
      <div className="flex h-7 flex-1 items-center gap-[2px]">
        {wave.map((v, i) => (
          <span key={i} className="w-[3px] rounded-full transition-colors" style={{ height: `${Math.min(1, v) * 100}%`, background: i / wave.length <= p ? (mine ? '#070b0a' : '#a3e635') : mine ? 'rgba(7,11,10,.3)' : 'rgba(255,255,255,.25)' }} />
        ))}
      </div>
      <span className="num w-9 text-right text-xs">{fmtDur(playing || t ? t : len)}</span>
      <audio
        ref={a}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setT(0);
        }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setLen(e.currentTarget.duration)}
      />
    </div>
  );
}

function VideoNoteBubble({ src, dur }: { src: string; dur: number }) {
  const v = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [p, setP] = useState(0);
  const R = 92;
  const C = 2 * Math.PI * R;
  return (
    <button
      onClick={() => {
        const el = v.current;
        if (!el) return;
        if (el.paused) {
          el.muted = false;
          void el.play();
        } else el.pause();
      }}
      className="relative h-[196px] w-[196px] rounded-full"
      aria-label={playing ? 'Pause video note' : 'Play video note'}
    >
      <video
        ref={v}
        src={src}
        playsInline
        preload="metadata"
        className="h-full w-full rounded-full border-2 border-white/10 bg-black object-cover"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setP(0);
        }}
        onTimeUpdate={(e) => setP(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
      />
      <svg className="pointer-events-none absolute inset-0 -rotate-90" viewBox="0 0 196 196">
{p > 0 && (<circle cx="98" cy="98" r={R} fill="none" stroke="#a3e635" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} style={{ transition: 'stroke-dashoffset .2s linear' }} />)}
      </svg>
      {!playing && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-black/50 text-white backdrop-blur">
            <Play size={20} className="ml-0.5" />
          </span>
        </span>
      )}
      {dur > 0 && !playing && <span className="num absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">{fmtDur(dur)}</span>}
    </button>
  );
}

// ---------------------------------------------------------------- composer
function Composer({
  onText,
  onMedia,
}: {
  onText: (t: string) => Promise<void>;
  onMedia: (kind: 'photo' | 'video' | 'voice' | 'videonote', blob: Blob, meta: { dur?: number; w?: number; h?: number }) => Promise<void>;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [recording, setRecording] = useState<null | { started: number }>(null);
  const [videoNote, setVideoNote] = useState(false);
  const [now, setNow] = useState(Date.now());
  const fileRef = useRef<HTMLInputElement>(null);
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[]; cancel: boolean } | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(t);
  }, [recording]);

  const elapsed = recording ? (now - recording.started) / 1000 : 0;
  useEffect(() => {
    if (recording && elapsed >= 60) stopVoice(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed >= 60]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    if (ta.current) ta.current.style.height = '';
    await onText(t);
  };

  const startVoice = async () => {
    const mime = pickMime('audio');
    if (!mime || !navigator.mediaDevices?.getUserMedia) {
      toast('Voice notes are not supported in this browser', 'red');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mr = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 48_000 });
      const r = { mr, stream, chunks: [] as Blob[], cancel: false };
      rec.current = r;
      const started = Date.now();
      mr.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        setRecording(null);
        if (r.cancel) return;
        const dur = (Date.now() - started) / 1000;
        if (dur < 0.8) {
          toast('Hold on a little longer to record', 'cyan');
          return;
        }
        void onMedia('voice', new Blob(r.chunks, { type: mime }), { dur });
      };
      mr.start(250);
      setNow(Date.now());
      setRecording({ started });
    } catch {
      toast('Allow the microphone to record a voice note', 'red');
    }
  };
  const stopVoice = (cancel: boolean) => {
    const r = rec.current;
    if (!r) return;
    r.cancel = cancel;
    if (r.mr.state !== 'inactive') r.mr.stop();
  };
  useEffect(() => () => stopVoice(true), []);

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      if (f.type.startsWith('image/')) {
        const { blob, w, h } = await compressPhoto(f);
        await onMedia('photo', blob, { w, h });
      } else if (f.type.startsWith('video/')) {
        if (f.size > MAX_UPLOAD) {
          toast('Videos can be up to 4 MB. Trim it, or record a video note instead', 'red');
          return;
        }
        const info = await videoInfo(f);
        await onMedia('video', f, info);
      } else toast('Send a photo or a video', 'red');
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (recording) {
    return (
      <div className="flex items-center gap-3 border-t border-line px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <button onClick={() => stopVoice(true)} className="grid h-11 w-11 place-items-center rounded-full bg-alert/15 text-alert" aria-label="Cancel voice note">
          <Trash2 size={18} />
        </button>
        <div className="flex flex-1 items-center gap-2 rounded-full bg-raised px-4 py-3">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-alert" />
          <span className="num text-base">{fmtDur(elapsed)}</span>
          <span className="ml-auto text-xs text-muted">Recording, max 1 minute</span>
        </div>
        <button onClick={() => stopVoice(false)} className="grid h-11 w-11 place-items-center rounded-full bg-lime text-obsidian" aria-label="Send voice note">
          <Send size={18} />
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-end gap-2 border-t border-line px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <button onClick={() => fileRef.current?.click()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raised text-zinc-300" aria-label="Send a photo or video">
          <ImagePlus size={19} />
        </button>
        <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => void pickFile(e.target.files?.[0])} />
        <textarea
          ref={ta}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            e.target.style.height = '';
            e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder="Message"
          maxLength={2000}
          className="input max-h-[120px] min-h-11 flex-1 resize-none rounded-[22px] py-2.5 leading-snug"
        />
        {text.trim() ? (
          <button onClick={() => void send()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lime text-obsidian transition-transform active:scale-90" aria-label="Send message">
            <Send size={18} />
          </button>
        ) : (
          <>
            <button onClick={() => setVideoNote(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raised text-zinc-300" aria-label="Record a video note">
              <Video size={19} />
            </button>
            <button onClick={() => void startVoice()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lime text-obsidian transition-transform active:scale-90" aria-label="Record a voice note">
              <Mic size={19} />
            </button>
          </>
        )}
      </div>
      {videoNote && (
        <VideoNoteRecorder
          onClose={() => setVideoNote(false)}
          onSend={(blob, dur) => {
            setVideoNote(false);
            void onMedia('videonote', blob, { dur, w: 480, h: 480 });
          }}
        />
      )}
    </>
  );
}

/** Round selfie video, up to 30 seconds, like a WhatsApp video message. */
function VideoNoteRecorder({ onClose, onSend }: { onClose: () => void; onSend: (blob: Blob, dur: number) => void }) {
  const toast = useToast();
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const [phase, setPhase] = useState<'ready' | 'rec' | 'review'>('ready');
  const [started, setStarted] = useState(0);
  const [now, setNow] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; dur: number } | null>(null);
  const MAX = 30;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }, audio: { echoCancellation: true } });
        if (!alive) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        if (live.current) {
          live.current.srcObject = s;
          await live.current.play().catch(() => undefined);
        }
      } catch {
        toastRef.current('Allow the camera and microphone to record a video note', 'red');
        closeRef.current();
      }
    })();
    return () => {
      alive = false;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== 'rec') return;
    const t = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [phase]);
  const elapsed = phase === 'rec' ? (now - started) / 1000 : 0;
  useEffect(() => {
    if (phase === 'rec' && elapsed >= MAX) rec.current?.stop();
  }, [elapsed, phase]);

  const start = () => {
    const mime = pickMime('video');
    if (!mime || !stream.current) {
      toast('Video notes are not supported in this browser', 'red');
      return;
    }
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream.current, { mimeType: mime, videoBitsPerSecond: 650_000, audioBitsPerSecond: 64_000 });
    const t0 = Date.now();
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      setClip({ blob, url: URL.createObjectURL(blob), dur: (Date.now() - t0) / 1000 });
      setPhase('review');
    };
    rec.current = mr;
    mr.start(500);
    setStarted(t0);
    setNow(t0);
    setPhase('rec');
  };

  const R = 140;
  const C = 2 * Math.PI * (R + 4);
  const p = Math.min(1, elapsed / MAX);

  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-8 bg-black/90 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Video note">
      <button onClick={onClose} className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Close">
        <X size={20} />
      </button>
      <div className="relative h-[300px] w-[300px]">
        {phase === 'review' && clip ? (
          <video src={clip.url} autoPlay loop playsInline className="h-full w-full rounded-full object-cover" />
        ) : (
          <video ref={live} muted playsInline className="h-full w-full -scale-x-100 rounded-full bg-zinc-900 object-cover" />
        )}
        <svg className="pointer-events-none absolute -inset-[10px] -rotate-90" viewBox="0 0 300 300" style={{ width: 320, height: 320 }}>
          <circle cx="150" cy="150" r={R + 4} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="5" />
          {p > 0 && <circle cx="150" cy="150" r={R + 4} fill="none" stroke="#a3e635" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />}
        </svg>
      </div>
      <div className="num text-lg text-white">{phase === 'rec' ? `${fmtDur(elapsed)} / ${fmtDur(MAX)}` : phase === 'review' && clip ? fmtDur(clip.dur) : 'Up to 30 seconds'}</div>
      <div className="flex items-center gap-6">
        {phase === 'ready' && (
          <button onClick={start} className="grid h-[76px] w-[76px] place-items-center rounded-full border-[5px] border-white" aria-label="Start recording">
            <span className="h-14 w-14 rounded-full bg-alert" />
          </button>
        )}
        {phase === 'rec' && (
          <button onClick={() => rec.current?.stop()} className="grid h-[76px] w-[76px] place-items-center rounded-full border-[5px] border-white" aria-label="Stop recording">
            <Square size={26} className="fill-alert text-alert" />
          </button>
        )}
        {phase === 'review' && clip && (
          <>
            <button
              onClick={() => {
                URL.revokeObjectURL(clip.url);
                setClip(null);
                setPhase('ready');
                if (live.current && stream.current) {
                  live.current.srcObject = stream.current;
                  void live.current.play().catch(() => undefined);
                }
              }}
              className="btn-ghost h-12 px-5"
            >
              <RotateCcw size={16} /> Retake
            </button>
            <button onClick={() => onSend(clip.blob, clip.dur)} className="btn-primary h-12 px-6">
              <Send size={16} /> Send
            </button>
          </>
        )}
      </div>
      {phase === 'ready' && (
        <p className="flex items-center gap-1.5 text-xs text-white/60">
          <Camera size={13} /> Front camera, tap the red button to start
        </p>
      )}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- duels
function DuelCard({ duel, compact = false, onChanged }: { duel: Duel; compact?: boolean; onChanged: () => void }) {
  const { state } = useStore();
  const person = usePerson();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const me = state.user.id;
  const iAmChallenger = duel.challenger === me;
  const meScore = iAmChallenger ? duel.scoreA : duel.scoreB;
  const themScore = iAmChallenger ? duel.scoreB : duel.scoreA;
  const otherId = iAmChallenger ? duel.opponent : duel.challenger;
  const other = person(otherId);
  const info = METRIC_INFO[duel.metric];
  const max = Math.max(1, meScore ?? 0, themScore ?? 0);
  const left = duel.endsAt ? Math.max(0, new Date(duel.endsAt).getTime() - Date.now()) : 0;
  const leftText = left > 86_400_000 ? `${Math.ceil(left / 86_400_000)} days left` : left > 3_600_000 ? `${Math.ceil(left / 3_600_000)} h left` : 'Ends soon';

  const respond = async (accept: boolean) => {
    setBusy(true);
    try {
      await api('POST', `/api/duels/${duel.id}/respond`, { accept });
      toast(accept ? 'Duel on. Go train!' : 'Duel declined', accept ? 'lime' : 'cyan');
      onChanged();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    try {
      await api('POST', `/api/duels/${duel.id}/cancel`);
      onChanged();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };

  const row = (label: string, v: number | null, mine: boolean, win: boolean) => (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1 font-semibold">
          {win && <Crown size={12} className="text-amber" />}
          <span translate={mine ? undefined : 'no'}>{label}</span>
        </span>
        <span className="num text-base">
          {v ?? 0} <span className="text-[11px] text-muted">{info.unit}</span>
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/30">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${((v ?? 0) / max) * 100}%`, background: mine ? '#a3e635' : '#f59e0b' }} />
      </div>
    </div>
  );

  return (
    <div className="relative overflow-hidden rounded-[22px] border border-amber/25 p-4" style={{ background: 'linear-gradient(140deg, rgba(245,158,11,.16), rgba(12,19,17,.85) 55%)' }}>
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-amber/20 text-amber">
          <Swords size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{info.label}</div>
          <div className="text-[11px] text-muted">
            {duel.days === 1 ? '1 day duel' : `${duel.days} day duel`}
            {duel.stake && (
              <>
                {' · '}
                <span translate="no">{duel.stake}</span>
              </>
            )}
          </div>
        </div>
        <span className={cx('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', duel.status === 'active' ? 'bg-lime/15 text-lime' : duel.status === 'pending' ? 'bg-amber/15 text-amber' : 'bg-white/10 text-muted')}>
          {duel.status === 'active' ? 'Live' : duel.status === 'pending' ? 'Pending' : duel.status === 'done' ? 'Finished' : 'Declined'}
        </span>
      </div>

      {(duel.status === 'active' || duel.status === 'done') && (
        <div className="mt-3 grid gap-2">
          {row('You', meScore, true, duel.status === 'done' && duel.winner === me)}
          {row(other.name.split(' ')[0], themScore, false, duel.status === 'done' && duel.winner === otherId)}
          <div className="text-[11px] text-muted">{duel.status === 'active' ? leftText : duel.winner === me ? 'You won this duel' : duel.winner ? `${other.name.split(' ')[0]} won this duel` : 'It ended in a draw'}</div>
        </div>
      )}

      {duel.status === 'pending' && !compact && (
        <div className="mt-3 flex gap-2">
          {iAmChallenger ? (
            <>
              <span className="flex-1 self-center text-xs text-muted">{`Waiting for ${other.name.split(' ')[0]} to accept`}</span>
              <button disabled={busy} onClick={() => void cancel()} className="btn-ghost px-3 py-1.5 text-xs">
                Cancel
              </button>
            </>
          ) : (
            <>
              <button disabled={busy} onClick={() => void respond(false)} className="btn-ghost flex-1 py-2 text-xs">
                Decline
              </button>
              <button disabled={busy} onClick={() => void respond(true)} className="btn-primary flex-1 py-2 text-xs">
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Swords size={14} />} Accept
              </button>
            </>
          )}
        </div>
      )}
      {duel.status === 'pending' && compact && <div className="mt-2 text-xs text-muted">{iAmChallenger ? `Waiting for ${other.name.split(' ')[0]}` : 'Open the chat to accept'}</div>}
    </div>
  );
}

function DuelCreate({ open, onClose, opponent, name, onCreated }: { open: boolean; onClose: () => void; opponent: string; name: string; onCreated: () => void }) {
  const toast = useToast();
  const [metric, setMetric] = useState<DuelMetric>('sessions');
  const [days, setDays] = useState(7);
  const [stake, setStake] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      await api('POST', '/api/duels', { opponentId: opponent, metric, days, stake });
      toast('Duel sent', 'lime');
      setStake('');
      onCreated();
    } catch (e) {
      toast(errorText(e), 'red');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="New Duel" subtitle={`Challenge ${name.split(' ')[0]}, scores come from logged workouts`} size="sm">
      <div className="grid gap-4 p-5">
        <div>
          <div className="label">What counts</div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(Object.keys(METRIC_INFO) as DuelMetric[]).map((m) => (
              <button key={m} onClick={() => setMetric(m)} className={cx('rounded-2xl border p-3 text-left text-sm transition-colors', metric === m ? 'border-lime/60 bg-lime/10 text-lime' : 'border-line bg-raised/50')}>
                {METRIC_INFO[m].label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label">How long</div>
          <div className="mt-1 flex gap-2">
            {[1, 3, 7, 14].map((d) => (
              <button key={d} onClick={() => setDays(d)} className={cx('chip flex-1 justify-center', days === d && 'chip-on')}>
                {d === 1 ? '1 day' : `${d} days`}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="stake">
            Loser treats (optional)
          </label>
          <input id="stake" className="input mt-1" placeholder="e.g. Es kopi susu" value={stake} maxLength={80} onChange={(e) => setStake(e.target.value)} />
        </div>
        <button className="btn-primary h-12" disabled={busy} onClick={() => void create()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Swords size={16} />} Send Challenge
        </button>
      </div>
    </Modal>
  );
}
