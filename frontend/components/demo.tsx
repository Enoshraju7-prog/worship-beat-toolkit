"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO, demo, hits, steps } from "@/lib/drums.ts";
import { Deck, speakers, type Kind } from "@/lib/play.ts";
import { Icon } from "./icons.tsx";
import { Kit, call } from "./kit.tsx";
import { Pads, useLights } from "./pads.tsx";

const kinds = new Map<number, Kind>([[1, "beat"], [2, "fill"], [3, "beat"], [4, "fill"], [5, "beat"], [6, "end"]]);

/** calls out every drum of the pads that are playing, so the drawn kit plays along */
function useDrummer(deck: Deck | null) {
  useEffect(() => {
    if (!deck) return;
    let frame = 0;
    const was: string[] = [];
    const look = () => {
      frame = requestAnimationFrame(look);
      const now = new Set<string>();
      deck.lights().forEach(({ on, share = 0 }, c) => {
        const step = on ? Math.floor(share * steps(on)) : 0, place = on ? `${on}/${step}` : "";
        if (place !== was[c] && on) [...hits(on, step)].forEach((who) => now.add(who));
        was[c] = place;
      });
      call([...now].join(""));
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [deck]);
}

/** the kit and its pads: one card, so it is clear that the pads play these drums */
export function Demo({ title = "Try the pads" }: { title?: string }) {
  const [deck, set] = useState<Deck | null>(null);
  const box = useRef<HTMLDivElement>(null), lights = useLights(deck, box);
  const on = useMemo(() => lights.find((l) => l.on)?.on, [lights]);
  useDrummer(deck);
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
  const hint = !on ? "Tap 01 and the beat starts. Or play the drums yourself." : kinds.get(on) === "beat" ? "Now tap 02 below it. The filler plays once." : kinds.get(on) === "fill" ? "Tap the next beat while the filler plays." : "That was the ending.";
  return (
    <aside className="card demo" aria-label={title}>
      <Kit />
      <div className="row"><h2>{title}</h2>{on && <button className="btn small ghost" onClick={() => deck?.stop()}><Icon name="stop" size={14} />Stop</button>}</div>
      <p className="hint" aria-live="polite">{hint}</p>
      <Pads columns={DEMO} kinds={kinds} tap={tap} lights={lights} box={box} />
      <p className="small">A demo drum kit. Your song gets its own pads.</p>
    </aside>
  );
}
