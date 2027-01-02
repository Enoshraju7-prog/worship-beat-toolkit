"use client";
import { useRef, useState } from "react";
import { BIGGEST, LONGEST, cursorIn, linkTime, otherLink, readTime, showTime, typeTime, videoId } from "@/lib/time.ts";
import { Icon } from "./icons.tsx";
import { Player, useSound } from "./sound.tsx";

/** link = a YouTube link instead of a file: on your own computer, and on the private page. long = the length of the file, when we know it */
export type Chosen = { file: File | null; part: { from: string; to: string }; name: string; link: string | null; long?: number };

type Props = {
  song: Chosen; set: (news: Partial<Chosen>) => void; bad?: "from" | "to";
  /** YouTube links work here too */
  links: boolean;
  /** we do not know yet who is there, so we do not know either whether they have to sign in */
  wait?: boolean;
  /** the owner and friends have a page of their own */
  us?: boolean;
  /** the longest part, in seconds */
  most?: number;
};

/** listen to the file on this device and mark where the song starts and ends. Nothing is sent yet */
export function Song({ song: { file, part, link }, set, bad, links, wait, us, most = LONGEST }: Props) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  const setPart = (part: Chosen["part"]) => set({ part });
  const sound = useSound(file, (d) => set({ long: d, ...(!part.to && { part: { from: "0:00", to: Math.floor(d) <= most ? showTime(Math.floor(d)) : "" } }) })), { now, long, mute, jump } = sound;

  /** only the numbers are typed. The cursor stays where it is, so a wrong number in the middle can be corrected too */
  const type = (k: "from" | "to", box: HTMLInputElement) => {
    const text = typeTime(box.value, part[k]), at = cursorIn(text, box.value.slice(box.selectionStart ?? box.value.length).replace(/\D/g, "").length);
    if (text !== box.value) (box.value = text), box.setSelectionRange(at, at);
    setPart({ ...part, [k]: text });
  };
  /** the field is left: "3:" is 3:00, and "1 hr 3 min" is 1:03:00 */
  const read = (k: "from" | "to") => { const t = readTime(part[k]); if (t !== null) setPart({ ...part, [k]: showTime(t) }); };

  const choose = (f?: File | null) => f && set({ file: f, long: undefined, part: { from: "0:00", to: "" } });

  return (
    <>
      <input ref={input} id="file" type="file" className="off" accept="audio/*,video/*,.m4a,.mp3,.wav,.aac,.flac,.ogg,.opus,.webm,.mp4,.mov" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
      {sound.element}
      <div className="step">
        <span className="n">1</span>
        <div>
          <h3>{link !== null ? <label htmlFor="link">Paste the YouTube link</label> : file ? "Your song" : <label htmlFor="file">Choose the song</label>}</h3>
          {links && (
            <div className="seg wide" role="group" aria-label="Where the song comes from">
              <button type="button" aria-pressed={link !== null} onClick={() => set({ file: null, long: undefined, link: link ?? "" })}>YouTube link</button>
              <button type="button" aria-pressed={link === null} onClick={() => set({ link: null })}>File</button>
            </div>
          )}
          {link !== null ? (
            <input id="link" className="field wide" type="url" inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" value={link}
              onChange={(e) => { const t = linkTime(e.target.value); set({ link: e.target.value, ...(t && !readTime(part.from) && { part: { ...part, from: showTime(t) } }) }); }} />
          ) : wait ? (
            <div className="drop" aria-busy="true"><Icon name="file" size={26} /><b>One moment…</b></div>
          ) : !file ? (
            <button type="button" className={`drop${over ? " over" : ""}`} onClick={() => input.current?.click()} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)}
              onDrop={(e) => (e.preventDefault(), setOver(false), choose(e.dataTransfer.files[0]))}>
              <Icon name="file" size={26} /><b>Choose an audio or video file</b><span>MP3, M4A, WAV or a video. Up to {BIGGEST} MB.</span>
            </button>
          ) : (
            <div className="chosen"><Icon name="file" /><span className="cut">{file.name}</span><button type="button" className="link" onClick={() => input.current?.click()}>Change</button></div>
          )}
          {link !== null && otherLink(link) && <p className="bad" role="status">{otherLink(link)}</p>}
          {!us && !links && !wait && !file && <p className="small only">Only have a YouTube link? <a href="#youtube" onClick={() => document.getElementById("youtube")?.setAttribute("open", "")}>Why it needs a file</a></p>}
        </div>
      </div>
      {(file || (link !== null && videoId(link))) && (
        <div className="step">
          <span className="n">2</span>
          <div>
            <h3>Choose the part</h3>
            {link !== null ? null : !mute ? (
              <Player sound={sound} mark={[readTime(part.from) ?? 0, readTime(part.to) ?? (part.to.trim() ? 0 : Math.min(long, (readTime(part.from) ?? 0) + most))]} />
            ) : (
              <p className="small">Your browser cannot play this file, but we can still read it.</p>
            )}
            {!!file && long > most + 1 && <div className="row steps-row">{[-60, -10, 10, 60].map((s) => <button key={s} type="button" className="btn tiny ghost" onClick={() => jump(now + s)}>{s > 0 ? "+" : "−"}{Math.abs(s)} s</button>)}</div>}
            <div className="times">
              {(["from", "to"] as const).map((k) => (
                <div key={k}>
                  <label htmlFor={k}>{k === "from" ? "Start" : "End"}</label>
                  <input id={k} className="field" aria-invalid={bad === k || undefined} inputMode="numeric" autoComplete="off" aria-describedby="how" placeholder={k === "from" ? "0:00" : "to the end"} value={part[k]} onChange={(e) => type(k, e.target)} onBlur={() => read(k)} />
                  {file && !mute && <button type="button" className="btn tiny ghost" disabled={!long} onClick={() => setPart({ ...part, [k]: showTime(now) })}>Set to {showTime(now)}</button>}
                </div>
              ))}
            </div>
            <p className="small" id="how">Type only the numbers: 2940 becomes 29:40.{!part.to.trim() && ` An empty End means: until the song is over, at most ${most / 60} minutes.`}</p>
          </div>
        </div>
      )}
    </>
  );
}
