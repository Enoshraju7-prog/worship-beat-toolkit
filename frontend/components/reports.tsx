"use client";
// The owner's list of reports: what went wrong, the song itself, and what the tool made of it
import { useEffect, useState } from "react";
import { DAYS, WRONG, ending } from "@/lib/report.ts";
import type { Filed } from "@/lib/reports.ts";
import { fromStore, hasPads, send, type Made } from "@/lib/talk.ts";
import { showTime } from "@/lib/time.ts";
import { Stage, fileOf } from "./pack.tsx";
import { Player, useSound } from "./sound.tsx";
import { WANTS } from "./tabs.tsx";

const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

const save = (file: File) => {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 600_000);
};
function Heard({ file, title }: { file: File; title: string }) {
  const sound = useSound(file);
  return (
    <>
      {sound.element}
      <h3>{title}</h3>
      {sound.mute ? <p className="small">This browser cannot play the file. You can still save it.</p> : <Player sound={sound} mark={[0, sound.now]} />}
      <button type="button" className="btn small" onClick={() => save(file)}>Save the file</button>
    </>
  );
}

function Row({ r, gone }: { r: Filed; gone: () => void }) {
  const [files, setFiles] = useState<{ sound: File | null; made: Made | null } | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [bad, setBad] = useState("");
  const name = r.order.name || "A song", facts = r.result, moved = facts?.move ? `beat 1 moved by ${facts.move}` : "", speed = facts?.speed && facts.speed !== 1 ? `speed ${facts.speed === 2 ? "doubled" : "halved"}` : "";
  const open = async () => {
    setBusy(true), setBad("");
    const { ok, data } = await send<{ sound: string; beat: string }>("/api/reports", { do: "open", id: r.id });
    if (!ok) return setBusy(false), setBad(data.error ?? "Please try again.");
    const [sound, copy] = await Promise.all([
      r.sound ? fetch(data.sound).then(async (a) => (a.ok ? await a.blob() : null)).catch(() => null) : null,
      r.beat ? fromStore(data.beat) : null,
    ]);
    const result = copy?.song.result ?? facts;
    setFiles({ sound: sound && new File([sound], `${name}.${ending(sound.type)}`, { type: sound.type }), made: copy?.bytes.length && result ? { result, bytes: copy.bytes } : null });
    setBusy(false);
  };
  const drop = async () => {
    const { ok, data } = await send("/api/reports", { do: "delete", id: r.id });
    if (ok) gone();
    else setBad(data.error ?? "Please try again.");
  };
  return (
    <details onToggle={(e) => e.currentTarget.open && !files && !busy && void open()}>
      <summary><b>{name}</b><span>{day(r.at)}</span><small>{r.said ? "Nothing was made" : r.wrong.map((w) => WRONG[r.want][w]).join(", ") || "In their own words"}</small></summary>
      <div className="inside">
        {r.words && <p className="quote">{r.words}</p>}
        {r.said && <p>The page said: “{r.said}”</p>}
        <p className="small">{[WANTS[r.want].title, `${showTime(r.order.start)} to ${showTime(r.order.end)}`, facts?.bpm && `${facts.bpm} BPM`, facts?.pulses && `${facts.pulses} beats in a bar`, speed, moved].filter(Boolean).join(", ")}</p>
        {busy && <p className="small" role="status">Getting the files…</p>}
        {files && (files.sound ? <Heard file={files.sound} title="The song" /> : <p className="small">The song itself did not arrive.</p>)}
        {files?.made && (hasPads(files.made.result)
          ? <><h3>The beat it gave</h3><Stage r={files.made.result} bytes={files.made.bytes} /><button type="button" className="btn small" onClick={() => save(fileOf(files.made!))}>Save the .rmxl</button></>
          : <Heard file={fileOf(files.made)} title="The music it gave" />)}
        {bad && <p className="bad" role="alert">{bad}</p>}
        {sure ? <div className="row start"><p>Delete this report for good?</p><button type="button" className="btn small" onClick={() => void drop()}>Yes, delete it</button><button type="button" className="btn small ghost" onClick={() => setSure(false)}>Keep it</button></div>
          : <button type="button" className="link" onClick={() => setSure(true)}>Delete this report</button>}
      </div>
    </details>
  );
}

export function Reports() {
  const [all, set] = useState<Filed[] | null>(null), [bad, setBad] = useState("");
  useEffect(() => {
    fetch("/api/reports", { cache: "no-store" }).then(async (r) => ({ ok: r.ok, data: await r.json() })).then(({ ok, data }) => (ok ? set(data.all) : setBad(data.error)), () => setBad("There is no connection to the internet right now."));
  }, []);
  if (!all) return bad ? <p className="bad" role="alert">{bad}</p> : <p>One moment…</p>;
  return (
    <section className="card">
      {all.length ? <div className="sales">{all.map((r) => <Row key={r.id} r={r} gone={() => set(all.filter((x) => x.id !== r.id))} />)}</div> : <p>No reports yet. When a visitor reports a song, you find it here.</p>}
      <p className="small">A report is deleted by itself after {DAYS} days. On your computer, <code>npm run reports</code> keeps them all in a folder, so the engine can be tested with them.</p>
    </section>
  );
}
