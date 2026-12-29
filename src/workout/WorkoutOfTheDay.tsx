import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { gameDayFood, levels, moves, tips, type Move } from "./plan";
import { addDays, buildSession, dateKey, dayTitle, dayType, isInSeason, officeFor, parseKey, shortLabel, totalMinutes, type Readiness, type WorkoutCard } from "./workoutLogic";
import { SESSIONS_PER_LEVEL, decode, encode, levelSuggestion, load, merge, save, sessionsAtLevel, setLevel, shouldLighten, type LogEntry, type Progress, type Session } from "./progress";
import "./workout.css";

const readinessOptions: { value: Readiness; title: string; detail: string }[] = [
  { value: "green", title: "Good to go", detail: "Normal energy, nothing new hurts" },
  { value: "yellow", title: "A bit off", detail: "Sore, tired or heavy legs" },
  { value: "red", title: "Something hurts", detail: "Sharp pain, swelling or limping" },
];

/** True when opened from a Home Screen icon. Older iPhones only support the second check. */
const isInstalled = () => Boolean(window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Counts down from a stored end time, so it stays right if the phone locks. */
function useCountdown(endsAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => { setNow(Date.now()); if (Date.now() >= endsAt) window.clearInterval(id); }, 250);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
}

function HoldTimer({ seconds }: { seconds: number }) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const left = useCountdown(endsAt);
  return (
    <button type="button" className="wod-chip" onClick={() => setEndsAt(Date.now() + seconds * 1000)}>
      {endsAt === null ? `Start ${seconds}-second timer` : left > 0 ? `${left} seconds left` : "Time! Tap to go again"}
    </button>
  );
}

