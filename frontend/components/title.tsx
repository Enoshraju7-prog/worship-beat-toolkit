"use client";
// The name of a finished song. The small pencil behind it opens a field for another one.
import { useRef, useState, type FormEvent, type Ref } from "react";
import { cleanName, nameEnd, shortName } from "@/lib/name.ts";
import { Told, type Want } from "@/lib/talk.ts";
import { Icon } from "./icons.tsx";

/** keep = where the new name goes. Without it nobody can change the name right now */
export function Title({ name, want, bpm, head, keep }: { name: string; want: Want; bpm?: number; head: Ref<HTMLHeadingElement>; keep?: (name: string) => Promise<void> }) {
  /** what is in the field. null = nobody is writing */
  const [text, setText] = useState<string | null>(null), [bad, setBad] = useState(""), wrote = useRef(false), end = nameEnd(want, bpm), now = shortName(name, want, bpm);
  const open = (text: string, bad = "") => ((wrote.current = true), setText(text), setBad(bad));

  const go = async (e: FormEvent) => {
    e.preventDefault();
    const next = cleanName(text!, want);
    if (!next) return setBad(want === "pads" ? "Please write it with the letters A to Z. Remixlive may not show other letters." : "Please write a name with letters or numbers.");
    setText(null); // the new name is there at once
    try {
      if (next !== now) await keep!(next);
    } catch (e) {
      open(text!, e instanceof Told && e.message ? e.message : "This did not work. Please try again.");
    }
  };

  if (text === null || !keep) return (
    <h2 ref={head} tabIndex={-1}>{name}{keep && <> <button type="button" className="pencil" aria-label="Change the name" title="Change the name" autoFocus={wrote.current} onClick={() => open(now)}><Icon name="pencil" size={19} /></button></>}</h2>
  );
  return (
    <form className="title" onSubmit={(e) => void go(e)} onKeyDown={(e) => e.key === "Escape" && setText(null)}>
      <div>
        <input className="field" aria-label="Name of the song" aria-invalid={!!bad || undefined} maxLength={want === "pads" ? 40 : 60} autoFocus autoComplete="off" enterKeyHint="done" value={text} onFocus={(e) => e.target.select()} onChange={(e) => (setText(e.target.value), setBad(""))} />
        <b>{end}</b>
      </div>
      {bad ? <p className="bad" role="alert">{bad}</p> : <p className="small">The new name goes into the file too.{want === "pads" && ` ${end} is the speed of the song, so it stays.`}</p>}
      <div><button className="btn small main">Save the name</button><button type="button" className="btn small ghost" onClick={() => setText(null)}>Cancel</button></div>
    </form>
  );
}
