"use client";
import { useEffect, useRef, useState } from "react";
import { showTime } from "@/lib/time.ts";
import { Icon } from "./icons.tsx";

/** a sound file on this device: play it, pause it, jump in it. Only one thing on the page plays at a time */
export function useSound(file: Blob | null, known?: (seconds: number) => void) {
  const audio = useRef<HTMLAudioElement>(null);
  const [now, setNow] = useState(0), [long, setLong] = useState(0), [on, setOn] = useState(false), [mute, setMute] = useState(false);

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

  const loaded = () => {
    const d = audio.current!.duration;
    if (!Number.isFinite(d)) return;
    setLong(d);
    known?.(d);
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
  const element = (
    <audio ref={audio} preload="metadata" onLoadedMetadata={loaded} onDurationChange={() => audio.current && !long && loaded()}
      onTimeUpdate={() => setNow(audio.current!.currentTime)} onPlay={() => setOn(true)} onPause={() => setOn(false)} onError={() => file && audio.current?.getAttribute("src") && setMute(true)} />
  );
  return { element, now, long, on, mute, jump, flip };
}

/** the play button, the bar and the time. mark = a part of the bar in colour */
export function Player({ sound: { now, long, on, jump, flip }, mark: [a, b] = [0, 0] }: { sound: ReturnType<typeof useSound>; mark?: [number, number] }) {
  const pc = (t: number) => `${long ? Math.min(100, (t / long) * 100) : 0}%`;
  return (
    <div className="player">
      <button type="button" className="round play" onClick={flip} aria-label={on ? "Pause" : "Play"}><Icon name={on ? "pause" : "play"} /></button>
      <div className="scrub">
        <i style={{ left: pc(a), width: b > a ? `calc(${pc(b)} - ${pc(a)})` : 0 }} />
        <input type="range" min={0} max={long || 1} step={0.1} value={Math.min(now, long || 1)} disabled={!long} onChange={(e) => jump(Number(e.target.value))} aria-label="Place in the song" aria-valuetext={showTime(now)} />
      </div>
      <span className="time">{showTime(now)}<small> / {long ? showTime(long) : "–:––"}</small></span>
    </div>
  );
}
