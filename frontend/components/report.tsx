"use client";
import { useState } from "react";
import { TOGETHER, WRONG, type Arrived, type Said } from "@/lib/report.ts";
import { Told, type Job, type Want } from "@/lib/talk.ts";
import { noLimit, useMe } from "./me.tsx";

/** can this song be reported? Not on your own computer: there the engine is yours, and there is no store */
export const useReport = (job?: Job) => useMe().me?.kind !== "home" && !!job?.id && !!job.key;

/** what the page says when the report has arrived. open = only the owner and friends get this number */
function thanks({ noSong, open }: Arrived, urgent: boolean) {
  if (!open) return `Thank you! Your report has arrived.${noSong ? " Only the song itself is missing: it is not on this device any more, or it is too big." : ""}`;
  return urgent ? "Saved as very urgent. It does not wait for the others." : open < TOGETHER ? `Saved. ${open} of ${TOGETHER} songs are reported. At ${TOGETHER} they are repaired together.` : `Saved. ${open} songs are reported now, so it is time to repair them together.`;
}

/** tell us what went wrong. said = the message on the page when nothing was made. ours = on the private page: nothing has to be sent but the words */
export function Report({ want, said, ours, send }: { want: Want; said?: string; ours?: boolean; send: (what: Said, share: (v: number) => void) => Promise<Arrived> }) {
  const [wrong, setWrong] = useState<string[]>([]), [words, setWords] = useState(""), [urgent, setUrgent] = useState(false), [share, setShare] = useState<number | null>(null), [bad, setBad] = useState(""), [sent, setSent] = useState("");
  const off = share !== null, us = noLimit(useMe().me);
  const flip = (w: string) => (setBad(""), setWrong((all) => (all.includes(w) ? all.filter((x) => x !== w) : [...all, w])));
  const go = async () => {
    setBad(""), setShare(0);
    try {
      setSent(thanks(await send({ wrong, words, urgent }, setShare), urgent));
    } catch (e) {
      setBad(e instanceof Told ? e.message : "Your report did not arrive. Please try again.");
    } finally {
      setShare(null);
    }
  };
  if (sent) return <p className="good" role="status">{sent}</p>;
  return (
    <div className="report">
      {!said && (
        <div className="chips" role="group" aria-label="What is wrong?">
          {Object.entries(WRONG[want]).map(([w, text]) => <button key={w} type="button" aria-pressed={wrong.includes(w)} disabled={off} onClick={() => flip(w)}>{text}</button>)}
        </div>
      )}
      <textarea className="field" rows={2} maxLength={500} aria-label="In your own words" placeholder={said ? `What is in this part? For example: ${want === "track" ? "a singer from the first line on" : "drums from the second verse on"}.` : `In your own words, if you like. For example: ${want === "track" ? "at 0:47 you still hear the singer" : "the filler at 2:10 comes too early"}.`} value={words} disabled={off} onChange={(e) => (setBad(""), setWords(e.target.value))} />
      {us && (
        <div className="fix-row">
          <span>How urgent?</span>
          <div className="seg" role="group" aria-label="How urgent is it?">{[false, true].map((u) => <button key={String(u)} type="button" aria-pressed={urgent === u} disabled={off} onClick={() => setUrgent(u)}>{u ? "Very urgent" : "Normal"}</button>)}</div>
        </div>
      )}
      <p className="small">{ours ? `We get your words, and what came out. When ${TOGETHER} songs are reported, they are repaired together. A very urgent one does not wait.` : <>This sends us {said ? "the part of the song you chose and" : "the part of the song you chose, what came out and"} your words. Only the maker of this site can hear it, and uses it to make the tool better. <a href="/privacy#report">More about this</a></>}</p>
      {bad && <p className="bad" role="alert">{bad}</p>}
      {!off ? <button type="button" className="btn" onClick={() => void go()}>Send the report</button>
        : <div className="making"><p className="small" role="status">{ours ? "Sending your report." : "Sending your report. Stay on this page."}</p><i className={`bar${share ? "" : " wander"}`}><u style={share ? { width: `${share * 100}%` } : undefined} /></i></div>}
    </div>
  );
}
