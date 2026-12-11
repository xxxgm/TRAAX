import type {
  AppNotification,
  AppState,
  BodyEntry,
  ChatMessage,
  Club,
  ClubEvent,
  FoodLog,
  FoodPoll,
  Friend,
  Gear,
  Post,
  Routine,
  SetRow,
  SetTag,
  UserProfile,
  WorkoutEntry,
  WorkoutLog,
} from './types';
import { addDays, bestE1RM, dayKey, DAY_MS, epley, mulberry32, startOfDay, workoutCalories, workoutVolume } from './utils';

export const STORAGE_KEY = 'traax_app_state_v1';

let counter = 0;
const id = (p: string) => `${p}_${(++counter).toString(36)}`;

function sets(rand: () => number, weight: number, reps: number, n: number, opts: { warm?: boolean; failLast?: boolean } = {}): SetRow[] {
  const out: SetRow[] = [];
  if (opts.warm) out.push({ id: id('s'), weight: Math.round((weight * 0.5) / 2.5) * 2.5, reps: 10, done: true, tag: 'W' });
  for (let i = 0; i < n; i++) {
    const r = Math.max(1, reps - (i === n - 1 && rand() > 0.5 ? 1 : 0));
    const tag: SetTag = opts.failLast && i === n - 1 ? 'F' : 'N';
    out.push({ id: id('s'), weight, reps: r, done: true, tag });
  }
  return out;
}

function round25(n: number) {
  return Math.round(n / 2.5) * 2.5;
}

type Kind = 'push' | 'pull' | 'legs' | 'run' | 'padel' | 'cycle' | 'basket';

