// Starter prescribed biokinetics exercise library and 1 sample workout log.

export const STARTER_EXERCISES = [
  {
    id: 'ex-goblet-squat',
    name: 'Goblet Squat',
    location: 'gym',
    category: 'Lower Body',
    targetSets: '3',
    targetReps: '10-12',
    targetLoad: '12 kg',
    diagramId: 'goblet-squat',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Hold a dumbbell or kettlebell vertically against your chest with elbows tucked under. Stand with feet shoulder-width apart and toes slightly turned out.\n\n1. Inhale and sit your hips back and down as if sitting onto a low chair.\n2. Keep your chest tall, heels flat, and knees tracking over your second toes.\n3. Pause 1 second at comfortable depth, then exhale and drive through your mid-foot to stand.',
    archived: false
  },
  {
    id: 'ex-lat-pulldown',
    name: 'Wide-Neutral Lat Pulldown',
    location: 'gym',
    category: 'Upper Body',
    targetSets: '3',
    targetReps: '12',
    targetLoad: '30 kg',
    diagramId: 'lat-pulldown',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Sit tall with thighs secured under the pad and grip the bar slightly wider than shoulder width.\n\n1. Set your shoulder blades down away from your ears before bending your elbows.\n2. Pull the bar smoothly toward your upper collarbone while leaning back only slightly.\n3. Control the weight up over 2-3 seconds without shrugging at the top.',
    archived: false
  },
  {
    id: 'ex-cable-row',
    name: 'Seated Cable Row',
    location: 'gym',
    category: 'Upper Body',
    targetSets: '3',
    targetReps: '12',
    targetLoad: '25 kg',
    diagramId: 'cable-row',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Sit upright with knees slightly bent and chest lifted.\n\n1. Initiate the pull by gently drawing your shoulder blades together.\n2. Pull the handle toward your lower ribs, keeping elbows close to your torso.\n3. Pause 1 second at full squeeze, then extend arms smoothly without rounding your lower back.',
    archived: false
  },
  {
    id: 'ex-rdl',
    name: 'Dumbbell Romanian Deadlift',
    location: 'gym',
    category: 'Lower Body',
    targetSets: '3',
    targetReps: '10',
    targetLoad: '10 kg each',
    diagramId: 'rdl',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Stand tall holding dumbbells in front of your thighs with a soft bend in the knees.\n\n1. Keep your spine neutral and push your hips straight back toward the wall behind you.\n2. Slide the weights close down your thighs until mid-shin or until you feel a clean hamstring stretch.\n3. Drive hips forward and squeeze your glutes to return upright.',
    archived: false
  },
  {
    id: 'ex-pallof-press',
    name: 'Cable / Band Pallof Press',
    location: 'both',
    category: 'Core',
    targetSets: '3',
    targetReps: '10 / side',
    targetLoad: 'Light-Med',
    diagramId: 'pallof-press',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Stand side-on to a cable pulley or anchored resistance band at chest height. Hold the handle at your sternum with both hands.\n\n1. Brace your core and glutes, keeping hips and shoulders square.\n2. Press your hands straight forward until arms are extended, resisting the sideways pull.\n3. Hold 2 seconds, return to chest with control. Repeat both sides.',
    archived: false
  },
  {
    id: 'ex-glute-bridge',
    name: 'Controlled Glute Bridge',
    location: 'home',
    category: 'Lower Body',
    targetSets: '3',
    targetReps: '15',
    targetLoad: 'Bodyweight',
    diagramId: 'glute-bridge',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Lie on your back with knees bent, feet flat and hip-width apart about one hand-length from your glutes.\n\n1. Gently tilt your pelvis to flatten your lower back slightly and brace your core.\n2. Drive through your heels to lift hips until knees, hips, and shoulders form a straight line.\n3. Squeeze glutes for 2 seconds at the top without arching your lower back, then lower slowly.',
    archived: false
  },
  {
    id: 'ex-bird-dog',
    name: 'Bird-Dog Spine Stability',
    location: 'home',
    category: 'Core',
    targetSets: '3',
    targetReps: '8 / side',
    targetLoad: 'Bodyweight',
    diagramId: 'bird-dog',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Start on hands and knees with hands under shoulders and knees under hips. Imagine balancing a cup of water on your lower back.\n\n1. Exhale and slowly extend your right arm forward and left leg straight back.\n2. Reach long rather than high — keep hips level and avoid lower-back arch.\n3. Hold 2 seconds, return smoothly, and alternate sides.',
    archived: false
  },
  {
    id: 'ex-band-ext-rot',
    name: 'Band Shoulder External Rotation',
    location: 'home',
    category: 'Mobility / Rehab',
    targetSets: '3',
    targetReps: '15 / arm',
    targetLoad: 'Light Band',
    diagramId: 'band-external-rotation',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Tuck a folded towel between your working elbow and ribs. Hold a light resistance band anchored at elbow height.\n\n1. Bend elbow to 90 degrees with thumb pointing up.\n2. Slowly rotate your forearm outward away from your belly without letting your elbow leave the towel.\n3. Return over 3 seconds. Stop before shoulder pain.',
    archived: false
  },
  {
    id: 'ex-wall-slide',
    name: 'Scapular Wall Slides',
    location: 'home',
    category: 'Mobility / Rehab',
    targetSets: '2',
    targetReps: '12',
    targetLoad: 'Bodyweight',
    diagramId: 'scapular-wall-slide',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Stand with heels 10 cm from a wall, lower back gently supported, and ribs down.\n\n1. Place elbows and backs of wrists lightly against the wall in a "W" position.\n2. Slowly slide arms upward into a "Y" while keeping ribs down and shoulder blades gliding smoothly.\n3. Lower back down with control.',
    archived: false
  },
  {
    id: 'ex-step-up',
    name: 'Slow Eccentric Step-Up',
    location: 'both',
    category: 'Lower Body',
    targetSets: '3',
    targetReps: '10 / leg',
    targetLoad: 'BW or 6 kg',
    diagramId: 'step-up',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Place one foot fully on a sturdy step or box (15–25 cm high).\n\n1. Lean slightly forward over the front foot and push through the heel to stand tall without pushing off the back toes.\n2. Keep your knee aligned over the middle of your foot (no inward cave).\n3. Lower yourself back down over a slow 3-second count.',
    archived: false
  },
  {
    id: 'ex-calf-raise',
    name: 'Single-Leg Calf Raise',
    location: 'both',
    category: 'Lower Body',
    targetSets: '3',
    targetReps: '12 / leg',
    targetLoad: 'Bodyweight',
    diagramId: 'calf-raise',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Stand on the edge of a step with fingertips lightly on a rail for balance.\n\n1. Rise all the way onto the ball of one foot and hold 1 second at the top.\n2. Lower your heel slowly over 3 seconds below step level for a gentle stretch.\n3. Keep ankle aligned without rolling outward.',
    archived: false
  },
  {
    id: 'ex-dead-bug',
    name: 'Dead Bug Core Control',
    location: 'home',
    category: 'Core',
    targetSets: '3',
    targetReps: '10 / side',
    targetLoad: 'Bodyweight',
    diagramId: 'dead-bug',
    mediaType: 'diagram',
    videoUrl: '',
    mediaId: null,
    description: 'Lie on your back with arms reaching toward the ceiling and hips/knees bent at 90 degrees.\n\n1. Gently press your lower back toward the mat.\n2. Inhale, then exhale as you slowly lower opposite arm and heel toward the floor.\n3. Only lower as far as you can without your lower back lifting off the mat.',
    archived: false
  }
];

