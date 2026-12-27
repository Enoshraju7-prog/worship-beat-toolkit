"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Told, nap, pack, status, upload, type Job, type Result } from "@/lib/talk.ts";
import { LONGEST, SHORTEST, readTime, showLength, videoId } from "@/lib/time.ts";
import { Icon } from "./icons.tsx";
import { send, useMe } from "./me.tsx";
import { Pack } from "./pack.tsx";
import { BIGGEST, Song, type Part } from "./song.tsx";

const STEPS = [["start", "Starting your server"], ["send", "Sending your song"], ["listen", "Listening to the part you chose"], ["drums", "Separating the drums"], ["beat", "Finding the beat"], ["pads", "Cutting the pads"], ["file", "Getting your file"]] as const;
type Step = (typeof STEPS)[number][0];
export type Made = { result: Result; bytes: Uint8Array; job?: Job };
type View = { kind: "form" } | { kind: "busy"; step: Step; share: number; link?: boolean } | { kind: "done"; made: Made };
type Trouble = { text: string; plan?: boolean; field?: "from" | "to" };

/** the machine of a song lives 12 minutes. A little earlier we stop counting on it */
export const alive = (job?: Job) => !!job && Date.now() - job.at < job.lives - 30_000;
const note = (job: Job | null) => { try { if (job) localStorage.job = JSON.stringify(job); else localStorage.removeItem("job"); } catch {} };

/** the last song stays on this device, so a closed tab loses nothing */
const box = () => caches.open("last-song");
async function store({ result, bytes }: Made) {
  try {
    const c = await box();
    await Promise.all([c.put("/last-song.json", Response.json(result)), c.put("/last-song.rmxl", new Response(bytes as BlobPart))]);
  } catch {}
}
async function stored(): Promise<Made | null> {
  try {
    const c = await box(), [a, b] = await Promise.all([c.match("/last-song.json"), c.match("/last-song.rmxl")]);
    return a && b ? { result: (await a.json()) as Result, bytes: new Uint8Array(await b.arrayBuffer()) } : null;
  } catch {
    return null;
  }
}