function buildEntries(kind: Kind, rand: () => number, p: number): { title: string; entries: WorkoutEntry[]; minutes: number; hr?: number } {
  switch (kind) {
    case 'push':
      return {
        title: 'Push Day',
        minutes: 62 + Math.round(rand() * 12),
        entries: [
          { id: id('e'), exerciseId: 'barbell-bench-press', sets: sets(rand, round25(72 * p), 6, 4, { warm: true }), rpe: 8 },
          { id: id('e'), exerciseId: 'incline-dumbbell-press', sets: sets(rand, round25(24 * p), 10, 3) },
          { id: id('e'), exerciseId: 'overhead-press', sets: sets(rand, round25(40 * p), 8, 3), rpe: 8 },
          { id: id('e'), exerciseId: 'lateral-raise', sets: sets(rand, 10, 12, 3), supersetId: 'ss-push' },
          { id: id('e'), exerciseId: 'tricep-pushdown', sets: sets(rand, round25(25 * p), 12, 3, { failLast: true }), supersetId: 'ss-push' },
        ],
      };
    case 'pull':
      return {
        title: 'Pull Day',
        minutes: 58 + Math.round(rand() * 12),
        entries: [
          { id: id('e'), exerciseId: 'deadlift', sets: sets(rand, round25(115 * p), 5, 3, { warm: true }), rpe: 9 },
          { id: id('e'), exerciseId: 'lat-pulldown', sets: sets(rand, round25(55 * p), 10, 4) },
          { id: id('e'), exerciseId: 'barbell-row', sets: sets(rand, round25(62 * p), 8, 3) },
          { id: id('e'), exerciseId: 'face-pull', sets: sets(rand, 20, 15, 3) },
          { id: id('e'), exerciseId: 'barbell-curl', sets: sets(rand, round25(30 * p), 10, 3, { failLast: true }) },
        ],
      };
    case 'legs':
      return {
        title: 'Leg Day',
        minutes: 66 + Math.round(rand() * 10),
        entries: [
          { id: id('e'), exerciseId: 'back-squat', sets: sets(rand, round25(92 * p), 6, 4, { warm: true }), rpe: 8 },
          { id: id('e'), exerciseId: 'romanian-deadlift', sets: sets(rand, round25(80 * p), 8, 3) },
          { id: id('e'), exerciseId: 'leg-press', sets: sets(rand, round25(160 * p), 12, 3) },
          { id: id('e'), exerciseId: 'lying-leg-curl', sets: sets(rand, round25(40 * p), 12, 3) },
          { id: id('e'), exerciseId: 'standing-calf-raise', sets: sets(rand, 60, 15, 3) },
        ],
      };
    case 'run': {
      const km = Math.round((5 + rand() * 4) * 10) / 10;
      const pace = 330 - (p - 1) * 200 + rand() * 25;
      return {
        title: 'Morning Run',
        minutes: Math.round((km * pace) / 60),
        hr: 148 + Math.round(rand() * 14),
        entries: [
          {
            id: id('e'),
            exerciseId: 'outdoor-run',
            sets: [],
            cardio: { distanceKm: km, durationSec: Math.round(km * pace), avgHr: 148 + Math.round(rand() * 14), elevationM: 30 + Math.round(rand() * 60), tracking: false, startedAt: null },
          },
        ],
      };
    }
    case 'cycle': {
      const km = Math.round((22 + rand() * 18) * 10) / 10;
      const speed = 25 + rand() * 4;
      return {
        title: 'Sunset Ride',
        minutes: Math.round((km / speed) * 60),
        hr: 138 + Math.round(rand() * 12),
        entries: [
          {
            id: id('e'),
            exerciseId: 'cycling',
            sets: [],
            cardio: { distanceKm: km, durationSec: Math.round((km / speed) * 3600), avgHr: 138 + Math.round(rand() * 12), elevationM: 120 + Math.round(rand() * 200), tracking: false, startedAt: null },
          },
        ],
      };
    }
    case 'padel': {
      const a = 6;
      const b = 2 + Math.floor(rand() * 4);
      return {
        title: 'Padel Match',
        minutes: 90,
        hr: 142 + Math.round(rand() * 10),
        entries: [
          {
            id: id('e'),
            exerciseId: 'padel',
            sets: [],
            durationMin: 90,
            racket: {
              sets: [
                [a, b],
                [rand() > 0.5 ? 6 : 4, rand() > 0.5 ? 3 : 6],
              ],
              points: [0, 0],
              rallies: 140 + Math.round(rand() * 40),
              smashes: 14 + Math.round(rand() * 12),
              heat: Array.from({ length: 40 }, () => [0.2 + rand() * 0.6, 0.55 + rand() * 0.4] as [number, number]),
            },
          },
        ],
      };
    }
    case 'basket':
      return {
        title: 'Basketball Run',
        minutes: 60,
        hr: 150,
        entries: [
          { id: id('e'), exerciseId: 'basketball', sets: [], court: { points: 12 + Math.round(rand() * 14), sprints: 24 + Math.round(rand() * 12), assists: 3 + Math.round(rand() * 5), durationSec: 3600 } },
        ],
      };
  }
}

const SCHEDULE: (Kind | null)[] = ['push', 'run', 'pull', 'padel', 'legs', 'cycle', null];

function makeWorkout(kind: Kind, date: Date, rand: () => number, p: number, bodyKg: number, history: WorkoutLog[]): WorkoutLog {
  const b = buildEntries(kind, rand, p);
  const durationSec = b.minutes * 60;
  const w: WorkoutLog = {
    id: id('w'),
    title: b.title,
    date: date.toISOString(),
    durationSec,
    entries: b.entries,
    calories: 0,
    volume: workoutVolume(b.entries),
    prs: [],
    avgHr: b.hr,
  };
  if (w.volume > 0) w.calories = Math.max(workoutCalories(b.entries, bodyKg), Math.round(5 * bodyKg * (durationSec / 3600)));
  else w.calories = workoutCalories(b.entries, bodyKg);
  // PR detection vs. history
  for (const e of b.entries) {
    if (!e.sets.length) continue;
    const prev = bestE1RM(history, e.exerciseId);
    const now = Math.max(...e.sets.filter((s) => s.tag !== 'W').map((s) => epley(s.weight, s.reps)));
    if (prev > 0 && now > prev + 0.5) {
      const name = e.exerciseId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      w.prs.push(`${name} · e1RM ${Math.round(now)} kg`);
    }
  }
  return w;
}