export function createStarterWorkouts() {
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  return [
    {
      id: 'wo-sample-1',
      title: 'Home Rehab & Core Session',
      location: 'home',
      dateISO: twoDaysAgo.toISOString(),
      durationMinutes: 28,
      painLevel: 2,
      notes: 'Felt much smoother on the external rotations today. Kept Bird-Dog slow and steady.',
      items: [
        {
          exerciseId: 'ex-band-ext-rot',
          exerciseName: 'Band Shoulder External Rotation',
          notes: 'Left shoulder felt slightly tight on set 1, warmed up by set 2.',
          sets: [
            { reps: '15', weight: 'Light Band', unit: 'band', done: true },
            { reps: '15', weight: 'Light Band', unit: 'band', done: true },
            { reps: '15', weight: 'Light Band', unit: 'band', done: true }
          ]
        },
        {
          exerciseId: 'ex-glute-bridge',
          exerciseName: 'Controlled Glute Bridge',
          notes: '2-second hold at the top each rep.',
          sets: [
            { reps: '15', weight: '0', unit: 'BW', done: true },
            { reps: '15', weight: '0', unit: 'BW', done: true },
            { reps: '15', weight: '0', unit: 'BW', done: true }
          ]
        },
        {
          exerciseId: 'ex-bird-dog',
          exerciseName: 'Bird-Dog Spine Stability',
          notes: '',
          sets: [
            { reps: '8', weight: '0', unit: 'BW', done: true },
            { reps: '8', weight: '0', unit: 'BW', done: true }
          ]
        }
      ],
      createdAt: twoDaysAgo.toISOString(),
      updatedAt: twoDaysAgo.toISOString()
    }
  ];
}
