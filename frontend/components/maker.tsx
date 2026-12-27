"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Told, alive, carry, newAsk, send, type Job, type Made, type Now, type Result, type Want } from "@/lib/talk.ts";
import { LONGEST, SHORTEST, readTime, showLength, videoId } from "@/lib/time.ts";
import { Icon } from "./icons.tsx";
import { useMe } from "./me.tsx";
import { Pack } from "./pack.tsx";
import { BIGGEST, Song, type Part } from "./song.tsx";
import { Choice, WANTS } from "./want.tsx";

const STEPS = [["start", "Starting your server"], ["send", "Sending your song"], ["listen", "Listening to the part you chose"], ["drums", "Separating the drums"], ["beat", "Finding the beat"], ["pads", "Cutting the pads"], ["voice", "Taking the voice out"], ["track", "Writing the MP3"], ["file", "Getting your file"]] as const;
const NOT: Record<Want, string[]> = { pads: ["voice", "track"], track: ["listen", "drums", "beat", "pads"], both: [] };
type View = { kind: "form" } | { kind: "busy"; now: Now; link: boolean; want: Want; long: number } | { kind: "done"; made: Made };
type Trouble = { text: string; plan?: boolean; field?: "from" | "to" };

/** the song that is being made. It stays on this device, so a reload goes on with it */
const DAY = 86_400_000;
const note = (job: Job) => { try { localStorage.job = JSON.stringify(job); } catch {} };
function noted(): Job | null {
  try {
    const job = JSON.parse(localStorage.job ?? "null") as Job | null;
    return job?.ask && Date.now() - job.at < (job.sent ? DAY : 12 * 60_000) ? job : null;
  } catch {
    return null;
  }
}
const forget = (job?: Job) => { try { if (!job || JSON.parse(localStorage.job ?? "null")?.ask === job.ask) localStorage.removeItem("job"); } catch {} };

/** files on this device: the last finished song in one piece, and the new song until it is sent. A phone may throw the page away at any time */
const box = () => caches.open("last-song");
async function store({ result, bytes }: Made) {
  try {
    const c = await box();
    await Promise.all([c.put("/last-song.json", Response.json(result)), c.put("/last-song.rmxl", new Response(bytes as BlobPart))]);
    return true;
  } catch {
    return false;
  }
}
async function stored(): Promise<Made | null> {
  try {
    const c = await box(), [a, b] = await Promise.all([c.match("/last-song.json"), c.match("/last-song.rmxl")]);
    return a && b ? { result: (await a.json()) as Result, bytes: new Uint8Array(await b.arrayBuffer()) } : null;
  } catch {
    return null;
  }
}
async function pocket(file: Blob | null) {
  try {
    const c = await box();
    if (file && file.size < 100 << 20) await c.put("/to-send", new Response(file));
    else await c.delete("/to-send");
  } catch {}
}
const inPocket = async () => { try { return (await (await (await box()).match("/to-send"))?.blob()) ?? null; } catch { return null; } };