export function seedWorkouts(now: Date, bodyKg: number): WorkoutLog[] {
  const rand = mulberry32(20260711);
  const out: WorkoutLog[] = [];
  const today = startOfDay(now);
  // Recent sessions are placed by hours-before-now so the recovery map always shows
  // a realistic mix of fatigued, recovering and fresh muscles.
  const forced: Record<number, { kind: Kind; hoursAgo: number }> = {
    1: { kind: 'push', hoursAgo: 17 },
    2: { kind: 'pull', hoursAgo: 38 },
    3: { kind: 'run', hoursAgo: 62 },
    4: { kind: 'legs', hoursAgo: 88 },
  };
  for (let ago = 92; ago >= 1; ago--) {
    const day = addDays(today, -ago);
    const dow = (day.getDay() + 6) % 7;
    let kind: Kind | null = SCHEDULE[dow];
    const hour = kind === 'run' ? 6 : kind === 'padel' ? 19 : 17;
    let exact: Date | null = null;
    if (forced[ago]) {
      kind = forced[ago].kind;
      exact = new Date(now.getTime() - forced[ago].hoursAgo * 3600000);
    } else if (ago <= 6) {
      kind = ago === 5 ? 'padel' : ago === 6 ? 'cycle' : null;
    } else {
      if (kind === 'cycle' && rand() > 0.5) kind = 'basket';
      if (kind && rand() < 0.16) kind = null;
    }
    if (!kind) continue;
    const p = 1 + 0.12 * (1 - ago / 92);
    const date = exact ?? new Date(day);
    if (!exact) date.setHours(hour, Math.floor(rand() * 50), 0, 0);
    const w = makeWorkout(kind, date, rand, p, bodyKg, out);
    // Combined gym + cardio day occasionally
    if (kind === 'legs' && ago % 3 === 0) {
      w.entries.push({
        id: id('e'),
        exerciseId: 'stationary-bike',
        sets: [],
        cardio: { distanceKm: 8.4, durationSec: 15 * 60, avgHr: 132, elevationM: 0, tracking: false, startedAt: null },
      });
      w.title = 'Leg Day + Bike';
      w.calories += 120;
    }
    out.push(w);
  }
  return out;
}

const NAMES: [string, string, number, string][] = [
  ['Sarah J.', 'sarahj', 340, 'Celebrity Fitness Level 21'],
  ['Ben K.', 'benk', 200, 'Padel Bali Arena'],
  ['Chloe L.', 'chloe.l', 25, 'Gold’s Gym Denpasar'],
  ['Mike R.', 'miker', 160, 'Renon Run Club'],
  ['David L.', 'davidl', 95, 'Iron Masters Gym'],
  ['Alex L.', 'alexl', 280, 'TRAAX Run Club'],
  ['Andi P.', 'andip', 45, 'Padel Squad Denpasar'],
  ['Komang W.', 'komangw', 130, 'Iron Masters Gym'],
  ['Dewi A.', 'dewia', 310, 'Yoga Barn Ubud'],
  ['Putu R.', 'putur', 60, 'Sanur Cycling'],
];

function seedFriends(): Friend[] {
  const rand = mulberry32(77);
  return NAMES.map(([name, handle, hue, gym], i) => ({
    id: `f_${handle}`,
    name,
    handle,
    hue,
    gym,
    status: i < 7 ? 'mutual' : i < 9 ? 'following' : 'follower',
    streak: 2 + Math.floor(rand() * 18),
    xp: 900 + Math.floor(rand() * 2600),
    weeklyVolume: 8000 + Math.floor(rand() * 9000),
    online: i % 3 !== 2,
    activity: ['Resting · 60s', 'Bench Press · Set 3', 'Squatting', 'Padel · Set 2', 'Cooling down', 'Running 4.2 km', 'Idle'][i % 7],
    heat: Array.from({ length: 84 }, () => {
      const r = rand();
      return r < 0.42 ? 0 : r < 0.68 ? 1 : r < 0.88 ? 2 : 3;
    }),
  }));
}

