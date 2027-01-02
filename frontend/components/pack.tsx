"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Coming } from "@/lib/coming.ts";
import { Deck, isIphone, noSound, onNoSound, speakers, type Kind } from "@/lib/play.ts";
import { report as tell, type Arrived, type Said } from "@/lib/report.ts";
import { Told, alive, carry, fix, hasPads, status, type Job, type Made, type WithPads } from "@/lib/talk.ts";
import { nameOf, packNamed, trackNamed } from "@/lib/name.ts";
import { fromTo } from "@/lib/part.ts";
import { showTime } from "@/lib/time.ts";
import { Sounds } from "@/lib/unpack.ts";
import { Icon } from "./icons.tsx";
import { call } from "./kit.tsx";
import { Pads, two, useLights } from "./pads.tsx";
import { Report, useReport } from "./report.tsx";
import { WANTS } from "./tabs.tsx";
import { Take } from "./take.tsx";
import { Title } from "./title.tsx";
import { Track } from "./track.tsx";

/** the finished file with its name. Another name that somebody gave the song goes into the file too */
export function fileOf(made: Made) {
  const { result: r, bytes } = made, drums = hasPads(r), name = nameOf(made), first = bytes.subarray(0, r.size), file = made.name && r.size ? (drums ? packNamed : trackNamed)(first, name) : first;
  return new File([file as BlobPart], `${name.replace(/[\\/:*?"<>|]/g, " ").trim()}${drums ? ".rmxl" : ".mp3"}`, { type: drums ? "application/octet-stream" : "audio/mpeg" });
}

/** "1:18 to 9:06", never split over two lines */
const times = (part: [number, number]) => fromTo(part).replaceAll(" ", "\u00a0");

const LOUD = { soft: "soft", medium: "medium", full: "full" } as const;

const never = () => () => {};
/** The file is on its way, on both pages. share = in percent. null: we do not know yet what is in it */
export function OnWay({ pads, share, lost }: { pads?: boolean; share: number | null; lost?: boolean }) {
  return (
    <div className="doing" role="status">
      <p className="row"><span>{lost ? "There is no connection at the moment. Nothing is lost: it goes on by itself." : pads ? "On its way. Tap any pad: it plays as soon as it is here." : "The song is on its way."}</span>{share !== null && <b>{share}%</b>}</p>
      <i className={`bar${share === null ? " wander" : ""}`}><u style={share === null ? undefined : { width: `${share}%` }} /></i>
    </div>
  );
}

/** how much of the file is here, in percent */
const useHere = (coming?: Coming) => useSyncExternalStore(coming?.watch ?? never, () => (!coming || coming.whole ? 100 : Math.min(99, Math.floor(coming.share * 100))), () => 100);

type Redo = (speed: number, move: number) => Promise<void>;
type Props = {
  made: Made; again: () => void;
  /** the server has cut the pads again. The new file may still be on its way */
  change?: (m: Made) => void;
  /** opens the other tab, where the same song is still chosen */
  too?: () => void;
  /** the private page: the Mac cuts the pads again, and `again` goes back to the list */
  redo?: Redo;
  /** the private page: a report needs only the words, because everything else is there already */
  report?: (said: Said) => Promise<Arrived>;
  /** where a new name goes. Without it the song keeps its name */
  rename?: (name: string) => Promise<void>;
  /** the private page: which version of the song this is. stay = the card was here already, and only the version is another one */
  version?: ReactNode; stay?: boolean;
  /** an older version: a correction or a report is always about the newest one */
  old?: boolean;
  /** why the file did not arrive */
  bad?: ReactNode;
  /** there is no connection right now */
  lost?: boolean;
  /** the picture of the song */
  sign?: ReactNode;
};

