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
  /** Keeps the old id when a name changes, history is stored by id. */
  id?: string;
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
    id: o.id ?? slug(name),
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

  // ---------- MORE GYM ----------
  x('Smith Machine Bench Press', 'Chest', ['chest'], ['frontDelts', 'triceps'], 'Smith Machine', 'bench'),
  x('Incline Cable Fly', 'Chest', ['chest'], ['frontDelts'], 'Cable', 'fly'),
  x('Dumbbell Pullover', 'Chest', ['chest', 'lats'], ['triceps', 'abs'], 'Dumbbell', 'extension'),
  x('Chest-Supported Row', 'Back', ['upperBack', 'lats'], ['rearDelts', 'biceps'], 'Dumbbell', 'row'),
  x('Meadows Row', 'Back', ['lats', 'upperBack'], ['biceps', 'rearDelts', 'forearms'], 'Landmine', 'row'),
  x('Single-Arm Lat Pulldown', 'Back', ['lats'], ['biceps', 'upperBack'], 'Cable', 'pulldown'),
  x('Assisted Pull-Up', 'Back', ['lats'], ['biceps', 'upperBack'], 'Machine', 'pullup'),
  x('Cable Rear Delt Fly', 'Shoulders', ['rearDelts'], ['upperBack', 'traps'], 'Cable', 'fly'),
  x('Z Press', 'Shoulders', ['frontDelts'], ['triceps', 'sideDelts', 'abs'], 'Barbell', 'overhead'),
  x('Y-Raise', 'Shoulders', ['sideDelts', 'traps'], ['rearDelts'], 'Dumbbell', 'raise'),
  x('Bayesian Cable Curl', 'Arms', ['biceps'], ['forearms'], 'Cable', 'curl'),
  x('Spider Curl', 'Arms', ['biceps'], ['forearms'], 'Dumbbell', 'curl'),
  x('Cable Hammer Curl', 'Arms', ['biceps', 'forearms'], [], 'Cable', 'curl'),
  x('JM Press', 'Arms', ['triceps'], ['chest', 'frontDelts'], 'Barbell', 'bench'),
  x('Tricep Dip Machine', 'Arms', ['triceps'], ['chest', 'frontDelts'], 'Machine', 'extension'),
  x('Smith Machine Squat', 'Legs', ['quads', 'glutes'], ['hamstrings', 'adductors'], 'Smith Machine', 'squat'),
  x('Belt Squat', 'Legs', ['quads', 'glutes'], ['adductors', 'hamstrings'], 'Belt Squat Machine', 'squat'),
  x('Pendulum Squat', 'Legs', ['quads'], ['glutes', 'adductors'], 'Machine', 'squat'),
  x('Sissy Squat', 'Legs', ['quads'], ['abs'], 'Bodyweight', 'squat', BW),
  x('Cossack Squat', 'Legs', ['adductors', 'quads'], ['glutes', 'hamstrings'], 'Bodyweight', 'lunge', BW),
  x('Curtsy Lunge', 'Legs', ['glutes', 'quads'], ['adductors'], 'Dumbbell', 'lunge'),
  x('Glute Ham Raise', 'Legs', ['hamstrings'], ['glutes', 'calves', 'lowerBack'], 'GHD', 'hinge', BW),
  x('Hip Adduction Machine', 'Legs', ['adductors'], [], 'Machine', 'bridge'),
  x('Leg Press Calf Raise', 'Legs', ['calves'], [], 'Leg Press', 'calf'),
  x('Tibialis Raise', 'Legs', ['calves'], [], 'Bodyweight', 'calf', BW),
  x('Hip Thrust Machine', 'Glutes', ['glutes'], ['hamstrings'], 'Machine', 'bridge'),
  x('Cable Pull-Through', 'Glutes', ['glutes', 'hamstrings'], ['lowerBack'], 'Cable', 'hinge'),
  x('Frog Pump', 'Glutes', ['glutes'], ['adductors'], 'Bodyweight', 'bridge', BW),
  x('Decline Sit-Up', 'Core', ['abs'], ['obliques'], 'Decline Bench', 'crunch', BW),
  x('Cable Woodchopper', 'Core', ['obliques'], ['abs', 'frontDelts'], 'Cable', 'crunch'),
  x('Hanging Knee Raise', 'Core', ['abs'], ['forearms', 'obliques'], 'Pull-Up Bar', 'pullup', BW),
  x('Toes-to-Bar', 'Core', ['abs'], ['lats', 'forearms', 'obliques'], 'Pull-Up Bar', 'pullup', BW),
  x('Dragon Flag', 'Core', ['abs'], ['obliques', 'lowerBack'], 'Bench', 'crunch', BW),
  x('Bird Dog', 'Core', ['abs', 'lowerBack'], ['glutes'], 'Bodyweight', 'plank', BW),
  x('Suitcase Carry', 'Core', ['obliques', 'forearms'], ['traps', 'abs'], 'Dumbbell', 'carry', { met: 6 }),
  x('Kettlebell Clean', 'Full Body', ['glutes', 'hamstrings'], ['frontDelts', 'forearms', 'traps'], 'Kettlebell', 'hinge', { met: 8 }),
  x('Kettlebell Snatch', 'Full Body', ['glutes', 'frontDelts'], ['hamstrings', 'traps'], 'Kettlebell', 'overhead', { met: 9 }),
  x('Hang Clean', 'Full Body', ['glutes', 'traps'], ['hamstrings', 'quads', 'forearms'], 'Barbell', 'hinge', { met: 8 }),
  x('Medicine Ball Slam', 'Full Body', ['abs', 'lats'], ['frontDelts', 'triceps'], 'Medicine Ball', 'overhead', { met: 8 }),
  x('Devil Press', 'Full Body', ['glutes', 'frontDelts'], ['chest', 'triceps', 'hamstrings'], 'Dumbbell', 'jump', { met: 9 }),
  x('Bear Crawl', 'Full Body', ['abs', 'frontDelts'], ['quads', 'triceps'], 'Bodyweight', 'plank', { track: 'duration', met: 6 }),
  x('Sandbag Carry', 'Full Body', ['traps', 'abs'], ['glutes', 'forearms', 'quads'], 'Sandbag', 'carry', { met: 7 }),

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

  x('Incline Treadmill Walk', 'Legs', ['glutes', 'calves'], ['hamstrings', 'quads'], 'Treadmill', 'run', { category: 'cardio', track: 'machine', met: 6 }),
  x('Ski Erg', 'Full Body', ['lats', 'triceps'], ['abs', 'glutes'], 'Ski Erg', 'row', { category: 'cardio', track: 'machine', met: 9 }),
  x('Mountain Biking', 'Legs', ['quads', 'glutes'], ['calves', 'forearms', 'abs'], 'GPS', 'cycle', { category: 'cardio', track: 'gps', met: 8.5 }),
  x('Open Water Swim', 'Full Body', ['lats', 'frontDelts'], ['triceps', 'abs', 'quads'], 'Open Water', 'swim', { category: 'cardio', track: 'duration', met: 9.8 }),
  x('Kayaking', 'Back', ['lats', 'obliques'], ['frontDelts', 'biceps'], 'GPS', 'row', { category: 'cardio', track: 'gps', met: 5 }),
  x('Stand-Up Paddle', 'Core', ['obliques', 'lats'], ['quads', 'frontDelts'], 'Board', 'row', { category: 'cardio', track: 'gps', met: 6 }),
  x('Inline Skating', 'Legs', ['glutes', 'quads'], ['adductors', 'calves'], 'GPS', 'lunge', { category: 'cardio', track: 'gps', met: 7.5 }),
  x('Nordic Walking', 'Full Body', ['quads', 'calves'], ['triceps', 'lats'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 4.8 }),
  x('Rucking', 'Legs', ['quads', 'glutes', 'calves'], ['traps', 'abs'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 6.5 }),
  x('Triathlon', 'Full Body', LEG_ALL, ['lats', 'frontDelts'], 'GPS', 'run', { category: 'cardio', track: 'gps', met: 10 }),
  x('Zumba', 'Full Body', ['quads', 'glutes'], ['abs', 'calves'], 'Class', 'jump', { category: 'cardio', track: 'duration', met: 6.5 }),
  x('Step Aerobics', 'Legs', ['quads', 'glutes'], ['calves'], 'Step', 'lunge', { category: 'cardio', track: 'duration', met: 7 }),
  x('CrossFit WOD', 'Full Body', ['quads', 'abs'], ['frontDelts', 'glutes', 'lats'], 'Box', 'jump', { category: 'cardio', track: 'duration', met: 9 }),

  // ---------- SPORTS ----------
  x('Padel', 'Full Body', ['frontDelts', 'quads'], ['obliques', 'forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7, sport: 'Padel' }),
  x('Tennis', 'Full Body', ['frontDelts', 'quads'], ['obliques', 'forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7.3, sport: 'Tennis' }),
  x('Badminton', 'Full Body', ['frontDelts', 'calves'], ['forearms', 'quads'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 5.5, sport: 'Badminton' }),
  x('Table Tennis', 'Arms', ['forearms', 'frontDelts'], ['obliques'], 'Paddle', 'racket', { category: 'sports', track: 'racket', met: 4, sport: 'Table Tennis' }),
  x('Squash', 'Full Body', ['quads', 'frontDelts'], ['forearms', 'calves'], 'Racket', 'racket', { category: 'sports', track: 'racket', met: 7.3, sport: 'Squash' }),
  x('Pickleball', 'Full Body', ['frontDelts', 'quads'], ['forearms'], 'Paddle', 'racket', { category: 'sports', track: 'racket', met: 4.5, sport: 'Pickleball' }),
  x('Golf (18 Holes)', 'Core', ['obliques', 'glutes'], ['frontDelts', 'forearms', 'lowerBack'], 'Clubs', 'swing', { category: 'sports', track: 'golf', met: 4.8, sport: 'Golf' }),
  x('Driving Range', 'Core', ['obliques'], ['frontDelts', 'forearms'], 'Clubs', 'swing', { category: 'sports', track: 'duration', met: 3, sport: 'Golf', id: 'golf-driving-range' }),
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
  x('Baseball', 'Full Body', ['obliques', 'frontDelts'], ['quads', 'forearms'], 'Bat & Glove', 'swing', { category: 'sports', track: 'court', met: 5, sport: 'Baseball' }),
  x('Softball', 'Full Body', ['obliques', 'frontDelts'], ['quads', 'forearms'], 'Bat & Glove', 'swing', { category: 'sports', track: 'court', met: 5, sport: 'Softball' }),
  x('Cricket', 'Full Body', ['frontDelts', 'obliques'], ['quads', 'forearms'], 'Bat & Ball', 'swing', { category: 'sports', track: 'court', met: 4.8, sport: 'Cricket' }),
  x('Rugby', 'Full Body', ['quads', 'glutes'], ['traps', 'chest', 'hamstrings'], 'Ball', 'run', { category: 'sports', track: 'court', met: 8.3, sport: 'Rugby' }),
  x('Field Hockey', 'Full Body', ['quads', 'lowerBack'], ['forearms', 'obliques'], 'Stick', 'run', { category: 'sports', track: 'court', met: 7.8, sport: 'Field Hockey' }),
  x('Handball', 'Full Body', ['frontDelts', 'quads'], ['triceps', 'calves'], 'Ball', 'jump', { category: 'sports', track: 'court', met: 8, sport: 'Handball' }),
  x('Beach Volleyball', 'Full Body', ['quads', 'calves'], ['frontDelts', 'glutes'], 'Ball', 'jump', { category: 'sports', track: 'court', met: 8, sport: 'Beach Volleyball' }),
  x('Sepak Takraw', 'Legs', ['quads', 'hamstrings'], ['adductors', 'abs'], 'Rattan Ball', 'kick', { category: 'sports', track: 'court', met: 7, sport: 'Sepak Takraw' }),
  x('Ultimate Frisbee', 'Full Body', ['quads', 'calves'], ['frontDelts', 'obliques'], 'Disc', 'run', { category: 'sports', track: 'court', met: 8, sport: 'Ultimate Frisbee' }),
  x('Water Polo', 'Full Body', ['lats', 'frontDelts'], ['quads', 'abs'], 'Ball', 'swim', { category: 'sports', track: 'court', met: 10, sport: 'Water Polo' }),
  x('Pencak Silat', 'Full Body', ['quads', 'obliques'], ['glutes', 'frontDelts'], 'Bodyweight', 'kick', { category: 'sports', track: 'duration', met: 10, sport: 'Pencak Silat' }),
  x('Karate', 'Full Body', ['quads', 'obliques'], ['frontDelts', 'glutes'], 'Gi', 'punch', { category: 'sports', track: 'duration', met: 10, sport: 'Karate' }),
  x('Taekwondo', 'Legs', ['quads', 'adductors'], ['glutes', 'obliques'], 'Dobok', 'kick', { category: 'sports', track: 'duration', met: 10, sport: 'Taekwondo' }),
  x('Judo', 'Full Body', ['lats', 'forearms'], ['glutes', 'quads', 'abs'], 'Gi', 'hinge', { category: 'sports', track: 'duration', met: 10, sport: 'Judo' }),
  x('Brazilian Jiu-Jitsu', 'Full Body', ['forearms', 'abs'], ['lats', 'adductors', 'glutes'], 'Gi', 'plank', { category: 'sports', track: 'duration', met: 10, sport: 'BJJ' }),
  x('Wrestling', 'Full Body', ['quads', 'traps'], ['lats', 'forearms', 'abs'], 'Mat', 'squat', { category: 'sports', track: 'duration', met: 6, sport: 'Wrestling' }),
  x('MMA', 'Full Body', ['obliques', 'quads'], ['frontDelts', 'forearms', 'glutes'], 'Gloves', 'punch', { category: 'sports', track: 'duration', met: 10, sport: 'MMA' }),
  x('Fencing', 'Legs', ['quads', 'glutes'], ['frontDelts', 'forearms'], 'Foil', 'lunge', { category: 'sports', track: 'duration', met: 6, sport: 'Fencing' }),
  x('Archery', 'Back', ['upperBack', 'rearDelts'], ['forearms', 'abs'], 'Bow', 'row', { category: 'sports', track: 'duration', met: 4.3, sport: 'Archery' }),
  x('Horse Riding', 'Core', ['adductors', 'abs'], ['lowerBack', 'quads'], 'Horse', 'squat', { category: 'sports', track: 'duration', met: 5.5, sport: 'Horse Riding' }),
  x('Skiing', 'Legs', ['quads', 'glutes'], ['adductors', 'abs'], 'Skis', 'squat', { category: 'sports', track: 'duration', met: 7, sport: 'Skiing' }),
  x('Snowboarding', 'Legs', ['quads', 'glutes'], ['calves', 'obliques'], 'Board', 'squat', { category: 'sports', track: 'duration', met: 5.3, sport: 'Snowboarding' }),
  x('Ice Skating', 'Legs', ['glutes', 'quads'], ['adductors', 'calves'], 'Skates', 'lunge', { category: 'sports', track: 'duration', met: 7, sport: 'Ice Skating' }),
  x('Skateboarding', 'Legs', ['quads', 'calves'], ['glutes', 'abs'], 'Board', 'squat', { category: 'sports', track: 'duration', met: 5, sport: 'Skateboarding' }),
  x('Kitesurfing', 'Core', ['abs', 'lats'], ['quads', 'forearms'], 'Kite & Board', 'row', { category: 'sports', track: 'duration', met: 7, sport: 'Kitesurfing' }),
  x('Wakeboarding', 'Core', ['abs', 'quads'], ['forearms', 'lats'], 'Board', 'squat', { category: 'sports', track: 'duration', met: 6, sport: 'Wakeboarding' }),
  x('Scuba Diving', 'Full Body', ['quads', 'glutes'], ['lats', 'abs'], 'Dive Gear', 'swim', { category: 'sports', track: 'duration', met: 7, sport: 'Scuba Diving' }),
  x('Rock Climbing', 'Back', ['lats', 'forearms'], ['biceps', 'abs', 'quads'], 'Rope & Harness', 'pullup', { category: 'sports', track: 'duration', met: 7.5, sport: 'Climbing' }),
  x('Gymnastics', 'Full Body', ['abs', 'frontDelts'], ['lats', 'triceps', 'quads'], 'Apparatus', 'stretch', { category: 'sports', track: 'duration', met: 3.8, sport: 'Gymnastics' }),
  x('Trampoline', 'Legs', ['quads', 'calves'], ['abs', 'glutes'], 'Trampoline', 'jump', { category: 'sports', track: 'duration', met: 4.5, sport: 'Trampoline' }),
  x('Calisthenics', 'Full Body', ['chest', 'lats'], ['abs', 'triceps', 'frontDelts'], 'Bodyweight', 'pushup', { category: 'sports', track: 'duration', met: 6, sport: 'Calisthenics' }),
  x('Dance', 'Full Body', ['quads', 'glutes'], ['calves', 'abs'], 'Music', 'jump', { category: 'sports', track: 'duration', met: 6, sport: 'Dance' }),
  x('Bowling', 'Arms', ['frontDelts', 'forearms'], ['quads', 'glutes'], 'Ball', 'lunge', { category: 'sports', track: 'duration', met: 3.8, sport: 'Bowling' }),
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