function seedRoutines(): Routine[] {
  return [
    {
      id: 'r_push',
      name: 'Push Day',
      accent: 'lime',
      items: [
        { exerciseId: 'barbell-bench-press', sets: 4, reps: 6, weight: 80 },
        { exerciseId: 'incline-dumbbell-press', sets: 3, reps: 10, weight: 26 },
        { exerciseId: 'overhead-press', sets: 3, reps: 8, weight: 42.5 },
        { exerciseId: 'lateral-raise', sets: 3, reps: 12, weight: 10 },
        { exerciseId: 'tricep-pushdown', sets: 3, reps: 12, weight: 27.5 },
      ],
    },
    {
      id: 'r_pull',
      name: 'Pull Day',
      accent: 'lime',
      items: [
        { exerciseId: 'deadlift', sets: 3, reps: 5, weight: 125 },
        { exerciseId: 'lat-pulldown', sets: 4, reps: 10, weight: 60 },
        { exerciseId: 'barbell-row', sets: 3, reps: 8, weight: 67.5 },
        { exerciseId: 'face-pull', sets: 3, reps: 15, weight: 20 },
        { exerciseId: 'barbell-curl', sets: 3, reps: 10, weight: 32.5 },
      ],
    },
    {
      id: 'r_legs',
      name: 'Leg Day',
      accent: 'lime',
      items: [
        { exerciseId: 'back-squat', sets: 4, reps: 6, weight: 100 },
        { exerciseId: 'romanian-deadlift', sets: 3, reps: 8, weight: 87.5 },
        { exerciseId: 'leg-press', sets: 3, reps: 12, weight: 175 },
        { exerciseId: 'lying-leg-curl', sets: 3, reps: 12, weight: 42.5 },
        { exerciseId: 'standing-calf-raise', sets: 3, reps: 15, weight: 60 },
      ],
    },
    {
      id: 'r_cardio_padel',
      name: 'Cardio & Padel Burn',
      accent: 'cyan',
      items: [
        { exerciseId: 'outdoor-run', sets: 1, reps: 1 },
        { exerciseId: 'padel', sets: 1, reps: 1 },
        { exerciseId: 'plank', sets: 3, reps: 1 },
      ],
    },
  ];
}

function iso(now: Date, minutesAgo: number) {
  return new Date(now.getTime() - minutesAgo * 60000).toISOString();
}

