import type { Category, Exercise, Muscle, MuscleGroup, PoseKind, TrackMode } from './types';

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest',
  frontDelts: 'Front Delts',
  sideDelts: 'Side Delts',
  rearDelts: 'Rear Delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  traps: 'Traps',
  lats: 'Lats',
  upperBack: 'Upper Back',
  lowerBack: 'Lower Back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
};

export const ALL_MUSCLES = Object.keys(MUSCLE_LABEL) as Muscle[];

export const MUSCLE_GROUPS: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Full Body'];

export const GROUP_MUSCLES: Record<MuscleGroup, Muscle[]> = {
  Chest: ['chest'],
  Back: ['lats', 'upperBack', 'traps', 'lowerBack'],
  Shoulders: ['frontDelts', 'sideDelts', 'rearDelts'],
  Arms: ['biceps', 'triceps', 'forearms'],
  Legs: ['quads', 'hamstrings', 'adductors', 'calves'],
  Glutes: ['glutes'],
  Core: ['abs', 'obliques'],
  'Full Body': [],
};

export function groupOfMuscle(m: Muscle): MuscleGroup {
  for (const g of MUSCLE_GROUPS) if (GROUP_MUSCLES[g].includes(m)) return g;
  return 'Full Body';
}

interface Opt {
  category?: Category;
  track?: TrackMode;
  met?: number;
  sport?: string;
}

