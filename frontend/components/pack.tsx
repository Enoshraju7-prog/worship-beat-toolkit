"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Deck, speakers, type Kind, type Pad } from "@/lib/play.ts";
import { Told, alive, carry, fix, hasPads, status, type Job, type Made, type WithPads } from "@/lib/talk.ts";
import { showTime } from "@/lib/time.ts";
import { unpack } from "@/lib/unpack.ts";
import { Icon } from "./icons.tsx";
import { call } from "./kit.tsx";
import { Pads, two, useLights } from "./pads.tsx";
import { Report, useReport } from "./report.tsx";
import { WANTS } from "./tabs.tsx";
import { Take } from "./take.tsx";
import { Track } from "./track.tsx";

/** the finished file with its name */
export function fileOf({ result: r, bytes }: Made) {
  const [end, type] = hasPads(r) ? [".rmxl", "application/octet-stream"] : [".mp3", "audio/mpeg"];
  return new File([bytes.subarray(0, r.size) as BlobPart], `${r.name.replace(/[\\/:*?"<>|]/g, " ").trim()}${end}`, { type });
}

const LOUD = { soft: "soft", medium: "medium", full: "full" } as const;

type Redo = (speed: number, move: number) => Promise<Made>;
type Props = {
  made: Made; change: (m: Made) => void; again: () => void;
  /** opens the other tab, where the same song is still chosen */
  too?: () => void;
  /** the private page: the Mac cuts the pads again, and `again` goes back to the list */
  redo?: Redo;
};

/** the finished song: the pads, or the music without the voice */
export function Pack({ made, change, again, too, redo }: Props) {
  const { result: r, bytes, job } = made, drums = hasPads(r) ? r : null, reports = useReport(job);
  const head = useRef<HTMLHeadingElement>(null), [busy, setBusy] = useState(false);
  const file = useMemo(() => fileOf({ result: r, bytes }), [bytes, r]);
  const count = (k: Kind, one: string, more: string) => { const n = drums!.pads.filter((p) => p.kind === k).length; return n ? `${n} ${n === 1 ? one : more}` : ""; };

  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    head.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <section className={`card pack${busy ? " busy" : ""}`} aria-busy={busy}>
      <div className="row top-row">
        <div className="who">
          <h2 ref={head} tabIndex={-1}>{r.name}</h2>
          {drums
            ? <p className="facts"><span>{drums.bpm} BPM</span><span>{count("beat", "beat", "beats")}</span><span>{count("fill", "filler", "fillers")}</span>{drums.pads.some((p) => p.kind === "end") && <span>ending</span>}</p>
            : <p className="facts"><span>Music without the voice</span><span>{showTime(r.end - r.start)}</span></p>}
        </div>
        {drums && <Take file={file} send="Send to Remixlive" save="Download .rmxl" />}
      </div>
      {drums?.rough && <p className="rough"><b>The drums change a lot in this song.</b> These are the most even bars in it. Listen to each beat before you use it.</p>}
      {drums && drums.pulses !== 4 && <p className="small"><b>This song counts in {drums.pulses}</b>, at {drums.pulse_bpm} BPM. Remixlive always counts in 4, so it shows {drums.bpm} BPM. That is right, and the pads fit exactly.</p>}
      {drums ? <Drums r={drums} made={made} change={change} busy={busy} setBusy={setBusy} redo={redo} /> : <Track file={file} />}
      {reports && <details className="fix"><summary>{drums ? "Still wrong? Report it" : "Is something wrong with it? Report it"}</summary><Report want={drums ? "pads" : "track"} job={job!} made={made} /></details>}
      <div className="row end">
        {drums
          ? <p className="small how"><b>In Remixlive:</b> on an iPhone or iPad, open the file and choose Remixlive in the share menu. The pads appear in the same places as here. There, a ring is a beat, and a line plays once.</p>
          : <p className="small how"><b>Before you use it:</b> listen to it once. Backing singers go out too, and a little voice can stay in. The drums are in it already, so play this MP3 or the pads, not both.</p>}
        <div className="take">
          {too && <button className="btn" onClick={too}>{WANTS[drums ? "track" : "pads"].too}</button>}
          <button className="btn ghost" onClick={again}>{redo ? "Back to the list" : "Make another song"}</button>
        </div>
      </div>
    </section>
  );
}

