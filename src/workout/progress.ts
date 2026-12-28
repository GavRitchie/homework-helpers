import { levels } from "./plan";
import { addDays, daysBetween, isInSeason, isStrengthDay, type Readiness } from "./workoutLogic";

export interface LogEntry { id: string; result: "done" | "skipped" }
export interface Session {
  date: string; level: number; readiness: Readiness; lighten: boolean;
  log: LogEntry[]; updatedAt: number; completedAt?: number;
}
export interface Progress {
  level: number; levelSince: string; levelUpdatedAt: number;
  /** Don't offer the next level before this date. */
  askAgainOn?: string;
  sessions: Record<string, Session>;
  extras: Record<string, { on: boolean; at: number }>;
  office: Record<string, string[]>;
}

const KEY = "homework-helpers:workout";
export const newProgress = (today: string): Progress => ({ level: 1, levelSince: today, levelUpdatedAt: 0, sessions: {}, extras: {}, office: {} });

const isKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isLevel = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= levels.length;
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const readinessValues: Readiness[] = ["green", "yellow", "red"];

export function load(today: string): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (isObject(p) && isLevel(p.level) && isKey(p.levelSince) && isTime(p.levelUpdatedAt) && isObject(p.sessions) && isObject(p.extras) && isObject(p.office)) return p as unknown as Progress;
  } catch { /* Unreadable or blocked storage: start fresh. */ }
  return newProgress(today);
}

/** Returns false when the browser refuses to store anything, so the page can say so. */
export function save(p: Progress): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch { return false; }
}

/** Extra soccer, volleyball or spikeball lightens the same day and the day after. */
export const shouldLighten = (p: Progress, date: string) => Boolean(p.extras[date]?.on || p.extras[addDays(date, -1)]?.on);

export const setLevel = (p: Progress, level: number, today: string, now: number): Progress =>
  ({ ...p, level, levelSince: today, levelUpdatedAt: now, askAgainOn: undefined });

const finishedStrength = (p: Progress) => Object.values(p.sessions).filter((s) => s.completedAt && s.readiness !== "red" && isStrengthDay(s.date));

export const SESSIONS_PER_LEVEL = 4;
/** Only full, green-card strength sessions count toward the next level. */
export const sessionsAtLevel = (p: Progress) =>
  finishedStrength(p).filter((s) => s.readiness === "green" && !s.lighten && s.level === p.level && s.date >= p.levelSince).length;

export function levelSuggestion(p: Progress, today: string): "up" | "down" | null {
  if (p.askAgainOn && today < p.askAgainOn) return null;
  const last = finishedStrength(p).map((s) => s.date).sort().at(-1);
  if (last && p.level > 1 && daysBetween(last, today) >= 21 && daysBetween(p.levelSince, today) >= 21) return "down";
  const top = isInSeason(today) ? 3 : levels.length;
  if (p.level < top && sessionsAtLevel(p) >= SESSIONS_PER_LEVEL && daysBetween(p.levelSince, today) >= 14) return "up";
  return null;
}

export function merge(a: Progress, b: Progress): Progress {
  const newer = b.levelUpdatedAt > a.levelUpdatedAt ? b : a;
  const out: Progress = { ...newer, sessions: { ...a.sessions }, extras: { ...a.extras }, office: { ...a.office } };
  for (const [k, s] of Object.entries(b.sessions)) if (!out.sessions[k] || s.updatedAt > out.sessions[k].updatedAt) out.sessions[k] = s;
  for (const [k, e] of Object.entries(b.extras)) if (!out.extras[k] || e.at > out.extras[k].at) out.extras[k] = e;
  for (const [k, ids] of Object.entries(b.office)) out.office[k] = [...new Set([...(out.office[k] ?? []), ...ids])];
  return out;
}

/** Packs recent progress into a short code for a link. Only an unfinished session needs its card log. */
export function encode(p: Progress, today: string): string {
  const since = addDays(today, -35);
  const data = [1, p.level, p.levelSince, p.levelUpdatedAt, p.askAgainOn ?? 0,
    Object.values(p.sessions).filter((s) => s.date >= since).map((s) =>
      [s.date, s.level, readinessValues.indexOf(s.readiness), s.lighten ? 1 : 0, s.updatedAt, s.completedAt ?? 0,
        s.completedAt ? [] : s.log.map((l) => (l.result === "done" ? "+" : "-") + l.id)]),
    Object.entries(p.extras).filter(([d]) => d >= addDays(today, -2)).map(([d, e]) => [d, e.on ? 1 : 0, e.at]),
    p.office[today] ?? [], today];
  return btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(code: string): Progress | null {
  try {
    const d = JSON.parse(atob(code.replace(/-/g, "+").replace(/_/g, "/")));
    if (!Array.isArray(d) || d[0] !== 1 || !isLevel(d[1]) || !isKey(d[2]) || !isTime(d[3]) || !isKey(d[8])) return null;
    const p: Progress = { level: d[1], levelSince: d[2], levelUpdatedAt: d[3], askAgainOn: isKey(d[4]) ? d[4] : undefined, sessions: {}, extras: {}, office: {} };
    for (const [date, level, r, lighten, updatedAt, completedAt, log] of d[5]) {
      if (!isKey(date) || !isLevel(level) || !readinessValues[r] || !isTime(updatedAt) || !isTime(completedAt) || !Array.isArray(log)) return null;
      p.sessions[date] = { date, level, readiness: readinessValues[r], lighten: lighten === 1, updatedAt, completedAt: completedAt || undefined,
        log: log.map((l) => ({ id: String(l).slice(1), result: String(l)[0] === "+" ? "done" : "skipped" })) };
    }
    for (const [date, on, at] of d[6]) { if (!isKey(date) || !isTime(at)) return null; p.extras[date] = { on: on === 1, at }; }
    if (!Array.isArray(d[7])) return null;
    p.office[d[8]] = d[7].map(String);
    return p;
  } catch { return null; }
}
