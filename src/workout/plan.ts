/** The training content. Edit this file to change exercises, reps, tips or levels. */

export type CardKind = "warmup" | "run" | "strength" | "mobility" | "soccer" | "rest";

export interface Move {
  name: string;
  /** The big number on the card, e.g. "8–10". */
  amount: string;
  unit: string;
  load?: string;
  cue: string;
  easier?: string;
  /** Adds a countdown button to the card. */
  seconds?: number;
  video?: string;
}

const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const moves = {
  romanianDeadlift: { name: "Dumbbell Romanian deadlift", amount: "8–10", unit: "reps", load: "10 lb in each hand", cue: "Soft knees. Push your hips straight back and slide the weights down your thighs. Stop when your hamstrings feel tight, before your back rounds.", easier: "Use lighter weights and only go to knee height.", video: yt("hQgFixeXdZo") },
  reverseLunge: { name: "Reverse lunge", amount: "6–8", unit: "reps each leg", load: "Bodyweight", cue: "Step back, lower straight down, then push through the front heel to stand.", easier: "Hold a wall or chair and take a shallower step.", video: yt("-HjB2x75haE") },
  calfRaise: { name: "Standing calf raise", amount: "12–15", unit: "reps", load: "Bodyweight", cue: "Rise tall over your big toe, pause, then take about three seconds to lower.", easier: "Keep both hands on a wall." },
  pullUp: { name: "Pull-ups", amount: "8–10", unit: "reps", cue: "Start each rep by pulling your shoulder blades down. Stay in a range that feels good on your shoulders.", easier: "Do fewer reps, or put one foot on a chair." },
  deadBug: { name: "Dead bug", amount: "8", unit: "reps each side", cue: "Press your lower back gently into the floor. Reach the opposite arm and leg away while you breathe out.", easier: "Move only your legs, or tap your heel instead of reaching long.", video: yt("bxn9FBrt4-A") },
  nordicCurl: { name: "Assisted Nordic curl", amount: "3–5", unit: "slow reps", load: "Anchor your feet securely", cue: "Stay in one line from knees to shoulders. Lower as slowly as you can, catch yourself with your hands, and push back up.", easier: "Lower onto a tall stack of cushions so the range is shorter.", video: yt("Y4c4Rljx3Co") },
  gobletSquat: { name: "Goblet squat", amount: "8–10", unit: "reps", load: "One 10–15 lb dumbbell", cue: "Hold the weight against your chest. Sit down between your hips and keep your heels on the floor.", easier: "Squat to a chair without a weight.", video: yt("Xjo_fY9Hl9w") },
  hamstringBridge: { name: "Hamstring bridge", amount: "10–12", unit: "reps", load: "Bodyweight", cue: "Lie down with your feet a little farther away than a normal bridge. Dig your heels in, lift your hips, and lower slowly.", easier: "Bring your heels closer to your hips.", video: yt("2dOhJUvINlc") },
  lateralLunge: { name: "Lateral lunge", amount: "6–8", unit: "reps each side", load: "Bodyweight", cue: "Step wide and sit your hips back over that foot. Keep the other leg long.", easier: "Take a smaller step and stay higher.", video: yt("Vx6mQXEj8kw") },
  bentKneeCalfRaise: { name: "Bent-knee calf raise", amount: "12–15", unit: "reps", load: "Bodyweight", cue: "Keep your knees bent at the same angle the whole time while your heels rise and lower.", easier: "Do it seated.", video: yt("atUz_RyJgrg") },
  pushUp: { name: "Push-ups", amount: "15–20", unit: "reps", cue: "Keep your body in one line, with elbows angled back instead of straight out.", easier: "Put your hands on a bench or counter." },
  sidePlank: { name: "Side plank", amount: "20–30", unit: "seconds each side", seconds: 30, cue: "Elbow under shoulder, hips high, body in a straight line. Stop at 20 seconds if your hips drop.", easier: "Bend your knees and support yourself on the lower one.", video: yt("lPNSAx6AwJA") },
  copenhagenPlank: { name: "Short Copenhagen plank", amount: "10–15", unit: "seconds each side", seconds: 15, cue: "Rest the inside of your top knee on a sturdy bench. Lift your hips and squeeze down into the bench.", easier: "Keep your bottom knee on the floor for support.", video: yt("nhGK-DxiGBE") },
  kneeToWall: { name: "Knee-to-wall rocks", amount: "10", unit: "reps each side", cue: "Keep your heel down and glide your knee over your toes toward the wall.", easier: "Move your foot closer to the wall.", video: yt("NqgwyM9hXMI") },
  balance: { name: "Single-leg balance", amount: "2 × 30", unit: "seconds each side", seconds: 30, cue: "Stand near a desk or wall. Keep a slight bend in your knee and your foot relaxed.", easier: "Rest a fingertip on the desk." },
  easyCalfRaise: { name: "Easy calf raises", amount: "10–15", unit: "reps", cue: "Slow and light. These should never tire you out." },
  hipFlexor: { name: "Hip flexor stretch", amount: "30", unit: "seconds each side", seconds: 30, cue: "Kneel on one knee and tuck your tailbone under. Shift forward only until you feel the front of your hip.", easier: "Do it standing with one foot behind you.", video: yt("F55tzqJggAY") },
  thoracicRotation: { name: "Upper-back rotations", amount: "6", unit: "reps each side", cue: "Sit tall with your arms crossed. Turn your ribs and keep your hips facing forward.", video: yt("Jm6SNo2th3s") },
  hipRotation: { name: "90/90 hip rotations", amount: "6", unit: "reps each side", cue: "Sit on the floor with your feet wide. Let both knees drop to one side, then the other, in a comfortable range.", easier: "Lean back on your hands.", video: yt("f_7qIPxw6nE") },
} satisfies Record<string, Move>;

