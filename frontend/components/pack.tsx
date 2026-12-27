"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Deck, speakers, type Kind, type Pad } from "@/lib/play.ts";
import { Told, alive, carry, fix, hasPads, status, type Made, type WithPads } from "@/lib/talk.ts";
import { showTime } from "@/lib/time.ts";
import { unpack } from "@/lib/unpack.ts";
import { Icon } from "./icons.tsx";
import { Pads, two, useLights } from "./pads.tsx";
import { Take } from "./take.tsx";
import { Track } from "./track.tsx";

const LOUD = { soft: "soft", medium: "medium", full: "full" } as const;

const named = (name: string, end: string) => `${name.replace(/[\\/:*?"<>|]/g, " ").trim()}${end}`;

/** the finished song: the music without the voice, the pads, or both */
export function Pack({ made, change, again }: { made: Made; change: (m: Made) => void; again: () => void }) {
  const { result: r, bytes } = made;
  const head = useRef<HTMLHeadingElement>(null), [busy, setBusy] = useState(false);
  const pads = useMemo(() => new File([bytes.subarray(0, r.size) as BlobPart], named(r.name, ".rmxl"), { type: "application/octet-stream" }), [bytes, r]);
  const track = useMemo(() => (r.track ? new File([bytes.subarray(r.size) as BlobPart], named(r.track.name, ".mp3"), { type: "audio/mpeg" }) : null), [bytes, r]);
  const count = (k: Kind, one: string, more: string) => { const n = r.pads!.filter((p) => p.kind === k).length; return n ? `${n} ${n === 1 ? one : more}` : ""; };

  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    head.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <section className={`card pack${busy ? " busy" : ""}`} aria-busy={busy}>
      <div className="row top-row">
        <div className="who">
          <h2 ref={head} tabIndex={-1}>{r.name}</h2>
          {r.pads && <p className="facts"><span>{r.bpm} BPM</span><span>{count("beat", "beat", "beats")}</span><span>{count("fill", "filler", "fillers")}</span>{r.pads.some((p) => p.kind === "end") && <span>ending</span>}</p>}
        </div>
        {r.pads && <Take file={pads} send="Send to Remixlive" save="Download .rmxl" />}
      </div>
      {r.sorry && <p className="bad">{r.sorry}</p>}
      {track && <Track file={track} />}
      {hasPads(r) && <Drums r={r} made={made} change={change} busy={busy} setBusy={setBusy} />}
      <div className="row end">
        {r.pads && <p className="small how"><b>In Remixlive:</b> on an iPhone or iPad, open the file and choose Remixlive in the share menu. The pads appear in the same places as here.</p>}
        <button className="btn ghost" onClick={again}>Make another song</button>
      </div>
    </section>
  );
}

/** play the pads, read the beat map, correct the beat */
function Drums({ r, made, change, busy, setBusy }: { r: WithPads; made: Made; change: (m: Made) => void; busy: boolean; setBusy: (b: boolean) => void }) {
  const { bytes, job } = made;
  const [deck, setDeck] = useState<Deck | null>(null), [error, setError] = useState(""), [open, setOpen] = useState(alive(job)), [line, setLine] = useState(false);
  const box = useRef<HTMLDivElement>(null), lights = useLights(deck, box);
  const kinds = useMemo(() => new Map<number, Kind>(r.pads.map((p) => [p.number, p.kind])), [r]);
  const words = useMemo(() => new Map(r.pads.map((p) => [p.number, p.kind === "beat" ? LOUD[p.word] : `${p.beats} beats`])), [r]);
  const ending = r.pads.some((p) => p.kind === "end");

  useEffect(() => {
    const t = setInterval(() => setOpen(alive(job)), 5000);
    return () => clearInterval(t);
  }, [job]);
  useEffect(() => {
    if (!deck) return;
    const quiet = () => deck.stop();
    window.addEventListener("quiet", quiet);
    return () => (window.removeEventListener("quiet", quiet), deck.stop());
  }, [deck]);
  useEffect(() => setDeck(null), [bytes]); // new pads after a correction

  const ready = () => {
    if (deck) return deck;
    const sounds = unpack(bytes.subarray(0, r.size)), pads = new Map<number, Pad>();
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

  const correct = async (speed: number, move: number) => {
    if (!job || busy) return;
    stop();
    setBusy(true), setError("");
    try {
      const before = await status(job);
      if (!before || !(await fix(job, speed, move))) throw new Told("The server does not answer right now. Please try again in a moment.");
      change(await carry(job, { after: before.version, track: bytes.subarray(r.size) }));
    } catch (e) {
      setError(e instanceof Told ? e.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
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

      <details className="fix">
        <summary>Does the beat feel wrong?</summary>
        {open ? (
          <>
            <div className="fix-row"><span id="speed">Speed</span><div className="seg" role="group" aria-labelledby="speed">{[[0.5, "Half"], [1, "As found"], [2, "Double"]].map(([v, t]) => <button key={v} aria-pressed={r.speed === v} disabled={busy} onClick={() => r.speed !== v && void correct(v as number, 0)}>{t}</button>)}</div></div>
            <div className="fix-row"><span id="one">Beat 1</span><div className="seg" role="group" aria-labelledby="one"><button disabled={busy || r.move <= -5} onClick={() => void correct(r.speed, r.move - 1)}>One beat earlier</button><button disabled={busy || r.move >= 5} onClick={() => void correct(r.speed, r.move + 1)}>One beat later</button></div></div>
            <p className="small">{busy ? "Cutting the pads again…" : "This takes up to half a minute and does not use up a song."}</p>
          </>
        ) : <p className="small">The server for this song has stopped, so the pads can no longer be changed here.</p>}
        {error && <p className="bad" role="alert">{error}</p>}
      </details>
    </>
  );
}