function slug(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function x(
  name: string,
  group: MuscleGroup,
  primary: Muscle[],
  secondary: Muscle[],
  equipment: string,
  pose: PoseKind,
  o: Opt = {},
): Exercise {
  const category = o.category ?? 'gym';
  return {
    id: slug(name),
    name,
    category,
    group,
    primary,
    secondary,
    equipment,
    pose,
    track: o.track ?? (category === 'gym' ? 'strength' : 'duration'),
    met: o.met ?? (category === 'gym' ? 5 : 7),
    sport: o.sport,
  };
}

const BW: Opt = { track: 'bodyweight', met: 4.5 };
const LEG_ALL: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves'];

const RAW: Exercise[] = [
  // ---------- CHEST ----------
  x('Barbell Bench Press', 'Chest', ['chest'], ['frontDelts', 'triceps'], 'Barbell', 'bench'),
  x('Incline Barbell Bench Press', 'Chest', ['chest'], ['frontDelts', 'triceps'], 'Barbell', 'bench'),
  x('Decline Bench Press', 'Chest', ['chest'], ['triceps'], 'Barbell', 'bench'),
  x('Dumbbell Bench Press', 'Chest', ['chest'], ['frontDelts', 'triceps'], 'Dumbbell', 'bench'),
  x('Incline Dumbbell Press', 'Chest', ['chest'], ['frontDelts', 'triceps'], 'Dumbbell', 'bench'),
  x('Dumbbell Fly', 'Chest', ['chest'], ['frontDelts'], 'Dumbbell', 'fly'),
  x('Cable Crossover', 'Chest', ['chest'], ['frontDelts'], 'Cable', 'fly'),
  x('Pec Deck Machine', 'Chest', ['chest'], ['frontDelts'], 'Machine', 'fly'),
  x('Machine Chest Press', 'Chest', ['chest'], ['triceps', 'frontDelts'], 'Machine', 'bench'),
  x('Chest Dip', 'Chest', ['chest'], ['triceps', 'frontDelts'], 'Dip Bar', 'pushup', BW),
  x('Push-Up', 'Chest', ['chest'], ['triceps', 'frontDelts', 'abs'], 'Bodyweight', 'pushup', BW),
  x('Incline Push-Up', 'Chest', ['chest'], ['triceps'], 'Bodyweight', 'pushup', BW),
  // ---------- BACK ----------
  x('Deadlift', 'Back', ['lowerBack', 'glutes', 'hamstrings'], ['traps', 'quads', 'forearms', 'lats'], 'Barbell', 'hinge', { met: 6 }),
  x('Lat Pulldown', 'Back', ['lats'], ['biceps', 'rearDelts', 'upperBack'], 'Cable', 'pulldown'),
  x('Pull-Up', 'Back', ['lats'], ['biceps', 'upperBack', 'forearms'], 'Pull-Up Bar', 'pullup', BW),
  x('Chin-Up', 'Back', ['lats', 'biceps'], ['upperBack'], 'Pull-Up Bar', 'pullup', BW),
  x('Barbell Row', 'Back', ['lats', 'upperBack'], ['biceps', 'rearDelts', 'lowerBack'], 'Barbell', 'row'),
  x('Pendlay Row', 'Back', ['upperBack', 'lats'], ['biceps', 'lowerBack'], 'Barbell', 'row'),
  x('Dumbbell Row', 'Back', ['lats'], ['biceps', 'rearDelts'], 'Dumbbell', 'row'),
  x('Seated Cable Row', 'Back', ['upperBack', 'lats'], ['biceps', 'rearDelts'], 'Cable', 'row'),
  x('T-Bar Row', 'Back', ['upperBack', 'lats'], ['biceps', 'lowerBack'], 'Landmine', 'row'),
  x('Inverted Row', 'Back', ['upperBack'], ['biceps', 'rearDelts'], 'Smith / Bar', 'row', BW),
  x('Straight-Arm Pulldown', 'Back', ['lats'], ['triceps'], 'Cable', 'pulldown'),
  x('Rack Pull', 'Back', ['lowerBack', 'traps'], ['glutes', 'forearms'], 'Barbell', 'hinge'),
  x('Back Extension', 'Back', ['lowerBack'], ['glutes', 'hamstrings'], 'Hyperextension Bench', 'hinge', BW),
  x('Good Morning', 'Back', ['lowerBack', 'hamstrings'], ['glutes'], 'Barbell', 'hinge'),
  x('Barbell Shrug', 'Back', ['traps'], ['forearms'], 'Barbell', 'carry'),
  x('Dumbbell Shrug', 'Back', ['traps'], ['forearms'], 'Dumbbell', 'carry'),
  x('Machine Row', 'Back', ['upperBack', 'lats'], ['biceps'], 'Machine', 'row'),
  // ---------- SHOULDERS ----------
  x('Overhead Press', 'Shoulders', ['frontDelts', 'sideDelts'], ['triceps', 'traps', 'abs'], 'Barbell', 'overhead'),
  x('Arnold Press', 'Shoulders', ['frontDelts', 'sideDelts'], ['triceps'], 'Dumbbell', 'overhead'),
  x('Dumbbell Shoulder Press', 'Shoulders', ['frontDelts', 'sideDelts'], ['triceps'], 'Dumbbell', 'overhead'),
  x('Machine Shoulder Press', 'Shoulders', ['frontDelts'], ['sideDelts', 'triceps'], 'Machine', 'overhead'),
  x('Lateral Raise', 'Shoulders', ['sideDelts'], ['traps'], 'Dumbbell', 'raise'),
  x('Cable Lateral Raise', 'Shoulders', ['sideDelts'], ['traps'], 'Cable', 'raise'),
  x('Front Raise', 'Shoulders', ['frontDelts'], ['sideDelts'], 'Dumbbell', 'raise'),
  x('Reverse Fly', 'Shoulders', ['rearDelts'], ['upperBack'], 'Dumbbell', 'fly'),
  x('Face Pull', 'Shoulders', ['rearDelts'], ['upperBack', 'traps'], 'Cable', 'row'),
  x('Upright Row', 'Shoulders', ['sideDelts', 'traps'], ['biceps'], 'Barbell', 'raise'),
  x('Landmine Press', 'Shoulders', ['frontDelts'], ['chest', 'triceps'], 'Landmine', 'overhead'),
  // ---------- ARMS ----------
  x('Barbell Curl', 'Arms', ['biceps'], ['forearms'], 'Barbell', 'curl'),
  x('EZ-Bar Curl', 'Arms', ['biceps'], ['forearms'], 'EZ Bar', 'curl'),
  x('Dumbbell Curl', 'Arms', ['biceps'], ['forearms'], 'Dumbbell', 'curl'),
  x('Hammer Curl', 'Arms', ['biceps', 'forearms'], [], 'Dumbbell', 'curl'),
  x('Preacher Curl', 'Arms', ['biceps'], [], 'EZ Bar', 'curl'),
  x('Incline Dumbbell Curl', 'Arms', ['biceps'], ['forearms'], 'Dumbbell', 'curl'),
  x('Concentration Curl', 'Arms', ['biceps'], [], 'Dumbbell', 'curl'),
  x('Cable Curl', 'Arms', ['biceps'], ['forearms'], 'Cable', 'curl'),
  x('Reverse Curl', 'Arms', ['forearms'], ['biceps'], 'EZ Bar', 'curl'),
  x('Wrist Curl', 'Arms', ['forearms'], [], 'Dumbbell', 'curl'),
  x('Tricep Pushdown', 'Arms', ['triceps'], [], 'Cable', 'extension'),
  x('Overhead Tricep Extension', 'Arms', ['triceps'], [], 'Dumbbell', 'extension'),
  x('Skull Crusher', 'Arms', ['triceps'], [], 'EZ Bar', 'extension'),
  x('Close-Grip Bench Press', 'Arms', ['triceps'], ['chest', 'frontDelts'], 'Barbell', 'bench'),
  x('Tricep Kickback', 'Arms', ['triceps'], [], 'Dumbbell', 'extension'),
  x('Bench Dip', 'Arms', ['triceps'], ['chest', 'frontDelts'], 'Bench', 'pushup', BW),
  x('Diamond Push-Up', 'Arms', ['triceps'], ['chest'], 'Bodyweight', 'pushup', BW),
  // ---------- LEGS ----------
  x('Back Squat', 'Legs', ['quads', 'glutes'], ['hamstrings', 'lowerBack', 'adductors'], 'Barbell', 'squat', { met: 6 }),
  x('Front Squat', 'Legs', ['quads'], ['glutes', 'abs', 'upperBack'], 'Barbell', 'squat', { met: 6 }),
  x('Goblet Squat', 'Legs', ['quads', 'glutes'], ['abs', 'adductors'], 'Dumbbell', 'squat'),
  x('Hack Squat', 'Legs', ['quads'], ['glutes'], 'Machine', 'squat'),
  x('Leg Press', 'Legs', ['quads', 'glutes'], ['hamstrings'], 'Machine', 'squat'),
  x('Sumo Squat', 'Legs', ['adductors', 'glutes'], ['quads'], 'Dumbbell', 'squat'),
  x('Bulgarian Split Squat', 'Legs', ['quads', 'glutes'], ['hamstrings', 'adductors'], 'Dumbbell', 'lunge'),
  x('Walking Lunge', 'Legs', ['quads', 'glutes'], ['hamstrings', 'calves'], 'Dumbbell', 'lunge'),
  x('Reverse Lunge', 'Legs', ['quads', 'glutes'], ['hamstrings'], 'Dumbbell', 'lunge'),
  x('Step-Up', 'Legs', ['quads', 'glutes'], ['calves'], 'Box', 'lunge'),
  x('Leg Extension', 'Legs', ['quads'], [], 'Machine', 'extension'),
  x('Lying Leg Curl', 'Legs', ['hamstrings'], ['calves'], 'Machine', 'curl'),
  x('Seated Leg Curl', 'Legs', ['hamstrings'], [], 'Machine', 'curl'),
  x('Romanian Deadlift', 'Legs', ['hamstrings', 'glutes'], ['lowerBack', 'forearms'], 'Barbell', 'hinge'),
  x('Nordic Hamstring Curl', 'Legs', ['hamstrings'], ['glutes'], 'Bodyweight', 'hinge', BW),
  x('Standing Calf Raise', 'Legs', ['calves'], [], 'Machine', 'calf'),
  x('Seated Calf Raise', 'Legs', ['calves'], [], 'Machine', 'calf'),
  x('Pistol Squat', 'Legs', ['quads', 'glutes'], ['abs'], 'Bodyweight', 'squat', BW),
  x('Wall Sit', 'Legs', ['quads'], ['glutes'], 'Bodyweight', 'squat', BW),
  x('Box Jump', 'Legs', ['quads', 'glutes', 'calves'], ['hamstrings'], 'Box', 'jump', { track: 'bodyweight', met: 8 }),
  // ---------- GLUTES ----------
  x('Barbell Hip Thrust', 'Glutes', ['glutes'], ['hamstrings', 'quads'], 'Barbell', 'bridge'),
  x('Glute Bridge', 'Glutes', ['glutes'], ['hamstrings'], 'Bodyweight', 'bridge', BW),
  x('Cable Glute Kickback', 'Glutes', ['glutes'], ['hamstrings'], 'Cable', 'kick'),
  x('Hip Abduction Machine', 'Glutes', ['glutes'], [], 'Machine', 'bridge'),
  x('Sumo Deadlift', 'Glutes', ['glutes', 'adductors', 'hamstrings'], ['lowerBack', 'quads', 'traps'], 'Barbell', 'hinge', { met: 6 }),
  x('Single-Leg Romanian Deadlift', 'Glutes', ['glutes', 'hamstrings'], ['lowerBack'], 'Dumbbell', 'hinge'),
  x('Kettlebell Swing', 'Glutes', ['glutes', 'hamstrings'], ['lowerBack', 'frontDelts', 'abs'], 'Kettlebell', 'hinge', { met: 8 }),
  // ---------- CORE ----------
  x('Plank', 'Core', ['abs'], ['obliques', 'lowerBack', 'frontDelts'], 'Bodyweight', 'plank', BW),
  x('Side Plank', 'Core', ['obliques'], ['abs', 'glutes'], 'Bodyweight', 'plank', BW),
  x('Crunch', 'Core', ['abs'], ['obliques'], 'Bodyweight', 'crunch', BW),
  x('Bicycle Crunch', 'Core', ['obliques', 'abs'], [], 'Bodyweight', 'crunch', BW),
  x('Cable Crunch', 'Core', ['abs'], ['obliques'], 'Cable', 'crunch'),
  x('Hanging Leg Raise', 'Core', ['abs'], ['obliques', 'forearms'], 'Pull-Up Bar', 'pullup', BW),
  x('Lying Leg Raise', 'Core', ['abs'], [], 'Bodyweight', 'crunch', BW),
  x('Russian Twist', 'Core', ['obliques'], ['abs'], 'Plate', 'crunch', BW),
  x('Ab Wheel Rollout', 'Core', ['abs'], ['lats', 'lowerBack'], 'Ab Wheel', 'plank', BW),
  x('Dead Bug', 'Core', ['abs'], ['obliques'], 'Bodyweight', 'crunch', BW),
  x('Hollow Body Hold', 'Core', ['abs'], ['obliques'], 'Bodyweight', 'crunch', BW),
  x('V-Up', 'Core', ['abs'], ['obliques'], 'Bodyweight', 'crunch', BW),
  x('Pallof Press', 'Core', ['obliques'], ['abs'], 'Cable', 'carry'),
  x('Mountain Climber', 'Core', ['abs'], ['frontDelts', 'quads'], 'Bodyweight', 'plank', { track: 'bodyweight', met: 8 }),
  // ---------- FULL BODY ----------
  x('Burpee', 'Full Body', ['quads', 'chest'], ['abs', 'frontDelts', 'triceps'], 'Bodyweight', 'jump', { track: 'bodyweight', met: 8 }),
  x('Power Clean', 'Full Body', ['glutes', 'hamstrings', 'traps'], ['quads', 'upperBack', 'calves'], 'Barbell', 'hinge', { met: 7 }),
  x('Clean and Jerk', 'Full Body', ['glutes', 'quads', 'frontDelts'], ['traps', 'triceps', 'hamstrings'], 'Barbell', 'overhead', { met: 7 }),
  x('Snatch', 'Full Body', ['glutes', 'hamstrings', 'traps'], ['sideDelts', 'quads'], 'Barbell', 'overhead', { met: 7 }),
  x('Thruster', 'Full Body', ['quads', 'frontDelts'], ['glutes', 'triceps'], 'Barbell', 'squat', { met: 8 }),
  x('Push Press', 'Full Body', ['frontDelts', 'quads'], ['triceps', 'glutes'], 'Barbell', 'overhead', { met: 6 }),
  x("Farmer's Carry", 'Full Body', ['forearms', 'traps'], ['abs', 'glutes', 'calves'], 'Dumbbell', 'carry', { met: 6 }),
  x('Turkish Get-Up', 'Full Body', ['frontDelts', 'abs'], ['glutes', 'obliques'], 'Kettlebell', 'lunge'),
  x('Battle Ropes', 'Full Body', ['frontDelts', 'forearms'], ['abs', 'quads'], 'Ropes', 'carry', { track: 'duration', met: 9 }),
  x('Sled Push', 'Full Body', ['quads', 'glutes'], ['calves', 'frontDelts'], 'Sled', 'run', { met: 9 }),
  x('Wall Ball', 'Full Body', ['quads', 'frontDelts'], ['glutes', 'triceps'], 'Medicine Ball', 'squat', { met: 8 }),

  // ---------- CARDIO ----------
  x('Outdoor Run', 'Legs', LEG_ALL, ['abs'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 9.8 }),
  x('Trail Run', 'Legs', LEG_ALL, ['abs'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 10 }),
  x('Running / Treadmill', 'Legs', ['quads', 'hamstrings', 'calves'], ['glutes'], 'Treadmill', 'run', { category: 'cardio', track: 'machine', met: 9 }),
  x('Sprint Intervals', 'Legs', ['hamstrings', 'quads', 'glutes'], ['calves', 'abs'], 'Track', 'run', { category: 'cardio', track: 'machine', met: 11 }),
  x('Cycling', 'Legs', ['quads', 'calves'], ['hamstrings', 'glutes'], 'GPS', 'cycle', { category: 'cardio', track: 'gps', met: 8 }),
  x('Stationary Bike', 'Legs', ['quads'], ['calves', 'hamstrings'], 'Bike', 'cycle', { category: 'cardio', track: 'machine', met: 7 }),
  x('Rowing', 'Full Body', ['lats', 'quads'], ['biceps', 'upperBack', 'glutes'], 'Rower', 'row', { category: 'cardio', track: 'machine', met: 7.5 }),
  x('Hiking', 'Legs', ['quads', 'glutes', 'calves'], ['hamstrings'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 6 }),
  x('Walking', 'Legs', ['calves'], ['quads', 'glutes'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 3.8 }),
  x('Elliptical', 'Legs', ['quads', 'glutes'], ['calves'], 'Machine', 'run', { category: 'cardio', track: 'machine', met: 5 }),
  x('Stair Climber', 'Legs', ['glutes', 'quads'], ['calves'], 'Machine', 'lunge', { category: 'cardio', track: 'machine', met: 9 }),
  x('Jump Rope', 'Legs', ['calves'], ['quads', 'forearms'], 'Rope', 'jump', { category: 'cardio', track: 'duration', met: 11 }),
  x('Swimming', 'Full Body', ['lats', 'frontDelts'], ['triceps', 'abs', 'quads'], 'Pool', 'swim', { category: 'cardio', track: 'machine', met: 8 }),
  x('HIIT Circuit', 'Full Body', ['quads', 'abs'], ['chest', 'glutes'], 'Bodyweight', 'jump', { category: 'cardio', track: 'duration', met: 9 }),
  x('Spinning Class', 'Legs', ['quads', 'calves'], ['glutes'], 'Bike', 'cycle', { category: 'cardio', track: 'machine', met: 8.5 }),

  // ---------- SPORTS ----------
  x('Padel', 'Full Body', ['frontDelts', 'quads'], ['obliques', 'forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7, sport: 'Padel' }),
  x('Tennis', 'Full Body', ['frontDelts', 'quads'], ['obliques', 'forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7.3, sport: 'Tennis' }),
  x('Badminton', 'Full Body', ['frontDelts', 'calves'], ['forearms', 'quads'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 5.5, sport: 'Badminton' }),
  x('Table Tennis', 'Arms', ['forearms', 'frontDelts'], ['obliques'], 'Paddle', 'racket', { category: 'sports', track: 'racket', met: 4, sport: 'Table Tennis' }),
  x('Squash', 'Full Body', ['quads', 'frontDelts'], ['forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7.3, sport: 'Squash' }),
  x('Pickleball', 'Full Body', ['frontDelts', 'quads'], ['forearms'], 'Paddle', 'racket', { category: 'sports', track: 'racket', met: 4.5, sport: 'Pickleball' }),
  x('Golf (18 Holes)', 'Core', ['obliques', 'glutes'], ['frontDelts', 'forearms', 'lowerBack'], 'Clubs', 'swing', { category: 'sports', track: 'golf', met: 4.8, sport: 'Golf' }),
  x('Golf Driving Range', 'Core', ['obliques'], ['frontDelts', 'forearms'], 'Clubs', 'swing', { category: 'sports', track: 'duration', met: 3, sport: 'Golf' }),
  x('Basketball', 'Full Body', ['quads', 'calves'], ['frontDelts', 'triceps', 'forearms'], 'Ball', 'jump', { category: 'sports', track: 'court', met: 6.5, sport: 'Basketball' }),
  x('Football / Soccer', 'Legs', ['quads', 'hamstrings'], ['calves', 'glutes', 'adductors'], 'Ball', 'kick', { category: 'sports', track: 'court', met: 7, sport: 'Football' }),
  x('Futsal', 'Legs', ['quads', 'calves'], ['hamstrings', 'adductors'], 'Ball', 'kick', { category: 'sports', track: 'court', met: 8, sport: 'Futsal' }),
  x('Volleyball', 'Full Body', ['quads', 'frontDelts'], ['calves', 'forearms'], 'Ball', 'jump', { category: 'sports', track: 'court', met: 4, sport: 'Volleyball' }),
  x('Boxing', 'Full Body', ['frontDelts', 'obliques'], ['triceps', 'chest', 'calves'], 'Gloves', 'punch', { category: 'sports', track: 'duration', met: 9, sport: 'Boxing' }),
  x('Muay Thai', 'Full Body', ['obliques', 'quads'], ['frontDelts', 'calves', 'glutes'], 'Gloves & Pads', 'kick', { category: 'sports', track: 'duration', met: 10, sport: 'Muay Thai' }),
  x('Kickboxing', 'Full Body', ['obliques', 'quads'], ['frontDelts', 'glutes'], 'Gloves', 'kick', { category: 'sports', track: 'duration', met: 9.5, sport: 'Kickboxing' }),
  x('Climbing / Bouldering', 'Back', ['lats', 'forearms'], ['biceps', 'abs', 'upperBack'], 'Wall', 'pullup', { category: 'sports', track: 'duration', met: 8, sport: 'Climbing' }),
  x('Surfing', 'Back', ['lats', 'frontDelts'], ['abs', 'quads'], 'Board', 'swim', { category: 'sports', track: 'duration', met: 5, sport: 'Surfing' }),
  x('Yoga', 'Full Body', ['abs', 'hamstrings'], ['glutes', 'frontDelts', 'lowerBack'], 'Mat', 'stretch', { category: 'sports', track: 'duration', met: 3, sport: 'Yoga' }),
  x('Pilates', 'Core', ['abs', 'obliques'], ['glutes', 'lowerBack'], 'Mat / Reformer', 'stretch', { category: 'sports', track: 'duration', met: 3.5, sport: 'Pilates' }),
];

export const EXERCISES: Exercise[] = [...RAW].sort((a, b) => a.name.localeCompare(b.name));

export const EXERCISE_MAP: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function findExercise(id: string, custom: Exercise[] = []): Exercise {
  return (
    EXERCISE_MAP[id] ??
    custom.find((c) => c.id === id) ?? {
      id,
      name: id,
      category: 'gym',
      group: 'Full Body',
      primary: [],
      secondary: [],
      equipment: '-',
      pose: 'carry',
      track: 'strength',
      met: 5,
    }
  );
}

export function makeCustomExercise(input: {
  name: string;
  category: Category;
  group: MuscleGroup;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: string;
  track: TrackMode;
}): Exercise {
  const poseByGroup: Record<MuscleGroup, PoseKind> = {
    Chest: 'bench',
    Back: 'row',
    Shoulders: 'overhead',
    Arms: 'curl',
    Legs: 'squat',
    Glutes: 'bridge',
    Core: 'plank',
    'Full Body': 'jump',
  };
  const pose: PoseKind = input.category === 'cardio' ? 'run' : input.category === 'sports' ? 'racket' : poseByGroup[input.group];
  return {
    id: `custom-${slug(input.name)}-${Date.now().toString(36)}`,
    name: input.name.trim(),
    category: input.category,
    group: input.group,
    primary: input.primary,
    secondary: input.secondary,
    equipment: input.equipment || 'Custom',
    pose,
    track: input.track,
    met: input.category === 'gym' ? 5 : 7,
    custom: true,
  };
}
