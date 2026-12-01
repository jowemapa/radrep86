// =============================================================
// RAD REP '86 — THE PROGRAM
// Everything about the workouts lives in this one file.
// Safe to edit: names, cues, sets, reps, starting weights, rests.
// =============================================================

// Band "levels" are real combinations of the bands you own.
// They are NOT converted to dumbbell-pound equivalents: band ratings are
// approximate peak tension and change with how far you stand from the anchor.
export const BAND_LEVELS = [
  { label: '30 lb band', short: '30' },
  { label: '40 lb band', short: '40' },
  { label: '30 + 30 lb bands', short: '30+30' },
  { label: '30 + 40 lb bands', short: '30+40' },
  { label: '40 + 40 lb bands', short: '40+40' },
  { label: '40 + 40 + 30 lb bands', short: '40+40+30' },
  { label: 'All four bands', short: 'ALL 4' },
];

// Default Bowflex dial weights (lbs). Editable in Settings if your dial differs.
export const DEFAULT_DB_WEIGHTS = [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 35, 40, 45, 50, 55];

export const KB_WEIGHT = 25;

// equip:  db2 = pair of dumbbells | db1 = one dumbbell | band | bw = bodyweight
//         (progresses by variation) | kb = fixed 25 lb kettlebell | hold = timed hold
// elbow:  0 = low elbow stress | 1 = moderate (pulling/extension) | 2 = high (curls)
export const EXERCISES = {
  // ---------------- WORKOUT A ----------------
  db_bench: {
    name: 'DB Flat Bench Press', muscles: ['Chest', 'Front delts', 'Triceps'], group: 'chest',
    equip: 'db2', start: 25, reps: [8, 12], sets: 3, rest: 90, elbow: 0,
    setup: 'Bench flat. Sit with dumbbells on thighs, lie back and press them up over your chest.',
    cues: ['Feet flat, shoulder blades pinched back and down', 'Lower to mid-chest, elbows ~45° from your body', 'Press up and slightly in — don\'t clank the bells', 'Control 2–3 seconds on the way down'],
    alts: ['db_floor_press', 'band_chest_press', 'pushup'],
  },
  db_row: {
    name: 'One-Arm DB Row', muscles: ['Lats', 'Mid back', 'Rear delts', 'Biceps'], group: 'back',
    equip: 'db1', start: 25, reps: [10, 12], sets: 3, rest: 60, elbow: 1, perSide: true,
    reload: { factor: 0.8 },
    setup: 'One knee and hand on the flat bench, other foot on the floor. Dumbbell hangs under your shoulder.',
    cues: ['Flat back, neck neutral', 'Pull the elbow toward your hip — think "elbow, not hand"', 'Squeeze the shoulder blade at the top', 'Neutral grip (palm facing you) is easiest on the elbow'],
    alts: ['band_row', 'chest_row'],
  },
  db_shoulder_press: {
    name: 'Seated DB Shoulder Press', muscles: ['Shoulders', 'Triceps', 'Upper chest'], group: 'shoulders',
    equip: 'db2', start: 15, reps: [8, 12], sets: 3, rest: 90, elbow: 0,
    setup: 'Bench upright (or one notch back). Dumbbells at shoulder height, palms forward or slightly in.',
    cues: ['Brace your abs — don\'t arch your lower back', 'Press straight up until arms are nearly locked', 'Lower until the bells are about ear height', 'Smooth reps, no bouncing'],
    alts: ['band_shoulder_press'],
  },
  goblet_squat: {
    name: 'Goblet Squat', muscles: ['Quads', 'Glutes', 'Core'], group: 'legs', lower: true,
    equip: 'db1', start: 25, reps: [10, 15], sets: 3, rest: 75, elbow: 0,
    setup: 'Hold one dumbbell vertically against your chest (or the 25 lb kettlebell by the horns). Feet shoulder-width.',
    cues: ['Chest tall, weight in your whole foot', 'Sit down between your heels; knees track over toes', 'Go as deep as you can with a neutral back', 'Drive up through the floor'],
    alts: ['kb_goblet_squat', 'split_squat', 'box_squat'],
  },
  band_pushdown: {
    name: 'Band Triceps Pushdown', muscles: ['Triceps'], group: 'arms',
    equip: 'band', start: 0, reps: [12, 15], sets: 3, rest: 45, elbow: 1, anchor: 'high',
    reload: { factor: 1, sets: 2 },
    setup: 'Band in the HIGH door anchor. Hold the handles, elbows pinned at your sides.',
    cues: ['Upper arms stay still at your ribs', 'Push down until arms are straight, squeeze the triceps', 'Let the band pull back up slowly', 'Step back for more tension, closer for less'],
    alts: ['db_kickback'],
  },
  dead_bug: {
    name: 'Dead Bug', muscles: ['Deep core', 'Abs'], group: 'core',
    equip: 'bw', start: 0, reps: [6, 10], sets: 2, rest: 45, elbow: 0, perSide: true,
    variations: ['Bent-Knee Dead Bug', 'Dead Bug (legs extend)', 'Dead Bug holding a 5 lb DB'],
    setup: 'Lie on your back, arms straight up, knees bent at 90° over hips.',
    cues: ['Press your lower back into the floor the whole time', 'Slowly extend opposite arm and leg', 'Exhale as you reach, return, switch sides', 'Slow is the point — no rushing'],
    alts: ['plank'],
  },

  // ---------------- WORKOUT B ----------------
  band_pulldown: {
    name: 'Kneeling Band Lat Pulldown', muscles: ['Lats', 'Upper back', 'Biceps'], group: 'back',
    equip: 'band', start: 1, reps: [12, 15], sets: 3, rest: 60, elbow: 1, anchor: 'high',
    reload: { factor: 1 }, reloadStart: 0,
    setup: 'Band in the HIGH door anchor. Kneel facing the door, arms reaching up toward the anchor.',
    cues: ['Tall torso, slight lean back', 'Pull elbows down and back to your ribs', 'Squeeze your lats, chest up', 'Return slowly with control'],
    alts: ['band_straight_arm', 'db_pullover'],
  },
  db_incline_press: {
    name: 'Incline DB Press (30°)', muscles: ['Upper chest', 'Front delts', 'Triceps'], group: 'chest',
    equip: 'db2', start: 20, reps: [8, 12], sets: 3, rest: 90, elbow: 0,
    setup: 'Bench at a low incline (about 30°, 1–2 notches). Dumbbells start at chest height.',
    cues: ['Shoulder blades back, chest up', 'Press up over your upper chest', 'Lower slowly until a comfortable stretch', 'Wrists stacked over elbows'],
    alts: ['band_chest_press', 'pushup'],
  },
  chest_row: {
    name: 'Chest-Supported Incline Row', muscles: ['Mid back', 'Rear delts', 'Lats'], group: 'back',
    equip: 'db2', start: 20, reps: [10, 12], sets: 3, rest: 60, elbow: 1,
    reload: { factor: 0.75 },
    setup: 'Bench at about 45°. Lie chest-down on it, dumbbells hanging straight below.',
    cues: ['Chest stays glued to the pad', 'Row elbows back and slightly out', 'Pause and squeeze shoulder blades together', 'Neutral grip if your elbow is sensitive'],
    alts: ['db_row', 'band_row'],
  },
  db_rdl: {
    name: 'DB Romanian Deadlift', muscles: ['Hamstrings', 'Glutes', 'Lower back'], group: 'legs', lower: true,
    equip: 'db2', start: 25, reps: [10, 12], sets: 3, rest: 75, elbow: 0,
    setup: 'Stand tall holding dumbbells in front of your thighs, feet hip-width, soft knees.',
    cues: ['Push your hips BACK like closing a car door with your butt', 'Dumbbells slide close along your legs', 'Stop when you feel a hamstring stretch, back flat', 'Squeeze glutes to stand up'],
    alts: ['kb_deadlift', 'glute_bridge'],
  },
  hammer_curl: {
    name: 'DB Hammer Curl', muscles: ['Brachialis', 'Biceps', 'Forearms'], group: 'arms',
    equip: 'db2', start: 15, reps: [10, 12], sets: 2, rest: 60, elbow: 2,
    reload: { factor: 0.67, sets: 2 },
    setup: 'Stand tall, dumbbells at your sides, palms facing each other.',
    cues: ['Elbows stay at your sides', 'Curl up without swinging', 'Lower slowly — 3 seconds down', 'Stop the set if the front of your elbow complains'],
    alts: ['band_curl', 'db_curl'],
  },
  face_pull: {
    name: 'Band Face Pull', muscles: ['Rear delts', 'Rotator cuff', 'Upper back'], group: 'shoulders',
    equip: 'band', start: 0, reps: [15, 20], sets: 2, rest: 45, elbow: 1, anchor: 'high',
    reload: { factor: 1 },
    setup: 'Band in the HIGH door anchor (around face height or above). Step back, arms straight.',
    cues: ['Pull toward your forehead, elbows high and wide', 'Finish with hands beside your ears ("double-biceps" pose)', 'Squeeze between the shoulder blades', 'Light and controlled — this is shoulder health work'],
    alts: ['db_rear_fly'],
  },
  plank: {
    name: 'Plank', muscles: ['Abs', 'Core', 'Shoulders'], group: 'core',
    equip: 'hold', start: 20, reps: [20, 45], sets: 3, rest: 45, elbow: 0,
    setup: 'Forearms on the floor, elbows under shoulders, legs straight behind you.',
    cues: ['Straight line from head to heels', 'Squeeze glutes, tuck ribs down', 'Breathe steadily — don\'t hold your breath', 'Drop to knees if form breaks'],
    alts: ['dead_bug'],
  },

  // ---------------- WORKOUT C ----------------
  pushup: {
    name: 'Push-Up', muscles: ['Chest', 'Triceps', 'Shoulders', 'Core'], group: 'chest',
    equip: 'bw', start: 1, reps: [6, 15], sets: 3, rest: 75, elbow: 0,
    variations: ['Incline Push-Up (hands on bench)', 'Push-Up', 'Feet-Elevated Push-Up (feet on bench)'],
    setup: 'Hands slightly wider than shoulders, body in a straight line.',
    cues: ['Brace like a plank', 'Lower your chest to just above the floor', 'Elbows about 45° — not flared straight out', 'Push the floor away'],
    alts: ['db_bench', 'band_chest_press'],
  },
  band_row: {
    name: 'Standing Band Row', muscles: ['Mid back', 'Lats', 'Rear delts'], group: 'back',
    equip: 'band', start: 1, reps: [12, 15], sets: 3, rest: 60, elbow: 1, anchor: 'mid',
    reload: { factor: 1 }, reloadStart: 0,
    setup: 'Band in the MIDDLE door anchor (chest height). Step back until there\'s tension, soft knees.',
    cues: ['Chest up, shoulders down', 'Row hands to your lower ribs', 'Squeeze shoulder blades together for a beat', 'Slow return — don\'t let the band yank you'],
    alts: ['db_row', 'chest_row'],
  },
  lateral_raise: {
    name: 'DB Lateral Raise', muscles: ['Side delts'], group: 'shoulders',
    equip: 'db2', start: 7.5, reps: [12, 15], sets: 3, rest: 45, elbow: 0,
    setup: 'Stand tall, dumbbells at your sides, slight bend in the elbows.',
    cues: ['Raise out to the sides to shoulder height', 'Lead with your elbows, pinkies slightly up', 'No shrugging or swinging', 'Lower slowly'],
    alts: ['band_lateral_raise'],
  },
  split_squat: {
    name: 'DB Split Squat', muscles: ['Quads', 'Glutes', 'Balance'], group: 'legs', lower: true,
    equip: 'db2', start: 10, reps: [8, 12], sets: 2, rest: 75, elbow: 0, perSide: true,
    setup: 'Long staggered stance, dumbbells at your sides. Hold the bench for balance if needed (bodyweight only).',
    cues: ['Drop your back knee straight down toward the floor', 'Front heel stays planted', 'Torso tall', 'Drive up through the front foot'],
    alts: ['reverse_lunge', 'goblet_squat'],
  },
  kb_swing: {
    name: 'Kettlebell Swing', muscles: ['Glutes', 'Hamstrings', 'Core'], group: 'legs', lower: true,
    equip: 'kb', start: 0, reps: [10, 20], sets: 3, maxSets: 4, rest: 60, elbow: 0,
    setup: 'Feet a bit wider than shoulders, 25 lb kettlebell on the floor a foot in front of you.',
    cues: ['It\'s a HIP snap, not a squat or an arm lift', 'Hike the bell back between your legs', 'Snap hips forward — bell floats to chest height', 'Stand tall and squeeze glutes at the top'],
    alts: ['glute_bridge', 'kb_deadlift'],
  },
  db_curl: {
    name: 'DB Biceps Curl', muscles: ['Biceps', 'Forearms'], group: 'arms',
    equip: 'db2', start: 15, reps: [10, 12], sets: 2, rest: 60, elbow: 2,
    reload: { factor: 0.67, sets: 2, swap: 'band_curl' },
    setup: 'Stand tall, dumbbells at your sides, palms forward.',
    cues: ['Elbows pinned to your sides', 'Curl up, squeeze at the top', 'Lower slowly — 3 seconds down', 'No swinging; stop if the elbow crease hurts'],
    alts: ['band_curl', 'hammer_curl'],
  },
  side_plank: {
    name: 'Side Plank', muscles: ['Obliques', 'Core', 'Hips'], group: 'core',
    equip: 'hold', start: 15, reps: [15, 30], sets: 2, rest: 30, elbow: 0, perSide: true,
    setup: 'On your side, elbow under shoulder. Knees bent (easier) or legs straight.',
    cues: ['Lift hips into a straight line', 'Don\'t let hips sag or rotate', 'Breathe steadily', 'Hold, then switch sides'],
    alts: ['dead_bug'],
  },

  // ---------------- ALTERNATIVES ----------------
  db_floor_press: {
    name: 'DB Floor Press', muscles: ['Chest', 'Triceps'], group: 'chest',
    equip: 'db2', start: 25, reps: [8, 12], sets: 3, rest: 90, elbow: 0,
    setup: 'Lie on the floor, knees bent, dumbbells pressed over your chest.',
    cues: ['Lower until upper arms touch the floor', 'Pause, then press', 'Elbows ~45°', 'Shoulder-friendly shorter range'],
    alts: ['db_bench'],
  },
  band_chest_press: {
    name: 'Band Chest Press', muscles: ['Chest', 'Triceps', 'Front delts'], group: 'chest',
    equip: 'band', start: 3, reps: [12, 15], sets: 3, rest: 60, elbow: 0, anchor: 'mid',
    setup: 'Band in the MIDDLE door anchor behind you. Step forward into a staggered stance.',
    cues: ['Handles at chest height', 'Press forward and slightly together', 'Control the return', 'Step forward for more tension'],
    alts: ['db_bench', 'pushup'],
  },
  band_shoulder_press: {
    name: 'Band Shoulder Press', muscles: ['Shoulders', 'Triceps'], group: 'shoulders',
    equip: 'band', start: 1, reps: [12, 15], sets: 3, rest: 60, elbow: 0, anchor: 'floor',
    setup: 'Stand on the middle of the band(s), handles at shoulder height.',
    cues: ['Brace your core', 'Press straight overhead', 'Lower under control', 'Wider stance = more tension'],
    alts: ['db_shoulder_press'],
  },
  kb_goblet_squat: {
    name: 'Kettlebell Goblet Squat', muscles: ['Quads', 'Glutes', 'Core'], group: 'legs', lower: true,
    equip: 'kb', start: 0, reps: [10, 20], sets: 3, maxSets: 4, rest: 75, elbow: 0,
    setup: 'Hold the 25 lb kettlebell by the horns at your chest.',
    cues: ['Chest tall', 'Sit between your heels', 'Knees track over toes', 'Pause at the bottom when reps get easy'],
    alts: ['goblet_squat'],
  },
  box_squat: {
    name: 'Bench Box Squat', muscles: ['Quads', 'Glutes'], group: 'legs', lower: true,
    equip: 'bw', start: 0, reps: [10, 15], sets: 3, rest: 60, elbow: 0,
    variations: ['Bodyweight Box Squat', 'Box Squat holding 15 lb DB', 'Box Squat holding 25 lb DB'],
    setup: 'Stand in front of the flat bench, feet shoulder-width.',
    cues: ['Reach hips back and lightly tap the bench', 'Don\'t plop down', 'Stand up tall', 'Great knee-friendly option'],
    alts: ['goblet_squat'],
  },
  db_kickback: {
    name: 'DB Triceps Kickback', muscles: ['Triceps'], group: 'arms',
    equip: 'db1', start: 10, reps: [12, 15], sets: 2, rest: 45, elbow: 1, perSide: true,
    setup: 'Hand and knee on the bench, upper arm parallel to the floor.',
    cues: ['Upper arm stays still', 'Extend the forearm back until straight', 'Squeeze, then lower slowly', 'Light weight, strict form'],
    alts: ['band_pushdown'],
  },
  band_straight_arm: {
    name: 'Band Straight-Arm Pulldown', muscles: ['Lats', 'Core'], group: 'back',
    equip: 'band', start: 0, reps: [12, 15], sets: 3, rest: 60, elbow: 0, anchor: 'high',
    setup: 'Band in the HIGH anchor. Step back, hinge slightly, arms straight out front.',
    cues: ['Keep arms straight (soft elbows)', 'Sweep hands down to your thighs', 'Feel the lats, not the arms', 'Very elbow-friendly'],
    alts: ['band_pulldown'],
  },
  db_pullover: {
    name: 'DB Pullover', muscles: ['Lats', 'Chest'], group: 'back',
    equip: 'db1', start: 15, reps: [10, 12], sets: 3, rest: 60, elbow: 0,
    setup: 'Lie across or along the flat bench holding one dumbbell over your chest with both hands.',
    cues: ['Slight bend in elbows, keep it fixed', 'Lower the bell back behind your head', 'Only as far as your shoulders are comfortable', 'Pull it back over your chest'],
    alts: ['band_pulldown'],
  },
  kb_deadlift: {
    name: 'Kettlebell Deadlift', muscles: ['Glutes', 'Hamstrings', 'Back'], group: 'legs', lower: true,
    equip: 'kb', start: 0, reps: [10, 20], sets: 3, maxSets: 4, rest: 60, elbow: 0,
    setup: 'Kettlebell between your feet. Hinge down and grip the handle with both hands.',
    cues: ['Flat back, hips back', 'Stand up by driving hips forward', 'Lower with control', 'Arms are just hooks'],
    alts: ['db_rdl'],
  },
  glute_bridge: {
    name: 'Glute Bridge', muscles: ['Glutes', 'Hamstrings'], group: 'legs', lower: true,
    equip: 'bw', start: 0, reps: [12, 20], sets: 3, rest: 45, elbow: 0,
    variations: ['Glute Bridge', 'Glute Bridge with 25 lb KB on hips', 'Single-Leg Glute Bridge'],
    setup: 'Lie on your back, knees bent, feet flat near your butt.',
    cues: ['Drive through heels', 'Lift hips until body is straight from knees to shoulders', 'Squeeze glutes for 1 second', 'Don\'t arch the lower back'],
    alts: ['db_rdl', 'kb_swing'],
  },
  band_curl: {
    name: 'Band Curl (neutral grip)', muscles: ['Biceps', 'Brachialis'], group: 'arms',
    equip: 'band', start: 0, reps: [12, 15], sets: 2, rest: 45, elbow: 1, anchor: 'floor',
    setup: 'Stand on the band, handles at your sides, palms facing in.',
    cues: ['Elbows pinned to your sides', 'Smooth curl — bands are gentler at the bottom', 'Slow lowering', 'Elbow-friendly: stop at any pain'],
    alts: ['hammer_curl'],
  },
  db_rear_fly: {
    name: 'Incline Rear Delt Fly', muscles: ['Rear delts', 'Upper back'], group: 'shoulders',
    equip: 'db2', start: 5, reps: [12, 15], sets: 2, rest: 45, elbow: 0,
    setup: 'Lie chest-down on a 45° incline bench, light dumbbells hanging down.',
    cues: ['Soft bend in elbows', 'Raise arms out wide like wings', 'Squeeze shoulder blades', 'Go light'],
    alts: ['face_pull'],
  },
  band_lateral_raise: {
    name: 'Band Lateral Raise', muscles: ['Side delts'], group: 'shoulders',
    equip: 'band', start: 0, reps: [12, 20], sets: 3, rest: 45, elbow: 0, anchor: 'floor',
    setup: 'Stand on the band, handles at your sides.',
    cues: ['Raise out to the sides to shoulder height', 'Lead with elbows', 'No shrugging', 'Slow lowering'],
    alts: ['lateral_raise'],
  },
  reverse_lunge: {
    name: 'Reverse Lunge', muscles: ['Quads', 'Glutes'], group: 'legs', lower: true,
    equip: 'db2', start: 10, reps: [8, 12], sets: 2, rest: 75, elbow: 0, perSide: true,
    setup: 'Stand tall, dumbbells at your sides (or bodyweight).',
    cues: ['Step back and lower the back knee', 'Front knee stays over the ankle', 'Push through the front heel to return', 'Alternate or do one side at a time'],
    alts: ['split_squat'],
  },
};

