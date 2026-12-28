import type { PhotoId } from './foodPhotos';
export type Category = 'gym' | 'cardio' | 'sports';

export type Muscle =
  | 'chest'
  | 'frontDelts'
  | 'sideDelts'
  | 'rearDelts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'traps'
  | 'lats'
  | 'upperBack'
  | 'lowerBack'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export type MuscleGroup = 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Glutes' | 'Core' | 'Full Body';

export type PoseKind =
  | 'bench'
  | 'squat'
  | 'hinge'
  | 'pulldown'
  | 'pullup'
  | 'overhead'
  | 'curl'
  | 'extension'
  | 'raise'
  | 'fly'
  | 'plank'
  | 'crunch'
  | 'row'
  | 'lunge'
  | 'pushup'
  | 'bridge'
  | 'run'
  | 'cycle'
  | 'swim'
  | 'swing'
  | 'racket'
  | 'punch'
  | 'jump'
  | 'kick'
  | 'stretch'
  | 'calf'
  | 'carry';

/** How an exercise is logged inside an active session */
export type TrackMode = 'strength' | 'bodyweight' | 'gps' | 'machine' | 'racket' | 'golf' | 'court' | 'duration';

export interface Exercise {
  id: string;
  name: string;
  category: Category;
  group: MuscleGroup;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: string;
  pose: PoseKind;
  track: TrackMode;
  met: number;
  custom?: boolean;
  sport?: string;
}

export type SetTag = 'N' | 'W' | 'D' | 'F';

export interface SetRow {
  id: string;
  weight: number;
  reps: number;
  done: boolean;
  tag: SetTag;
}

export interface CardioData {
  distanceKm: number;
  durationSec: number;
  avgHr: number;
  elevationM: number;
  tracking: boolean;
  startedAt: number | null;
  /** Real GPS route, one array per uninterrupted segment, [lat, lng] rounded to 5 decimals. */
  segments?: [number, number][][];
}

export interface RacketData {
  sets: [number, number][];
  points: [number, number];
  rallies: number;
  smashes: number;
  heat: [number, number][];
}

export interface GolfData {
  par: number[];
  strokes: number[];
  fairways: number;
  greens: number;
}

export interface CourtData {
  points: number;
  sprints: number;
  assists: number;
  durationSec: number;
  /** Set while the match timer runs, so it survives leaving the page */
  startedAt?: number | null;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  sets: SetRow[];
  supersetId?: string;
  rpe?: number;
  cardio?: CardioData;
  racket?: RacketData;
  golf?: GolfData;
  court?: CourtData;
  durationMin?: number;
  note?: string;
}

export interface WorkoutLog {
  id: string;
  title: string;
  date: string;
  durationSec: number;
  entries: WorkoutEntry[];
  calories: number;
  volume: number;
  prs: string[];
  notes?: string;
  avgHr?: number;
  /** When it was posted to the feed, so sharing it again does not give XP twice. */
  postedAt?: string;
  /** Added afterwards with Log Past Workout. Never counts for duels. */
  loggedLater?: boolean;
}

export interface ActiveWorkout {
  id: string;
  title: string;
  startedAt: number;
  entries: WorkoutEntry[];
  together: boolean;
  partnerId: string | null;
  routineId?: string;
}

export interface RoutineItem {
  exerciseId: string;
  sets: number;
  reps: number;
  weight?: number;
}

export interface Routine {
  id: string;
  name: string;
  accent: 'lime' | 'cyan';
  items: RoutineItem[];
  source?: string;
}

export type FriendStatus = 'mutual' | 'following' | 'follower';

export interface LiveGps {
  label: string;
  points: [number, number][];
  distanceKm: number;
  movingSec: number;
  startedAt: number | null;
  tracking: boolean;
  updatedAt: number;
}

export interface LiveStatus {
  title: string;
  activity: string;
  progress: number;
  restEndsAt: number | null;
  partnerId: string | null;
  gps?: LiveGps | null;
}

export interface Friend {
  id: string;
  name: string;
  handle: string;
  hue: number;
  /** Profile photo version, 0 when there is none. */
  av: number;
  /** TRAAX developer, shown with a verified badge. */
  dev: boolean;
  status: FriendStatus | 'none';
  gym: string;
  streak: number;
  xp: number;
  weeklyVolume: number;
  workouts: number;
  online: boolean;
  activity: string;
  heat: number[];
  live: LiveStatus | null;
  lastSeenAt: string | null;
}

export interface PublicStats {
  streak: number;
  weeklyVolume: number;
  workouts: number;
  heat: number[];
  lastWorkoutAt: string | null;
}

export interface Person {
  av?: number;
  dev?: boolean;
  name: string;
  hue: number;
}

export interface Comment {
  id: string;
  author: string;
  text: string;
  at: string;
}

export interface PostExercise {
  name: string;
  detail: string;
}

