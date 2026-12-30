"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO, SIXTEENTH, demo, hits, once, steps } from "@/lib/drums.ts";
import { Deck, speakers, type Kind } from "@/lib/play.ts";
import { Icon } from "./icons.tsx";
import { Kit, call, soon } from "./kit.tsx";
import { KEYS, Pads, useLights } from "./pads.tsx";

const kinds = new Map<number, Kind>([[1, "beat"], [2, "fill"], [3, "beat"], [4, "fill"], [5, "beat"], [6, "end"]]);

/** calls out every drum of the pads that are playing, so the drawn kit plays along */
function useDrummer(deck: Deck | null) {
  useEffect(() => {
    if (!deck) return;
    let frame = 0;
    const was: string[] = [], told: string[] = [], AHEAD = 0.14;
    const look = () => {
      frame = requestAnimationFrame(look);
      const now = new Set<string>(), next = new Set<string>();
      deck.lights().forEach(({ on, share = 0 }, c) => {
        const step = on ? Math.floor(share * steps(on)) : 0, place = on ? `${on}/${step}` : "";
        if (place !== was[c] && on) [...hits(on, step)].forEach((who) => now.add(who));
        was[c] = place;
        const later = on ? Math.floor(share * steps(on) + AHEAD / SIXTEENTH) : 0, then = on ? `${on}/${later}` : "";
        if (then !== told[c] && on && !(once(on) && later >= steps(on))) [...hits(on, later % steps(on))].forEach((who) => next.add(who));
        told[c] = then;
      });
      soon([...next].join(""), AHEAD * 1000);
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
  // the light goes from pad to pad once: a beat, a filler, the next beat. Then the visitor knows how it works
  const [knows, setKnows] = useState(false), first = lights[0]?.on, learnt = first === 3;
  useEffect(() => { if (learnt) return () => setKnows(true); }, [learnt]);
  const next = knows ? null : !on ? "0-1" : lights[0]?.wait ? null : first === 1 ? "0-2" : first === 2 ? "0-3" : null;
  // Q W E, A S D and Z X C lie on the keyboard like the nine pads
  const press = useRef(tap);
  press.current = tap;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const r = KEYS.findIndex((row) => row.includes(e.key.toUpperCase())), c = KEYS[r]?.indexOf(e.key.toUpperCase()) ?? -1, here = box.current?.getBoundingClientRect();
      if (c < 0 || e.key.length > 1 || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !here?.width || here.bottom < 0 || here.top > innerHeight || (e.target as Element).closest?.("input, textarea, select, dialog")) return;
      press.current(c, DEMO[c][r]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const hint = learnt && !knows ? "That is all: a beat, a filler, the next beat." : !on ? "Tap 01 and the beat starts. Or play the drums yourself." : kinds.get(on) === "beat" ? "Now tap 02 below it. The filler plays once." : kinds.get(on) === "fill" ? "Tap the next beat while the filler plays." : "That was the ending.";
  return (
    <aside className="card demo" aria-label={title}>
      <Kit />
      <div className="row"><h2>{title}</h2>{on && <button className="btn small ghost" onClick={() => deck?.stop()}><Icon name="stop" size={14} />Stop</button>}</div>
      <p className="hint" aria-live="polite">{hint}</p>
      <Pads columns={DEMO} kinds={kinds} tap={tap} lights={lights} box={box} next={next} keys />
      <p className="small">A demo drum kit. Your song gets its own pads.</p>
    </aside>
  );
}