export const WORKOUTS = {
  A: {
    name: 'PUSH POWER', tag: 'Chest · Shoulders · Triceps · Quads', color: 'var(--cyan)', hex: '#00F5FF',
    exercises: ['db_bench', 'db_row', 'db_shoulder_press', 'goblet_squat', 'band_pushdown', 'dead_bug'],
    warmup: ['1 min march in place or light jog', '10 arm circles each way', '10 band pull-aparts (light band)', '10 bodyweight squats', '8 push-ups against the wall or bench', '1 light warm-up set of bench press (~50%)'],
  },
  B: {
    name: 'PULL FORCE', tag: 'Back · Biceps · Rear Delts · Hamstrings', color: 'var(--pink)', hex: '#FF2D95',
    exercises: ['band_pulldown', 'db_incline_press', 'chest_row', 'db_rdl', 'hammer_curl', 'face_pull', 'plank'],
    warmup: ['1 min march in place or light jog', '10 cat-cows', '10 band pull-aparts (light band)', '10 hip hinges (hands on hips)', '10 gentle elbow bends without weight', '1 light set of pulldowns'],
  },
  C: {
    name: 'ARMOR BUILD', tag: 'Shoulders · Arms · Glutes · Obliques', color: 'var(--yellow)', hex: '#FFE600',
    exercises: ['pushup', 'band_row', 'lateral_raise', 'split_squat', 'kb_swing', 'db_curl', 'side_plank'],
    warmup: ['1 min march in place or light jog', '10 arm circles each way', '10 glute bridges', '8 bodyweight reverse lunges', '10 kettlebell deadlifts (light, grooving the hinge)', '5 incline push-ups'],
  },
};

