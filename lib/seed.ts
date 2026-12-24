import { startOf } from './totals';
import type { AppNotification, Club, ClubEvent, FoodPoll, Friend, PersonalData, Post, Routine, SocialData } from './types';

export const DEFAULT_SETTINGS: PersonalData['settings'] = {
  restDefault: 90,
  autoStart: true,
  sound: true,
  soundType: 'beep',
  volume: 0.7,
  integrations: { appleHealth: false, garmin: false, strava: false },
  notifications: true,
};

export const DEFAULT_TARGETS: PersonalData['targets'] = { kcal: 2400, protein: 150, carbs: 260, fat: 75 };

/** A brand new account starts completely empty. */
export function emptyPersonal(): PersonalData {
  return {
    workouts: [],
    active: null,
    rest: { endsAt: null, duration: 90, pausedLeft: null, alertAt: null },
    routines: [],
    foodLogs: [],
    targets: { ...DEFAULT_TARGETS },
    water: {},
    body: [],
    gear: [],
    settings: { ...DEFAULT_SETTINGS, integrations: { ...DEFAULT_SETTINGS.integrations } },
    customExercises: [],
    soreness: [],
    xp: 0,
    challengeJoined: false,
  };
}

export function emptySocial(): SocialData {
  return { dmUnread: 0, friends: [], people: {}, posts: [], notifications: [], clubs: [], events: [], polls: [] };
}

function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

/** Merge whatever the server returned with defaults so older or partial documents still load. */
export function normalizePersonal(raw: unknown): PersonalData {
  const base = emptyPersonal();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<PersonalData>;
  return {
    workouts: arr(r.workouts),
    active: r.active && typeof r.active === 'object' ? r.active : null,
    rest: r.rest && typeof r.rest === 'object' ? { ...base.rest, ...r.rest } : base.rest,
    routines: arr(r.routines),
    foodLogs: arr(r.foodLogs),
    targets: { ...base.targets, ...(r.targets ?? {}) },
    water: r.water && typeof r.water === 'object' ? r.water : {},
    body: arr(r.body),
    gear: arr(r.gear),
    settings: { ...base.settings, ...(r.settings ?? {}), integrations: { ...base.settings.integrations, ...(r.settings?.integrations ?? {}) } },
    customExercises: arr(r.customExercises),
    soreness: arr(r.soreness),
    xp: typeof r.xp === 'number' ? r.xp : 0,
    challengeJoined: !!r.challengeJoined,
  };
}

export const PERSONAL_KEYS: (keyof PersonalData)[] = [
  'workouts',
  'active',
  'rest',
  'routines',
  'foodLogs',
  'targets',
  'water',
  'body',
  'gear',
  'settings',
  'customExercises',
  'soreness',
  'xp',
  'challengeJoined',
];

export function pickPersonal(s: PersonalData): PersonalData {
  const out = {} as Record<string, unknown>;
  for (const k of PERSONAL_KEYS) out[k] = s[k];
  return out as unknown as PersonalData;
}