export function Maker() {
  const { me, look, signIn } = useMe();
  const [file, setFile] = useState<File | null>(null), [part, setPart] = useState<Part>({ from: "0:00", to: "" }), [name, setName] = useState(""), [link, setLink] = useState<string | null>(null), [want, setWant] = useState<Want>("pads");
  const home = me?.kind === "home";
  const [view, setView] = useState<View>({ kind: "form" }), [trouble, setTrouble] = useState<Trouble | null>(null), [last, setLast] = useState<Made | null>(null);
  const run = useRef({ stop: (): unknown => null, over: Promise.resolve() }), card = useRef<HTMLDivElement>(null);

  /** a new song, a reload, a phone that slept: it always goes this way */
  const go = useCallback((job: Job, file: Blob | null) => {
    const halt = new AbortController(), { signal } = halt, { link, want = "pads", start, end } = job.order;
    const show = (now: Now) => signal.aborted || setView({ kind: "busy", now, link: !!link, want, long: end - start });
    const work = async () => {
      try {
        const made = await carry(job, { file, signal, say: show, note: (j) => (note(j), j.sent && void pocket(null)) });
        if (signal.aborted) throw new Told("");
        note({ ...job, here: await store(made) });
        setView({ kind: "done", made });
        void look();
      } catch (e) {
        const { plan, signin } = e as { plan?: boolean; signin?: boolean };
        if (!signal.aborted) {
          if (!(e instanceof Told)) console.error(e);
          setView({ kind: "form" });
          setTrouble({ text: e instanceof Told && e.message ? e.message : "Something went wrong. Please try again.", plan });
        }
        if (signin) return void look(); // after signing in, a finished song is still there
        forget(job);
        void pocket(null);
        if (job.id) await send("/api/stop", { id: job.id, key: job.key });
      }
    };
    note(job);
    setTrouble(null);
    run.current = { stop: () => halt.abort(), over: work() };
  }, [look]);

  useEffect(() => {
    void (async () => {
      const job = noted(), made = await stored();
      if (job && !(job.here && made)) return go(job, job.sent ? null : await inPocket());
      if (made && alive(job!)) return setView({ kind: "done", made: { ...made, job: job! } });
      forget();
      setLast(made);
    })();
  }, [go]);

  const sending = view.kind === "busy" && !view.now.sent && !view.link;
  useEffect(() => {
    if (!sending) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [sending]);
  useEffect(() => setLink(home ? "" : null), [home]);
  const busy = view.kind === "busy";
  useEffect(() => {
    if (!busy) return;
    if (card.current!.getBoundingClientRect().top < 0) card.current!.scrollIntoView(); // the first line says what to do now
    let lock: Promise<WakeLockSentinel | null | undefined>; // a phone that goes dark would stop the sending
    const hold = () => void (document.visibilityState === "visible" && (lock = Promise.resolve(navigator.wakeLock?.request("screen")).catch(() => null)));
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => (document.removeEventListener("visibilitychange", hold), void lock?.then((l) => l?.release()));
  }, [busy]);

  const make = async () => {
    const start = readTime(part.from), end = readTime(part.to), say = (text: string, field?: "from" | "to") => (setTrouble({ text, field }), field && document.getElementById(field)?.focus());
    setTrouble(null);
    if (link !== null ? !videoId(link) : !file) return say(link !== null ? "Paste a YouTube link first." : "Choose the song first.");
    if (file && file.size > BIGGEST) return say("This file is bigger than 300 MB. Use the audio of the song instead, for example an MP3.");
    if (start === null) return say("Write the start like 1:30.", "from");
    if (end === null) return say("Where does the song end? Write it like 4:45.", "to");
    if (end - start < SHORTEST) return say(end <= start ? "The end must come after the start." : `Choose at least ${SHORTEST} seconds. A whole song works best.`, "to");
    if (end - start > LONGEST) return say(`That is ${showLength(end - start)}. Choose at most ${LONGEST / 60} minutes.`, "to");
    window.dispatchEvent(new Event("quiet"));
    setView({ kind: "busy", now: { step: "start", share: 0, sent: false, lost: false }, link: link !== null, want, long: end - start });
    const { over } = run.current; // the song before is put away first
    let off = false;
    run.current = { stop: () => (off = true), over };
    await over;
    if (off) return;
    const order = { start, end, name: name.trim() || file?.name.replace(/\.\w{1,5}$/, "") || "", want, ...(link !== null && { link }) };
    if (link === null) void pocket(file);
    go({ ask: newAsk(), order, at: Date.now(), lives: 0 }, link === null ? file : null);
  };

  const cancel = () => (run.current.stop(), setView({ kind: "form" }));

  const again = () => {
    const job = view.kind === "done" ? view.made.job : undefined;
    if (alive(job)) void send("/api/stop", { id: job!.id, key: job!.key });
    if (view.kind === "done") setLast({ ...view.made, job: undefined });
    forget();
    setFile(null), setLink(home ? "" : null), setPart({ from: "0:00", to: "" }), setName(""), setTrouble(null);
    setView({ kind: "form" });
  };

  if (view.kind === "done") return <Pack key={view.made.result.name} made={view.made} change={(made) => (void store(made), setView({ kind: "done", made }))} again={again} />;

  if (view.kind === "busy") {
    const { step, share, sent, lost } = view.now, steps = STEPS.filter(([s]) => !NOT[view.want].includes(s)), at = steps.findIndex(([s]) => s === step), moves = share > 0 && share < 1; // sent, but not there yet: the bar wanders
    const minutes = Math.round((0.5 + view.long / 220) * (view.want === "both" ? 2 : 1)); // measured on the website, with saving the file
    const said = (s: string, text: string) => (s === "send" && view.link ? "Getting the song from YouTube" : s === "start" && home ? "Starting" : text);
    return (
      <div className="card work" ref={card}>
        <h2>{WANTS[view.want].making}</h2>
        {sent || view.link
          ? <p className="small">{view.link ? "" : "Your song is sent. "}You can use other apps now. Come back in about {minutes > 1 ? `${minutes} minutes` : "a minute"}. Your song will wait here.</p>
          : <p className="stay">Stay on this page until your song is sent.</p>}
        <ol className="steps">
          {steps.map(([s, text], i) => (
            <li key={s} className={i < at ? "did" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>
              <span className="dot">{i < at && <Icon name="check" size={13} />}</span>
              <span>{said(s, text)}</span>
              {i === at && moves && <b>{Math.round(share * 100)}%</b>}
              {i === at && <i className={`bar${moves ? "" : " wander"}`}><u style={moves ? { width: `${share * 100}%` } : undefined} /></i>}
            </li>
          ))}
        </ol>
        {lost && <p className="bad" role="status">There is no connection at the moment. Nothing is lost: it goes on by itself.</p>}
        <button className="btn ghost" onClick={cancel}>Cancel</button>
        <p className="off" role="status">{steps[at] && said(steps[at][0], steps[at][1])}</p>
      </div>
    );
  }

  const chosen = !!file || (link !== null && !!videoId(link));
  const start = readTime(part.from), end = readTime(part.to), length = start !== null && end !== null ? end - start : 0;
  const before = last && !file && !link && (
    <div className="last">
      <div><b className="cut">{last.result.name}</b><span className="small">Your last song is still on this device.</span></div>
      <button className="btn small" onClick={() => setView({ kind: "done", made: last })}>Open</button>
    </div>
  );
  if (me?.kind === "nobody") return (
    <div className="card form" ref={card} id="make">
      {before}
      <div className="step">
        <span className="n">1</span>
        <div>
          <h3>Sign in first</h3>
          <p className="small">Then you can choose your song. Every Google account gets one song free.</p>
          <button className="btn main big" onClick={() => void signIn()}>Sign in with Google</button>
        </div>
      </div>
      {trouble && <p className="bad" role="alert">{trouble.text}</p>}
    </div>
  );
  return (
    <div className="card form" ref={card} id="make">
      {before}
      <form onSubmit={(e) => (e.preventDefault(), void make())} noValidate>
        <Song file={file} setFile={(f) => (setFile(f), setTrouble(null))} part={part} setPart={setPart} bad={trouble?.field} link={link} setLink={(l) => (setLink(l), setTrouble(null))} home={home} wait={!me} />
        {chosen && (
          <div className="step">
            <span className="n">3</span>
            <div><h3>What do you want?</h3><Choice want={want} setWant={setWant} /></div>
          </div>
        )}
        {chosen && (
          <div className="step">
            <span className="n">4</span>
            <div>
              <h3><label htmlFor="name">Name the song</label></h3>
              <input id="name" className="field wide" maxLength={60} autoComplete="off" placeholder={file?.name.replace(/\.\w{1,5}$/, "") ?? "The title of the video"} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
        )}
        {trouble && (
          <div className="bad" role="alert"><p>{trouble.text}</p>{trouble.plan && <a className="btn small" href="#plan">{me?.plan ? "Get more songs" : "See the plan"}</a>}</div>
        )}
        <button className="btn main big" disabled={!chosen}>{WANTS[want].make}{chosen && length >= SHORTEST && length <= LONGEST ? <small>{showLength(length)}</small> : null}</button>
        <p className="small center">{me?.kind === "free" && me.left ? "This song is free." : me?.kind === "plan" ? `${me.left} of ${me.songs} songs left.` : " "}</p>
      </form>
    </div>
  );
}
