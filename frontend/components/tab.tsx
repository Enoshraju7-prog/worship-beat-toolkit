"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { forget, inPocket, note, noted, pocket, store, stored } from "@/lib/device.ts";
import type { Piece } from "@/lib/only-sound.ts";
import { signed } from "@/lib/signs.ts";
import { nameOf } from "@/lib/name.ts";
import { Told, alive, carry, hasPads, newAsk, send, type Job, type Made, type Now, type Want } from "@/lib/talk.ts";
import { partLength, readPart } from "@/lib/part.ts";
import { report } from "@/lib/report.ts";
import { BIGGEST, LONGEST, LONGEST_US, SMALL, videoId } from "@/lib/time.ts";
import { noLimit, useMe } from "./me.tsx";
import { Pack } from "./pack.tsx";
import { Report, useReport } from "./report.tsx";
import { Sign } from "./sign.tsx";
import { Song, type Chosen } from "./song.tsx";
import { useAwake, useStay } from "./stay.ts";
import { WANTS, type State } from "./tabs.tsx";
import { Working } from "./working.tsx";

/** done = the pads are on the page. Their file may still be on its way, and lost = without a connection right now */
type View = { kind: "form" } | { kind: "busy"; now: Now; link: boolean; cut: boolean; long: number } | { kind: "done"; made: Made; lost?: boolean };
/** job = the engine could not do this song, so it can be reported */
type Trouble = { text: string; plan?: boolean; field?: "from" | "to"; job?: Job };
type Props = {
  want: Want; open: boolean; song: Chosen; set: (news: Partial<Chosen>) => void; clear: () => void; say: (w: Want, state: State) => void;
  /** the other tab is at work. One song at a time */
  waits: boolean;
  /** open the other tab, to make the other thing from the same song */
  too?: () => void;
};

/** the same name always has the same picture */
const pictureOf = (name: string) => signed<{ id: string; name: string; sign?: string }>([{ id: name, name }])[0].sign;

