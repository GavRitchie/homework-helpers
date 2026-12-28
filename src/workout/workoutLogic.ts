import { levels, lightFridayLegs, moves, officeRoutines, strengthA, strengthB, videos, type CardKind, type Move, type MoveId } from "./plan";

export type Readiness = "green" | "yellow" | "red";
export type DayType = "liftA" | "liftB" | "easy" | "run" | "soccer" | "rest";

export interface WorkoutCard extends Move {
  id: string;
  kind: CardKind;
  minutes: number;
  round?: number;
  rounds?: number;
  effort?: string;
  optional?: boolean;
  /** Seconds of rest to count down once this card is done. */
  restAfter?: number;
}

export interface SessionInputs { date: string; level: number; readiness: Readiness; lighten: boolean }

export const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseKey = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (key: string, days: number) => { const d = parseKey(key); d.setDate(d.getDate() + days); return dateKey(d); };
export const daysBetween = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);

/** Outdoor soccer runs April through October. */
export const isInSeason = (key: string) => { const month = parseKey(key).getMonth() + 1; return month >= 4 && month <= 10; };

const offSeasonWeek: DayType[] = ["rest", "liftA", "easy", "liftB", "easy", "run", "soccer"];
const inSeasonWeek: DayType[] = ["rest", "liftA", "easy", "soccer", "easy", "liftB", "soccer"];
export const dayType = (key: string): DayType => (isInSeason(key) ? inSeasonWeek : offSeasonWeek)[parseKey(key).getDay()];
export const isStrengthDay = (key: string) => dayType(key) === "liftA" || dayType(key) === "liftB";

export const dayTitle = (key: string): string => ({
  liftA: "Easy run and strength A",
  liftB: isInSeason(key) ? "Short run and light strength B" : "Easy run and strength B",
  easy: "Walk and mobility",
  run: "Easy run",
  soccer: "Soccer",
  rest: "Rest day",
})[dayType(key)];

export const shortLabel: Record<DayType, string> = { liftA: "Lift", liftB: "Lift", easy: "Easy", run: "Run", soccer: "Soccer", rest: "Rest" };

/** Weekends look ahead to Monday, since there is no desk to sit at. */
export function officeFor(key: string) {
  const day = parseKey(key).getDay();
  const weekend = day === 0 || day === 6;
  return { ...(day === 2 || day === 4 ? officeRoutines.hips : officeRoutines.ankles), weekend };
}

function runMinutes(key: string, level: number, easyDay: boolean): number {
  const longer = level >= 3;
  const day = parseKey(key).getDay();
  let minutes = isInSeason(key) ? (day === 1 ? (longer ? 25 : 20) : 15)
    : day === 1 ? (longer ? 30 : 20) : day === 3 ? (longer ? 25 : 15) : longer ? 30 : 20;
  if (easyDay) minutes = Math.max(10, minutes - 10);
  return minutes;
}

const activity = (id: string, kind: CardKind, minutes: number, name: string, cue: string, extra: Partial<WorkoutCard> = {}): WorkoutCard =>
  ({ id, kind, minutes, name, cue, amount: String(minutes), unit: "minutes", ...extra });

const mobilityCard = (id: MoveId): WorkoutCard => ({ ...(moves[id] as Move), id, kind: "mobility", minutes: 2 });

function strengthCards({ date, level, readiness, lighten }: SessionInputs): WorkoutCard[] {
  const isA = dayType(date) === "liftA";
  const inSeason = isInSeason(date);
  const lightFriday = inSeason && !isA;
  const easyDay = readiness === "yellow" || lighten;
  const usual = level >= 6 && !inSeason ? 3 : level >= 2 ? 2 : 1;
  const base = easyDay ? Math.max(1, usual - 1) : usual;
  const effort = easyDay ? levels[0].effort : inSeason && level > 2 ? levels[1].effort : levels[level - 1].effort;

  const list: { id: MoveId; rounds: number; load?: string }[] = (isA ? strengthA : strengthB)
    .filter((id) => !lightFriday || id in lightFridayLegs || id === "pushUp" || id === "sidePlank")
    .map((id) => lightFriday && id in lightFridayLegs ? { id, rounds: 1, load: lightFridayLegs[id] } : { id, rounds: base });
  if (level >= 5 && !easyDay && !lightFriday) list.push({ id: isA ? "nordicCurl" : "copenhagenPlank", rounds: 1 });

  const cards: WorkoutCard[] = [];
  for (let round = 1; round <= Math.max(...list.map((m) => m.rounds)); round++) {
    for (const item of list.filter((m) => m.rounds >= round)) {
      const move: Move = moves[item.id];
      cards.push({ ...move, id: `${item.id}-${round}`, kind: "strength", minutes: 2, round, rounds: item.rounds, effort, load: item.load ?? move.load, restAfter: 60 });
    }
  }
  if (cards.length) delete cards[cards.length - 1].restAfter;
  return cards;
}

