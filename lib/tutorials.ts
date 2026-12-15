import type { Exercise, Muscle, PoseKind } from "./types";

export interface Tutorial {
  steps: string[];
  breathing: string;
  mistakes: string[];
  cue: string;
}

const BY_POSE: Record<PoseKind, Tutorial> = {
  bench: {
    steps: [
      "Lie on the bench with eyes under the bar, feet flat and shoulder blades squeezed together.",
      "Grip slightly wider than shoulder width and unrack with straight arms.",
      "Lower the weight with control to the mid chest, elbows about 45° from your torso.",
      "Press back up in a slight arc until the arms are locked out above the shoulders.",
    ],
    breathing:
      "Inhale and brace on the way down, exhale through the sticking point as you press.",
    mistakes: [
      "Bouncing the bar off the chest",
      "Flaring elbows to 90°",
      "Lifting hips off the bench",
    ],
    cue: "Bend the bar, drive your feet into the floor.",
  },
  squat: {
    steps: [
      "Stand with feet shoulder width, toes slightly out, weight spread across the whole foot.",
      "Brace your core and break at the hips and knees at the same time.",
      "Sit down between your heels until the thighs are at least parallel to the floor.",
      "Drive through mid foot and stand tall, keeping the chest proud.",
    ],
    breathing:
      "Big breath into the belly at the top, hold through the descent, exhale after the sticking point.",
    mistakes: [
      "Knees caving inward",
      "Heels lifting off the floor",
      "Rounding the lower back at the bottom",
    ],
    cue: "Spread the floor with your feet.",
  },
  hinge: {
    steps: [
      "Stand with mid foot under the bar and grip just outside your legs.",
      "Push the hips back, keep the spine neutral and pull the slack out of the bar.",
      "Drive the floor away, keeping the bar close to your shins and thighs.",
      "Lock out by squeezing the glutes, then hinge back down with control.",
    ],
    breathing:
      "Brace before every rep, exhale at lockout, reset the breath at the bottom.",
    mistakes: [
      "Rounding the lower back",
      "Bar drifting away from the body",
      "Hyperextending at the top",
    ],
    cue: "Push the floor away, hips and shoulders rise together.",
  },
  pulldown: {
    steps: [
      "Sit with thighs locked under the pads and grip the bar wider than shoulders.",
      "Lean back slightly and pull the shoulder blades down first.",
      "Pull the bar to the upper chest, driving the elbows toward your ribs.",
      "Return slowly until the arms are fully extended and the lats stretch.",
    ],
    breathing: "Exhale as you pull down, inhale on the slow return.",
    mistakes: [
      "Pulling behind the neck",
      "Using momentum by swinging the torso",
      "Shrugging the shoulders up",
    ],
    cue: "Elbows to back pockets.",
  },
  pullup: {
    steps: [
      "Hang from the bar with a full grip and straight arms.",
      "Depress the shoulder blades and tighten your core.",
      "Pull until the chin clears the bar, leading with the chest.",
      "Lower all the way down with control.",
    ],
    breathing: "Exhale on the way up, inhale on the way down.",
    mistakes: [
      "Kipping without intent",
      "Half range of motion",
      "Craning the neck to reach the bar",
    ],
    cue: "Pull the bar to your chest, not your chin to the bar.",
  },
  overhead: {
    steps: [
      "Start with the weight at shoulder height, wrists stacked over elbows.",
      "Squeeze glutes and brace the core to avoid leaning back.",
      "Press straight up, moving the head back slightly to let the weight pass.",
      "Finish with arms locked and biceps by the ears, then lower with control.",
    ],
    breathing: "Inhale at the bottom, exhale as you press overhead.",
    mistakes: [
      "Excessive lower back arch",
      "Pressing forward instead of up",
      "Elbows flaring too far out",
    ],
    cue: "Head through the window at the top.",
  },
  curl: {
    steps: [
      "Stand tall with the weight at arm length and palms facing forward.",
      "Pin the elbows to your sides.",
      "Curl the weight up by bending at the elbow only.",
      "Squeeze at the top, then lower slowly to full extension.",
    ],
    breathing: "Exhale as you curl up, inhale while lowering.",
    mistakes: [
      "Swinging the hips",
      "Elbows drifting forward",
      "Cutting the bottom range short",
    ],
    cue: "Elbows glued to the ribs.",
  },
  extension: {
    steps: [
      "Set up with the working joint fixed and the target muscle stretched.",
      "Extend through the full range of motion until the muscle is fully shortened.",
      "Pause for a second at peak contraction.",
      "Return slowly without letting the weight stack crash.",
    ],
    breathing: "Exhale on extension, inhale on the return.",
    mistakes: [
      "Moving the upper arm or hips",
      "Using momentum",
      "Partial reps",
    ],
    cue: "Only one joint moves.",
  },
  raise: {
    steps: [
      "Stand tall with a slight bend in the elbows.",
      "Raise the weights in a smooth arc, leading with the elbows.",
      "Stop at shoulder height with the pinky slightly higher than the thumb.",
      "Lower slowly over two to three seconds.",
    ],
    breathing: "Exhale on the raise, inhale on the descent.",
    mistakes: ["Shrugging the traps", "Swinging the torso", "Going too heavy"],
    cue: "Push the weights out to the walls.",
  },
  fly: {
    steps: [
      "Start with arms extended and a soft bend in the elbows.",
      "Open the arms in a wide arc until you feel a deep stretch.",
      "Bring the hands back together, hugging a big tree.",
      "Squeeze for a second before the next rep.",
    ],
    breathing: "Inhale as the arms open, exhale as they close.",
    mistakes: [
      "Bending the elbows into a press",
      "Overstretching the shoulder",
      "Rushing the negative",
    ],
    cue: "Hug a barrel.",
  },
  plank: {
    steps: [
      "Place forearms under the shoulders and step the feet back.",
      "Make a straight line from head to heels.",
      "Squeeze glutes and pull the belly button toward the spine.",
      "Hold the position without letting the hips sag.",
    ],
    breathing: "Slow nasal breathing, keep the brace while you breathe.",
    mistakes: ["Hips sagging", "Hips piked too high", "Holding the breath"],
    cue: "Pull elbows toward toes.",
  },
  crunch: {
    steps: [
      "Lie on your back with knees bent or legs set for the variation.",
      "Press the lower back into the floor.",
      "Curl the ribs toward the pelvis using the abs.",
      "Lower slowly while keeping tension.",
    ],
    breathing: "Exhale fully as you crunch, inhale as you lower.",
    mistakes: [
      "Pulling on the neck",
      "Using hip flexors only",
      "Fast sloppy reps",
    ],
    cue: "Ribs down to hips.",
  },
  row: {
    steps: [
      "Hinge or sit tall with a neutral spine and arms extended.",
      "Start the pull by retracting the shoulder blades.",
      "Row the handle toward the lower ribs, elbows close to the body.",
      "Squeeze the back, then extend the arms slowly.",
    ],
    breathing: "Exhale as you row, inhale on the reach.",
    mistakes: [
      "Rounding the back",
      "Jerking the weight",
      "Shrugging instead of retracting",
    ],
    cue: "Put the shoulder blades in your back pockets.",
  },
  lunge: {
    steps: [
      "Stand tall and take a controlled step.",
      "Lower until both knees are around 90°.",
      "Keep the front knee tracking over the toes.",
      "Drive through the front heel to return.",
    ],
    breathing: "Inhale on the way down, exhale as you drive up.",
    mistakes: [
      "Front heel lifting",
      "Torso collapsing forward",
      "Knee caving in",
    ],
    cue: "Drop the back knee straight down.",
  },
  pushup: {
    steps: [
      "Hands slightly wider than shoulders, body in a straight line.",
      "Lower the chest with elbows about 45° from the body.",
      "Touch the chest close to the floor or handles.",
      "Press back up to full lockout.",
    ],
    breathing: "Inhale on the way down, exhale on the push.",
    mistakes: ["Hips sagging", "Head dropping", "Half reps"],
    cue: "Screw the hands into the floor.",
  },
  bridge: {
    steps: [
      "Set the upper back on a bench or floor with feet flat.",
      "Tuck the chin and ribs down.",
      "Drive through the heels and lift the hips until the torso is flat.",
      "Squeeze the glutes for a second at the top.",
    ],
    breathing: "Exhale on the drive, inhale on the lowering.",
    mistakes: [
      "Overarching the lower back",
      "Pushing through the toes",
      "Not reaching full lockout",
    ],
    cue: "Shins vertical at the top.",
  },
  run: {
    steps: [
      "Warm up with 5 minutes of easy movement.",
      "Run tall with a slight forward lean from the ankles.",
      "Land under the hips with a quick cadence around 170 to 180 steps per minute.",
      "Cool down with an easy walk and stretch.",
    ],
    breathing:
      "Rhythmic breathing, for example 3 steps in and 2 steps out at easy pace.",
    mistakes: ["Overstriding", "Starting too fast", "Tense shoulders"],
    cue: "Quiet feet, relaxed shoulders.",
  },
  cycle: {
    steps: [
      "Set saddle height so the knee is slightly bent at the bottom of the stroke.",
      "Keep a steady cadence of 80 to 95 rpm.",
      "Push and pull through the whole pedal stroke.",
      "Shift gears early on hills to keep cadence.",
    ],
    breathing: "Deep belly breathing, match breath to effort zones.",
    mistakes: [
      "Saddle too low",
      "Grinding heavy gears",
      "Gripping the bars too tight",
    ],
    cue: "Smooth circles.",
  },
  swim: {
    steps: [
      "Float horizontal with the head in line with the spine.",
      "Reach long and catch the water with a high elbow.",
      "Pull under the body and finish past the hip.",
      "Kick from the hips with relaxed ankles.",
    ],
    breathing: "Exhale underwater, rotate to breathe every 2 or 3 strokes.",
    mistakes: [
      "Lifting the head to breathe",
      "Crossing the midline",
      "Kicking from the knees",
    ],
    cue: "Long body, early catch.",
  },
  swing: {
    steps: [
      "Set up with feet shoulder width and a neutral grip.",
      "Turn the shoulders back while the hips resist, loading the trail side.",
      "Start the downswing with the hips, then torso, then arms.",
      "Rotate fully through to a balanced finish.",
    ],
    breathing: "Exhale smoothly through impact.",
    mistakes: [
      "Swinging with the arms only",
      "Swaying instead of rotating",
      "Early release",
    ],
    cue: "Hips lead, hands follow.",
  },
  racket: {
    steps: [
      "Stay in a split step ready position with knees soft.",
      "Turn the shoulders early as the ball approaches.",
      "Transfer weight forward through contact.",
      "Recover to the ready position after each shot.",
    ],
    breathing: "Exhale on contact, reset the breath between rallies.",
    mistakes: [
      "Flat footed stance",
      "Late preparation",
      "Hitting with the arm only",
    ],
    cue: "Split step on every opponent contact.",
  },
  punch: {
    steps: [
      "Stand in a guard with hands up and chin tucked.",
      "Rotate the hips and pivot the rear foot to throw.",
      "Extend the fist in a straight line and snap it back.",
      "Return to guard immediately.",
    ],
    breathing: "Short sharp exhale with every strike.",
    mistakes: [
      "Dropping the guard",
      "Arm punching without hip rotation",
      "Holding the breath",
    ],
    cue: "Power from the floor up.",
  },
  jump: {
    steps: [
      "Load by bending hips and knees with arms back.",
      "Explode up by extending ankles, knees and hips together.",
      "Land softly with knees tracking over toes.",
      "Reset before the next rep.",
    ],
    breathing: "Exhale on the explosive phase.",
    mistakes: [
      "Landing stiff legged",
      "Knees caving on landing",
      "Rushing reps without control",
    ],
    cue: "Land like a ninja.",
  },
  kick: {
    steps: [
      "Stand balanced on the support leg with a soft knee.",
      "Rotate the hips into the kick.",
      "Extend through the target and recoil.",
      "Return to stance with guard up.",
    ],
    breathing: "Exhale on the strike.",
    mistakes: ["Leaning back too far", "No hip rotation", "Dropping hands"],
    cue: "Turn the hip over.",
  },
  stretch: {
    steps: [
      "Move into position slowly until you feel a gentle stretch.",
      "Hold the shape while lengthening the spine.",
      "Breathe into the stretched area.",
      "Exit the pose with control.",
    ],
    breathing: "Slow nasal breathing, 4 seconds in and 6 seconds out.",
    mistakes: ["Bouncing", "Forcing range past pain", "Holding the breath"],
    cue: "Ease in, never force.",
  },
  calf: {
    steps: [
      "Place the balls of the feet on the platform edge.",
      "Lower the heels for a full stretch.",
      "Press up as high as possible onto the toes.",
      "Pause at the top, then lower slowly.",
    ],
    breathing: "Exhale on the raise, inhale on the stretch.",
    mistakes: [
      "Bouncing at the bottom",
      "Bending the knees on standing variation",
      "Short range",
    ],
    cue: "Pause at the top and bottom.",
  },
  carry: {
    steps: [
      "Stand tall with the load secured and shoulders packed.",
      "Brace your core hard.",
      "Move or hold while keeping the torso stable.",
      "Set the weight down with a neutral spine.",
    ],
    breathing: "Short controlled breaths behind a braced core.",
    mistakes: [
      "Leaning to one side",
      "Shrugging the shoulders",
      "Losing the brace",
    ],
    cue: "Tall and tight.",
  },
};