function seedPosts(now: Date, routines: Routine[]): Post[] {
  return [
    {
      id: 'p1',
      author: 'f_sarahj',
      at: iso(now, 42),
      title: 'Chest & Triceps',
      caption: 'Bench felt light today, finally 65 kg for 5x5 🔥',
      kind: 'gym',
      durationMin: 68,
      volume: 9840,
      exercises: [
        { name: 'Bench Press', detail: '5 × 5 · 65 kg' },
        { name: 'Incline Dumbbell Press', detail: '3 × 10 · 20 kg' },
        { name: 'Cable Flyes', detail: '3 × 15 · 12.5 kg' },
        { name: 'Tricep Dips', detail: '3 × 12 · bodyweight' },
      ],
      claps: 48,
      clapped: false,
      comments: [
        { id: 'c1', author: 'f_benk', text: 'Strong! Next stop 70 kg', at: iso(now, 30) },
        { id: 'c2', author: 'f_chloe.l', text: 'Spot me next week?', at: iso(now, 20) },
      ],
      privacy: 'mutuals',
      location: 'Celebrity Fitness Level 21',
      scene: 'gym',
      routine: { ...routines[0], id: 'r_sarah_push', name: "Sarah's Chest & Triceps", source: 'Sarah J.' },
      pr: 'Bench Press 5RM',
    },
    {
      id: 'p2',
      author: 'f_benk',
      at: iso(now, 140),
      title: 'Padel Match',
      caption: 'Sunday smash with the squad. Won 6-4, 6-3 🎾',
      kind: 'sports',
      durationMin: 95,
      volume: 0,
      exercises: [
        { name: 'Padel', detail: '2 sets · 6-4, 6-3' },
        { name: 'Smashes', detail: '22 total' },
      ],
      claps: 31,
      clapped: true,
      comments: [{ id: 'c3', author: 'f_andip', text: 'Rematch Sunday!', at: iso(now, 100) }],
      privacy: 'mutuals',
      location: 'Padel Bali Arena',
      scene: 'padel',
    },
    {
      id: 'p3',
      author: 'f_miker',
      at: iso(now, 300),
      title: 'Run 10 km',
      caption: 'Renon loop before sunrise. Negative split!',
      kind: 'cardio',
      durationMin: 52,
      volume: 0,
      distanceKm: 10.2,
      exercises: [
        { name: 'Outdoor Run', detail: '10.2 km · 5:06 /km' },
        { name: 'Avg Heart Rate', detail: '152 bpm' },
      ],
      claps: 64,
      clapped: false,
      comments: [],
      privacy: 'public',
      location: 'Lapangan Renon',
      scene: 'run',
    },
    {
      id: 'p4',
      author: 'f_chloe.l',
      at: iso(now, 60 * 9),
      title: 'Squat PR',
      caption: 'New squat PR 3 × 80 kg. Legs are gone.',
      kind: 'gym',
      durationMin: 71,
      volume: 11250,
      exercises: [
        { name: 'Back Squat', detail: '3 × 3 · 80 kg' },
        { name: 'Romanian Deadlift', detail: '3 × 8 · 60 kg' },
        { name: 'Bulgarian Split Squat', detail: '3 × 10 · 14 kg' },
      ],
      claps: 87,
      clapped: false,
      comments: [{ id: 'c4', author: 'f_sarahj', text: 'Queen of legs 👑', at: iso(now, 60 * 8) }],
      privacy: 'mutuals',
      location: "Gold's Gym Denpasar",
      scene: 'gym',
      routine: { ...routines[2], id: 'r_chloe_legs', name: "Chloe's Leg Builder", source: 'Chloe L.' },
      pr: 'Back Squat 3RM',
    },
    {
      id: 'p5',
      author: 'f_putur',
      at: iso(now, 60 * 26),
      title: 'Sanur Coastal Ride',
      caption: 'Windy but worth it.',
      kind: 'cardio',
      durationMin: 84,
      volume: 0,
      distanceKm: 36.4,
      exercises: [{ name: 'Cycling', detail: '36.4 km · 26.0 km/h' }],
      claps: 22,
      clapped: false,
      comments: [],
      privacy: 'public',
      location: 'Sanur Bypass',
      scene: 'cycle',
    },
    {
      id: 'p6',
      author: 'f_komangw',
      at: iso(now, 60 * 30),
      title: 'Pickup Basketball',
      caption: 'Full court runs at GOR Ngurah Rai',
      kind: 'sports',
      durationMin: 75,
      volume: 0,
      exercises: [
        { name: 'Basketball', detail: '18 pts · 30 sprint bursts' },
        { name: 'Active Calories', detail: '612 kcal' },
      ],
      claps: 18,
      clapped: false,
      comments: [],
      privacy: 'mutuals',
      location: 'GOR Ngurah Rai',
      scene: 'court',
    },
  ];
}

function seedNotifications(now: Date): AppNotification[] {
  return [
    { id: 'n1', kind: 'pr', text: 'Sarah J. completed Upper Body Workout · new PR', at: iso(now, 40), read: false, from: 'f_sarahj' },
    { id: 'n2', kind: 'mutual', text: 'Ben K. won 6-4 in a Padel Match', at: iso(now, 140), read: false, from: 'f_benk' },
    { id: 'n3', kind: 'invite', text: 'David L. invited you to train together tomorrow 07:00', at: iso(now, 220), read: false, from: 'f_davidl' },
    { id: 'n4', kind: 'mutual', text: 'Chloe L. liked your post', at: iso(now, 60 * 6), read: true, from: 'f_chloe.l' },
    { id: 'n5', kind: 'mutual', text: 'Mike R. completed Leg Day', at: iso(now, 60 * 12), read: true, from: 'f_miker' },
    { id: 'n6', kind: 'system', text: 'Monthly challenge: 12 sessions this month. You are 75% there!', at: iso(now, 60 * 24), read: true },
  ];
}

