"use client";
import { useEffect, useRef, useState } from "react";
import type { Deck, Kind, Light } from "@/lib/play.ts";

export const NAMES: Record<Kind, string> = { beat: "Beat", fill: "Filler", end: "Ending" };
export const two = (n: number) => String(n).padStart(2, "0");

/** what is playing, sixty times a second. Only a change of pads redraws the page; the progress goes straight to the pad */
export function useLights(deck: Deck | null, box: React.RefObject<HTMLElement | null>) {
  const [lights, set] = useState<Light[]>([]);
  useEffect(() => {
    if (!deck) return;
    let frame = 0, last = "";
    const look = () => {
      frame = requestAnimationFrame(look);
      const now = deck.lights(), key = now.map((l) => `${l.on ?? ""}/${l.wait ?? ""}`).join();
      if (key !== last) (last = key), set(now);
      now.forEach((l, c) => l.on && box.current?.querySelector<HTMLElement>(`[data-pad="${c}-${l.on}"]`)?.style.setProperty("--p", String(l.share)));
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [deck, box]);
  return lights;
}

/** the keys of the keyboard that lie like the pads */
export const KEYS = ["QWE", "ASD", "ZXC"];

/** next = the pad the light points at, as "column-number". keys = show which key plays which pad.
    soon = its sound is still on its way. wish = somebody has tapped it already, so it plays as soon as it is here */
export function Pads({ columns, kinds, words, tap, lights, box, disabled, next, keys, soon, wish }: {
  columns: number[][]; kinds: Map<number, Kind>; words?: Map<number, string>; tap: (col: number, n: number) => void; lights: Light[]; box: React.RefObject<HTMLDivElement | null>; disabled?: boolean; next?: string | null; keys?: boolean; soon?: (n: number) => boolean; wish?: string | null;
}) {
  return (
    <div className="pads" ref={box}>
      {columns.map((rows, c) => (
        <div key={c} className="col" role="group" aria-label={`Column ${c + 1}`}>
          {rows.map((n, r) => {
            const kind = kinds.get(n)!, on = lights[c]?.on === n, later = !!soon?.(n), wished = later && wish === `${c}-${n}`, wait = wished || lights[c]?.wait === n;
            return (
              <button key={r} data-pad={`${c}-${n}`} className={`pad ${kind}${on ? " on" : ""}${wait ? " wait" : ""}${next === `${c}-${n}` ? " guide" : ""}${later ? " soon" : ""}`} aria-pressed={on} disabled={disabled} onClick={() => tap(c, n)}
                aria-label={`Pad ${two(n)}, ${NAMES[kind]}${wished ? ", plays as soon as it is here" : wait ? ", starts next" : later ? ", is still on its way" : ""}`}>
                <b>{two(n)}</b><span>{NAMES[kind]}</span>{words?.get(n) && <i>{wished ? "coming" : words.get(n)}</i>}{keys && <kbd aria-hidden="true">{KEYS[r]?.[c]}</kbd>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
