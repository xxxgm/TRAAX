'use client';

import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  Cloud,
  CloudOff,
  Dumbbell,
  Home,
  LayoutGrid,
  ListOrdered,
  Loader2,
  LogOut,
  Plus,
  Search,
  Settings,
  Trophy,
  User,
  Users,
  UtensilsCrossed,
  X,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, errorText } from '@/lib/api';
import { EXERCISES } from '@/lib/exercises';
import { RESTAURANTS } from '@/lib/restaurants';
import { useNow, useStore, type SyncStatus } from '@/lib/store';
import type { Exercise, NotificationKind } from '@/lib/types';
import { cx, fmtClock, timeAgo } from '@/lib/utils';
import { ExerciseModal } from './ExerciseModal';
import { LiveBroadcaster } from './LiveSync';
import { Logo, Monogram } from './Logo';
import { GpsEngine } from './LiveTracking';
import { LangSync } from './LangSwitch';
import { LiquidGlassTabBar, type LiquidTab } from './ui/liquid-glass-tab-bar';
import { RestAlertModal, RestIsland, RestSheet, RestWatcher, useRest } from './RestTimer';
import { SummaryModal } from './Share';
import { Avatar, avatarUrl, Modal, useToast } from './ui';

export const NAV = [
  { href: '/', label: 'Today', icon: Home },
  { href: '/feed', label: 'Social Feed', icon: Users },
  { href: '/chat', label: 'Chats', icon: MessageCircle },
  { href: '/exercises', label: 'Exercises A-Z', icon: ListOrdered },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/challenges', label: 'Challenges', icon: Trophy },
  { href: '/eats', label: 'Bali Eats', icon: UtensilsCrossed },
  { href: '/profile', label: 'Profile', icon: User },
] as const;

function norm(p: string | null) {
  if (!p) return '/';
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p;
}

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
}

function useKey(key: string, fn: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === key) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [key, fn]);
}