/** the page moves with the song itself: it hears the kick and the snare in the pads that are playing */
function useEar(deck: Deck | null, box: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const ear = deck?.ear;
    if (!deck || !ear) return;
    const now = new Uint8Array(ear.frequencyBinCount), usual = [0, 0], rest = [0, 0];
    let frame = 0;
    const listen = () => {
      frame = requestAnimationFrame(listen);
      if (!deck.busy) return;
      ear.getByteFrequencyData(now);
      const t = performance.now(), loud = [[1, 4], [35, 90]].map(([a, b]) => now.subarray(a, b).reduce((sum, v) => sum + v, 0) / (b - a)), heard = loud.map((v, i) => { const hit = v > 70 && v > usual[i] * 1.28 + 8 && t - rest[i] > 170; usual[i] += (v - usual[i]) * (v > usual[i] ? 0.35 : 0.08); if (hit) rest[i] = t; return hit; });
      call((heard[0] ? "k" : "") + (heard[1] ? "s" : ""), box.current);
    };
    listen();
    return () => cancelAnimationFrame(frame);
  }, [deck, box]);
}

/** play the pads, and read which one comes when */
export function Stage({ r, bytes, busy = false }: { r: WithPads; bytes: Uint8Array; busy?: boolean }) {
  const [deck, setDeck] = useState<Deck | null>(null), [line, setLine] = useState(false);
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
  useEffect(() => setDeck(null), [bytes]); // new pads after a correction

  const ready = () => {
    if (deck) return deck;
    const sounds = unpack(bytes), pads = new Map<number, Pad>();
    for (const p of r.pads) pads.set(p.number, { number: p.number, kind: p.kind, beats: p.beats, sound: sounds.get(p.number)! });
    const d = new Deck(speakers(), pads, r.columns);
    setDeck(d);
    return d;
  };
  const playing = lights.some((l) => l.on || l.wait);
  const song = () => {
    window.dispatchEvent(new Event("quiet"));
    const order = r.order.flatMap((o) => (o.fill ? [o.beat, o.fill] : [o.beat]));
    ready().line(order);
    setLine(true);
  };
  const stop = () => (deck?.stop(), setLine(false));

  return (
      <div className="stage">
        <div>
          <Pads columns={r.columns} kinds={kinds} words={words} tap={(c, n) => (line && stop(), ready().tap(c, n))} lights={lights} box={box} disabled={busy} />
          <div className="row under">
            <p className="legend"><i className="beat" />Beat, loops<i className="fill" />Filler, once{ending && <><i className="end" />Ending</>}</p>
            {playing ? <button className="btn small" onClick={stop}><Icon name="stop" size={14} />Stop</button> : <button className="btn small ghost" onClick={song} disabled={busy}><Icon name="play" size={14} />Hear the song order</button>}
          </div>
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
function Drums({ r, made: { bytes, job }, change, busy, setBusy, redo }: { r: WithPads; made: Made; change: (m: Made) => void; busy: boolean; setBusy: (b: boolean) => void; redo?: Redo }) {
  const [error, setError] = useState(""), [open, setOpen] = useState(!!redo || alive(job));
  useEffect(() => {
    if (redo) return;
    const t = setInterval(() => setOpen(alive(job)), 5000);
    return () => clearInterval(t);
  }, [job, redo]);

  const onServer = async (job: Job, speed: number, move: number) => {
    const before = await status(job);
    if (!before || !(await fix(job, speed, move))) throw new Told("The server does not answer right now. Please try again in a moment.");
    return carry(job, { after: before.version });
  };

  const correct = async (speed: number, move: number) => {
    if (busy || !(redo || job)) return;
    window.dispatchEvent(new Event("quiet"));
    setBusy(true), setError("");
    try {
      change(await (redo ? redo(speed, move) : onServer(job!, speed, move)));
    } catch (e) {
      setError(e instanceof Told ? e.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Stage r={r} bytes={bytes} busy={busy} />
      <details className="fix">
        <summary>Does the beat feel wrong?</summary>
        {open ? (
          <>
            <div className="fix-row"><span id="speed">Speed</span><div className="seg" role="group" aria-labelledby="speed">{[[0.5, "Half"], [1, "As found"], [2, "Double"]].map(([v, t]) => <button key={v} aria-pressed={r.speed === v} disabled={busy} onClick={() => r.speed !== v && void correct(v as number, 0)}>{t}</button>)}</div></div>
            <div className="fix-row"><span id="one">Beat 1</span><div className="seg" role="group" aria-labelledby="one"><button disabled={busy || r.move <= -5} onClick={() => void correct(r.speed, r.move - 1)}>One beat earlier</button><button disabled={busy || r.move >= 5} onClick={() => void correct(r.speed, r.move + 1)}>One beat later</button></div></div>
            <p className="small">{busy ? "Cutting the pads again…" : redo ? "This takes up to a minute." : "This takes up to half a minute and does not use up a song."}</p>
          </>
        ) : <p className="small">The server for this song has stopped, so the pads can no longer be changed here.</p>}
        {error && <p className="bad" role="alert">{error}</p>}
      </details>
    </>
  );
}