export type MoveId = keyof typeof moves;

export const strengthA: MoveId[] = ["romanianDeadlift", "pullUp", "reverseLunge", "deadBug", "calfRaise"];
export const strengthB: MoveId[] = ["gobletSquat", "pushUp", "hamstringBridge", "sidePlank", "lateralLunge", "bentKneeCalfRaise"];
/** In-season Fridays come right before Saturday soccer, so these stay at one light round. */
export const lightFridayLegs: Partial<Record<MoveId, string>> = {
  gobletSquat: "Bodyweight, or one 5–10 lb dumbbell",
  hamstringBridge: "Bodyweight, heels close to your hips",
  bentKneeCalfRaise: "Bodyweight, both feet",
};

export const officeRoutines = {
  ankles: { name: "Ankle strength", moves: ["kneeToWall", "balance", "easyCalfRaise"] as MoveId[] },
  hips: { name: "Hips and back", moves: ["hipFlexor", "thoracicRotation", "hipRotation"] as MoveId[] },
};

export interface Level { name: string; change: string; effort: string }

/** Each level changes exactly one thing, so it is clear what caused any new soreness. */
export const levels: Level[] = [
  { name: "Ease in", change: "One round of everything", effort: "Stop with 4–5 good reps left." },
  { name: "Second round", change: "Two rounds of each strength exercise", effort: "Stop with 3–4 good reps left." },
  { name: "Longer runs", change: "Runs get 5–10 minutes longer", effort: "Stop with 2–3 good reps left." },
  { name: "Strides return", change: "Short, relaxed strides after Wednesday runs", effort: "Stop with 2–3 good reps left." },
  { name: "Soccer-proofing", change: "Assisted Nordic curls and Copenhagen planks", effort: "Stop with 2–3 good reps left." },
  { name: "Full strength", change: "A third round of the main strength exercises", effort: "Stop with 2–3 good reps left." },
];

export const videos = {
  runWarmup: yt("Sdt2X5pX7A4"),
  soccerWarmup: yt("4HYcUd2L7FU"),
  strides: yt("k0j87UpMO4Q"),
  yoga: yt("slErAUo2lEw"),
};

/** Sunday first, to match Date.getDay(). */
export const tips: { food: string; recovery: string }[] = [
  { food: "Set up the week: cook one protein and one carb you can reuse for lunches.", recovery: "Let today be easy. Playing with the kids and a walk are plenty." },
  { food: "Have about 30 g of protein with your next meal to help your muscles rebuild.", recovery: "Some soreness tomorrow is normal. It should be gone within two days." },
  { food: "Easy days still count. Get protein at each meal, plus plenty of fruit and vegetables.", recovery: "Aim for 7–9 hours of sleep tonight. That is when the strength work pays off." },
  { food: "Pair carbs with protein after training: rice and chicken, or yogurt and fruit.", recovery: "Notice how your hamstrings feel tomorrow morning. Tight is fine, sharp is not." },
  { food: "Keep a water bottle on your desk and finish it by lunch, then again by dinner.", recovery: "Get up for a couple of minutes every 30–60 minutes today." },
  { food: "Have a carb-rich dinner tonight, such as pasta, rice or potatoes. It is fuel for Saturday.", recovery: "Go to bed on time. Fresh legs matter more than extra work today." },
  { food: "Eat carbs and protein within a couple of hours of playing, and keep drinking water.", recovery: "Take an easy walk later today so your legs don't stiffen up." },
];

export const gameDayFood = "Before you play, have an easy carb such as a banana, toast or oatmeal. Afterward, eat carbs with protein.";