export function Shell({ children }: { children: ReactNode }) {
  const path = norm(usePathname());
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { state, sync } = useStore();
  const unread = state.notifications.filter((n) => !n.read).length;
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useKey('/', openSearch);
  const title = NAV.find((n) => isActive(path, n.href))?.label ?? (path === '/workout' ? 'Active Workout' : 'TRAAX');
  const activeIndex = NAV.findIndex((n) => isActive(path, n.href));

  return (
    <div className="min-h-dvh">
      <RestWatcher />
      <LangSync />
      <LiveBroadcaster />
      <GpsEngine />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-white/[0.06] bg-[#070b0a]/80 px-4 py-6 backdrop-blur-xl lg:flex">
        <Link href="/" className="mb-9 mt-1 px-3" aria-label="TRAAX home">
          <Logo size={16} />
        </Link>
        <nav className="relative grid gap-1">
          {activeIndex >= 0 && (
            <span
              className="liquid-lens left-0 right-0 top-0 h-11 transition-transform duration-500"
              style={{ transform: `translateY(${activeIndex * 48}px)`, transitionTimingFunction: 'cubic-bezier(.34,1.4,.64,1)' }}
              aria-hidden
            />
          )}
          {NAV.map((n) => {
            const on = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx('focus-ring group relative flex h-11 items-center gap-3 rounded-full px-4 text-[14px] font-medium transition-colors', on ? 'text-white' : 'text-zinc-400 hover:text-zinc-100')}
              >
                <n.icon size={18} className={cx('transition-transform duration-300 group-hover:scale-110', on ? 'text-lime' : 'text-zinc-500 group-hover:text-zinc-300')} />
                {n.label}
                {n.href === '/feed' && unread > 0 && <span className="num ml-auto rounded-full bg-alert px-1.5 text-[11px] text-white">{unread}</span>}
                {n.href === '/chat' && state.dmUnread > 0 && <span className="num ml-auto rounded-full bg-lime px-1.5 text-[11px] text-obsidian">{state.dmUnread}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto grid gap-2">
          <SidebarWorkoutCard />
          <SyncBadge sync={sync} />
          <Link href="/profile#settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100">
            <Settings size={18} className="text-zinc-500" /> Settings
          </Link>
        </div>
      </aside>

      {/* Desktop top bar */}
      <header className="sticky top-0 z-30 hidden h-16 items-center gap-4 border-b border-white/[0.05] bg-obsidian/60 px-8 backdrop-blur-xl lg:ml-[252px] lg:flex">
        <button onClick={() => setSearchOpen(true)} className="focus-ring flex h-10 w-full max-w-md items-center gap-2.5 rounded-full border border-white/[0.07] bg-surface/70 px-4 text-sm text-dim transition-colors hover:border-white/15">
          <Search size={16} /> Search exercises, people, places
          <kbd className="ml-auto rounded-md border border-line px-1.5 py-0.5 text-[12px] text-muted">/</kbd>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/workout" className="btn-primary h-10">
            <Activity size={16} /> {state.active ? 'Resume Workout' : 'Start Workout'}
          </Link>
          <Link href="/chat" className="focus-ring relative grid h-10 w-10 place-items-center rounded-full border border-white/[0.07] bg-surface/70 text-zinc-300 hover:text-white" aria-label="Chats">
            <MessageCircle size={18} />
            {state.dmUnread > 0 && <span className="num absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1 text-[10px] text-obsidian">{state.dmUnread}</span>}
          </Link>
          <button onClick={() => setNotifOpen(true)} className="focus-ring relative grid h-10 w-10 place-items-center rounded-full border border-white/[0.07] bg-surface/70 text-zinc-300 hover:text-white" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-alert px-1 text-[10px] font-bold text-white">
                <span className="absolute inset-0 animate-ping2 rounded-full bg-alert" />
                <span className="relative">{unread}</span>
              </span>
            )}
          </button>
          <Link href="/profile" aria-label="Profile">
            <Avatar name={state.user.name} me size={38} src={avatarUrl(state.user.id, state.user.avatarV)} />
          </Link>
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/[0.05] bg-obsidian/70 px-4 backdrop-blur-xl lg:hidden">
        {/* Safari draws the page behind the clock, this keeps what scrolls away out of sight there */}
        <span className="pointer-events-none absolute inset-x-0 bottom-full h-40 bg-obsidian" aria-hidden />
        <Link href="/" className="flex items-center gap-2.5" aria-label="TRAAX home">
          {title === 'Today' ? (
            <Logo size={14} />
          ) : (
            <>
              <Monogram size={22} />
              <span className="display text-[19px]">{title}</span>
            </>
          )}
        </Link>
        <div className="ml-auto flex items-center gap-1.5">
          <SyncDot sync={sync} />
          <button onClick={() => setSearchOpen(true)} className="grid h-9 w-9 place-items-center rounded-full text-zinc-300" aria-label="Search">
            <Search size={19} />
          </button>
          <Link href="/chat" className="relative grid h-9 w-9 place-items-center rounded-full text-zinc-300" aria-label="Chats">
            <MessageCircle size={19} />
            {state.dmUnread > 0 && <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-lime px-1 text-[9px] text-obsidian">{state.dmUnread}</span>}
          </Link>
          <button onClick={() => setNotifOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-full text-zinc-300" aria-label="Notifications">
            <Bell size={19} />
            {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-alert" />}
          </button>
          <Link href="/profile" aria-label="Profile">
            <Avatar name={state.user.name} me size={30} src={avatarUrl(state.user.id, state.user.avatarV)} />
          </Link>
        </div>
      </header>

      <main className="lg:ml-[252px]">
        <div key={path} className="mx-auto w-full max-w-[1320px] animate-page-in px-4 pb-[calc(9rem+var(--nb))] pt-5 md:px-6 lg:px-10 lg:pb-28 lg:pt-8">
          {children}
        </div>
      </main>

      <BottomNav path={path} onMore={() => setMoreOpen(true)} />
      <LiveActivity path={path} />
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} path={path} />
      <NotificationsModal open={notifOpen} onClose={() => setNotifOpen(false)} />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <RestAlertModal />
      <RestSheet />
      <RestIsland />
      <SummaryModal />
    </div>
  );
}

function SyncBadge({ sync }: { sync: SyncStatus }) {
  const map = {
    synced: { icon: Cloud, text: 'All changes saved', c: 'text-zinc-500' },
    saving: { icon: Loader2, text: 'Saving', c: 'text-zinc-400' },
    offline: { icon: CloudOff, text: 'Offline, will retry', c: 'text-amber' },
    error: { icon: CloudOff, text: 'Save failed, retrying', c: 'text-alert' },
  }[sync];
  return (
    <div className={cx('flex items-center gap-2 px-3 text-xs', map.c)}>
      <map.icon size={14} className={sync === 'saving' ? 'animate-spin' : ''} /> {map.text}
    </div>
  );
}

function SyncDot({ sync }: { sync: SyncStatus }) {
  if (sync === 'synced') return null;
  return <span className={cx('mr-1 h-2 w-2 rounded-full', sync === 'saving' ? 'animate-pulse2 bg-zinc-400' : sync === 'offline' ? 'bg-amber' : 'bg-alert')} title={sync} />;
}

function SidebarWorkoutCard() {
  const { state } = useStore();
  const now = useNow(1000);
  if (!state.active) {
    return (
      <Link href="/workout" className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-lime/50">
        <span className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-lime/10 blur-2xl transition-opacity group-hover:opacity-100" />
        <div className="t2">Ready to train?</div>
        <div className="mt-1 flex items-center justify-between font-semibold">
          Start Workout <span className="text-lime transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
        </div>
      </Link>
    );
  }
  return (
    <Link href="/workout" className="rounded-2xl border border-lime/40 bg-lime/[0.07] p-3.5">
      <div className="flex items-center gap-2 text-xs text-lime">
        <span className="relative flex h-2 w-2">
          <span className="absolute inset-0 animate-ping2 rounded-full bg-lime" />
          <span className="relative h-2 w-2 rounded-full bg-lime" />
        </span>
        Live session
      </div>
      <div className="mt-1 truncate font-semibold">{state.active.title}</div>
      <div className="num text-3xl">{fmtClock((now - state.active.startedAt) / 1000)}</div>
    </Link>
  );
}

function BottomNav({ path, onMore }: { path: string; onMore: () => void }) {
  const { state } = useStore();
  const moreActive = !['/', '/feed', '/analytics', '/workout'].includes(path);
  const tabs: LiquidTab[] = [
    { key: 'today', href: '/', label: 'Today', icon: <Home size={21} /> },
    { key: 'feed', href: '/feed', label: 'Feed', icon: <Users size={21} /> },
    {
      key: 'workout',
      href: '/workout',
      label: 'Workout',
      ariaLabel: state.active ? 'Resume workout' : 'Start workout',
      accent: true,
      icon: (
        <>
          {state.active && <span className="absolute inset-0 animate-ping2 rounded-full bg-lime" />}
          <span className="relative">{state.active ? <Dumbbell size={22} /> : <Plus size={24} strokeWidth={2.6} />}</span>
        </>
      ),
    },
    { key: 'stats', href: '/analytics', label: 'Stats', icon: <BarChart3 size={21} /> },
    { key: 'more', label: 'More', icon: <LayoutGrid size={21} />, onSelect: onMore },
  ];
  const active = moreActive ? 4 : path === '/workout' ? 2 : isActive(path, '/analytics') ? 3 : isActive(path, '/feed') ? 1 : isActive(path, '/') ? 0 : -1;
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-[var(--nb)] z-40 flex justify-center px-4 pb-3 lg:hidden" aria-label="Primary">
      <LiquidGlassTabBar tabs={tabs} activeIndex={active} className="max-w-md" />
    </nav>
  );
}

function MoreSheet({ open, onClose, path }: { open: boolean; onClose: () => void; path: string }) {
  const { logout, state } = useStore();
  const router = useRouter();
  const go = (h: string) => {
    onClose();
    router.push(h);
  };
  return (
    <Modal open={open} onClose={onClose} title="TRAAX" subtitle={`Signed in as @${state.user.handle}`} size="sm">
      <div className="grid grid-cols-3 gap-2 p-4">
        {NAV.map((n, i) => (
          <button
            key={n.href}
            onClick={() => go(n.href)}
            style={{ animationDelay: `${i * 35}ms` }}
            className={cx('flex flex-col items-center gap-2 rounded-2xl border p-4 text-xs font-medium animate-fade-up', isActive(path, n.href) ? 'border-lime/50 bg-lime/10 text-lime' : 'border-line bg-surface text-zinc-300')}
          >
            <n.icon size={22} />
            <span className="text-center leading-tight">{n.label}</span>
          </button>
        ))}
        <button onClick={() => go('/profile#settings')} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-xs font-medium text-zinc-300 animate-fade-up">
          <Settings size={22} />
          Settings
        </button>
      </div>
      <div className="px-4 pb-5">
        <button
          className="btn-ghost w-full"
          onClick={() => {
            onClose();
            void logout();
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </Modal>
  );
}

function LiveActivity({ path }: { path: string }) {
  const { state } = useStore();
  const now = useNow(1000);
  const rest = useRest();
  if (!state.active || path === '/workout') return null;
  const elapsed = (now - state.active.startedAt) / 1000;
  return (
    <Link
      href="/workout"
      className="glass fixed bottom-[calc(92px+var(--nb))] left-1/2 z-40 flex w-[min(92vw,380px)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 py-2 pl-2 pr-4 shadow-2xl animate-fade-up lg:bottom-6 lg:left-[276px] lg:translate-x-0"
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-lime text-obsidian">
        <Dumbbell size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate t1">{state.active.title}</span>
        <span className="tnum block t2">{rest.active ? `Rest ${fmtClock(rest.remaining)}` : `${state.active.entries.length} ${state.active.entries.length === 1 ? 'exercise' : 'exercises'}`}</span>
      </span>
      <span className="num text-2xl text-lime">{fmtClock(elapsed)}</span>
    </Link>
  );
}

const NOTIF_FILTERS: { id: 'all' | NotificationKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mutual', label: 'Mutuals' },
  { id: 'pr', label: 'PRs' },
  { id: 'invite', label: 'Invites' },
];

function NotificationsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update, refreshSocial } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<'all' | NotificationKind>('all');
  const list = state.notifications.filter((n) => f === 'all' || n.kind === f);

  useEffect(() => {
    if (open) void refreshSocial();
  }, [open, refreshSocial]);

  const markRead = async (ids?: string[]) => {
    update((d) => d.notifications.forEach((n) => (!ids || ids.includes(n.id) ? (n.read = true) : null)));
    try {
      await api('POST', '/api/notifications/read', ids ? { ids } : {});
    } catch (e) {
      toast(errorText(e), 'red');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notifications"
      subtitle="Newest first"
      size="sm"
      footer={
        <button className="btn-ghost w-full" onClick={() => void markRead()} disabled={!state.notifications.some((n) => !n.read)}>
          Mark all as read
        </button>
      }
    >
      <div className="flex gap-1.5 overflow-x-auto px-4 pt-4 no-scrollbar">
        {NOTIF_FILTERS.map((x) => (
          <button key={x.id} className={cx('chip', f === x.id && 'chip-on')} onClick={() => setF(x.id)}>
            {x.label}
          </button>
        ))}
      </div>
      <ul className="grid gap-2 p-4">
        {list.length === 0 && (
          <li className="py-12 text-center">
            <Bell className="mx-auto mb-3 text-zinc-700" size={28} />
            <p className="text-sm text-muted">No notifications yet. Follow people and share workouts to get things moving.</p>
          </li>
        )}
        {list.map((n, i) => {
          const p = n.from ? state.people[n.from] : undefined;
          const isMutual = n.from ? state.friends.some((fr) => fr.id === n.from && fr.status === 'mutual') : false;
          return (
            <li key={n.id} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} className={cx('flex gap-3 rounded-2xl border p-3 animate-fade-up', n.read ? 'border-line bg-surface' : 'border-lime/30 bg-lime/[0.05]')}>
              {p ? (
                <Avatar name={p.name} hue={p.hue} size={36} src={avatarUrl(n.from, p.av)} />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-raised text-lime">
                  <Trophy size={16} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">{n.text}</p>
                <div className="mt-1 t2">{timeAgo(n.at)}</div>
                {n.kind === 'invite' && !n.read && (
                  <div className="mt-2 flex gap-2">
                    <button
                      className="btn-primary px-3 py-1.5 text-xs"
                      onClick={() => {
                        void markRead([n.id]);
                        if (n.from && isMutual)
                          update((d) => {
                            if (d.active) {
                              d.active.together = true;
                              d.active.partnerId = n.from ?? null;
                            }
                          });
                        toast(state.active ? `Training together with ${p?.name ?? 'your mutual'}` : 'Start a workout and switch on Workout Together to sync');
                        onClose();
                        router.push('/workout');
                      }}
                    >
                      Accept
                    </button>
                    <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => void markRead([n.id])}>
                      Decline
                    </button>
                  </div>
                )}
              </div>
              {!n.read && n.kind !== 'invite' && <button className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-lime" aria-label="Mark read" onClick={() => void markRead([n.id])} />}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

interface PersonHit {
  id: string;
  name: string;
  handle: string;
  hue: number;
  av?: number;
}

function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useStore();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [ex, setEx] = useState<Exercise | null>(null);
  const [people, setPeople] = useState<PersonHit[]>([]);
  const all = useMemo(() => [...EXERCISES, ...state.customExercises], [state.customExercises]);
  const term = q.trim().toLowerCase();
  const exs = term ? all.filter((e) => e.name.toLowerCase().includes(term) || !!e.sport?.toLowerCase().includes(term)).slice(0, 8) : [];
  const places = term ? RESTAURANTS.filter((r) => r.name.toLowerCase().includes(term) || r.area.toLowerCase().includes(term)).slice(0, 5) : [];

  useEffect(() => {
    if (term.length < 2) {
      setPeople([]);
      return;
    }
    const t = window.setTimeout(async () => {
      try {
        const res = await api<{ users: PersonHit[] }>('GET', `/api/users/search?q=${encodeURIComponent(term)}`);
        setPeople(res.users.slice(0, 5));
      } catch {
        setPeople([]);
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [term]);

  return (
    <>
      <Modal open={open && !ex} onClose={onClose} bare size="md">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search size={18} className="text-muted" />
          <input autoFocus className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-dim" placeholder="Search exercises, people, places" value={q} onChange={(e) => setQ(e.target.value)} />
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-raised text-zinc-400" aria-label="Close search">
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {!term && <p className="px-3 py-8 text-center text-sm text-muted">Try bench, padel, a username or Ubud</p>}
          {term && exs.length + people.length + places.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No results for “{q}”</p>}
          {exs.length > 0 && <div className="eyebrow px-3 pb-1 pt-2">Exercises</div>}
          {exs.map((e) => (
            <button key={e.id} onClick={() => setEx(e)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-white/5">
              <span className="t1">{e.name}</span>
              <span className="t2 capitalize">
                {e.category} · {e.group}
              </span>
            </button>
          ))}
          {people.length > 0 && <div className="eyebrow px-3 pb-1 pt-3">People</div>}
          {people.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onClose();
                router.push(`/feed#people=${encodeURIComponent(p.handle)}`);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/5"
            >
              <Avatar name={p.name} hue={p.hue} size={30} src={avatarUrl(p.id, p.av)} />
              <span className="t1">{p.name}</span>
              <span className="t2">@{p.handle}</span>
            </button>
          ))}
          {places.length > 0 && <div className="eyebrow px-3 pb-1 pt-3">Bali Eats</div>}
          {places.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                onClose();
                router.push('/eats');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-white/5"
            >
              <span className="t1">{r.name}</span>
              <span className="t2">{r.area}</span>
            </button>
          ))}
        </div>
      </Modal>
      <ExerciseModal ex={ex} onClose={() => setEx(null)} />
    </>
  );
}