export function Maker() {
  const { me, look, signIn } = useMe();
  const [file, setFile] = useState<File | null>(null), [part, setPart] = useState<Part>({ from: "0:00", to: "" }), [name, setName] = useState(""), [link, setLink] = useState<string | null>(null);
  const home = me?.kind === "home";
  const [view, setView] = useState<View>({ kind: "form" }), [trouble, setTrouble] = useState<Trouble | null>(null), [last, setLast] = useState<Made | null>(null);
  const run = useRef({ job: null as Job | null, halt: false, cancel: () => {} }), card = useRef<HTMLDivElement>(null);

  const fail = useCallback((e: unknown) => {
    note(null);
    setView({ kind: "form" });
    if (run.current.halt) return;
    if (!(e instanceof Told)) console.error(e);
    setTrouble({ text: e instanceof Told && e.message ? e.message : "Something went wrong. Please try again.", plan: (e as { plan?: boolean }).plan });
  }, []);

  /** wait for the machine, then get the file. Works for a new song and after a reload */
  const follow = useCallback(async (job: Job) => {
    for (;;) {
      const s = await status(job, 25_000, () => run.current.halt);
      if (s.state === "failed") throw new Told(s.error ?? "");
      if (s.state === "done" && s.result) {
        setView({ kind: "busy", step: "file", share: 0 });
        const r = await send<{ pack: string }>("/api/open", { id: job.id, key: job.key });
        if (!r.ok) throw Object.assign(new Told(r.data.error), { plan: r.data.plan });
        const made = { result: s.result, job, bytes: await pack(job, r.data.pack, s.result.size, (share) => setView({ kind: "busy", step: "file", share })) };
        await store(made);
        setView({ kind: "done", made });
        void look();
        return;
      }
      const step = s.step === "fetch" || !s.step ? (job.link ? "send" : "listen") : s.step; // a link is fetched by the engine itself
      setView({ kind: "busy", step: step as Step, share: s.step === "fetch" && !job.link ? 0 : s.share, link: job.link });
      await nap(700);
    }
  }, [look]);

  useEffect(() => {
    void (async () => {
      let job: Job | null = null;
      try { job = JSON.parse(localStorage.job ?? "null"); } catch {}
      if (job && alive(job)) {
        try {
          const s = await status(job, 4000);
          if (s.state !== "waiting") {
            run.current.job = job;
            return await follow(job);
          }
          void send("/api/stop", { id: job.id, key: job.key });
        } catch (e) {
          if (e instanceof Told && e.message) return fail(e);
        }
      }
      note(null);
      setLast(await stored());
    })();
  }, [follow, fail]);

  useEffect(() => {
    if (view.kind !== "busy") return;
    const stay = (e: BeforeUnloadEvent) => view.step === "send" && !view.link && e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [view]);
  useEffect(() => setLink(home ? "" : null), [home]);
  const busy = view.kind === "busy";
  useEffect(() => {
    if (!busy) return;
    const lock = navigator.wakeLock?.request("screen").catch(() => null); // a sleeping phone would stop the upload
    return () => void lock?.then((l) => l?.release());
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
    if (me?.kind === "nobody" && !(await signIn())) return;
    window.dispatchEvent(new Event("quiet"));
    const mine = (run.current = { job: null, halt: false, cancel: () => {} });
    setView({ kind: "busy", step: "start", share: 0 });
    card.current?.scrollIntoView({ block: "nearest" });
    try {
      const r = await send<Job>("/api/start", { start, end, name: name.trim() || file?.name.replace(/\.\w{1,5}$/, "") || "", ...(link !== null && { link }) });
      if (!r.ok) {
        if (r.data.signin) void look();
        throw Object.assign(new Told(r.data.error), { plan: r.data.plan });
      }
      const job: Job = { ...r.data, at: Date.now(), link: link !== null };
      run.current.job = job;
      if (mine.halt) return void send("/api/stop", { id: job.id, key: job.key });
      note(job);
      await status(job, 40_000, () => mine.halt);
      if (file && link === null) {
        setView({ kind: "busy", step: "send", share: 0 });
        await upload(job, file, (share) => setView({ kind: "busy", step: "send", share }), (c) => (mine.cancel = c));
      }
      await follow(job);
    } catch (e) {
      if (mine.job && !mine.halt) void send("/api/stop", { id: (mine.job as Job).id, key: (mine.job as Job).key });
      fail(e);
    }
  };

  const cancel = () => {
    const { job, cancel } = run.current;
    run.current.halt = true;
    cancel();
    if (job) void send("/api/stop", { id: job.id, key: job.key });
    note(null);
    setView({ kind: "form" });
  };

  const again = () => {
    const job = view.kind === "done" ? view.made.job : undefined;
    if (alive(job)) void send("/api/stop", { id: job!.id, key: job!.key });
    if (view.kind === "done") setLast({ ...view.made, job: undefined });
    note(null);
    setFile(null), setLink(home ? "" : null), setPart({ from: "0:00", to: "" }), setName(""), setTrouble(null);
    setView({ kind: "form" });
  };

  if (view.kind === "done") return <Pack key={view.made.result.name} made={view.made} change={(made) => (void store(made), setView({ kind: "done", made }))} again={again} />;

  if (view.kind === "busy") {
    const at = STEPS.findIndex(([s]) => s === view.step), moves = view.share > 0 && view.share < 1; // sent, but not there yet: the bar wanders
    const said = (s: Step, text: string) => (s === "send" && view.link ? "Getting the song from YouTube" : s === "start" && home ? "Starting" : text);
    return (
      <div className="card work" ref={card}>
        <h2>Making your pads</h2>
        <p className="small">This takes about two minutes. Keep this page open.</p>
        <ol className="steps">
          {STEPS.map(([s, text], i) => (
            <li key={s} className={i < at ? "did" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>
              <span className="dot">{i < at && <Icon name="check" size={13} />}</span>
              <span>{said(s, text)}</span>
              {i === at && moves && <b>{Math.round(view.share * 100)}%</b>}
              {i === at && <i className={moves ? "" : "wander"}><u style={moves ? { width: `${view.share * 100}%` } : undefined} /></i>}
            </li>
          ))}
        </ol>
        <button className="btn ghost" onClick={cancel}>Cancel</button>
        <p className="off" role="status">{STEPS[at] && said(STEPS[at][0], STEPS[at][1])}</p>
      </div>
    );
  }

  const chosen = !!file || (link !== null && !!videoId(link));
  const start = readTime(part.from), end = readTime(part.to), length = start !== null && end !== null ? end - start : 0;
  return (
    <div className="card form" ref={card} id="make">
      {last && !file && !link && (
        <div className="last">
          <div><b className="cut">{last.result.name}</b><span className="small">Your last song is still on this device.</span></div>
          <button className="btn small" onClick={() => setView({ kind: "done", made: last })}>Open</button>
        </div>
      )}
      <form onSubmit={(e) => (e.preventDefault(), void make())} noValidate>
        <Song file={file} setFile={(f) => (setFile(f), setTrouble(null))} part={part} setPart={setPart} bad={trouble?.field} link={link} setLink={(l) => (setLink(l), setTrouble(null))} home={home} />
        {chosen && (
          <div className="step">
            <span className="n">3</span>
            <div>
              <h3><label htmlFor="name">Name the song</label></h3>
              <input id="name" className="field wide" maxLength={60} autoComplete="off" placeholder={file?.name.replace(/\.\w{1,5}$/, "") ?? "The title of the video"} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
        )}
        {trouble && (
          <div className="bad" role="alert"><p>{trouble.text}</p>{trouble.plan && <a className="btn small" href="#plan">{me?.plan ? "Get more songs" : "See the plan"}</a>}</div>
        )}
        <button className="btn main big" disabled={!chosen}>Make the pads{chosen && length >= SHORTEST && length <= LONGEST ? <small>{showLength(length)}</small> : null}</button>
        <p className="small center">{me?.kind === "nobody" ? "One song is free. You sign in with Google first." : me?.kind === "free" && me.left ? "This song is free." : me?.kind === "plan" ? `${me.left} of ${me.songs} songs left.` : " "}</p>
      </form>
    </div>
  );
}
