"use client";
import type { Now, Want } from "@/lib/talk.ts";
import { Icon } from "./icons.tsx";
import { WANTS } from "./tabs.tsx";

const BEGIN = [["sound", "Taking the sound out of your file"], ["start", "Starting your server"], ["send", "Sending your song"]], END = [["file", "Getting your file"]];
const STEPS: Record<Want, string[][]> = {
  pads: [...BEGIN, ["listen", "Listening to the part you chose"], ["drums", "Separating the drums"], ["beat", "Finding the beat"], ["pads", "Cutting the pads"], ...END],
  track: [...BEGIN, ["voice", "Taking the voice out"], ["track", "Writing the MP3"], ...END],
};

/** one step in words, when the owner's Mac makes the song */
export const stepName = (want: Want, step: string, file: boolean) => (step === "fetch" ? (file ? "Bringing your file to the Mac" : "Getting the song from YouTube") : step === "file" ? "Sending the file" : STEPS[want].find(([s]) => s === step && s !== "start")?.[1] ?? "Starting");

/** the list of steps while a song is being made. `link` = it comes from YouTube, `cut` = it was a big file, `long` = the seconds of the chosen part */
export function Working({ want, now: { step, share, sent, lost }, link, cut, long, home, cancel }: { want: Want; now: Now; link: boolean; cut: boolean; long: number; home: boolean; cancel: () => void }) {
  const steps = STEPS[want].filter(([s]) => s !== "sound" || cut), at = steps.findIndex(([s]) => s === step), moves = share > 0 && share < 1; // sent, but not there yet: the bar wanders
  const minutes = Math.round(0.5 + long / 220); // measured on the website, with saving the file
  const said = ([s, text]: string[]) => (s === "send" && link ? "Getting the song from YouTube" : s === "start" && home ? "Starting" : text);
  return (
    <div className="card work">
      <h2>{WANTS[want].making}</h2>
      {sent || link
        ? <p className="small">{link ? "" : "Your song is sent. "}You can use other apps now. Come back in about {minutes > 1 ? `${minutes} minutes` : "a minute"}. Your song will wait here.</p>
        : <p className="stay">Stay on this page until your song is sent.</p>}
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s[0]} className={i < at ? "did" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>
            <span className="dot">{i < at && <Icon name="check" size={13} />}</span>
            <span>{said(s)}</span>
            {i === at && moves && <b>{Math.round(share * 100)}%</b>}
            {i === at && <i className={`bar${moves ? "" : " wander"}`}><u style={moves ? { width: `${share * 100}%` } : undefined} /></i>}
          </li>
        ))}
      </ol>
      {lost && <p className="bad" role="status">There is no connection at the moment. Nothing is lost: it goes on by itself.</p>}
      <button className="btn ghost" onClick={cancel}>Cancel</button>
      <p className="off" role="status">{steps[at] && said(steps[at])}</p>
    </div>
  );
}
