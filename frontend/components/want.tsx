"use client";
import type { Want } from "@/lib/talk.ts";

/** what the visitor can get, and how the page talks about it */
export const WANTS: Record<Want, { title: string; text: string; make: string; making: string }> = {
  pads: { title: "Drum pads", text: "Beats and fillers for Remixlive", make: "Make the pads", making: "Making your pads" },
  track: { title: "Music without the voice", text: "An MP3 to sing with, in any key", make: "Take the voice out", making: "Taking the voice out" },
  both: { title: "Both", text: "Needs about twice as long", make: "Make both", making: "Making your pads and your music" },
};

export function Choice({ want, setWant }: { want: Want; setWant: (w: Want) => void }) {
  return (
    <fieldset className="wants">
      <legend className="off">What do you want?</legend>
      {(Object.keys(WANTS) as Want[]).map((w) => (
        <label key={w} className={w === want ? "on" : ""}>
          <input type="radio" name="want" checked={w === want} onChange={() => setWant(w)} />
          <b>{WANTS[w].title}</b><span>{WANTS[w].text}</span>
        </label>
      ))}
    </fieldset>
  );
}