export function buildSession(inputs: SessionInputs): WorkoutCard[] {
  const { date, level, readiness, lighten } = inputs;
  const easyDay = readiness === "yellow" || lighten;
  const type = dayType(date);

  if (readiness === "red") return [
    activity("gentle-walk", "rest", 10, "Gentle walk", "Go only as far as feels comfortable. Skip this if walking hurts or makes you limp.", { optional: true }),
    activity("rest", "rest", 0, "Rest the sore spot", "Leave out whatever brings the pain on. Missing today costs you nothing, and there is nothing to make up later.", { amount: "Rest", unit: "for the remainder of the day" }),
  ];

  const run = activity("run", "run", runMinutes(date, level, easyDay), "Easy run", "Keep a pace where you could chat in full sentences.", { easier: "Walk, or mix walking and jogging." });
  const runWarmup = activity("run-warmup", "warmup", 5, "Running warm-up", "Walk briskly, then add leg swings, ankle circles and high knees. Start your run slowly.", { video: videos.runWarmup });

  switch (type) {
    case "liftA":
    case "liftB": {
      const cards = [runWarmup, run];
      if (type === "liftB" && !isInSeason(date) && level >= 4 && !easyDay)
        cards.push(activity("strides", "run", 5, "Relaxed strides", "Build smoothly to about 80% of your top speed, then walk until you feel fully fresh.", { amount: "4 × 20", unit: "seconds", optional: true, video: videos.strides }));
      cards.push(activity("strength-warmup", "warmup", 3, "Get ready to lift", "Do 8 slow bodyweight squats, 8 hip hinges and 8 glute bridges."));
      return [...cards, ...strengthCards(inputs)];
    }
    case "run": return [runWarmup, run];
    case "easy": {
      const cards = [
        activity("walk", "mobility", 15, "Easy walk", "Outside if you can. This should feel like a break, not a workout."),
        ...(parseKey(date).getDay() === 4 ? (["kneeToWall", "balance"] as MoveId[]) : (["hipFlexor", "hipRotation"] as MoveId[])).map(mobilityCard),
      ];
      cards.push(activity("yoga", "mobility", 10, "Gentle yoga or stretching", "Move slowly and stay well short of any pain. The video runs 20 minutes, so stop whenever you like.", { optional: true, video: videos.yoga }));
      return cards;
    }
    case "soccer": return [
      activity("soccer-jog", "warmup", 3, "Easy jog", "Loosen up across the field and back.", { video: videos.soccerWarmup }),
      activity("soccer-dynamic", "warmup", 3, "Hips and ankles", "Leg swings, hip circles, ankle rocks and walking lunges."),
      activity("soccer-balance", "warmup", 4, "Balance and strength", "Single-leg balance, slow squats and a short plank. Wake the muscles up without tiring them.", { video: videos.soccerWarmup }),
      activity("soccer-lateral", "warmup", 3, "Side to side", "Shuffles and small hops. Land softly with your knees over your toes."),
      activity("soccer-sprints", "warmup", 4, "Build to speed", "Run at 50%, then 70%, then 85%, and finish with a few changes of direction."),
      activity("soccer-game", "soccer", isInSeason(date) && parseKey(date).getDay() === 3 ? 90 : 120, "Play soccer", easyDay ? "Play a shorter game today and sub out early. Stop if anything feels sharp or unstable." : "Have fun out there. Stop if anything feels sharp or unstable.", { easier: "Play fewer minutes, or somewhere with less sprinting." }),
      activity("soccer-cooldown", "mobility", 5, "Cool down", "Walk until your breathing settles, then stretch gently."),
    ];
    case "rest": return [
      activity("rest", "rest", 0, "Take the day off", "Recovery is part of the plan. Today is when your body catches up.", { amount: "Rest", unit: "all day" }),
      activity("rest-walk", "rest", 20, "Walk or gentle yoga", "Only if it sounds good.", { optional: true, video: videos.yoga }),
    ];
  }
}

export const totalMinutes = (cards: WorkoutCard[]) => cards.reduce((sum, c) => sum + (c.optional ? 0 : c.minutes), 0);
