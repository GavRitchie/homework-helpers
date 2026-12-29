import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkoutOfTheDay } from "./WorkoutOfTheDay";
import { addDays, buildSession, dateKey, dayType, type SessionInputs } from "./workoutLogic";
import { decode, encode, levelSuggestion, load, merge, newProgress, save, shouldLighten, type Progress, type Session } from "./progress";

const MON = "2027-01-04", WED = "2027-01-06";
const inputs = (date: string, over: Partial<SessionInputs> = {}): SessionInputs => ({ date, level: 1, readiness: "green", lighten: false, ...over });
const ids = (i: SessionInputs) => buildSession(i).map((c) => c.id);
const done = (date: string, over: Partial<Session> = {}): Session => ({ date, level: 1, readiness: "green", lighten: false, log: [], updatedAt: 5, completedAt: 5, ...over });
const withSessions = (...list: Session[]): Progress => ({ ...newProgress(MON), sessions: Object.fromEntries(list.map((s) => [s.date, s])) });

describe("workout plan", () => {
  it("switches schedule in April and November", () => {
    expect(dayType("2027-03-31")).toBe("liftB");
    expect(dayType("2027-04-07")).toBe("soccer");
    expect(dayType("2027-04-09")).toBe("liftB");
    expect(dayType("2027-11-03")).toBe("liftB");
  });
  it("brings every exercise back around for round two", () => {
    const cards = buildSession(inputs(MON, { level: 2 })).filter((c) => c.kind === "strength");
    expect(cards.map((c) => c.round)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(cards[5].name).toBe(cards[0].name);
  });
  it("has unique card ids at every level and day", () => {
    for (let d = 0; d < 365; d++) for (let level = 1; level <= 6; level++) for (const readiness of ["green", "yellow", "red"] as const) {
      const list = ids(inputs(addDays(MON, d), { level, readiness }));
      expect(list.length).toBeGreaterThan(0);
      expect(new Set(list).size).toBe(list.length);
    }
  });
  it("lightens yellow days and removes hard work", () => {
    expect(ids(inputs(WED, { level: 6 }))).toEqual(expect.arrayContaining(["strides", "copenhagenPlank-1", "gobletSquat-3"]));
    const yellow = ids(inputs(WED, { level: 6, readiness: "yellow" }));
    expect(yellow).toContain("gobletSquat-2");
    for (const id of ["strides", "copenhagenPlank-1", "gobletSquat-3"]) expect(yellow).not.toContain(id);
    expect(ids(inputs(WED, { level: 6, lighten: true }))).toEqual(yellow);
  });
  it("keeps one light round of legs on in-season Fridays", () => {
    const friday = ids(inputs("2027-05-07", { level: 6 }));
    expect(friday).toEqual(expect.arrayContaining(["gobletSquat-1", "hamstringBridge-1", "bentKneeCalfRaise-1", "pushUp-2"]));
    for (const id of ["gobletSquat-2", "lateralLunge-1", "copenhagenPlank-1"]) expect(friday).not.toContain(id);
  });
});

describe("workout progress", () => {
  const four = [MON, WED, "2027-01-11", "2027-01-13"];
  it("offers the next level after four full sessions and two weeks", () => {
    const p = withSessions(...four.map((d) => done(d)));
    expect(levelSuggestion(p, "2027-01-17")).toBeNull();
    expect(levelSuggestion(p, "2027-01-18")).toBe("up");
    expect(levelSuggestion(withSessions(...four.map((d) => done(d, { readiness: "yellow" }))), "2027-01-18")).toBeNull();
  });
  it("suggests stepping back after three weeks away", () => {
    const p = { ...withSessions(done(MON, { level: 3 })), level: 3 };
    expect(levelSuggestion(p, "2027-01-24")).toBeNull();
    expect(levelSuggestion(p, "2027-01-25")).toBe("down");
  });
  it("lightens the day of and the day after an extra sport", () => {
    const p = { ...newProgress(MON), extras: { [MON]: { on: true, at: 1 } } };
    expect([MON, addDays(MON, 1), WED].map((d) => shouldLighten(p, d))).toEqual([true, true, false]);
  });
  it("round-trips an unfinished session through a link", () => {
    const partial = done(WED, { completedAt: undefined, log: [{ id: "run", result: "done" }, { id: "pullUp-1", result: "skipped" }] });
    const p = { ...withSessions(done(MON), partial), office: { [WED]: ["balance"] } };
    expect(merge(newProgress(WED), decode(encode(p, WED))!)).toMatchObject({ sessions: p.sessions, office: p.office });
  });
  it("keeps the newer copy and rejects broken links", () => {
    const merged = merge(withSessions(done(MON, { updatedAt: 9 })), withSessions(done(MON, { updatedAt: 3, readiness: "red" })));
    expect(merged.sessions[MON].readiness).toBe("green");
    for (const bad of ["", "nope", btoa("[1,99]"), btoa("{}")]) expect(decode(bad)).toBeNull();
  });
});

describe("WorkoutOfTheDay", () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 4, 9) }); });
  afterEach(() => vi.useRealTimers());
  const open = (path = "/workout") => render(<MemoryRouter initialEntries={[path]}><WorkoutOfTheDay /></MemoryRouter>);
  const pause = () => new Promise((r) => setTimeout(r, 420));

  it("runs from readiness check to finish, and resumes after a reload", async () => {
    const user = userEvent.setup();
    const view = open();
    expect(screen.getByRole("button", { name: "Pick a card to start" })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /Good to go/ }));
    await user.click(screen.getByRole("button", { name: "Start workout" }));
    expect(screen.getByRole("heading", { name: "Running warm-up" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Done" })); // Double tap is ignored.
    expect(screen.getByRole("heading", { name: "Easy run" })).toBeInTheDocument();
    view.unmount();

    open();
    await user.click(screen.getByRole("button", { name: "Resume workout" }));
    expect(screen.getByRole("heading", { name: "Easy run" })).toBeInTheDocument();
    while (screen.queryByRole("button", { name: "Done" })) { await user.click(screen.getByRole("button", { name: "Done" })); await pause(); }
    expect(screen.getByRole("heading", { name: "Full time!" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Knee-to-wall/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Eat" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recover" })).toBeInTheDocument();
  }, 15000);

  it("moves on to the next day when a finished tab is reopened", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("radio", { name: /Something hurts/ }));
    await user.click(screen.getByRole("button", { name: "Switch to a rest day" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await pause();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("heading", { name: "Good call" })).toBeInTheDocument();
    vi.setSystemTime(new Date(2027, 0, 5, 9));
    fireEvent.focus(window);
    expect(screen.getByRole("heading", { name: "Walk and mobility" })).toBeInTheDocument();
  });

  it("replaces the workout with rest and safety advice on a red card", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("radio", { name: /Something hurts/ }));
    expect(screen.getByText(/get emergency care now/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Switch to a rest day" }));
    expect(screen.getByRole("heading", { name: "Gentle walk" })).toBeInTheDocument();
  });

  it("adds progress from a link only after confirmation", async () => {
    const user = userEvent.setup();
    const today = dateKey(new Date());
    save(newProgress(today));
    const other = withSessions(done(MON, { completedAt: undefined, log: [{ id: "run-warmup", result: "done" }] }));
    open(`/workout?resume=${encode(other, today)}`);
    expect(load(today).sessions).toEqual({});
    await user.click(screen.getByRole("button", { name: "Add this progress" }));
    expect(screen.getByRole("button", { name: "Resume workout" })).toBeInTheDocument();
  });

  it("accepts a pasted progress link, for the Home Screen app", async () => {
    const user = userEvent.setup();
    const other = withSessions(done(MON, { completedAt: undefined, log: [{ id: "run-warmup", result: "done" }] }));
    open();
    await user.click(screen.getByText("Paste a progress link"));
    const field = screen.getByRole("textbox", { name: "Paste progress link" });
    await user.type(field, "hello");
    await user.click(screen.getByRole("button", { name: "Use this link" }));
    expect(screen.getByRole("alert")).toHaveTextContent("isn't a progress link");
    await user.clear(field);
    await user.type(field, `https://example.com/workout/#/workout?resume=${encode(other, MON)}`);
    await user.click(screen.getByRole("button", { name: "Use this link" }));
    await user.click(screen.getByRole("button", { name: "Add this progress" }));
    expect(screen.getByRole("button", { name: "Resume workout" })).toBeInTheDocument();
  });
});
