"use client";
import { useEffect, useRef, useState } from "react";
import { LONGEST, linkTime, readTime, showTime, videoId } from "@/lib/time.ts";
import { Icon } from "./icons.tsx";

export type Part = { from: string; to: string };
export const BIGGEST = 300 * 1024 * 1024;

type Props = {
  file: File | null; setFile: (f: File | null) => void; part: Part; setPart: (p: Part) => void; bad?: "from" | "to";
  /** a YouTube link instead of a file: only when the site runs on your own computer */
  link: string | null; setLink: (l: string | null) => void; home: boolean;
};

/** listen to the file on this device and mark where the song starts and ends. Nothing is sent yet */
export function Song({ file, setFile, part, setPart, bad, link, setLink, home }: Props) {
  const audio = useRef<HTMLAudioElement>(null), input = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(0), [long, setLong] = useState(0), [on, setOn] = useState(false), [over, setOver] = useState(false), [mute, setMute] = useState(false);

  useEffect(() => {
    const a = audio.current;
    if (!a || !file) return;
    const url = URL.createObjectURL(file);
    a.src = url;
    setNow(0), setLong(0), setOn(false), setMute(false);
    const quiet = () => a.pause();
    window.addEventListener("quiet", quiet);
    return () => {
      window.removeEventListener("quiet", quiet);
      a.pause();
      a.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const choose = (f?: File | null) => f && (setFile(f), setPart({ from: "0:00", to: "" }));
  const loaded = () => {
    const d = audio.current!.duration;
    if (!Number.isFinite(d)) return;
    setLong(d);
    setPart({ from: "0:00", to: d <= LONGEST ? showTime(Math.floor(d)) : "" });
  };
  const jump = (t: number) => {
    const a = audio.current!;
    a.currentTime = Math.max(0, Math.min(t, long || t));
    setNow(a.currentTime);
  };
  const flip = () => {
    const a = audio.current!;
    if (!a.paused) return a.pause();
    window.dispatchEvent(new Event("quiet"));
    void a.play().catch(() => setMute(true));
  };
  const a = readTime(part.from) ?? 0, b = readTime(part.to) ?? 0, pc = (t: number) => `${long ? Math.min(100, (t / long) * 100) : 0}%`;

  return (
    <>
      <input ref={input} id="file" type="file" className="off" accept="audio/*,video/*,.m4a,.mp3,.wav,.aac,.flac,.ogg,.opus,.webm,.mp4,.mov" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
      <audio ref={audio} preload="metadata" onLoadedMetadata={loaded} onDurationChange={() => audio.current && Number.isFinite(audio.current.duration) && !long && loaded()}
        onTimeUpdate={() => setNow(audio.current!.currentTime)} onPlay={() => setOn(true)} onPause={() => setOn(false)} onError={() => file && audio.current?.getAttribute("src") && setMute(true)} />
      <div className="step">
        <span className="n">1</span>
        <div>
          <h3>{link !== null ? <label htmlFor="link">Paste the YouTube link</label> : file ? "Your song" : <label htmlFor="file">Choose the song</label>}</h3>
          {home && (
            <div className="seg" role="group" aria-label="Where the song comes from">
              <button type="button" aria-pressed={link !== null} onClick={() => (setFile(null), setLink(link ?? ""))}>YouTube link</button>
              <button type="button" aria-pressed={link === null} onClick={() => setLink(null)}>File</button>
            </div>
          )}
          {link !== null ? (
            <input id="link" className="field wide" type="url" inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" value={link}
              onChange={(e) => { const t = linkTime(e.target.value); setLink(e.target.value); if (t && !readTime(part.from)) setPart({ ...part, from: showTime(t) }); }} />
          ) : !file ? (
            <button type="button" className={`drop${over ? " over" : ""}`} onClick={() => input.current?.click()} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)}
              onDrop={(e) => (e.preventDefault(), setOver(false), choose(e.dataTransfer.files[0]))}>
              <Icon name="file" size={26} /><b>Choose an audio or video file</b><span>MP3, M4A, WAV or a video. Up to 300 MB.</span>
            </button>
          ) : (
            <div className="chosen"><Icon name="file" /><span className="cut">{file.name}</span><button type="button" className="link" onClick={() => input.current?.click()}>Change</button></div>
          )}
          {!home && !file && <p className="small only">Only have a YouTube link? <a href="#youtube" onClick={() => document.getElementById("youtube")?.setAttribute("open", "")}>Why it needs a file</a></p>}
        </div>
      </div>
      {(file || (link !== null && videoId(link))) && (
        <div className="step">
          <span className="n">2</span>
          <div>
            <h3>Choose the part</h3>
            {link !== null ? null : !mute ? (
              <div className="player">
                <button type="button" className="round play" onClick={flip} aria-label={on ? "Pause" : "Play"}><Icon name={on ? "pause" : "play"} /></button>
                <div className="scrub">
                  <i style={{ left: pc(a), width: b > a ? `calc(${pc(b)} - ${pc(a)})` : 0 }} />
                  <input type="range" min={0} max={long || 1} step={0.1} value={Math.min(now, long || 1)} disabled={!long} onChange={(e) => jump(Number(e.target.value))} aria-label="Place in the song" aria-valuetext={showTime(now)} />
                </div>
                <span className="time">{showTime(now)}<small> / {long ? showTime(long) : "–:––"}</small></span>
              </div>
            ) : (
              <p className="small">Your browser cannot play this file, but we can still read it. Type the times.</p>
            )}
            {!!file && long > LONGEST && <div className="row steps-row">{[-60, -10, 10, 60].map((s) => <button key={s} type="button" className="btn tiny ghost" onClick={() => jump(now + s)}>{s > 0 ? "+" : "−"}{Math.abs(s)} s</button>)}</div>}
            <div className="times">
              {(["from", "to"] as const).map((k) => (
                <div key={k}>
                  <label htmlFor={k}>{k === "from" ? "Start" : "End"}</label>
                  <input id={k} className="field" aria-invalid={bad === k || undefined} inputMode="text" autoComplete="off" placeholder={k === "from" ? "0:00" : "3:20"} value={part[k]} onChange={(e) => setPart({ ...part, [k]: e.target.value })}
                    onBlur={() => { const t = readTime(part[k]); if (t !== null) setPart({ ...part, [k]: showTime(t) }); }} />
                  {file && !mute && <button type="button" className="btn tiny ghost" disabled={!long} onClick={() => setPart({ ...part, [k]: showTime(now) })}>Set to {showTime(now)}</button>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