export interface Post {
  id: string;
  author: string;
  at: string;
  title: string;
  caption: string;
  kind: Category;
  durationMin: number;
  volume: number;
  distanceKm?: number;
  exercises: PostExercise[];
  claps: number;
  clapped: boolean;
  comments: Comment[];
  privacy: 'mutuals' | 'public';
  location: string;
  scene: 'gym' | 'padel' | 'run' | 'court' | 'cycle';
  routine?: Routine;
  pr?: string;
  route?: [number, number][];
  durationSec?: number;
  /** Sides of a dual camera photo stored on the server, for example ['a', 'b'] */
  media?: string[];
  /** Changes when the photo is replaced, so a cached copy is not shown */
  mediaV?: number;
  /** A video clip stored with the post, shown instead of a photo */
  video?: { dur?: number; w?: number; h?: number; v: number };
  /** Set when the caption, photo or video was changed after posting */
  editedAt?: string;
  /** Workout partners tagged in the post, mutuals of the author */
  tags?: string[];
  /** Push, Pull, Legs and so on */
  category?: string;
  /** The photo or video is only for mutuals, even on a public post */
  mediaPrivacy?: 'mutuals';
  /** The TRAAX card picked before posting, shown the same way in the feed */
  card?: { v: 'photo' | 'stats' | 'hero' | 'run' | 'pr' | 'list'; sets?: number; prs?: string[] };
}

export type NotificationKind = 'mutual' | 'pr' | 'invite' | 'system';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  text: string;
  at: string;
  read: boolean;
  from?: string;
}

export interface FoodLog {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  at: string;
  meal: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  source?: string;
  fiber?: number;
  sugar?: number;
  sodium?: number;
}

export interface MacroTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface BodyEntry {
  date: string;
  weight: number;
  chest: number;
  waist: number;
  arm: number;
}

export interface Gear {
  id: string;
  name: string;
  kind: 'shoes' | 'racket' | 'bike' | 'other';
  usage: number;
  limit: number;
  unit: 'km' | 'h';
}

export type SoundType = 'beep' | 'chime' | 'whistle';

export interface Settings {
  restDefault: number;
  autoStart: boolean;
  sound: boolean;
  soundType: SoundType;
  volume: number;
  integrations: { appleHealth: boolean; garmin: boolean; strava: boolean };
  /** App language, chosen when the account is created. */
  language?: 'en' | 'id';
  notifications: boolean;
  /** Countdown beeps in the last three seconds of a rest */
  countdown?: boolean;
  /** Push notification when a rest ends while the phone is locked */
  restPush?: boolean;
}

export interface Club {
  id: string;
  name: string;
  kind: 'run' | 'padel' | 'gym';
  members: number;
  place: string;
  joined: boolean;
  mine?: boolean;
}

export interface ClubEvent {
  id: string;
  clubId: string;
  title: string;
  when: string;
  place: string;
  slots: number;
  taken: number;
  registered: boolean;
  details: string;
}

export interface ChatMessage {
  id: string;
  clubId: string;
  author: string;
  text: string;
  at: string;
}

export interface PollOption {
  id: string;
  restaurantId: string;
  voters: string[];
}

export interface FoodPoll {
  id: string;
  owner: string;
  question: string;
  createdAt: string;
  options: PollOption[];
  closed: boolean;
}

export interface SorenessEntry {
  date: string;
  levels: Partial<Record<Muscle, number>>;
}

export interface RestState {
  endsAt: number | null;
  duration: number;
  pausedLeft: number | null;
  alertAt: number | null;
}

export interface UserProfile {
  id: string;
  email: string;
  handle: string;
  name: string;
  hue: number;
  goal: string;
  level: string;
  gym: string;
  avatarV: number;
  dev: boolean;
  createdAt: string;
}

/** Personal data, saved to the server as one document per user. */
export interface PersonalData {
  workouts: WorkoutLog[];
  active: ActiveWorkout | null;
  rest: RestState;
  routines: Routine[];
  foodLogs: FoodLog[];
  targets: MacroTargets;
  water: Record<string, number>;
  body: BodyEntry[];
  gear: Gear[];
  settings: Settings;
  customExercises: Exercise[];
  soreness: SorenessEntry[];
  xp: number;
  challengeJoined: boolean;
}

/** Shared data, loaded from the social API for the signed-in user. */
export interface SocialData {
  /** unread direct messages */
  dmUnread: number;
  friends: Friend[];
  people: Record<string, Person>;
  posts: Post[];
  notifications: AppNotification[];
  clubs: Club[];
  events: ClubEvent[];
  polls: FoodPoll[];
}

export interface AppState extends PersonalData, SocialData {
  version: 1;
  user: UserProfile;
  photos: { before?: string; after?: string };
  lastSummaryId: string | null;
}

export type Area = 'Denpasar' | 'Badung' | 'Jimbaran' | 'Gianyar' | 'Klungkung';
export type FoodTag = 'High Protein' | 'Clean Eating' | 'Balinese' | 'Cafe';

export interface MenuItem {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  photo?: PhotoId;
}

export interface Restaurant {
  id: string;
  name: string;
  area: Area;
  locality: string;
  address: string;
  tags: FoodTag[];
  /** the photo on the card */
  cover: PhotoId;
  menu: MenuItem[];
}
