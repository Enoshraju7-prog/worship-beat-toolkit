"use client";
// Which version of a song is this? After a repair of the tool the Mac makes a song again, and the file from before stays (lib/versions.ts).
import { clock, dayName } from "@/lib/days.ts";
import { number, versions, type Version } from "@/lib/versions.ts";
import { Icon } from "./icons.tsx";

/** "today, 5:40 pm" */
const when = (at: number) => `${dayName(at).replace(/^(Today|Yesterday)$/, (day) => day.toLowerCase())}, ${clock(at)}`;

type Props = {
  /** the song as it is in the list right now */
  song: { made?: Version; others?: Version[]; state: string; error?: string };
  /** the version on this card */
  shown: Version;
  /** the tool was repaired after the newest version was made */
  old: boolean;
  choose: (v: Version) => void; renew: () => void;
};
export function Versions({ song, shown, old, choose, renew }: Props) {
  const all = versions(song), last = number(all.at(-1)!), here = number(shown), busy = song.state === "waiting" || song.state === "working";
  if (all.length < 2 && !old && !busy) return null;
  const words = busy ? "The Mac makes this song again. Until then you have this version, and it stays."
    : here < last ? (number(song.made!) === here ? `This is an older version, and everybody on this page gets it now. To correct or report something, choose version ${last}.` : `Version ${last} is ready. Choose it here.`)
    : old ? (song.error ? `The Mac could not make it again. ${song.error} This version stays.` : "The tool was repaired after this version was made. The Mac can make the song again, and this version stays.")
    : "This is the newest version. Was an older one better? Choose it here. Then everybody on this page gets it.";
  return (
    <div className="version">
      {all.length > 1 && (
        <span className="pick">
          <select className="field" aria-label="Version of the song" value={here} onChange={(e) => choose(all.find((v) => number(v) === Number(e.target.value))!)}>
            {[...all].reverse().map((v) => <option key={number(v)} value={number(v)}>Version {number(v)} ({when(v.at)})</option>)}
          </select>
          <Icon name="more" size={18} />
        </span>
      )}
      <p className="small">{words}</p>
      {old && !busy && here === last && <button type="button" className="btn small" onClick={renew}>Make version {last + 1}</button>}
    </div>
  );
}
