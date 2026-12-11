import type { Exercise, Muscle, PoseKind } from './types';

export interface Tutorial {
  steps: string[];
  breathing: string;
  mistakes: string[];
  cue: string;
}

const BY_POSE: Record<PoseKind, Tutorial> = {
  bench: {
    steps: [
      'Lie on the bench with eyes under the bar, feet flat and shoulder blades squeezed together.',
      'Grip slightly wider than shoulder width and unrack with straight arms.',
      'Lower the weight with control to the mid chest, elbows about 45° from your torso.',
      'Press back up in a slight arc until the arms are locked out above the shoulders.',
    ],
    breathing: 'Inhale and brace on the way down, exhale through the sticking point as you press.',
    mistakes: ['Bouncing the bar off the chest', 'Flaring elbows to 90°', 'Lifting hips off the bench'],
    cue: 'Bend the bar, drive your feet into the floor.',
  },
  squat: {
    steps: [
      'Stand with feet shoulder width, toes slightly out, weight spread across the whole foot.',
      'Brace your core and break at the hips and knees at the same time.',
      'Sit down between your heels until the thighs are at least parallel to the floor.',
      'Drive through mid foot and stand tall, keeping the chest proud.',
    ],
    breathing: 'Big breath into the belly at the top, hold through the descent, exhale after the sticking point.',
    mistakes: ['Knees caving inward', 'Heels lifting off the floor', 'Rounding the lower back at the bottom'],
    cue: 'Spread the floor with your feet.',
  },
  hinge: {
    steps: [
      'Stand with mid foot under the bar and grip just outside your legs.',
      'Push the hips back, keep the spine neutral and pull the slack out of the bar.',
      'Drive the floor away, keeping the bar close to your shins and thighs.',
      'Lock out by squeezing the glutes, then hinge back down with control.',
    ],
    breathing: 'Brace before every rep, exhale at lockout, reset the breath at the bottom.',
    mistakes: ['Rounding the lower back', 'Bar drifting away from the body', 'Hyperextending at the top'],
    cue: 'Push the floor away, hips and shoulders rise together.',
  },
  pulldown: {
    steps: [
      'Sit with thighs locked under the pads and grip the bar wider than shoulders.',
      'Lean back slightly and pull the shoulder blades down first.',
      'Pull the bar to the upper chest, driving the elbows toward your ribs.',
      'Return slowly until the arms are fully extended and the lats stretch.',
    ],
    breathing: 'Exhale as you pull down, inhale on the slow return.',
    mistakes: ['Pulling behind the neck', 'Using momentum by swinging the torso', 'Shrugging the shoulders up'],
    cue: 'Elbows to back pockets.',
  },
  pullup: {
    steps: [
      'Hang from the bar with a full grip and straight arms.',
      'Depress the shoulder blades and tighten your core.',
      'Pull until the chin clears the bar, leading with the chest.',
      'Lower all the way down with control.',
    ],
    breathing: 'Exhale on the way up, inhale on the way down.',
    mistakes: ['Kipping without intent', 'Half range of motion', 'Craning the neck to reach the bar'],
    cue: 'Pull the bar to your chest, not your chin to the bar.',
  },
  overhead: {
    steps: [
      'Start with the weight at shoulder height, wrists stacked over elbows.',
      'Squeeze glutes and brace the core to avoid leaning back.',
      'Press straight up, moving the head back slightly to let the weight pass.',
      'Finish with arms locked and biceps by the ears, then lower with control.',
    ],
    breathing: 'Inhale at the bottom, exhale as you press overhead.',
    mistakes: ['Excessive lower back arch', 'Pressing forward instead of up', 'Elbows flaring too far out'],
    cue: 'Head through the window at the top.',
  },
  curl: {
    steps: [
      'Stand tall with the weight at arm length and palms facing forward.',
      'Pin the elbows to your sides.',
      'Curl the weight up by bending at the elbow only.',
      'Squeeze at the top, then lower slowly to full extension.',
    ],
    breathing: 'Exhale as you curl up, inhale while lowering.',
    mistakes: ['Swinging the hips', 'Elbows drifting forward', 'Cutting the bottom range short'],
    cue: 'Elbows glued to the ribs.',
  },
  extension: {
    steps: [
      'Set up with the working joint fixed and the target muscle stretched.',
      'Extend through the full range of motion until the muscle is fully shortened.',
      'Pause for a second at peak contraction.',
      'Return slowly without letting the weight stack crash.',
    ],
    breathing: 'Exhale on extension, inhale on the return.',
    mistakes: ['Moving the upper arm or hips', 'Using momentum', 'Partial reps'],
    cue: 'Only one joint moves.',
  },
  raise: {
    steps: [
      'Stand tall with a slight bend in the elbows.',
      'Raise the weights in a smooth arc, leading with the elbows.',
      'Stop at shoulder height with the pinky slightly higher than the thumb.',
      'Lower slowly over two to three seconds.',
    ],
    breathing: 'Exhale on the raise, inhale on the descent.',
    mistakes: ['Shrugging the traps', 'Swinging the torso', 'Going too heavy'],
    cue: 'Push the weights out to the walls.',
  },
  fly: {
    steps: [
      'Start with arms extended and a soft bend in the elbows.',
      'Open the arms in a wide arc until you feel a deep stretch.',
      'Bring the hands back together, hugging a big tree.',
      'Squeeze for a second before the next rep.',
    ],
    breathing: 'Inhale as the arms open, exhale as they close.',
    mistakes: ['Bending the elbows into a press', 'Overstretching the shoulder', 'Rushing the negative'],
    cue: 'Hug a barrel.',
  },
  plank: {
    steps: [
      'Place forearms under the shoulders and step the feet back.',
      'Make a straight line from head to heels.',
      'Squeeze glutes and pull the belly button toward the spine.',
      'Hold the position without letting the hips sag.',
    ],
    breathing: 'Slow nasal breathing, keep the brace while you breathe.',
    mistakes: ['Hips sagging', 'Hips piked too high', 'Holding the breath'],
    cue: 'Pull elbows toward toes.',
  },
  crunch: {
    steps: [
      'Lie on your back with knees bent or legs set for the variation.',
      'Press the lower back into the floor.',
      'Curl the ribs toward the pelvis using the abs.',
      'Lower slowly while keeping tension.',
    ],
    breathing: 'Exhale fully as you crunch, inhale as you lower.',
    mistakes: ['Pulling on the neck', 'Using hip flexors only', 'Fast sloppy reps'],
    cue: 'Ribs down to hips.',
  },
  row: {
    steps: [
      'Hinge or sit tall with a neutral spine and arms extended.',
      'Start the pull by retracting the shoulder blades.',
      'Row the handle toward the lower ribs, elbows close to the body.',
      'Squeeze the back, then extend the arms slowly.',
    ],
    breathing: 'Exhale as you row, inhale on the reach.',
    mistakes: ['Rounding the back', 'Jerking the weight', 'Shrugging instead of retracting'],
    cue: 'Put the shoulder blades in your back pockets.',
  },
  lunge: {
    steps: [
      'Stand tall and take a controlled step.',
      'Lower until both knees are around 90°.',
      'Keep the front knee tracking over the toes.',
      'Drive through the front heel to return.',
    ],
    breathing: 'Inhale on the way down, exhale as you drive up.',
    mistakes: ['Front heel lifting', 'Torso collapsing forward', 'Knee caving in'],
    cue: 'Drop the back knee straight down.',
  },
  pushup: {
    steps: [
      'Hands slightly wider than shoulders, body in a straight line.',
      'Lower the chest with elbows about 45° from the body.',
      'Touch the chest close to the floor or handles.',
      'Press back up to full lockout.',
    ],
    breathing: 'Inhale on the way down, exhale on the push.',
    mistakes: ['Hips sagging', 'Head dropping', 'Half reps'],
    cue: 'Screw the hands into the floor.',
  },
  bridge: {
    steps: [
      'Set the upper back on a bench or floor with feet flat.',
      'Tuck the chin and ribs down.',
      'Drive through the heels and lift the hips until the torso is flat.',
      'Squeeze the glutes for a second at the top.',
    ],
    breathing: 'Exhale on the drive, inhale on the lowering.',
    mistakes: ['Overarching the lower back', 'Pushing through the toes', 'Not reaching full lockout'],
    cue: 'Shins vertical at the top.',
  },
  run: {
    steps: [
      'Warm up with 5 minutes of easy movement.',
      'Run tall with a slight forward lean from the ankles.',
      'Land under the hips with a quick cadence around 170 to 180 steps per minute.',
      'Cool down with an easy walk and stretch.',
    ],
    breathing: 'Rhythmic breathing, for example 3 steps in and 2 steps out at easy pace.',
    mistakes: ['Overstriding', 'Starting too fast', 'Tense shoulders'],
    cue: 'Quiet feet, relaxed shoulders.',
  },
  cycle: {
    steps: [
      'Set saddle height so the knee is slightly bent at the bottom of the stroke.',
      'Keep a steady cadence of 80 to 95 rpm.',
      'Push and pull through the whole pedal stroke.',
      'Shift gears early on hills to keep cadence.',
    ],
    breathing: 'Deep belly breathing, match breath to effort zones.',
    mistakes: ['Saddle too low', 'Grinding heavy gears', 'Gripping the bars too tight'],
    cue: 'Smooth circles.',
  },
  swim: {
    steps: [
      'Float horizontal with the head in line with the spine.',
      'Reach long and catch the water with a high elbow.',
      'Pull under the body and finish past the hip.',
      'Kick from the hips with relaxed ankles.',
    ],
    breathing: 'Exhale underwater, rotate to breathe every 2 or 3 strokes.',
    mistakes: ['Lifting the head to breathe', 'Crossing the midline', 'Kicking from the knees'],
    cue: 'Long body, early catch.',
  },
  swing: {
    steps: [
      'Set up with feet shoulder width and a neutral grip.',
      'Turn the shoulders back while the hips resist, loading the trail side.',
      'Start the downswing with the hips, then torso, then arms.',
      'Rotate fully through to a balanced finish.',
    ],
    breathing: 'Exhale smoothly through impact.',
    mistakes: ['Swinging with the arms only', 'Swaying instead of rotating', 'Early release'],
    cue: 'Hips lead, hands follow.',
  },
  racket: {
    steps: [
      'Stay in a split step ready position with knees soft.',
      'Turn the shoulders early as the ball approaches.',
      'Transfer weight forward through contact.',
      'Recover to the ready position after each shot.',
    ],
    breathing: 'Exhale on contact, reset the breath between rallies.',
    mistakes: ['Flat footed stance', 'Late preparation', 'Hitting with the arm only'],
    cue: 'Split step on every opponent contact.',
  },
  punch: {
    steps: [
      'Stand in a guard with hands up and chin tucked.',
      'Rotate the hips and pivot the rear foot to throw.',
      'Extend the fist in a straight line and snap it back.',
      'Return to guard immediately.',
    ],
    breathing: 'Short sharp exhale with every strike.',
    mistakes: ['Dropping the guard', 'Arm punching without hip rotation', 'Holding the breath'],
    cue: 'Power from the floor up.',
  },
  jump: {
    steps: [
      'Load by bending hips and knees with arms back.',
      'Explode up by extending ankles, knees and hips together.',
      'Land softly with knees tracking over toes.',
      'Reset before the next rep.',
    ],
    breathing: 'Exhale on the explosive phase.',
    mistakes: ['Landing stiff legged', 'Knees caving on landing', 'Rushing reps without control'],
    cue: 'Land like a ninja.',
  },
  kick: {
    steps: [
      'Stand balanced on the support leg with a soft knee.',
      'Rotate the hips into the kick.',
      'Extend through the target and recoil.',
      'Return to stance with guard up.',
    ],
    breathing: 'Exhale on the strike.',
    mistakes: ['Leaning back too far', 'No hip rotation', 'Dropping hands'],
    cue: 'Turn the hip over.',
  },
  stretch: {
    steps: [
      'Move into position slowly until you feel a gentle stretch.',
      'Hold the shape while lengthening the spine.',
      'Breathe into the stretched area.',
      'Exit the pose with control.',
    ],
    breathing: 'Slow nasal breathing, 4 seconds in and 6 seconds out.',
    mistakes: ['Bouncing', 'Forcing range past pain', 'Holding the breath'],
    cue: 'Ease in, never force.',
  },
  calf: {
    steps: [
      'Place the balls of the feet on the platform edge.',
      'Lower the heels for a full stretch.',
      'Press up as high as possible onto the toes.',
      'Pause at the top, then lower slowly.',
    ],
    breathing: 'Exhale on the raise, inhale on the stretch.',
    mistakes: ['Bouncing at the bottom', 'Bending the knees on standing variation', 'Short range'],
    cue: 'Pause at the top and bottom.',
  },
  carry: {
    steps: [
      'Stand tall with the load secured and shoulders packed.',
      'Brace your core hard.',
      'Move or hold while keeping the torso stable.',
      'Set the weight down with a neutral spine.',
    ],
    breathing: 'Short controlled breaths behind a braced core.',
    mistakes: ['Leaning to one side', 'Shrugging the shoulders', 'Losing the brace'],
    cue: 'Tall and tight.',
  },
};