const OVERRIDES: Record<string, Partial<Tutorial>> = {
  "ski-erg": {
    steps: [
      "Stand tall facing the machine and grab both handles overhead.",
      "Hinge at the hips and pull the handles down past your thighs in one powerful stroke.",
      "Let the arms rise and stand back up before the next pull.",
    ],
    breathing: "Exhale as you pull down, inhale as you return.",
    mistakes: ["Pulling with arms only", "Rounding the lower back"],
    cue: "Hips drive, arms follow.",
  },
  "incline-treadmill-walk": {
    steps: [
      "Set an incline between 6 and 12 percent and a brisk walking speed.",
      "Walk tall without holding the rails, swinging the arms naturally.",
      "Keep a steady pace you could still talk at.",
    ],
    breathing: "Breathe through the nose as long as you can.",
    mistakes: [
      "Leaning on the handrails",
      "Setting the speed so high you must jog",
    ],
    cue: "Hands off, chest up.",
  },
  "mountain-biking": {
    steps: [
      "Set the saddle height and check brakes and tyre pressure.",
      "Ride with elbows and knees soft, standing on technical sections.",
      "Look ahead to where you want to go, not at obstacles.",
    ],
    breathing:
      "Keep breathing steady on climbs and exhale through rough sections.",
    mistakes: ["Locking the arms", "Grabbing the front brake hard"],
    cue: "Heavy feet, light hands.",
  },
  "open-water-swim": {
    steps: [
      "Warm up on land and swim close to shore or with a buddy.",
      "Sight every 6 to 10 strokes by lifting the eyes just above the water.",
      "Keep a relaxed, long stroke and a steady kick.",
    ],
    breathing: "Exhale fully under water, inhale quickly to the side.",
    mistakes: [
      "Swimming alone in unknown water",
      "Lifting the whole head to sight",
    ],
    cue: "Long, calm, sight often.",
  },
  kayaking: {
    steps: [
      "Sit upright with feet braced and knees lightly touching the hull.",
      "Plant the blade near your feet and rotate the torso to pull it back.",
      "Alternate sides with a smooth, steady rhythm.",
    ],
    breathing: "Breathe in rhythm with your strokes.",
    mistakes: ["Pulling with arms only", "Slouching in the seat"],
    cue: "Twist the torso, not the wrists.",
  },
  "stand-up-paddle": {
    steps: [
      "Start kneeling, then stand with feet hip width apart over the centre handle.",
      "Reach forward, plant the paddle fully and pull it back to your feet.",
      "Switch sides every few strokes to stay straight.",
    ],
    breathing: "Keep breathing relaxed to stay balanced.",
    mistakes: ["Looking down at the board", "Locking the knees"],
    cue: "Soft knees, eyes on the horizon.",
  },
  "inline-skating": {
    steps: [
      "Wear a helmet and pads, start on smooth flat ground.",
      "Bend the knees and push out to the side in a V shape.",
      "Glide on one skate, then bring it back under you.",
    ],
    breathing: "Breathe steadily and keep the core relaxed.",
    mistakes: ["Standing too upright", "Pushing backward instead of sideways"],
    cue: "Sit low, push wide.",
  },
  "nordic-walking": {
    steps: [
      "Adjust the poles so the elbows bend about 90 degrees.",
      "Plant the pole beside the opposite foot as you step.",
      "Push back through the pole and open the hand behind you.",
    ],
    breathing: "Breathe in rhythm with your steps.",
    mistakes: [
      "Planting the poles in front",
      "Carrying the poles instead of pushing",
    ],
    cue: "Opposite arm, opposite leg.",
  },
  rucking: {
    steps: [
      "Load a backpack with 10 to 20 percent of your body weight.",
      "Tighten the straps so the load sits high on your back.",
      "Walk briskly with an upright posture.",
    ],
    breathing: "Breathe steadily and slow down if you cannot talk.",
    mistakes: ["Adding too much weight too soon", "Leaning far forward"],
    cue: "Tall spine, short strides.",
  },
  triathlon: {
    steps: [
      "Swim, bike and run in one session, plan your transitions in advance.",
      "Start each leg at an easy pace and build gradually.",
      "Fuel and hydrate on the bike.",
    ],
    breathing: "Settle your breathing at the start of each leg.",
    mistakes: ["Going too fast in the swim", "Skipping nutrition"],
    cue: "Pace the whole race, not one leg.",
  },
  zumba: {
    steps: [
      "Warm up with simple steps before the full routine.",
      "Follow the instructor and keep moving even if a step is new.",
      "Stay light on your feet and use your arms.",
    ],
    breathing: "Breathe naturally and keep the intensity you can sustain.",
    mistakes: ["Stopping when you miss a step", "Locking the knees on jumps"],
    cue: "Keep moving, smile.",
  },
  "step-aerobics": {
    steps: [
      "Place the whole foot on the step, never just the heel.",
      "Step up and down in rhythm with the music.",
      "Keep the core tight and the chest up.",
    ],
    breathing: "Breathe in rhythm with the beat.",
    mistakes: [
      "Stepping too far from the platform",
      "Letting the heels hang off",
    ],
    cue: "Whole foot on the step.",
  },
  "crossfit-wod": {
    steps: [
      "Read the workout and scale the weights to your level.",
      "Warm up the movements you will use.",
      "Move with good form first, then speed.",
    ],
    breathing: "Breathe out on every effort and recover between rounds.",
    mistakes: ["Sacrificing form for speed", "Skipping the warm up"],
    cue: "Form first, then fast.",
  },
  baseball: {
    steps: [
      "Stand side on with feet shoulder width apart when batting.",
      "Load the back hip, then rotate and swing level through the ball.",
      "Run hard out of the box after contact.",
    ],
    breathing: "Exhale on the swing and on every throw.",
    mistakes: ["Swinging with arms only", "Taking eyes off the ball"],
    cue: "Hips first, hands last.",
  },
  softball: {
    steps: [
      "Grip the bat at the base of the fingers, knuckles aligned.",
      "Keep the eyes on the ball and swing through the zone.",
      "Field with glove down and body behind the ball.",
    ],
    breathing: "Exhale on swings and throws.",
    mistakes: ["Lunging at the pitch", "Fielding with straight legs"],
    cue: "See it, hit it.",
  },
  cricket: {
    steps: [
      "Take guard side on with your head over the front foot.",
      "Watch the ball from the bowler hand and play late.",
      "Run between wickets with the bat grounded.",
    ],
    breathing: "Breathe steadily between deliveries.",
    mistakes: ["Lifting the head early", "Playing across the line"],
    cue: "Head still, play straight.",
  },
  rugby: {
    steps: [
      "Warm up the neck, shoulders and hips before contact.",
      "Carry the ball in two hands and run into space.",
      "Tackle low with the shoulder and wrap the arms.",
    ],
    breathing: "Exhale sharply on contact.",
    mistakes: [
      "Tackling with the head in front",
      "Running sideways into traffic",
    ],
    cue: "Low, square, wrap.",
  },
  "field-hockey": {
    steps: [
      "Hold the stick with the left hand at the top and the right hand lower.",
      "Keep the stick low and the ball close as you dribble.",
      "Scan the field before you pass.",
    ],
    breathing: "Breathe through sprints and recover on the jog back.",
    mistakes: ["Standing too upright", "Lifting the stick above the shoulders"],
    cue: "Low stick, head up.",
  },
  handball: {
    steps: [
      "Dribble with the fingertips and keep the ball low.",
      "Take at most three steps, then pass or shoot.",
      "Jump off one foot and shoot over the defence.",
    ],
    breathing: "Exhale on every jump shot.",
    mistakes: ["Walking with the ball", "Landing on stiff legs"],
    cue: "Three steps, then fire.",
  },
  "beach-volleyball": {
    steps: [
      "Stay low and on the balls of your feet in the sand.",
      "Pass with straight forearms and a steady platform.",
      "Approach with two big steps before you jump to hit.",
    ],
    breathing: "Breathe out on every jump and hit.",
    mistakes: ["Standing flat footed", "Swinging the arms to pass"],
    cue: "Platform still, legs move.",
  },
  "sepak-takraw": {
    steps: [
      "Warm up the hips and hamstrings thoroughly.",
      "Control the ball with the inside of the foot, knees and head.",
      "Spike with a scissor kick over the net.",
    ],
    breathing: "Exhale on kicks and spikes.",
    mistakes: ["Skipping hip mobility work", "Landing on the back"],
    cue: "Flexible hips, quick feet.",
  },
  "ultimate-frisbee": {
    steps: [
      "Hold the disc with the thumb on top and fingers under the rim.",
      "Throw with a flick of the wrist and a flat release.",
      "Run into open space and call for the disc.",
    ],
    breathing: "Recover your breath on every stoppage.",
    mistakes: ["Running with the disc", "Throwing with the whole arm"],
    cue: "Snap the wrist.",
  },
  "water-polo": {
    steps: [
      "Tread water with an eggbeater kick to stay high.",
      "Pass with one hand above the water.",
      "Swim heads up front crawl to keep sight of play.",
    ],
    breathing: "Breathe with every few strokes when sprinting.",
    mistakes: ["Sinking low in the water", "Holding the ball under water"],
    cue: "Legs never stop.",
  },
  "pencak-silat": {
    steps: [
      "Start in a low stance with the guard up.",
      "Combine strikes, kicks and footwork in short sequences.",
      "Return to stance after each technique.",
    ],
    breathing: "Exhale sharply on every strike.",
    mistakes: ["Standing too high", "Dropping the guard after kicking"],
    cue: "Low stance, quick return.",
  },
  karate: {
    steps: [
      "Stand in a balanced stance with the fists guarding the face.",
      "Strike from the hips and pull the other hand back.",
      "Kick with a chambered knee and snap back.",
    ],
    breathing: "Exhale with a short kiai on each technique.",
    mistakes: ["Punching with shoulder only", "Leaning back on kicks"],
    cue: "Hips, then hand.",
  },
  taekwondo: {
    steps: [
      "Stay light on the balls of the feet and bounce in stance.",
      "Lift the knee first, then extend the kick.",
      "Recoil the leg quickly and land back in stance.",
    ],
    breathing: "Exhale on every kick.",
    mistakes: [
      "Dropping the hands while kicking",
      "Kicking with a straight leg from the floor",
    ],
    cue: "Knee up, snap, recoil.",
  },
  judo: {
    steps: [
      "Take a firm grip on the sleeve and lapel.",
      "Break the balance of your partner before you throw.",
      "Fall safely with a breakfall, slapping the mat.",
    ],
    breathing: "Breathe steadily during grip fights.",
    mistakes: ["Throwing without breaking balance", "Falling on the hands"],
    cue: "Break balance, then throw.",
  },
  "brazilian-jiu-jitsu": {
    steps: [
      "Warm up the hips, neck and shoulders.",
      "Keep your elbows close and frames strong on the bottom.",
      "Tap early and clearly when caught in a submission.",
    ],
    breathing: "Breathe calmly, panic burns energy.",
    mistakes: ["Not tapping in time", "Pushing with straight arms"],
    cue: "Calm, frames, hips.",
  },
  wrestling: {
    steps: [
      "Stay in a low stance with the head up and hands ready.",
      "Change levels before shooting for the legs.",
      "Drive through with the hips and finish the takedown.",
    ],
    breathing: "Exhale as you shoot and drive.",
    mistakes: [
      "Bending at the waist instead of the knees",
      "Reaching with the arms",
    ],
    cue: "Level change, then shoot.",
  },
  mma: {
    steps: [
      "Warm up and wear gloves, mouthguard and shin guards.",
      "Mix striking, takedowns and ground control in rounds.",
      "Keep the guard up and the chin down.",
    ],
    breathing: "Exhale on strikes and recover between rounds.",
    mistakes: ["Sparring too hard too often", "Dropping the hands"],
    cue: "Hands up, chin down.",
  },
  fencing: {
    steps: [
      "Stand side on in the en garde position with knees bent.",
      "Advance and retreat with small, quick steps.",
      "Extend the arm before you lunge.",
    ],
    breathing: "Breathe out on the lunge.",
    mistakes: ["Lunging before the arm extends", "Crossing the feet"],
    cue: "Arm first, then legs.",
  },
  archery: {
    steps: [
      "Stand side on with feet shoulder width apart.",
      "Draw the string to the same anchor point on your face every time.",
      "Release smoothly and hold your follow through.",
    ],
    breathing: "Inhale on the draw, exhale halfway and hold while aiming.",
    mistakes: ["Plucking the string on release", "Changing the anchor point"],
    cue: "Same anchor, smooth release.",
  },
  "horse-riding": {
    steps: [
      "Sit tall with ears, shoulders, hips and heels in one line.",
      "Keep the heels down and the hands soft on the reins.",
      "Move with the motion of the horse.",
    ],
    breathing: "Keep breathing relaxed, the horse feels tension.",
    mistakes: ["Gripping with the knees", "Pulling hard on the reins"],
    cue: "Heels down, hands soft.",
  },
  skiing: {
    steps: [
      "Stand in a balanced stance with shins pressed into the boots.",
      "Turn by tilting the knees and edging the skis.",
      "Keep the upper body facing down the slope.",
    ],
    breathing: "Breathe steadily and pause if your legs burn.",
    mistakes: ["Leaning back", "Twisting the shoulders"],
    cue: "Shins forward, quiet upper body.",
  },
  snowboarding: {
    steps: [
      "Strap in with the front foot first and stand on a gentle slope.",
      "Shift weight to the front foot and use the edges to turn.",
      "Look where you want to go.",
    ],
    breathing: "Breathe steadily, tension makes you fall.",
    mistakes: ["Leaning back on the rear foot", "Catching the downhill edge"],
    cue: "Weight forward, look ahead.",
  },
  "ice-skating": {
    steps: [
      "Bend the knees and keep the weight over the middle of the blade.",
      "Push out to the side and glide on the other foot.",
      "Hold the arms out for balance.",
    ],
    breathing: "Breathe steadily as you glide.",
    mistakes: ["Standing upright with straight legs", "Looking at your feet"],
    cue: "Soft knees, push and glide.",
  },
  skateboarding: {
    steps: [
      "Wear a helmet, start on flat smooth ground.",
      "Place the front foot over the front bolts and push with the back foot.",
      "Keep the knees bent and the shoulders in line with the board.",
    ],
    breathing: "Breathe and stay loose.",
    mistakes: ["Leaning back when rolling", "Pushing with the front foot"],
    cue: "Low and relaxed.",
  },
  kitesurfing: {
    steps: [
      "Take lessons and check wind conditions before going out.",
      "Keep the kite steady at the edge of the wind window.",
      "Lean back on the harness and edge the board against the pull.",
    ],
    breathing: "Breathe steadily, the harness takes the load.",
    mistakes: [
      "Flying the kite overhead in strong wind",
      "Pulling the bar in too much",
    ],
    cue: "Kite steady, edge hard.",
  },
  wakeboarding: {
    steps: [
      "Start in the water with knees to the chest and the board in front.",
      "Let the boat pull you up, keep the arms straight.",
      "Stand tall with knees soft and weight on the back foot.",
    ],
    breathing: "Breathe and stay relaxed on the rope.",
    mistakes: ["Pulling the handle in", "Standing up too early"],
    cue: "Let the boat do the work.",
  },
  "scuba-diving": {
    steps: [
      "Dive only with certification and a buddy.",
      "Equalise early and often on the descent.",
      "Swim slowly with the fins, arms relaxed.",
    ],
    breathing: "Breathe slowly and never hold your breath.",
    mistakes: ["Holding the breath while ascending", "Ascending too fast"],
    cue: "Slow breaths, slow moves.",
  },
  "rock-climbing": {
    steps: [
      "Check the harness, knot and belay before every climb.",
      "Keep the arms straight and push with the legs.",
      "Plan the next holds before you move.",
    ],
    breathing: "Breathe out on hard moves and shake out the arms.",
    mistakes: ["Over gripping", "Climbing with bent arms all the time"],
    cue: "Legs push, arms hang.",
  },
  gymnastics: {
    steps: [
      "Warm up wrists, shoulders and hips well.",
      "Learn each skill with progressions and a spotter.",
      "Keep the body tight and the toes pointed.",
    ],
    breathing: "Exhale on effort and hold the breath only briefly.",
    mistakes: ["Skipping progressions", "Training tired"],
    cue: "Tight body, pointed toes.",
  },
  trampoline: {
    steps: [
      "Start bouncing in the middle with small jumps.",
      "Keep the arms moving in circles to control height.",
      "Stop by bending the knees on landing.",
    ],
    breathing: "Breathe in rhythm with the bounce.",
    mistakes: ["Bouncing near the edge", "Several people at once"],
    cue: "Middle of the bed.",
  },
  calisthenics: {
    steps: [
      "Master push ups, pull ups, dips and squats first.",
      "Progress with harder variations instead of more weight.",
      "Keep the core tight in every rep.",
    ],
    breathing: "Exhale on the hardest part of each rep.",
    mistakes: ["Rushing to advanced skills", "Partial reps"],
    cue: "Own the basics.",
  },
  dance: {
    steps: [
      "Warm up the ankles, hips and spine.",
      "Learn the steps slowly, then add the music.",
      "Stay light and use the whole body.",
    ],
    breathing: "Breathe naturally with the music.",
    mistakes: ["Locking the knees", "Skipping the warm up"],
    cue: "Feel the beat.",
  },
  bowling: {
    steps: [
      "Hold the ball with the thumb and two fingers.",
      "Take four steps and swing the arm like a pendulum.",
      "Release low with the thumb out first and follow through.",
    ],
    breathing: "Exhale as you release.",
    mistakes: [
      "Muscling the swing",
      "Looking at the pins instead of the arrows",
    ],
    cue: "Smooth pendulum swing.",
  },
  padel: {
    steps: [
      "Hold the racket with a continental grip and stay in the ready position near the net.",
      "Use the glass, let the ball bounce off the back wall before returning it.",
      "Keep volleys compact with a short backswing and firm wrist.",
      "Finish points with a bandeja or smash, then recover to the net with your partner.",
    ],
    cue: "Move as a pair, like a wall.",
  },
  basketball: {
    steps: [
      "Stay low in an athletic stance on defense.",
      "Shoot with the elbow under the ball and follow through with the wrist.",
      "Use the legs for power on jump shots.",
      "Sprint the floor in transition, then reset.",
    ],
  },
  "golf-18-holes": {
    steps: [
      "Align feet, hips and shoulders parallel to the target line.",
      "Take the club back low and slow, turning the shoulders 90°.",
      "Start the downswing with the lead hip.",
      "Hold a balanced finish with the chest facing the target.",
    ],
  },
  boxing: {
    steps: [
      "Orthodox or southpaw stance with hands up guarding the chin.",
      "Throw the jab with a step, snap it back to guard.",
      "Rotate hips into the cross and hooks for power.",
      "Move your head off the center line after combinations.",
    ],
  },
  "arnold-press": {
    steps: [
      "Start with dumbbells in front of the shoulders, palms facing you.",
      "Rotate the palms outward as you begin to press.",
      "Finish overhead with palms forward and arms locked.",
      "Reverse the rotation on the way down.",
    ],
  },
};