/** the finished song: the pads, or the music without the voice */
export function Pack({ made, change, again, too, redo, report, rename, version, stay, old, bad, lost, sign }: Props) {
  const { result: r, bytes, job, name } = made, here = useHere(made.coming), whole = here === 100, drums = hasPads(r) ? r : null, reports = (useReport(job) || !!report) && !old;
  const head = useRef<HTMLHeadingElement>(null), [busy, setBusy] = useState(false);
  const file = useMemo(() => fileOf({ result: whole ? r : { ...r, size: 0 }, bytes, name }), [bytes, name, r, whole]); // an empty one until then: the buttons look at its name
  const count = (k: Kind, one: string, more: string) => { const n = drums!.pads.filter((p) => p.kind === k).length; return n ? `${n} ${n === 1 ? one : more}` : ""; };

  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    if (!stay) head.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <section className={`card pack${busy ? " busy" : ""}`} aria-busy={busy}>
      <div className="row top-row">
        <div className="who">
          {sign}
          <Title name={nameOf(made)} want={drums ? "pads" : "track"} bpm={r.bpm} head={head} keep={busy ? undefined : rename} />
          {drums
            ? <p className="facts"><span>{drums.bpm} BPM</span><span>{count("beat", "beat", "beats")}</span><span>{count("fill", "filler", "fillers")}</span>{drums.pads.some((p) => p.kind === "end") && <span>ending</span>}</p>
            : <p className="facts"><span>Music without the voice</span><span>{showTime(r.end - r.start)}</span></p>}
        </div>
        {drums && <Take file={file} wait={!whole} send="Send to Remixlive" save="Download .rmxl" />}
      </div>
      {!busy && version}
      {!busy && (bad ?? (!whole && <OnWay pads={!!drums} share={here} lost={lost} />))}
      {drums?.only && <p className="rough"><b>This part has songs with different speeds.</b> A pack has one speed, so these pads are only from {times(drums.only)}. For another song, choose its own start and end: {(drums.others ?? []).map(times).join(", ")}.</p>}
      {drums?.rough && <p className="rough"><b>The drums change a lot in this song.</b> These are the most even bars in it. Listen to each beat before you use it.</p>}
      {drums && drums.pulses !== 4 && <p className="small"><b>This song counts in {drums.pulses}</b>, at {drums.pulse_bpm} BPM. Remixlive always counts in 4, so it shows {drums.bpm} BPM. That is right, and the pads fit exactly.</p>}
      {drums ? <Drums r={drums} made={made} change={change} busy={busy} setBusy={setBusy} redo={redo} old={old} /> : whole && <Track file={file} long={r.end - r.start} />}
      {reports && whole && <details className="fix"><summary>{drums ? "Still wrong? Report it" : "Is something wrong with it? Report it"}</summary><Report want={drums ? "pads" : "track"} ours={!!report} send={report ?? ((said, share) => tell(drums ? "pads" : "track", job!, { made }, said, share))} /></details>}
      <div className="row end">
        {drums
          ? <p className="small how"><b>In Remixlive:</b> on an iPhone or iPad, open the file and choose Remixlive in the share menu. The pads appear in the same places as here. There, a ring is a beat, and a line plays once.</p>
          : <p className="small how"><b>Before you use it:</b> listen to it once. Backing singers go out too, and a little voice can stay in. The drums are in it already, so play this MP3 or the pads, not both.</p>}
        <div className="take">
          {too && <button className="btn" onClick={too}>{WANTS[drums ? "track" : "pads"].too}</button>}
          <button className="btn ghost" onClick={again} disabled={!redo && !whole}>{redo ? "Back to the list" : "Make another song"}</button>
        </div>
      </div>
    </section>
  );
}

/** the page moves with the song itself: it hears the kick and the snare in the pads that are playing */
function useEar(deck: Deck | null, box: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!deck?.ear) return;
    const now = new Uint8Array(deck.ear.frequencyBinCount), usual = [0, 0], rest = [0, 0];
    let frame = 0;
    const listen = () => {
      frame = requestAnimationFrame(listen);
      if (!deck.busy) return;
      deck.ear!.getByteFrequencyData(now);
      const t = performance.now(), loud = [[1, 4], [35, 90]].map(([a, b]) => now.subarray(a, b).reduce((sum, v) => sum + v, 0) / (b - a)), heard = loud.map((v, i) => { const hit = v > 70 && v > usual[i] * 1.28 + 8 && t - rest[i] > 170; usual[i] += (v - usual[i]) * (v > usual[i] ? 0.35 : 0.08); if (hit) rest[i] = t; return hit; });
      call((heard[0] ? "k" : "") + (heard[1] ? "s" : ""), box.current);
    };
    listen();
    return () => cancelAnimationFrame(frame);
  }, [deck, box]);
}