/** one tab: a song on its way from the form to the finished file. The work goes on while the other tab is open */
export function Tab({ want, open, song, set, clear, say, waits, too }: Props) {
  const { me, look, signIn, leave } = useMe(), home = me?.kind === "home", most = home ? LONGEST_US : LONGEST, { file, part, name, link, long } = song;
  const [view, setView] = useState<View>({ kind: "form" }), [trouble, setTrouble] = useState<Trouble | null>(null), [last, setLast] = useState<Made | null>(null), reports = useReport(trouble?.job);
  const run = useRef({ stop: (): unknown => null, over: Promise.resolve() }), panel = useRef<HTMLDivElement>(null);
  useEffect(() => say(want, view.kind), [say, want, view.kind]);

  /** a new song, a reload, a phone that slept: it always goes this way */
  const go = useCallback((job: Job, file: Blob | null) => {
    const halt = new AbortController(), { signal } = halt, { link, start, end, skip } = job.order;
    let here: Made | null = null; // the pads open at once, and the rest of their file follows. An MP3 opens when all of it is here
    const show = (now: Now) => {
      if (signal.aborted) return;
      const made = here, { lost } = now;
      if (made) setView((v) => (v.kind === "done" && v.made === made && v.lost === lost ? v : { kind: "done", made, lost }));
      else setView({ kind: "busy", now, link: !!link, cut: skip !== undefined, long: end - start });
    };
    const work = async () => {
      try {
        const made = await carry(job, { file, signal, say: show, note: (j) => note(want, j), early: (m) => hasPads(m.result) && (here = m) });
        if (signal.aborted) throw new Told("");
        note(want, { ...job, here: await store(want, made) });
        setView({ kind: "done", made });
        void look();
      } catch (e) {
        const { plan, signin, wrong = !(e instanceof Told) } = e as { plan?: boolean; signin?: boolean; wrong?: boolean };
        if (!signal.aborted) {
          if (!(e instanceof Told)) console.error(e);
          setView({ kind: "form" });
          setTrouble({ text: e instanceof Told && e.message ? e.message : "Something went wrong. Please try again.", plan, job: wrong ? job : undefined });
        }
        if (signin) return void look(); // after signing in, a finished song is still there
        forget(want, job);
        if (signal.aborted) void pocket(want, job, null);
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
      if (job && !(job.here && made)) return go(job, await inPocket(want, job));
      if (made && alive(job!)) return setView({ kind: "done", made: { ...made, job: job! } });
      forget(want);
      setLast(made);
    })();
  }, [go, want]);

  const sending = view.kind === "busy" && !view.now.sent && !view.link;
  const busy = view.kind === "busy", comes = view.kind === "done" && !!view.made.coming && !view.made.coming.whole;
  useStay(sending);
  useAwake(busy || comes);
  useEffect(() => {
    if (!busy) return;
    const top = panel.current!.parentElement!; // the first line says what to do now
    if (top.getBoundingClientRect().top < 0) top.scrollIntoView();
  }, [busy]);

  const make = async () => {
    const times = readPart(part.from, part.to, long, most), stop = (text: string, field?: "from" | "to") => (setTrouble({ text, field }), field && document.getElementById(field)?.focus());
    setTrouble(null);
    if (link !== null ? !videoId(link) : !file) return stop(link !== null ? "Paste a YouTube link first." : "Choose the song first.");
    if (file && file.size > BIGGEST << 20) return stop(`This file is bigger than ${BIGGEST} MB. Use the audio of the song instead, for example an MP3.`);
    if ("text" in times) return stop(times.text, times.field);
    const { start, end } = times;
    window.dispatchEvent(new Event("quiet"));
    const { over } = run.current, halt = new AbortController(), big = !!file && file.size > SMALL << 20;
    const say = (step: string, share: number) => halt.signal.aborted || setView({ kind: "busy", now: { step, share, sent: false, lost: false }, link: link !== null, cut: big, long: end - start });
    run.current = { stop: () => halt.abort(), over };
    say(big ? "sound" : "start", 0);
    await over; // the song before is put away first
    let piece: Piece | null = null;
    try {
      if (big) piece = await (await import("@/lib/only-sound.ts")).onlySound(file, start, end, (v) => say("sound", v), halt.signal);
    } catch (e) {
      if (!halt.signal.aborted && e instanceof Told) return setView({ kind: "form" }), stop(e.message);
    }
    if (halt.signal.aborted) return;
    const order = { start, end, name: name.trim() || file?.name.replace(/\.\w{1,5}$/, "") || "", want, ...(link !== null && { link }), ...(piece && { skip: piece.skip }) };
    const job: Job = { ask: newAsk(), song: newAsk(), order, at: Date.now(), lives: 0 }, sound = link === null ? (piece?.file ?? file) : null;
    if (sound) void pocket(want, job, sound);
    go(job, sound);
  };

  const again = () => {
    const job = view.kind === "done" ? view.made.job : undefined;
    if (alive(job)) void send("/api/stop", { id: job!.id, key: job!.key });
    if (view.kind === "done") setLast({ ...view.made, job: job && { ...job, lives: 0 } });
    forget(want);
    clear(), setTrouble(null);
    setView({ kind: "form" });
  };

  // --------------------------------------------------------------
  // What the tab shows. The form is only there while the tab is open: both tabs have the same one
  // --------------------------------------------------------------
  const chosen = !!file || (link !== null && !!videoId(link));
  const show = () => {
    if (view.kind === "done") {
      const { made, lost } = view, { name } = made.result, whole = (m: Made) => m.coming?.whole !== false, keep = (m: Made) => (whole(m) && void store(want, m), setView({ kind: "done", made: m }));
      return <Pack key={name} made={made} lost={lost} sign={<Sign name={pictureOf(name)} />} change={(m) => keep({ ...m, name: made.name })} rename={whole(made) ? async (name) => keep({ ...made, name }) : undefined} again={again} too={chosen ? too : undefined} />;
    }
    if (view.kind === "busy") return <Working want={want} now={view.now} link={view.link} cut={view.cut} long={view.long} home={home} cancel={() => (run.current.stop(), setView({ kind: "form" }))} />;
    if (!open) return null;
    const length = chosen && partLength(part.from, part.to, long, most);
    return (
      <div className="card form">
        {last && !file && !link && (
          <div className="last">
            <div><b className="cut">{nameOf(last)}</b><span className="small">Your last song is still on this device.</span></div>
            <button className="btn small" onClick={() => setView({ kind: "done", made: last })}>Open</button>
          </div>
        )}
        {me?.kind === "nobody" ? (
          <>
            <div className="step">
              <span className="n">1</span>
              <div>
                <h3>Sign in first</h3>
                <p className="small">Then you can choose your song. Every Google account gets two free songs: one with beats, and one without the voice.</p>
                <button className="btn main big" onClick={() => void signIn()}>Sign in with Google</button>
              </div>
            </div>
            {trouble && <p className="bad" role="alert">{trouble.text}</p>}
          </>
        ) : (
          <form onSubmit={(e) => (e.preventDefault(), void make())} noValidate>
            <Song song={song} set={(news) => (set(news), ("file" in news || "link" in news) && setTrouble(null))} bad={trouble?.field} links={home} most={most} wait={!me} us={noLimit(me)} />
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
              <div className="bad" role="alert"><p>{trouble.text}</p>{trouble.plan && <a className="btn small" href="#plan">{me?.plan ? "Get more songs" : "See the price"}</a>}</div>
            )}
            {trouble && reports && <details className="fix"><summary>Should this song work? Report it</summary><Report key={trouble.job!.ask} want={want} said={trouble.text} send={(said, share) => report(want, trouble.job!, { said: trouble.text }, said, share)} /></details>}
            <button className="btn main big" disabled={!chosen || waits}>{WANTS[want].make}{length && <small>{length}</small>}</button>
            <p className="small center">{waits ? "Your other song is still being made. You can start here when it is ready." : noLimit(me) ? "No limit for you." : me?.kind === "free" ? (me.left[want] ? "This song is free." : want === "pads" ? "Your free song with beats is used." : "Your free song without the voice is used.") : me?.kind === "plan" ? `${me.left[want]} of ${me.songs?.[want]} left.` : " "}{me?.account && <button type="button" className="link show-s" onClick={() => void leave()}>Sign out</button>}</p>
          </form>
        )}
      </div>
    );
  };
  return <div ref={panel} role="tabpanel" id={`panel-${want}`} aria-labelledby={`tab-${want}`} hidden={!open}>{show()}</div>;
}