/** Ready-made starting points a new user can add with one tap. */
export const ROUTINE_TEMPLATES: Routine[] = [
  {
    id: 'tpl_push',
    name: 'Push Day',
    accent: 'lime',
    source: 'TRAAX template',
    items: [
      { exerciseId: 'barbell-bench-press', sets: 4, reps: 8, weight: 40 },
      { exerciseId: 'incline-dumbbell-press', sets: 3, reps: 10, weight: 14 },
      { exerciseId: 'overhead-press', sets: 3, reps: 8, weight: 25 },
      { exerciseId: 'lateral-raise', sets: 3, reps: 12, weight: 6 },
      { exerciseId: 'tricep-pushdown', sets: 3, reps: 12, weight: 15 },
    ],
  },
  {
    id: 'tpl_pull',
    name: 'Pull Day',
    accent: 'lime',
    source: 'TRAAX template',
    items: [
      { exerciseId: 'deadlift', sets: 3, reps: 5, weight: 60 },
      { exerciseId: 'lat-pulldown', sets: 4, reps: 10, weight: 35 },
      { exerciseId: 'barbell-row', sets: 3, reps: 8, weight: 35 },
      { exerciseId: 'face-pull', sets: 3, reps: 15, weight: 12.5 },
      { exerciseId: 'barbell-curl', sets: 3, reps: 10, weight: 20 },
    ],
  },
  {
    id: 'tpl_legs',
    name: 'Leg Day',
    accent: 'lime',
    source: 'TRAAX template',
    items: [
      { exerciseId: 'back-squat', sets: 4, reps: 6, weight: 50 },
      { exerciseId: 'romanian-deadlift', sets: 3, reps: 8, weight: 40 },
      { exerciseId: 'leg-press', sets: 3, reps: 12, weight: 80 },
      { exerciseId: 'lying-leg-curl', sets: 3, reps: 12, weight: 25 },
      { exerciseId: 'standing-calf-raise', sets: 3, reps: 15, weight: 30 },
    ],
  },
  {
    id: 'tpl_cardio',
    name: 'Cardio & Padel Burn',
    accent: 'cyan',
    source: 'TRAAX template',
    items: [
      { exerciseId: 'outdoor-run', sets: 1, reps: 1 },
      { exerciseId: 'padel', sets: 1, reps: 1 },
      { exerciseId: 'plank', sets: 3, reps: 1 },
    ],
  },
];

// ---------------------------------------------------------------- social normalisers
interface FriendDto {
  id: string;
  name: string;
  handle: string;
  hue: number;
  av?: number;
  dev?: boolean;
  gym: string;
  xp: number;
  status: Friend['status'];
  stats: { streak?: number; weeklyVolume?: number; workouts?: number; heat?: number[] };
  live: Friend['live'];
  lastSeenAt: string | null;
}

export function toFriend(d: FriendDto): Friend {
  const online = !!d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() < 5 * 60_000;
  const heat = Array.isArray(d.stats?.heat) ? d.stats.heat.slice(-84) : [];
  // an account that has not saved since it got its start still sends the old numbers
  const start = startOf(d.handle);
  const early = !!start && (d.stats?.workouts ?? 0) < start.workouts;
  return {
    id: d.id,
    name: d.name,
    handle: d.handle,
    hue: d.hue,
    av: d.av ?? 0,
    dev: !!d.dev,
    status: d.status,
    gym: d.gym || '',
    xp: d.xp ?? 0,
    streak: early ? start.weeks : (d.stats?.streak ?? 0),
    weeklyVolume: d.stats?.weeklyVolume ?? 0,
    workouts: early ? start.workouts : (d.stats?.workouts ?? 0),
    heat: heat.length === 84 ? heat : [...Array(84 - heat.length).fill(0), ...heat],
    online: online || !!d.live,
    activity: d.live ? `${d.live.activity || d.live.title || 'Training'}` : online ? 'Online now' : 'Offline',
    live: d.live ?? null,
    lastSeenAt: d.lastSeenAt,
  };
}

export interface SocialDto {
  meId: string;
  dmUnread?: number;
  friends: FriendDto[];
  people: SocialData['people'];
  posts: Post[];
  notifications: AppNotification[];
  clubs: Club[];
  events: ClubEvent[];
  polls: FoodPoll[];
}

/** Map the signed-in user's id to 'me' so views can compare authors simply. */
export function toSocial(d: SocialDto): SocialData {
  const me = (id: string) => (id === d.meId ? 'me' : id);
  return {
    dmUnread: d.dmUnread ?? 0,
    friends: d.friends.map(toFriend),
    people: d.people ?? {},
    posts: d.posts.map((p) => ({ ...p, author: me(p.author), exercises: Array.isArray(p.exercises) ? p.exercises : [], comments: p.comments.map((c) => ({ ...c, author: me(c.author) })) })),
    notifications: d.notifications,
    clubs: d.clubs,
    events: d.events,
    polls: d.polls.map((p) => ({ ...p, owner: me(p.owner), options: p.options.map((o) => ({ ...o, voters: o.voters.map(me) })) })),
  };
}