function RestTimer({ endsAt, onSkip }: { endsAt: number; onSkip: () => void }) {
  const left = useCountdown(endsAt);
  return (
    <div className="wod-rest" role="timer" aria-label="Rest timer">
      {left > 0 ? <><span>Rest <strong>{clock(left)}</strong></span><button type="button" onClick={onSkip}>Skip rest</button></> : <span>Rested. Go when you're ready.</span>}
    </div>
  );
}

function VideoLink({ move, label = "Show me how" }: { move: Move; label?: string }) {
  return move.video ? <a className="wod-chip" href={move.video} target="_blank" rel="noreferrer" aria-label={`${label}: ${move.name} (opens YouTube)`}>{label}</a> : null;
}

function CardFace({ card }: { card: WorkoutCard }) {
  return (
    <>
      <div className={`wod-card-top kind-${card.kind}`}>
        {card.rounds && card.rounds > 1 ? <span className="wod-round">Round {card.round} of {card.rounds}</span> : card.optional ? <span className="wod-round">Optional</span> : null}
        <p className="wod-amount"><strong>{card.amount}</strong><span>{card.unit}</span></p>
      </div>
      <div className="wod-card-body">
        <h1 tabIndex={-1}>{card.name}</h1>
        {card.load && <p className="wod-load">{card.load}</p>}
        <p>{card.cue}</p>
        {card.effort && <p className="wod-effort">{card.effort}</p>}
        {card.easier && <details><summary>Make it easier</summary><p>{card.easier}</p></details>}
        <div className="wod-chips"><VideoLink move={card} />{card.seconds && <HoldTimer key={card.id} seconds={card.seconds} />}</div>
      </div>
    </>
  );
}

function OfficeList({ date, done, onToggle }: { date: string; done: string[]; onToggle: (id: string) => void }) {
  const office = officeFor(date);
  if (office.weekend) return <p>Monday's desk routine is {office.name.toLowerCase()}: {office.moves.map((id) => moves[id].name.toLowerCase()).join(", ")}.</p>;
  return (
    <ul className="wod-office">
      {office.moves.map((id) => {
        const move: Move = moves[id];
        return (
          <li key={id}>
            <label><input type="checkbox" checked={done.includes(id)} onChange={() => onToggle(id)} /><span><strong>{move.name}</strong><small>{move.amount} {move.unit}</small></span></label>
            <VideoLink move={move} label="Video" />
          </li>
        );
      })}
    </ul>
  );
}

export function WorkoutOfTheDay() {
  const location = useLocation();
  const navigate = useNavigate();
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [progress, setProgress] = useState<Progress>(() => load(today));
  const [playing, setPlaying] = useState(false);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [leaving, setLeaving] = useState<WorkoutCard | null>(null);
  const [restEnds, setRestEnds] = useState<number | null>(null);
  const [saved, setSaved] = useState(true);
  const [shareNote, setShareNote] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [pasted, setPasted] = useState("");
  const [pasteError, setPasteError] = useState(false);
  const [installed] = useState(isInstalled);
  const deckRef = useRef<HTMLDivElement>(null);

  const code = new URLSearchParams(location.search).get("resume");
  const incoming = useMemo(() => (code ? decode(code) : null), [code]);

  const update = (next: Progress) => { setProgress(next); setSaved(save(next)); };

  // A phone tab can stay open for days, so check the date whenever it comes back.
  useEffect(() => {
    const refresh = () => {
      const key = dateKey(new Date());
      if (document.visibilityState === "visible" && !playing && key !== today) { setToday(key); setReadiness(null); }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => { document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh); };
  }, [playing, today]);

  const session = progress.sessions[today] as Session | undefined;
  const lighten = shouldLighten(progress, today);
  const cards = useMemo(() => session ? buildSession(session) : buildSession({ date: today, level: progress.level, readiness: readiness ?? "green", lighten }), [session, today, progress.level, readiness, lighten]);
  const seen = new Set(session?.log.map((l) => l.id));
  const current = session ? cards.find((c) => !seen.has(c.id)) : undefined;
  const currentId = current?.id;

  useEffect(() => { if (playing) deckRef.current?.querySelector<HTMLElement>(".wod-card.is-current h1")?.focus({ preventScroll: true }); }, [playing, currentId]);
  useEffect(() => { window.scrollTo?.(0, 0); }, [playing, session?.completedAt]);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(null), 380);
    return () => window.clearTimeout(id);
  }, [leaving]);

  const putSession = (s: Session) => update({ ...progress, sessions: { ...progress.sessions, [today]: { ...s, updatedAt: Date.now() } } });

  const start = () => {
    if (!readiness) return;
    putSession({ date: today, level: progress.level, readiness, lighten, log: [], updatedAt: 0 });
    setRestEnds(null);
    setPlaying(true);
  };

  const finishCard = (result: LogEntry["result"]) => {
    if (!session || !current || leaving) return; // The second half guards against a double tap.
    const log = [...session.log, { id: current.id, result }];
    const last = log.length >= cards.length;
    putSession({ ...session, log, completedAt: last ? Date.now() : undefined });
    if (last) setPlaying(false); // Lets the page roll over to tomorrow if the tab stays open.
    setLeaving(last ? null : current);
    setRestEnds(result === "done" && current.restAfter ? Date.now() + current.restAfter * 1000 : null);
  };

  const undo = () => {
    if (!session?.log.length) return;
    putSession({ ...session, log: session.log.slice(0, -1), completedAt: undefined });
    setLeaving(null);
    setRestEnds(null);
  };

  const startOver = () => {
    const sessions = { ...progress.sessions };
    delete sessions[today];
    update({ ...progress, sessions });
    setReadiness(null);
    setPlaying(false);
  };

  const toggleOffice = (id: string) => {
    const done = progress.office[today] ?? [];
    update({ ...progress, office: { ...progress.office, [today]: done.includes(id) ? done.filter((x) => x !== id) : [...done, id] } });
  };

  const share = async () => {
    const url = `${window.location.href.split("#")[0]}#/workout?resume=${encode(progress, today)}`;
    setShareLink("");
    if (navigator.share) {
      try { await navigator.share({ title: "Workout progress", url }); return; }
      catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setShareNote("Link copied. Open it on your other device."); }
    catch { setShareNote("Copy this link and open it on your other device."); setShareLink(url); }
  };

  const openPasted = (e: FormEvent) => {
    e.preventDefault();
    const found = /[?&]resume=([\w-]+)/.exec(pasted)?.[1];
    setPasteError(!found);
    if (found) { setPasted(""); navigate(`/workout?resume=${found}`); }
  };

  const nav = installed && saved ? null : <nav className="wod-nav">{!installed && <a href={import.meta.env.BASE_URL}>All helpers</a>}{!saved && <span role="alert">This browser isn't saving your progress</span>}</nav>;

  if (code) {
    const close = () => navigate("/workout", { replace: true });
    return (
      <main className="wod">{nav}
        <section className="wod-panel wod-solo">
          <h1>{incoming ? "Pick up where you left off" : "This link didn't work"}</h1>
          <p>{incoming ? "This link has progress from your other device. Adding it keeps the newest version of each day." : "It may have been cut off when it was sent. Create a new one on your other device and try again."}</p>
          {incoming && <button className="wod-primary" onClick={() => { update(merge(progress, incoming)); close(); }}>Add this progress</button>}
          <button className="wod-text-button" onClick={close}>{incoming ? "Ignore it" : "Go to today's workout"}</button>
        </section>
      </main>
    );
  }

  if (playing && session && current) {
    const upcoming = cards.filter((c) => !seen.has(c.id)).slice(1, 3);
    return (
      <main className="wod wod-play">
        <nav className="wod-nav">
          <button onClick={() => setPlaying(false)}>Pause</button>
          <span>{session.log.length + 1} of {cards.length}</span>
          <button onClick={undo} disabled={!session.log.length}>Undo</button>
        </nav>
        <div className="wod-track" aria-hidden="true"><span style={{ width: `${(session.log.length / cards.length) * 100}%` }} /></div>
        <div className="wod-rest-slot">{restEnds && current.kind === "strength" && <RestTimer endsAt={restEnds} onSkip={() => setRestEnds(null)} />}</div>
        <div className="wod-deck" ref={deckRef}>
          {upcoming.map((c, i) => <div key={c.id} className="wod-card is-under" style={{ "--depth": i + 1 } as CSSProperties} aria-hidden="true" />)}
          <article key={current.id} className="wod-card is-current"><CardFace card={current} /></article>
          {leaving && <div key={`${leaving.id}-leaving`} className="wod-card is-leaving" aria-hidden="true" inert><CardFace card={leaving} /></div>}
        </div>
        <div className="wod-actions">
          <button className="wod-secondary" onClick={() => finishCard("skipped")}>Skip</button>
          <button className="wod-primary" onClick={() => finishCard("done")}>Done</button>
        </div>
      </main>
    );
  }

  const officeDone = progress.office[today] ?? [];
  const extraToday = Boolean(progress.extras[today]?.on);
  const extraButton = (
    <button className="wod-toggle" aria-pressed={extraToday} onClick={() => update({ ...progress, extras: { ...progress.extras, [today]: { on: !extraToday, at: Date.now() } } })}>
      <strong>{extraToday ? "Extra sport added" : "I played an extra sport today"}</strong>
      <small>{extraToday ? "Your next session through tomorrow will be lighter. Tap to undo." : "Pickup soccer, volleyball or spikeball counts as training"}</small>
    </button>
  );
  const sharePanel = (
    <section className="wod-panel wod-quiet">
      <h2>Switch devices</h2>
      <p>Make a link that carries your progress, then open it on your other phone or computer.</p>
      <button className="wod-secondary" onClick={share}>Continue on another device</button>
      <p role="status">{shareNote}</p>
      {shareLink && <input className="wod-link" readOnly value={shareLink} aria-label="Progress link" onFocus={(e) => e.target.select()} />}
      <details><summary>Paste a progress link</summary>
        <form className="wod-paste" onSubmit={openPasted}>
          <p>A Home Screen app keeps its own progress. To bring yours over, make a link in Safari, copy it, and paste it here.</p>
          <input className="wod-link" value={pasted} onChange={(e) => { setPasted(e.target.value); setPasteError(false); }} aria-label="Paste progress link" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          {pasteError && <p role="alert">That isn't a progress link. Copy the whole link and try again.</p>}
          <button className="wod-secondary">Use this link</button>
        </form>
      </details>
    </section>
  );

  if (session?.completedAt) {
    const red = session.readiness === "red";
    const day = parseKey(today).getDay();
    const office = officeFor(today);
    return (
      <main className="wod">{nav}
        <header className="wod-finish">
          {!red && <div className="wod-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>}
          <h1>{red ? "Good call" : "Full time!"}</h1>
          <p>{red ? "Resting early beats missing weeks." : dayType(today) === "rest" ? "Rest day, done right." : "That's today's workout finished."}</p>
        </header>
        {red ? <SafetyPanel /> : (
          <section className="wod-panel">
            <h2>{office.weekend ? "Next time you're at work" : `At your desk: ${office.name.toLowerCase()}`}</h2>
            {!office.weekend && <p>About five minutes, whenever you get a break.</p>}
            <OfficeList date={today} done={officeDone} onToggle={toggleOffice} />
          </section>
        )}
        <section className="wod-panel wod-tips">
          <div><h2>Eat</h2><p>{dayType(today) === "soccer" ? tips[6].food : tips[day].food}</p></div>
          <div><h2>Recover</h2><p>{red ? "Sleep, easy movement and patience. See how it feels tomorrow morning before you train." : tips[day].recovery}</p></div>
        </section>
        {extraButton}
        <p className="wod-next">Tomorrow: {dayTitle(addDays(today, 1)).toLowerCase()}</p>
        {sharePanel}
        <button className="wod-text-button" onClick={() => { undo(); setPlaying(true); }}>Go back to the last card</button>
      </main>
    );
  }

  const suggestion = session ? null : levelSuggestion(progress, today);
  const monday = addDays(today, -((parseKey(today).getDay() + 6) % 7));
  const office = officeFor(today);
  const minutes = totalMinutes(cards);

  return (
    <main className="wod">{nav}
      <header className="wod-hero">
        <p>{parseKey(today).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1>{dayTitle(today)}</h1>
        <p>{cards.length} cards{minutes > 0 && `, about ${minutes} minutes`}</p>
      </header>

      <ol className="wod-week" aria-label="This week">
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((key) => {
          const done = Boolean(progress.sessions[key]?.completedAt);
          return <li key={key} className={`${key === today ? "is-today" : ""} ${done ? "is-done" : ""}`} aria-current={key === today ? "date" : undefined}>
            <span>{parseKey(key).toLocaleDateString("en-US", { weekday: "short" })}</span><b aria-label={done ? "Finished" : undefined}>{done ? "✓" : parseKey(key).getDate()}</b><small>{shortLabel[dayType(key)]}</small>
          </li>;
        })}
      </ol>

      {suggestion === "up" && (
        <section className="wod-panel wod-level-up">
          <h2>Ready for level {progress.level + 1}?</h2>
          <p>{levels[progress.level].change}. Move up only if all of these are true:</p>
          <ul><li>No increase in pain</li><li>Soreness clears within two days</li><li>Your legs feel fresh for soccer</li><li>You finish sets with reps to spare</li></ul>
          <button className="wod-primary" onClick={() => update(setLevel(progress, progress.level + 1, today, Date.now()))}>Move up</button>
          <button className="wod-text-button" onClick={() => update({ ...progress, askAgainOn: addDays(today, 7), levelUpdatedAt: Date.now() })}>Stay here another week</button>
        </section>
      )}
      {suggestion === "down" && (
        <section className="wod-panel wod-level-up">
          <h2>Welcome back</h2>
          <p>It's been a few weeks since your last strength session. Dropping one level lets your legs catch up.</p>
          <button className="wod-primary" onClick={() => update(setLevel(progress, progress.level - 1, today, Date.now()))}>Drop to level {progress.level - 1}</button>
          <button className="wod-text-button" onClick={() => update({ ...progress, askAgainOn: addDays(today, 7), levelUpdatedAt: Date.now() })}>Keep level {progress.level}</button>
        </section>
      )}

      {session ? (
        <section className="wod-panel">
          <h2>You're partway through</h2>
          <p>{session.log.length} of {cards.length} cards finished.</p>
          <button className="wod-primary" onClick={() => { setRestEnds(null); setPlaying(true); }}>Resume workout</button>
          <button className="wod-text-button" onClick={startOver}>Start over</button>
        </section>
      ) : (
        <section className="wod-panel">
          <fieldset className="wod-ready">
            <legend>How does your body feel?</legend>
            {readinessOptions.map((o) => (
              <label key={o.value} className={`ref-${o.value} ${readiness === o.value ? "selected" : ""}`}>
                <input type="radio" name="readiness" checked={readiness === o.value} onChange={() => setReadiness(o.value)} />
                <i aria-hidden="true" /><span><strong>{o.title}</strong><small>{o.detail}</small></span>
              </label>
            ))}
          </fieldset>
          {readiness === "yellow" && <p className="wod-note">Today gets shorter and lighter. No sprinting.</p>}
          {readiness === "red" && <SafetyPanel />}
          {readiness !== "red" && lighten && <p className="wod-note">You played an extra sport, so this session is lighter.</p>}
          {dayType(today) === "soccer" && readiness !== "red" && <p className="wod-note">{gameDayFood}</p>}
          <button className="wod-primary" disabled={!readiness} onClick={start}>{!readiness ? "Pick a card to start" : readiness === "red" ? "Switch to a rest day" : "Start workout"}</button>
        </section>
      )}

      {!session && extraButton}

      {!office.weekend && <section className="wod-panel">
        <h2>At your desk: {office.name.toLowerCase()}</h2>
        <p>Do these any time today. Skip them if something hurts.</p>
        <OfficeList date={today} done={officeDone} onToggle={toggleOffice} />
      </section>}

      <section className="wod-panel wod-quiet">
        <h2>Level {progress.level}: {levels[progress.level - 1].name}</h2>
        <p>{isInSeason(today) && progress.level > 3 ? "Soccer season keeps strength work at two rounds or fewer." : `${levels[progress.level - 1].change}.`} {sessionsAtLevel(progress)} of {SESSIONS_PER_LEVEL} full strength sessions finished at this level.</p>
        {!session && <details><summary>Change level</summary>
          <div className="wod-levels">{levels.map((l, i) => <button key={l.name} aria-pressed={progress.level === i + 1} onClick={() => progress.level !== i + 1 && update(setLevel(progress, i + 1, today, Date.now()))}><strong>{i + 1}. {l.name}</strong><small>{l.change}</small></button>)}</div>
        </details>}
      </section>
      {sharePanel}
    </main>
  );
}

function SafetyPanel() {
  return (
    <div className="wod-safety">
      <p><strong>Skip training today.</strong> If you're limping, swollen, unstable or not improving in a few days, get it checked by a doctor or sports physical therapist.</p>
      <p>For back pain with new leg weakness, numbness around the groin, or loss of bladder or bowel control, get emergency care now.</p>
    </div>
  );
}
