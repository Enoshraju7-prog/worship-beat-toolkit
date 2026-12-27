"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Deck, speakers, type Kind, type Pad } from "@/lib/play.ts";
import { Told, fix, nap, pack, status } from "@/lib/talk.ts";
import { showTime } from "@/lib/time.ts";
import { unpack } from "@/lib/unpack.ts";
import { Icon } from "./icons.tsx";
import { alive, type Made } from "./maker.tsx";
import { send } from "./me.tsx";
import { NAMES, Pads, two, useLights } from "./pads.tsx";

const LOUD = { soft: "soft", medium: "medium", full: "full" } as const;

/** the finished song: play the pads, take the file, read the beat map, correct the beat */
export function Pack({ made, change, again }: { made: Made; change: (m: Made) => void; again: () => void }) {
  const { result: r, bytes, job } = made;
  const [deck, setDeck] = useState<Deck | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [open, setOpen] = useState(alive(job)), [line, setLine] = useState(false);
  const box = useRef<HTMLDivElement>(null), head = useRef<HTMLHeadingElement>(null), lights = useLights(deck, box);
  const kinds = useMemo(() => new Map<number, Kind>(r.pads.map((p) => [p.number, p.kind])), [r]);
  const words = useMemo(() => new Map(r.pads.map((p) => [p.number, p.kind === "beat" ? LOUD[p.word] : `${p.beats} beats`])), [r]);
  const file = useMemo(() => new File([bytes as BlobPart], `${r.name.replace(/[\\/:*?"<>|]/g, " ").trim()}.rmxl`, { type: "application/octet-stream" }), [bytes, r.name]);
  const [share, setShare] = useState(false);
  const ending = r.pads.some((p) => p.kind === "end");
  const count = (k: Kind, one: string, more: string) => { const n = r.pads.filter((p) => p.kind === k).length; return n ? `${n} ${n === 1 ? one : more}` : ""; };

  useEffect(() => {
    setShare(!!navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches);
  }, [file]);
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    head.current?.scrollIntoView({ block: "center" });
  }, []);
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

  const save = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  };
  const toApp = () => navigator.share({ files: [file] }).catch((e: Error) => e.name !== "AbortError" && save());

  const correct = async (speed: number, move: number) => {
    if (!job || busy) return;
    stop();
    setBusy(true), setError("");
    try {
      const before = (await status(job, 6000)).version;
      await fix(job, speed, move);
      for (const until = Date.now() + 60_000; Date.now() < until; await nap(400)) {
        const s = await status(job, 8000);
        if (s.state === "failed") throw new Told(s.error ?? "");
        if (s.state === "done" && s.version > before && s.result) {
          const k = await send<{ pack: string }>("/api/open", { id: job.id, key: job.key });
          if (!k.ok) throw new Told(k.data.error);
          return change({ job, result: s.result, bytes: await pack(job, k.data.pack, s.result.size, () => {}) });
        }
      }
      throw new Told("This took too long. Please try again.");
    } catch (e) {
      setError(e instanceof Told ? e.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`card pack${busy ? " busy" : ""}`} aria-busy={busy}>
      <div className="row top-row">
        <div className="who">
          <h2 ref={head} tabIndex={-1}>{r.name}</h2>
          <p className="facts"><span>{r.bpm} BPM</span><span>{count("beat", "beat", "beats")}</span><span>{count("fill", "filler", "fillers")}</span>{ending && <span>ending</span>}</p>
        </div>
        <div className="take">
          {share && <button className="btn main" onClick={() => void toApp()}><Icon name="share" />Send to Remixlive</button>}
          <button className={`btn${share ? " ghost" : " main"}`} onClick={save}><Icon name="down" />{share ? "Save file" : "Download .rmxl"}</button>
        </div>
      </div>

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

      <div className="row end">
        <p className="small how"><b>In Remixlive:</b> on an iPhone or iPad, open the file and choose Remixlive in the share menu. The pads appear in the same places as here.</p>
        <button className="btn ghost" onClick={again}>Make another song</button>
      </div>
    </section>
  );
}
