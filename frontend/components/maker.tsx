"use client";
import { useCallback, useEffect, useState } from "react";
import type { Want } from "@/lib/talk.ts";
import { useMe } from "./me.tsx";
import { Glass } from "./sign.tsx";
import type { Chosen } from "./song.tsx";
import { Tab } from "./tab.tsx";
import { TABS, Tabs, type State } from "./tabs.tsx";

const NONE: Chosen = { file: null, part: { from: "0:00", to: "" }, name: "", link: null };

/** two tabs: the beats, and the music without the voice. Both know the chosen song, so nobody has to choose it twice */
export function Maker() {
  const { me } = useMe(), home = me?.kind === "home";
  const [want, setWant] = useState<Want>("pads"), [states, setStates] = useState<Record<Want, State>>({ pads: "form", track: "form" });
  const [song, setSong] = useState<Chosen>(NONE);
  const set = useCallback((news: Partial<Chosen>) => setSong((s) => ({ ...s, ...news })), []);
  const say = useCallback((w: Want, state: State) => setStates((s) => ({ ...s, [w]: state })), []);

  useEffect(() => { try { if (localStorage.tab === "track") setWant("track"); } catch {} }, []);
  useEffect(() => set({ link: home ? "" : null }), [home, set]); // a YouTube link works only on your own computer

  const show = (w: Want) => {
    window.dispatchEvent(new Event("quiet"));
    setWant(w);
    try { localStorage.tab = w; } catch {}
  };

  return (
    <div className="maker" id="make">
      <Tabs want={want} states={states} show={show} />
      <Glass />
      {TABS.map((w) => {
        const other = TABS.find((x) => x !== w)!;
        return <Tab key={w} want={w} open={w === want} song={song} set={set} clear={() => set({ ...NONE, link: home ? "" : null })} say={say} waits={states[other] === "busy"} too={states[other] === "form" ? () => show(other) : undefined} />;
      })}
    </div>
  );
}