const OVERRIDES: Record<string, Partial<Tutorial>> = {
  padel: {
    steps: [
      'Hold the racket with a continental grip and stay in the ready position near the net.',
      'Use the glass, let the ball bounce off the back wall before returning it.',
      'Keep volleys compact with a short backswing and firm wrist.',
      'Finish points with a bandeja or smash, then recover to the net with your partner.',
    ],
    cue: 'Move as a pair, like a wall.',
  },
  basketball: {
    steps: [
      'Stay low in an athletic stance on defense.',
      'Shoot with the elbow under the ball and follow through with the wrist.',
      'Use the legs for power on jump shots.',
      'Sprint the floor in transition, then reset.',
    ],
  },
  'golf-18-holes': {
    steps: [
      'Align feet, hips and shoulders parallel to the target line.',
      'Take the club back low and slow, turning the shoulders 90°.',
      'Start the downswing with the lead hip.',
      'Hold a balanced finish with the chest facing the target.',
    ],
  },
  boxing: {
    steps: [
      'Orthodox or southpaw stance with hands up guarding the chin.',
      'Throw the jab with a step, snap it back to guard.',
      'Rotate hips into the cross and hooks for power.',
      'Move your head off the center line after combinations.',
    ],
  },
  'arnold-press': {
    steps: [
      'Start with dumbbells in front of the shoulders, palms facing you.',
      'Rotate the palms outward as you begin to press.',
      'Finish overhead with palms forward and arms locked.',
      'Reverse the rotation on the way down.',
    ],
  },
};