export const WORKOUT_ORDER = ['A', 'B', 'C'];

export const RECOVERY_IDEAS = [
  { name: 'Easy walk', detail: '20–30 minutes at a conversational pace.' },
  { name: 'Cat-cow', detail: '10 slow reps to loosen the spine.' },
  { name: 'Open-book rotations', detail: '8 per side, lying on your side.' },
  { name: 'Doorway chest stretch', detail: '2 × 30 s, gentle — no elbow strain.' },
  { name: 'Half-kneeling hip flexor stretch', detail: '2 × 30 s per side.' },
  { name: 'Gentle forearm & elbow mobility', detail: 'Easy bends and rotations in a pain-free range only.' },
];

export const RANKS = [
  { name: 'ROOKIE', min: 0, color: '#9AA4C7', accent: '#F5F5FF' },
  { name: 'CONTENDER', min: 5, color: '#00F5FF', accent: '#B8FCFF' },
  { name: 'CHALLENGER', min: 10, color: '#8B5CF6', accent: '#D6C7FF' },
  { name: 'POWERHOUSE', min: 20, color: '#FF783C', accent: '#FFD2B8' },
  { name: 'HEAVY HITTER', min: 35, color: '#FF2D95', accent: '#FFC2E0' },
  { name: 'WARRIOR', min: 50, color: '#FF3B3B', accent: '#FFC4C4' },
  { name: 'CHAMPION', min: 75, color: '#FFE600', accent: '#FFF7B0' },
  { name: 'LEGEND', min: 100, color: '#FFB800', accent: '#FFFFFF' },
  { name: 'IMMORTAL', min: 150, color: '#F5F5FF', accent: '#00F5FF' },
];

