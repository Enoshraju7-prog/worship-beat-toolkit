"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO, demo } from "@/lib/drums.ts";
import { Deck, speakers, type Kind } from "@/lib/play.ts";
import { Icon } from "./icons.tsx";
import { Pads, useLights } from "./pads.tsx";

const kinds = new Map<number, Kind>([[1, "beat"], [2, "fill"], [3, "beat"], [4, "fill"], [5, "beat"], [6, "end"]]);

export function Demo() {
  const [deck, set] = useState<Deck | null>(null);
  const box = useRef<HTMLDivElement>(null), lights = useLights(deck, box);
  const on = useMemo(() => lights.find((l) => l.on)?.on, [lights]);
  const tap = (c: number, n: number) => {
    const d = deck ?? new Deck(speakers(), demo(), DEMO);
    if (!deck) set(d);
    d.tap(c, n);
  };
  useEffect(() => {
    if (!deck) return;
    const quiet = () => deck.stop();
    window.addEventListener("quiet", quiet);
    return () => (window.removeEventListener("quiet", quiet), deck.stop());
  }, [deck]);
  const hint = !on ? "Tap 01. The beat keeps going." : kinds.get(on) === "beat" ? "Now tap 02 below it. The filler plays once." : kinds.get(on) === "fill" ? "Tap the next beat while the filler plays." : "That was the ending.";
  return (
    <aside className="card demo" aria-label="Try the pads">
      <div className="row"><h2>Try the pads</h2>{on && <button className="btn small ghost" onClick={() => deck?.stop()}><Icon name="stop" size={14} />Stop</button>}</div>
      <p className="hint" aria-live="polite">{hint}</p>
      <Pads columns={DEMO} kinds={kinds} tap={tap} lights={lights} box={box} />
      <p className="small">A demo drum kit. Your song gets its own pads.</p>
    </aside>
  );
}