function seedBody(now: Date): BodyEntry[] {
  const out: BodyEntry[] = [];
  for (let i = 12; i >= 0; i--) {
    const t = (12 - i) / 12;
    out.push({
      date: dayKey(addDays(startOfDay(now), -i * 7)),
      weight: Math.round((78.2 - 1.7 * t + Math.sin(i) * 0.25) * 10) / 10,
      chest: Math.round((102 + 2 * t) * 10) / 10,
      waist: Math.round((88 - 2.5 * t) * 10) / 10,
      arm: Math.round((35 + 1.2 * t) * 10) / 10,
    });
  }
  return out;
}

function seedFood(now: Date): FoodLog[] {
  const t = startOfDay(now);
  const at = (h: number) => new Date(t.getTime() + h * 3600000).toISOString();
  const items: FoodLog[] = [
    { id: 'fl1', name: 'Oatmeal, banana & whey', kcal: 480, protein: 34, carbs: 68, fat: 8, at: at(7), meal: 'Breakfast' },
    { id: 'fl2', name: 'Protein Boost Bowl · OHO Salad Bar', kcal: 520, protein: 38, carbs: 42, fat: 20, at: at(12.5), meal: 'Lunch', source: 'oho-salad-bar' },
    { id: 'fl3', name: 'Greek yoghurt & almonds', kcal: 260, protein: 18, carbs: 14, fat: 14, at: at(15.5), meal: 'Snack' },
  ];
  // past days for history chart
  for (let d = 1; d <= 6; d++) {
    const day = addDays(t, -d);
    const kcal = 2100 + ((d * 137) % 500);
    items.push({
      id: `fl_h${d}`,
      name: 'Daily total (logged)',
      kcal,
      protein: 130 + ((d * 17) % 40),
      carbs: 220 + ((d * 23) % 60),
      fat: 60 + ((d * 7) % 20),
      at: new Date(day.getTime() + 13 * 3600000).toISOString(),
      meal: 'Lunch',
    });
  }
  return items;
}

function seedGear(): Gear[] {
  return [
    { id: 'g1', name: 'Running Shoes · Pegasus 41', kind: 'shoes', usage: 412, limit: 700, unit: 'km' },
    { id: 'g2', name: 'Padel Racket · Bullpadel Vertex', kind: 'racket', usage: 86, limit: 300, unit: 'h' },
    { id: 'g3', name: 'Road Bike · Polygon Strattos', kind: 'bike', usage: 1820, limit: 5000, unit: 'km' },
  ];
}

function seedClubs(): Club[] {
  return [
    { id: 'club_run', name: 'TRAAX Run Club', kind: 'run', members: 168, place: 'Lapangan Renon, Denpasar', joined: true },
    { id: 'club_padel', name: 'Padel Squad Denpasar', kind: 'padel', members: 42, place: 'Padel Bali Arena', joined: true },
    { id: 'club_iron', name: 'Iron Masters Gym', kind: 'gym', members: 121, place: 'Jl. Gatot Subroto, Denpasar', joined: false },
  ];
}

function nextDow(now: Date, dow: number, hour: number) {
  const d = startOfDay(now);
  const diff = (dow - d.getDay() + 7) % 7 || 7;
  const x = addDays(d, diff);
  x.setHours(hour, 0, 0, 0);
  return x.toISOString();
}