export function getTutorial(ex: Exercise): Tutorial {
  const base = BY_POSE[ex.pose];
  const o = OVERRIDES[ex.id] ?? {};
  return { ...base, ...o };
}

export const WARMUP_DRILLS: {
  name: string;
  seconds: number;
  target: string;
}[] = [
  { name: "Arm Circles", seconds: 40, target: "Shoulders" },
  { name: "Cat Cow", seconds: 40, target: "Spine" },
  { name: "World's Greatest Stretch", seconds: 60, target: "Hips & T-spine" },
  { name: "Leg Swings", seconds: 40, target: "Hips" },
  { name: "Band Pull-Aparts", seconds: 40, target: "Upper Back" },
  { name: "Bodyweight Squats", seconds: 40, target: "Legs" },
];

export const STRETCHES: { name: string; seconds: number; muscles: Muscle[] }[] =
  [
    {
      name: "Doorway Chest Stretch",
      seconds: 30,
      muscles: ["chest", "frontDelts"],
    },
    {
      name: "Child Pose Lat Reach",
      seconds: 30,
      muscles: ["lats", "lowerBack"],
    },
    {
      name: "Cross-Body Shoulder Stretch",
      seconds: 30,
      muscles: ["rearDelts", "sideDelts"],
    },
    { name: "Overhead Tricep Stretch", seconds: 30, muscles: ["triceps"] },
    { name: "Standing Quad Stretch", seconds: 30, muscles: ["quads"] },
    {
      name: "Seated Hamstring Stretch",
      seconds: 30,
      muscles: ["hamstrings", "calves"],
    },
    { name: "Figure-4 Glute Stretch", seconds: 30, muscles: ["glutes"] },
    { name: "Cobra Ab Stretch", seconds: 30, muscles: ["abs", "obliques"] },
  ];