export const XP_PER_WORKOUT = 100;

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'FIRST BLOOD', desc: 'Complete your first workout.', icon: 'sword', color: '#FF2D95' },
  { id: 'high_five', name: 'HIGH FIVE', desc: 'Complete five workouts.', icon: 'hand', color: '#00F5FF' },
  { id: 'double_digits', name: 'DOUBLE DIGITS', desc: 'Complete ten workouts.', icon: 'ten', color: '#8B5CF6' },
  { id: 'perfect_week', name: 'PERFECT WEEK', desc: 'Complete every scheduled workout in a calendar week (Sun–Sat).', icon: 'star', color: '#FFE600' },
  { id: 'no_quit', name: 'NO QUIT', desc: 'Complete 20 scheduled workouts in a row.', icon: 'flame', color: '#FF783C' },
  { id: 'level_up', name: 'LEVEL UP', desc: 'Complete 25 workouts.', icon: 'arrow', color: '#00F5FF' },
  { id: 'half_century', name: 'HALF CENTURY', desc: 'Complete 50 workouts.', icon: 'fifty', color: '#FF2D95' },
  { id: 'century_club', name: 'CENTURY CLUB', desc: 'Complete 100 workouts.', icon: 'crown', color: '#FFE600' },
  { id: 'comeback', name: 'THE COMEBACK', desc: 'Return to training after a missed workout.', icon: 'heart', color: '#FF3B3B' },
  { id: 'leg_day', name: 'LEG DAY SURVIVOR', desc: 'Complete 25 workouts that include lower-body exercises.', icon: 'boot', color: '#8B5CF6' },
];

export const MESSAGES = [
  'INSERT EFFORT TO CONTINUE.',
  'NO CHEAT CODES. JUST REPS.',
  'SHOW UP. THAT\'S THE WHOLE GAME.',
  'EVERY REP IS A QUARTER IN THE MACHINE.',
  'REST DAYS BUILD THE MUSCLE. WORK DAYS ASK FOR IT.',
  'CONSISTENCY IS THE FINAL BOSS.',
  'SLOW REPS. STRONG MAN.',
  'FORM FIRST. HIGH SCORE LATER.',
  'THE HIGHWAY ONLY MOVES WHEN YOU DO.',
  'PAIN IS A STOP SIGN, NOT A CHALLENGE.',
  'PLAYER ONE: STILL IN THE GAME.',
  'BUILT, NOT BOUGHT.',
  'ONE MORE WORKOUT. ONE MORE MILE.',
  'LEGENDS ARE JUST ROOKIES WHO KEPT COMING BACK.',
  'TODAY\'S SESSION > PERFECT SESSION.',
  'TURN THE MUSIC UP. TURN THE EXCUSES DOWN.',
  'THE BAR IS RAISED ONE NOTCH AT A TIME.',
  'GOOD SLEEP IS A POWER-UP.',
];
