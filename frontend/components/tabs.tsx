"use client";
import type { KeyboardEvent } from "react";
import type { Want } from "@/lib/talk.ts";
import { Icon } from "./icons.tsx";

/** the two things this page can make, and how it talks about them */
export const WANTS: Record<Want, { title: string; text: string; make: string; making: string; too: string }> = {
  pads: { title: "Beats", text: "Pads for Remixlive", make: "Make the pads", making: "Making your pads", too: "Make the beats too" },
  track: { title: "Without voice", text: "The music, to sing with", make: "Take the voice out", making: "Taking the voice out", too: "Take the voice out too" },
};
export const TABS = Object.keys(WANTS) as Want[];
export type State = "form" | "busy" | "done";

export function Tabs({ want, states, show }: { want: Want; states: Record<Want, State>; show: (w: Want) => void }) {
  const keys = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const next = TABS.find((w) => w !== want)!;
    show(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label="What do you want to make?" onKeyDown={keys}>
      {TABS.map((w) => (
        <button key={w} type="button" role="tab" id={`tab-${w}`} aria-controls={`panel-${w}`} aria-selected={w === want} tabIndex={w === want ? 0 : -1} onClick={() => show(w)}>
          <b>{WANTS[w].title}{states[w] === "busy" ? <i className="at-work"><span className="off">, being made</span></i> : states[w] === "done" ? <i><Icon name="check" size={15} /><span className="off">, ready</span></i> : null}</b>
          <span>{WANTS[w].text}</span>
        </button>
      ))}
    </div>
  );
}