/** play the pads, and read which one comes when */
export function Stage({ r, bytes, coming, busy = false }: { r: WithPads; bytes: Uint8Array; coming?: Coming; busy?: boolean }) {
  const [deck, setDeck] = useState<Deck | null>(null), [line, setLine] = useState(false), here = useHere(coming), [, tick] = useState(0);
  const sounds = useMemo(() => new Sounds(r.pads, bytes, () => (coming ? coming.have : bytes.length)), [r, bytes, coming]);
  /** a pad that somebody tapped before its sound was here */
  const [wish, setWish] = useState<{ c: number; n: number } | null>(null);
  const silent = useSyncExternalStore(onNoSound, noSound, () => false), phone = useSyncExternalStore(never, isIphone, () => false);
  const box = useRef<HTMLDivElement>(null), lights = useLights(deck, box);
  useEar(deck, box);
  const kinds = useMemo(() => new Map<number, Kind>(r.pads.map((p) => [p.number, p.kind])), [r]);
  const words = useMemo(() => new Map(r.pads.map((p) => [p.number, p.kind === "beat" ? LOUD[p.word] : `${p.bars * r.pulses} beats`])), [r]);
  const ending = r.pads.some((p) => p.kind === "end");

  useEffect(() => {
    if (!deck) return;
    const quiet = () => deck.stop();
    window.addEventListener("quiet", quiet);
    return () => (window.removeEventListener("quiet", quiet), deck.stop());
  }, [deck]);
  useEffect(() => (setDeck(null), setWish(null)), [sounds]); // new pads after a correction
  // unpack the sounds one by one, so the page stays quick and the first tap plays at once
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const work = () => { if (sounds.more()) tick((n) => n + 1), (timer = setTimeout(work, 0)); };
    timer = setTimeout(work, 0);
    return () => clearTimeout(timer);
  }, [sounds, here]);

  const ready = () => {
    if (deck) return deck;
    const d = new Deck(speakers, sounds.pads, r.columns);
    setDeck(d);
    return d;
  };
  const tap = (c: number, n: number) => {
    if (!sounds.get(n)) {
      speakers(); // sound may only start inside a tap, so it starts now
      return setWish(wish?.n === n && wish.c === c ? null : { c, n });
    }
    setWish(null);
    if (line) stop();
    ready().tap(c, n);
  };
  // the wished pad plays as soon as its sound is here, unless somebody has left the page meanwhile
  useEffect(() => {
    if (!wish) return;
    if (sounds.pads.has(wish.n)) return tap(wish.c, wish.n);
    const drop = () => setWish(null), left = () => document.hidden && drop();
    window.addEventListener("quiet", drop), document.addEventListener("visibilitychange", left);
    return () => (window.removeEventListener("quiet", drop), document.removeEventListener("visibilitychange", left));
  });
  const playing = lights.some((l) => l.on || l.wait);
  const song = () => {
    window.dispatchEvent(new Event("quiet"));
    const order = r.order.flatMap((o) => (o.fill ? [o.beat, o.fill] : [o.beat]));
    order.forEach((n) => sounds.get(n));
    ready().line(order);
    setLine(true);
  };
  const stop = () => (deck?.stop(), setLine(false));

  return (
      <div className="stage">
        <div>
          <Pads columns={r.columns} kinds={kinds} words={words} tap={tap} lights={lights} box={box} disabled={busy} soon={(n) => here < 100 && !sounds.pads.has(n)} wish={wish && `${wish.c}-${wish.n}`} />
          <div className="row under">
            <p className="legend"><span><i className="beat" />Beat, loops</span> <span><i className="fill" />Filler, once</span>{ending && <> <span><i className="end" />Ending</span></>}</p>
            {playing ? <button className="btn small" onClick={stop}><Icon name="stop" size={14} />Stop</button> : <button className="btn small ghost" onClick={song} disabled={busy || here < 100}><Icon name="play" size={14} />Hear the song order</button>}
          </div>
          {silent ? <p className="bad" role="alert">{phone ? "Your phone" : "This device"} gives the page no sound right now. Tap the pad once more.</p>
            : phone && <p className="small">No sound? Turn the volume up. Drums are deep, so headphones or a speaker play them best.</p>}
        </div>
        <div className="map">
          <h3>Which pad when</h3>
          <div className="scroll" tabIndex={0} role="region" aria-label="Which pad when">
            <table>
              <thead><tr><th>In the song</th><th>Loop</th><th>Then</th></tr></thead>
              <tbody>{r.order.map((o, i) => (
                <tr key={i}><td>{showTime(o.at)}</td><td><b className="tag beat">{two(o.beat)}</b></td><td>{o.fill ? <b className={`tag ${kinds.get(o.fill)}`}>{two(o.fill)}</b> : <span className="small">next beat</span>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="small">Tap the next beat while the filler is still playing.</p>
        </div>
      </div>
  );
}

/** the pads, and what helps when the beat feels wrong */
function Drums({ r, made, change, busy, setBusy, redo, old }: { r: WithPads; made: Made; change?: (m: Made) => void; busy: boolean; setBusy: (b: boolean) => void; redo?: Redo; old?: boolean }) {
  const { bytes, job, coming } = made, [error, setError] = useState(""), [open, setOpen] = useState(!!redo || alive(job));
  const wait = useHere(coming) < 100 && !redo, off = busy || wait; // two versions must not come at the same time
  useEffect(() => {
    if (redo) return;
    const t = setInterval(() => setOpen(alive(job)), 5000);
    return () => clearInterval(t);
  }, [job, redo]);

  /** early = the new pads are there. Their sounds may still be on their way */
  const onServer = async (job: Job, speed: number, move: number, early: (m: Made) => void) => {
    const before = await status(job);
    if (!before || !(await fix(job, speed, move))) throw new Told("The server does not answer right now. Please try again in a moment.");
    return carry(job, { after: before.version, early });
  };

  const correct = async (speed: number, move: number) => {
    if (off || !(redo || job)) return;
    window.dispatchEvent(new Event("quiet"));
    setBusy(true), setError("");
    let other = false; // the new pads are on the page
    try {
      if (redo) await redo(speed, move);
      else change?.(await onServer(job!, speed, move, (m) => (change?.(m), setBusy(false), (other = true))));
    } catch (e) {
      if (other) change?.(made); // half a file is of no use: back to the pads from before
      setError(e instanceof Told ? e.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Stage r={r} bytes={bytes} coming={coming} busy={busy} />
      {!old && <details className="fix">
        <summary>Does the beat feel wrong?</summary>
        {open ? (
          <>
            <div className="fix-row"><span id="speed">Speed</span><div className="seg" role="group" aria-labelledby="speed">{[[0.5, "Half"], [1, "As found"], [2, "Double"]].map(([v, t]) => <button key={v} aria-pressed={r.speed === v} disabled={off} onClick={() => r.speed !== v && void correct(v as number, 0)}>{t}</button>)}</div></div>
            <div className="fix-row"><span id="one">Beat 1</span><div className="seg" role="group" aria-labelledby="one"><button disabled={off || r.move <= -5} onClick={() => void correct(r.speed, r.move - 1)}>One beat earlier</button><button disabled={off || r.move >= 5} onClick={() => void correct(r.speed, r.move + 1)}>One beat later</button></div></div>
            <p className="small">{busy ? "Cutting the pads again…" : wait ? "You can use this as soon as the whole file is here." : redo ? "This takes up to a minute." : "This takes up to half a minute and does not use up a song."}</p>
          </>
        ) : <p className="small">The server for this song has stopped, so the pads can no longer be changed here.</p>}
        {error && <p className="bad" role="alert">{error}</p>}
      </details>}
    </>
  );
}
