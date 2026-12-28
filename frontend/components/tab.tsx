"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { forget, inPocket, note, noted, pocket, store, stored } from "@/lib/device.ts";
import { Told, alive, carry, newAsk, send, type Job, type Made, type Now, type Want } from "@/lib/talk.ts";
import { LONGEST, SHORTEST, readTime, showLength, videoId } from "@/lib/time.ts";
import { useMe } from "./me.tsx";
import { Pack } from "./pack.tsx";
import { BIGGEST, Song, type Chosen } from "./song.tsx";
import { WANTS, type State } from "./tabs.tsx";
import { Working } from "./working.tsx";

type View = { kind: "form" } | { kind: "busy"; now: Now; link: boolean; long: number } | { kind: "done"; made: Made };
type Trouble = { text: string; plan?: boolean; field?: "from" | "to" };
type Props = {
  want: Want; open: boolean; song: Chosen; set: (news: Partial<Chosen>) => void; clear: () => void; say: (w: Want, state: State) => void;
  /** the other tab is at work. One song at a time */
  waits: boolean;
  /** open the other tab, to make the other thing from the same song */
  too?: () => void;
};

/** one tab: a song on its way from the form to the finished file. The work goes on while the other tab is open */
export function Tab({ want, open, song, set, clear, say, waits, too }: Props) {
  const { me, look, signIn, leave } = useMe(), home = me?.kind === "home", { file, part, name, link } = song;
  const [view, setView] = useState<View>({ kind: "form" }), [trouble, setTrouble] = useState<Trouble | null>(null), [last, setLast] = useState<Made | null>(null);
  const run = useRef({ stop: (): unknown => null, over: Promise.resolve() }), panel = useRef<HTMLDivElement>(null);
  useEffect(() => say(want, view.kind), [say, want, view.kind]);

  /** a new song, a reload, a phone that slept: it always goes this way */
  const go = useCallback((job: Job, file: Blob | null) => {
    const halt = new AbortController(), { signal } = halt, { link, start, end } = job.order;
    const show = (now: Now) => signal.aborted || setView({ kind: "busy", now, link: !!link, long: end - start });
    const work = async () => {
      try {
        const made = await carry(job, { file, signal, say: show, note: (j) => (note(want, j), j.sent && void pocket(want, null)) });
        if (signal.aborted) throw new Told("");
        note(want, { ...job, here: await store(want, made) });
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
        forget(want, job);
        void pocket(want, null);
        if (job.id) await send("/api/stop", { id: job.id, key: job.key });
      }
    };
    note(want, job);
    setTrouble(null);
    run.current = { stop: () => halt.abort(), over: work() };
  }, [look, want]);

  useEffect(() => {
    void (async () => {
      const job = noted(want), made = await stored(want);
      if (job && !(job.here && made)) return go(job, job.sent ? null : await inPocket(want));
      if (made && alive(job!)) return setView({ kind: "done", made: { ...made, job: job! } });
      forget(want);
      setLast(made);
    })();
  }, [go, want]);

  const sending = view.kind === "busy" && !view.now.sent && !view.link;
  useEffect(() => {
    if (!sending) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [sending]);
  const busy = view.kind === "busy";
  useEffect(() => {
    if (!busy) return;
    const top = panel.current!.parentElement!; // the first line says what to do now
    if (top.getBoundingClientRect().top < 0) top.scrollIntoView();
    let lock: Promise<WakeLockSentinel | null | undefined>; // a phone that goes dark would stop the sending
    const hold = () => void (document.visibilityState === "visible" && (lock = Promise.resolve(navigator.wakeLock?.request("screen")).catch(() => null)));
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => (document.removeEventListener("visibilitychange", hold), void lock?.then((l) => l?.release()));
  }, [busy]);

  const make = async () => {
    const start = readTime(part.from), end = readTime(part.to), stop = (text: string, field?: "from" | "to") => (setTrouble({ text, field }), field && document.getElementById(field)?.focus());
    setTrouble(null);
    if (link !== null ? !videoId(link) : !file) return stop(link !== null ? "Paste a YouTube link first." : "Choose the song first.");
    if (file && file.size > BIGGEST) return stop("This file is bigger than 300 MB. Use the audio of the song instead, for example an MP3.");
    if (start === null) return stop("Write the start like 1:30.", "from");
    if (end === null) return stop("Where does the song end? Write it like 4:45.", "to");
    if (end - start < SHORTEST) return stop(end <= start ? "The end must come after the start." : `Choose at least ${SHORTEST} seconds. A whole song works best.`, "to");
    if (end - start > LONGEST) return stop(`That is ${showLength(end - start)}. Choose at most ${LONGEST / 60} minutes.`, "to");
    window.dispatchEvent(new Event("quiet"));
    setView({ kind: "busy", now: { step: "start", share: 0, sent: false, lost: false }, link: link !== null, long: end - start });
    const { over } = run.current; // the song before is put away first
    let off = false;
    run.current = { stop: () => (off = true), over };
    await over;
    if (off) return;
    const order = { start, end, name: name.trim() || file?.name.replace(/\.\w{1,5}$/, "") || "", want, ...(link !== null && { link }) };
    if (link === null) void pocket(want, file);
    go({ ask: newAsk(), order, at: Date.now(), lives: 0 }, link === null ? file : null);
  };

  const again = () => {
    const job = view.kind === "done" ? view.made.job : undefined;
    if (alive(job)) void send("/api/stop", { id: job!.id, key: job!.key });
    if (view.kind === "done") setLast({ ...view.made, job: undefined });
    forget(want);
    clear(), setTrouble(null);
    setView({ kind: "form" });
  };

  // --------------------------------------------------------------
  // What the tab shows. The form is only there while the tab is open: both tabs have the same one
  // --------------------------------------------------------------
  const chosen = !!file || (link !== null && !!videoId(link));
  const show = () => {
    if (view.kind === "done") return <Pack key={view.made.result.name} made={view.made} change={(made) => (void store(want, made), setView({ kind: "done", made }))} again={again} too={chosen ? too : undefined} />;
    if (view.kind === "busy") return <Working want={want} now={view.now} link={view.link} long={view.long} home={home} cancel={() => (run.current.stop(), setView({ kind: "form" }))} />;
    if (!open) return null;
    const start = readTime(part.from), end = readTime(part.to), length = start !== null && end !== null ? end - start : 0;
    return (
      <div className="card form">
        {last && !file && !link && (
          <div className="last">
            <div><b className="cut">{last.result.name}</b><span className="small">Your last song is still on this device.</span></div>
            <button className="btn small" onClick={() => setView({ kind: "done", made: last })}>Open</button>
          </div>
        )}
        {me?.kind === "nobody" ? (
          <>
            <div className="step">
              <span className="n">1</span>
              <div>
                <h3>Sign in first</h3>
                <p className="small">Then you can choose your song. Every Google account gets one song free in each tab.</p>
                <button className="btn main big" onClick={() => void signIn()}>Sign in with Google</button>
              </div>
            </div>
            {trouble && <p className="bad" role="alert">{trouble.text}</p>}
          </>
        ) : (
          <form onSubmit={(e) => (e.preventDefault(), void make())} noValidate>
            <Song song={song} set={(news) => (set(news), ("file" in news || "link" in news) && setTrouble(null))} bad={trouble?.field} home={home} wait={!me} />
            {chosen && (
              <div className="step">
                <span className="n">3</span>
                <div>
                  <h3><label htmlFor="name">Name the song</label></h3>
                  <input id="name" className="field wide" maxLength={60} autoComplete="off" placeholder={file?.name.replace(/\.\w{1,5}$/, "") ?? "The title of the video"} value={name} onChange={(e) => set({ name: e.target.value })} />
                </div>
              </div>
            )}
            {trouble && (
              <div className="bad" role="alert"><p>{trouble.text}</p>{trouble.plan && <a className="btn small" href="#plan">{me?.plan ? "Get more songs" : "See the plan"}</a>}</div>
            )}
            <button className="btn main big" disabled={!chosen || waits}>{WANTS[want].make}{chosen && length >= SHORTEST && length <= LONGEST ? <small>{showLength(length)}</small> : null}</button>
            <p className="small center">{waits ? "Your song in the other tab is still being made. You can start here when it is ready." : me?.kind === "owner" ? "No limit for you." : me?.kind === "free" ? (me.left[want] ? "This song is free." : "Your free song in this tab is used.") : me?.kind === "plan" ? `${me.left[want]} of ${me.songs} songs left.` : " "}{me?.account && <button type="button" className="link show-s" onClick={() => void leave()}>Sign out</button>}</p>
          </form>
        )}
      </div>
    );
  };
  return <div ref={panel} role="tabpanel" id={`panel-${want}`} aria-labelledby={`tab-${want}`} hidden={!open}>{show()}</div>;
}
