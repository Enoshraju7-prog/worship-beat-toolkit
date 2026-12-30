"use client";
import { useState } from "react";
import { WRONG, report } from "@/lib/report.ts";
import { Told, type Job, type Made, type Want } from "@/lib/talk.ts";
import { useMe } from "./me.tsx";

/** can this song be reported? Not on your own computer: there the engine is yours, and there is no store */
export const useReport = (job?: Job) => useMe().me?.kind !== "home" && !!job?.id && !!job.key;

/** tell us what went wrong. said = the message on the page when nothing was made, made = what came out */
export function Report({ want, job, said, made }: { want: Want; job: Job; said?: string; made?: Made }) {
  const [wrong, setWrong] = useState<string[]>([]), [words, setWords] = useState(""), [share, setShare] = useState<number | null>(null), [bad, setBad] = useState(""), [sent, setSent] = useState<{ song: boolean } | null>(null);
  const flip = (w: string) => (setBad(""), setWrong((all) => (all.includes(w) ? all.filter((x) => x !== w) : [...all, w])));
  const go = async () => {
    setBad(""), setShare(0);
    try {
      setSent({ song: await report(want, job, { wrong, words, said, made }, setShare) });
    } catch (e) {
      setBad(e instanceof Told ? e.message : "Your report did not arrive. Please try again.");
    } finally {
      setShare(null);
    }
  };
  if (sent) return <p className="good" role="status">Thank you! Your report has arrived.{sent.song ? "" : " Only the song itself is missing: it is not on this device any more, or it is too big."}</p>;
  return (
    <div className="report">
      {!said && (
        <div className="chips" role="group" aria-label="What is wrong?">
          {Object.entries(WRONG[want]).map(([w, text]) => <button key={w} type="button" aria-pressed={wrong.includes(w)} disabled={share !== null} onClick={() => flip(w)}>{text}</button>)}
        </div>
      )}
      <textarea className="field" rows={2} maxLength={500} aria-label="In your own words" placeholder={said ? `What is in this part? For example: ${want === "track" ? "a singer from the first line on" : "drums from the second verse on"}.` : "In your own words, if you like. For example: the filler at 2:10 comes too early."} value={words} disabled={share !== null} onChange={(e) => (setBad(""), setWords(e.target.value))} />
      <p className="small">This sends us {said ? "the part of the song you chose and" : "the part of the song you chose, what came out and"} your words. Only the maker of this site can hear it, and uses it to make the tool better. <a href="/privacy#report">More about this</a></p>
      {bad && <p className="bad" role="alert">{bad}</p>}
      {share === null ? <button type="button" className="btn" onClick={() => void go()}>Send the report</button>
        : <div className="making"><p className="small" role="status">Sending your report. Stay on this page.</p><i className={`bar${share ? "" : " wander"}`}><u style={share ? { width: `${share * 100}%` } : undefined} /></i></div>}
    </div>
  );
}