export function getTutorial(ex: Exercise): Tutorial {
  const base = BY_POSE[ex.pose];
  const o = OVERRIDES[ex.id] ?? {};
  return { ...base, ...o };
}

export const WARMUP_DRILLS: { name: string; seconds: number; target: string }[] = [
  { name: 'Arm Circles', seconds: 40, target: 'Shoulders' },
  { name: 'Cat Cow', seconds: 40, target: 'Spine' },
  { name: "World's Greatest Stretch", seconds: 60, target: 'Hips & T-spine' },
  { name: 'Leg Swings', seconds: 40, target: 'Hips' },
  { name: 'Band Pull-Aparts', seconds: 40, target: 'Upper Back' },
  { name: 'Bodyweight Squats', seconds: 40, target: 'Legs' },
];

export const STRETCHES: { name: string; seconds: number; muscles: Muscle[] }[] = [
  { name: 'Doorway Chest Stretch', seconds: 30, muscles: ['chest', 'frontDelts'] },
  { name: 'Child Pose Lat Reach', seconds: 30, muscles: ['lats', 'lowerBack'] },
  { name: 'Cross-Body Shoulder Stretch', seconds: 30, muscles: ['rearDelts', 'sideDelts'] },
  { name: 'Overhead Tricep Stretch', seconds: 30, muscles: ['triceps'] },
  { name: 'Standing Quad Stretch', seconds: 30, muscles: ['quads'] },
  { name: 'Seated Hamstring Stretch', seconds: 30, muscles: ['hamstrings', 'calves'] },
  { name: 'Figure-4 Glute Stretch', seconds: 30, muscles: ['glutes'] },
  { name: 'Cobra Ab Stretch', seconds: 30, muscles: ['abs', 'obliques'] },
];
