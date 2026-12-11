'use client';

import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  Dumbbell,
  Home,
  LayoutGrid,
  ListOrdered,
  LogOut,
  Plus,
  Search,
  Settings,
  Trophy,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EXERCISES } from '@/lib/exercises';
import { RESTAURANTS } from '@/lib/restaurants';
import { useNow, useStore } from '@/lib/store';
import type { Exercise, NotificationKind } from '@/lib/types';
import { cx, fmtClock, timeAgo } from '@/lib/utils';
import { ExerciseModal } from './ExerciseModal';
import { Logo, Monogram } from './Logo';
import { RestAlertModal, RestWatcher, useRest } from './RestTimer';
import { SummaryModal } from './Share';
import { Avatar, Modal, useToast } from './ui';

export const NAV = [
  { href: '/', label: 'Today', icon: Home },
  { href: '/feed', label: 'Social Feed', icon: Users },
  { href: '/exercises', label: 'Exercises A–Z', icon: ListOrdered },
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

export function Shell({ children }: { children: ReactNode }) {
  const path = norm(usePathname());
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { state } = useStore();
  const unread = state.notifications.filter((n) => !n.read).length;
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useKey('/', openSearch);
  const title = NAV.find((n) => isActive(path, n.href))?.label ?? (path === '/workout' ? 'Active Workout' : 'TRAAX');

  return (
    <div className="min-h-dvh bg-obsidian">
      <RestWatcher />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-[#0d0d0f] px-4 py-5 lg:flex">
        <Link href="/" className="mb-7 px-2">
          <Logo size={30} />
        </Link>
        <nav className="grid gap-1">
          {NAV.map((n) => {
            const on = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx(
                  'focus-ring group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors',
                  on ? 'bg-lime/10 text-lime' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100',
                )}
              >
                <n.icon size={18} className={on ? 'text-lime' : 'text-zinc-500 group-hover:text-zinc-300'} />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto grid gap-2">
          <SidebarWorkoutCard />
          <Link href="/profile#settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100">
            <Settings size={18} className="text-zinc-500" /> Settings
          </Link>
        </div>
      </aside>

      {/* Desktop top bar */}
      <header className="sticky top-0 z-30 hidden h-16 items-center gap-4 border-b border-line bg-obsidian/80 px-8 backdrop-blur-xl lg:ml-[248px] lg:flex">
        <button onClick={() => setSearchOpen(true)} className="focus-ring flex h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 text-sm text-dim hover:border-zinc-600">
          <Search size={16} /> Search exercises, mutuals, places…
          <kbd className="ml-auto rounded-md border border-line px-1.5 py-0.5 text-[10px] text-muted">/</kbd>
        </button>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/workout" className="btn-primary h-10">
            <Activity size={16} /> {state.active ? 'Resume Workout' : 'Start Workout'}
          </Link>
          <button onClick={() => setNotifOpen(true)} className="focus-ring relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-zinc-300 hover:text-white" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && <span className="tnum absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-alert px-1 text-[10px] font-bold text-white">{unread}</span>}
          </button>
          <Link href="/profile" aria-label="Profile">
            <Avatar name={state.user?.name ?? 'Me'} me size={38} />
          </Link>
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line/60 bg-obsidian/80 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <Monogram size={24} />
          <span className="text-[17px] font-bold tracking-tight">{title === 'Today' ? 'TRAAX' : title}</span>
        </Link>
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => setSearchOpen(true)} className="grid h-9 w-9 place-items-center rounded-full text-zinc-300" aria-label="Search">
            <Search size={19} />
          </button>
          <button onClick={() => setNotifOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-full text-zinc-300" aria-label="Notifications">
            <Bell size={19} />
            {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-alert" />}
          </button>
          <Link href="/profile" aria-label="Profile">
            <Avatar name={state.user?.name ?? 'Me'} me size={30} />
          </Link>
        </div>
      </header>

      <main className="lg:ml-[248px]">
        <div className="mx-auto w-full max-w-[1320px] px-4 pb-32 pt-4 md:px-6 lg:px-8 lg:pb-12 lg:pt-6">{children}</div>
      </main>

      <BottomNav path={path} onMore={() => setMoreOpen(true)} />
      <LiveActivity path={path} />
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} path={path} />
      <NotificationsModal open={notifOpen} onClose={() => setNotifOpen(false)} />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <RestAlertModal />
      <SummaryModal />
    </div>
  );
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

function SidebarWorkoutCard() {
  const { state } = useStore();
  const now = useNow(1000);
  if (!state.active) {
    return (
      <Link href="/workout" className="rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-lime/50">
        <div className="text-xs text-muted">Ready to train?</div>
        <div className="mt-1 flex items-center justify-between font-semibold">
          Start Workout <span className="text-lime">↗</span>
        </div>
      </Link>
    );
  }
  return (
    <Link href="/workout" className="rounded-2xl border border-lime/40 bg-lime/[0.07] p-3">
      <div className="flex items-center gap-2 text-xs text-lime">
        <span className="h-2 w-2 animate-pulse2 rounded-full bg-lime" /> Live session
      </div>
      <div className="mt-1 truncate font-semibold">{state.active.title}</div>
      <div className="tnum text-2xl font-bold">{fmtClock((now - state.active.startedAt) / 1000)}</div>
    </Link>
  );
}

function BottomNav({ path, onMore }: { path: string; onMore: () => void }) {
  const { state } = useStore();
  const items = [
    { href: '/', label: 'Today', icon: Home },
    { href: '/feed', label: 'Feed', icon: Users },
    { href: '/analytics', label: 'Stats', icon: BarChart3 },
  ];
  const moreActive = !['/', '/feed', '/analytics', '/workout'].includes(path);
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-3 lg:hidden" aria-label="Primary">
      <div className="glass mb-[max(0px,env(safe-area-inset-bottom))] flex w-full max-w-md items-center justify-between rounded-full border border-white/10 px-2 py-1.5 shadow-[0_10px_40px_rgba(0,0,0,.6)]">
        {items.slice(0, 2).map((n) => (
          <NavBtn key={n.href} href={n.href} label={n.label} icon={n.icon} on={isActive(path, n.href)} />
        ))}
        <Link
          href="/workout"
          aria-label={state.active ? 'Resume workout' : 'Start workout'}
          className={cx('grid h-12 w-12 place-items-center rounded-full bg-lime text-obsidian shadow-[0_0_24px_rgba(163,230,53,.45)] transition-transform active:scale-95', path === '/workout' && 'ring-2 ring-lime/40 ring-offset-2 ring-offset-transparent')}
        >
          {state.active ? <Dumbbell size={22} /> : <Plus size={24} strokeWidth={2.6} />}
        </Link>
        {items.slice(2).map((n) => (
          <NavBtn key={n.href} href={n.href} label={n.label} icon={n.icon} on={isActive(path, n.href)} />
        ))}
        <button onClick={onMore} className={cx('flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium', moreActive ? 'text-lime' : 'text-zinc-400')}>
          <LayoutGrid size={20} />
          More
        </button>
      </div>
    </nav>
  );
}

function NavBtn({ href, label, icon: Icon, on }: { href: string; label: string; icon: typeof Home; on: boolean }) {
  return (
    <Link href={href} className={cx('flex h-12 w-14 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors', on ? 'text-lime' : 'text-zinc-400')}>
      <Icon size={20} />
      {label}
    </Link>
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
    <Modal open={open} onClose={onClose} title="TRAAX" subtitle={`Signed in as @${state.user?.handle}`} size="sm">
      <div className="grid grid-cols-3 gap-2 p-4">
        {NAV.map((n) => (
          <button
            key={n.href}
            onClick={() => go(n.href)}
            className={cx('flex flex-col items-center gap-2 rounded-2xl border p-4 text-xs font-medium', isActive(path, n.href) ? 'border-lime/50 bg-lime/10 text-lime' : 'border-line bg-surface text-zinc-300')}
          >
            <n.icon size={22} />
            <span className="text-center leading-tight">{n.label}</span>
          </button>
        ))}
        <button onClick={() => go('/profile#settings')} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-xs font-medium text-zinc-300">
          <Settings size={22} />
          Settings
        </button>
      </div>
      <div className="px-4 pb-5">
        <button
          className="btn-ghost w-full"
          onClick={() => {
            onClose();
            logout();
          }}
        >
          <LogOut size={16} /> Switch profile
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
      className="glass fixed bottom-[92px] left-1/2 z-40 flex w-[min(92vw,380px)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 py-2 pl-2 pr-4 shadow-2xl animate-fade-up lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0"
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-lime text-obsidian">
        <Dumbbell size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{state.active.title}</span>
        <span className="tnum block text-xs text-muted">{rest.active ? `Rest ${fmtClock(rest.remaining)}` : `${state.active.entries.length} exercises`}</span>
      </span>
      <span className="tnum text-lg font-bold text-lime">{fmtClock(elapsed)}</span>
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
  const { state, update } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<'all' | NotificationKind>('all');
  const list = state.notifications.filter((n) => f === 'all' || n.kind === f);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notifications"
      subtitle="Alerts, newest first"
      size="sm"
      footer={
        <button className="btn-ghost w-full" onClick={() => update((d) => d.notifications.forEach((n) => (n.read = true)))}>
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
        {list.length === 0 && <li className="py-10 text-center text-sm text-muted">Nothing here yet.</li>}
        {list.map((n) => {
          const fr = state.friends.find((x) => x.id === n.from);
          return (
            <li key={n.id} className={cx('flex gap-3 rounded-2xl border p-3', n.read ? 'border-line bg-surface' : 'border-lime/30 bg-lime/[0.05]')}>
              {fr ? <Avatar name={fr.name} hue={fr.hue} size={36} /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-raised text-lime"><Trophy size={16} /></span>}
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">{n.text}</p>
                <div className="mt-1 text-xs text-muted">{timeAgo(n.at)}</div>
                {n.kind === 'invite' && !n.read && (
                  <div className="mt-2 flex gap-2">
                    <button
                      className="btn-primary px-3 py-1.5 text-xs"
                      onClick={() => {
                        update((d) => {
                          const x = d.notifications.find((y) => y.id === n.id);
                          if (x) x.read = true;
                          if (d.active) {
                            d.active.together = true;
                            d.active.partnerId = n.from ?? null;
                          }
                        });
                        toast(`Invite accepted${fr ? ` · training with ${fr.name}` : ''}`);
                        onClose();
                        router.push('/workout');
                      }}
                    >
                      Accept
                    </button>
                    <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => update((d) => { const x = d.notifications.find((y) => y.id === n.id); if (x) x.read = true; })}>
                      Decline
                    </button>
                  </div>
                )}
              </div>
              {!n.read && n.kind !== 'invite' && (
                <button className="h-2 w-2 shrink-0 rounded-full bg-lime" aria-label="Mark read" onClick={() => update((d) => { const x = d.notifications.find((y) => y.id === n.id); if (x) x.read = true; })} />
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useStore();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [ex, setEx] = useState<Exercise | null>(null);
  const all = useMemo(() => [...EXERCISES, ...state.customExercises], [state.customExercises]);
  const term = q.trim().toLowerCase();
  const exs = term ? all.filter((e) => e.name.toLowerCase().includes(term)).slice(0, 8) : all.slice(0, 0);
  const people = term ? state.friends.filter((f) => f.name.toLowerCase().includes(term) || f.handle.includes(term)).slice(0, 4) : [];
  const places = term ? RESTAURANTS.filter((r) => r.name.toLowerCase().includes(term) || r.area.toLowerCase().includes(term)).slice(0, 5) : [];
  return (
    <>
      <Modal open={open && !ex} onClose={onClose} bare size="md">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search size={18} className="text-muted" />
          <input autoFocus className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-dim" placeholder="Search exercises, mutuals, places…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-raised text-zinc-400" aria-label="Close search">
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {!term && <p className="px-3 py-8 text-center text-sm text-muted">Try “bench”, “padel”, “Sarah” or “Ubud”.</p>}
          {term && exs.length + people.length + places.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No results for “{q}”.</p>}
          {exs.length > 0 && <div className="eyebrow px-3 pb-1 pt-2">Exercises</div>}
          {exs.map((e) => (
            <button key={e.id} onClick={() => setEx(e)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-white/5">
              <span className="text-sm font-medium">{e.name}</span>
              <span className="text-xs capitalize text-muted">
                {e.category} · {e.group}
              </span>
            </button>
          ))}
          {people.length > 0 && <div className="eyebrow px-3 pb-1 pt-3">Mutuals</div>}
          {people.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onClose();
                router.push('/feed#mutuals');
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/5"
            >
              <Avatar name={p.name} hue={p.hue} size={30} />
              <span className="text-sm font-medium">{p.name}</span>
              <span className="text-xs text-muted">@{p.handle}</span>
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
              <span className="text-sm font-medium">{r.name}</span>
              <span className="text-xs text-muted">{r.area}</span>
            </button>
          ))}
        </div>
      </Modal>
      <ExerciseModal ex={ex} onClose={() => setEx(null)} />
    </>
  );
}