function seedEvents(now: Date): ClubEvent[] {
  return [
    {
      id: 'ev1',
      clubId: 'club_padel',
      title: 'Padel Sunday Smash',
      when: nextDow(now, 0, 9),
      place: 'Padel Bali Arena, Court 2',
      slots: 16,
      taken: 11,
      registered: false,
      details: 'Americano format, all levels. Bring water and your racket, balls provided.',
    },
    {
      id: 'ev2',
      clubId: 'club_run',
      title: 'Renon Sunday 10K',
      when: nextDow(now, 0, 6),
      place: 'Lapangan Renon, Gate Utara',
      slots: 60,
      taken: 37,
      registered: true,
      details: 'Two pace groups, 5:30 and 6:30 per km. Coffee after at the park.',
    },
    {
      id: 'ev3',
      clubId: 'club_iron',
      title: 'Deadlift Technique Clinic',
      when: nextDow(now, 6, 16),
      place: 'Iron Masters Gym',
      slots: 12,
      taken: 9,
      registered: false,
      details: 'Coach-led hinge clinic. Video form check included.',
    },
  ];
}

function seedChats(now: Date): ChatMessage[] {
  return [
    { id: 'm1', clubId: 'club_padel', author: 'f_andip', text: 'Court 2 booked for Sunday 9 AM', at: iso(now, 300) },
    { id: 'm2', clubId: 'club_padel', author: 'f_benk', text: 'See you Sunday guys! 🎾', at: iso(now, 280) },
    { id: 'm3', clubId: 'club_run', author: 'f_alexl', text: 'Pace group 5:30 meet at north gate', at: iso(now, 500) },
    { id: 'm4', clubId: 'club_run', author: 'f_miker', text: 'Bringing extra gels for the 10K', at: iso(now, 420) },
  ];
}

function seedPolls(now: Date): FoodPoll[] {
  return [
    {
      id: 'poll1',
      question: 'Where should we eat post-workout?',
      createdAt: iso(now, 35),
      closed: false,
      options: [
        { id: 'o1', restaurantId: 'oho-salad-bar', voters: ['f_sarahj', 'f_chloe.l', 'f_benk'] },
        { id: 'o2', restaurantId: 'nasi-ayam-kedewatan-sangtu', voters: ['f_andip'] },
        { id: 'o3', restaurantId: 'saladan', voters: ['f_davidl'] },
      ],
    },
  ];
}

export const DEFAULT_SETTINGS: AppState['settings'] = {
  restDefault: 90,
  autoStart: true,
  sound: true,
  soundType: 'beep',
  volume: 0.7,
  integrations: { appleHealth: true, garmin: true, strava: false },
  notifications: true,
};

export function buildDemoState(user: UserProfile, now = new Date()): AppState {
  counter = 0;
  const body = seedBody(now);
  const bodyKg = body[body.length - 1].weight;
  const routines = seedRoutines();
  const workouts = seedWorkouts(now, bodyKg);
  const t = startOfDay(now);
  return {
    version: 1,
    user,
    workouts,
    active: null,
    rest: { endsAt: null, duration: 90, pausedLeft: null, alertAt: null },
    routines,
    friends: seedFriends(),
    posts: seedPosts(now, routines),
    notifications: seedNotifications(now),
    foodLogs: seedFood(now),
    targets: { kcal: 2400, protein: 160, carbs: 260, fat: 75 },
    water: { [dayKey(t)]: 5, [dayKey(addDays(t, -1))]: 8, [dayKey(addDays(t, -2))]: 6 },
    body,
    photos: {},
    gear: seedGear(),
    settings: { ...DEFAULT_SETTINGS },
    customExercises: [],
    clubs: seedClubs(),
    events: seedEvents(now),
    chats: seedChats(now),
    polls: seedPolls(now),
    soreness: [],
    xp: 2460,
    challengeJoined: true,
    lastSummaryId: null,
  };
}

export function makeUser(mode: 'member' | 'guest', goal = 'Muscle Gain', level = 'Intermediate'): UserProfile {
  return mode === 'member'
    ? { handle: 'gungmahesa', name: 'Gung Mahesa', mode, goal, level, heightCm: 175, age: 20 }
    : { handle: 'guest', name: 'Guest Athlete', mode, goal, level, heightCm: 172, age: 25 };
}

export function isValidState(x: unknown): x is AppState {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<AppState>;
  return s.version === 1 && Array.isArray(s.workouts) && Array.isArray(s.routines) && typeof s.settings === 'object';
}

export { DAY_MS };
