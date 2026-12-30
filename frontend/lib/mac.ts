// Is the Mac there? The page knows only one thing: how long ago its helper said hello. It does that about once a minute.
// A little silence is not sleep. When a big download uses the whole internet line of the Mac, its hello comes late.
import { clock, dayName } from "./days.ts";

export type Mac = { is: "awake" | "slow" | "asleep" | "new"; name: string; text?: string };
const MINUTE = 60_000, SLOW = 3 * MINUTE, ASLEEP = 15 * MINUTE;

/** ago = its last hello, in milliseconds. null = nobody knows. ever = it has made a song before */
export function macNow(ago: number | null, ever: boolean, now = Date.now()): Mac {
  if (ago !== null && ago < SLOW) return { is: "awake", name: "The Mac is awake" };
  if (ago === null && !ever) return { is: "new", name: "No Mac yet", text: "The helper is not set up yet. On the Mac, double-click Helper.command once." };
  if (ago === null || ago < ASLEEP) return {
    is: "slow", name: "The Mac is slow to answer",
    text: `${ago === null ? "" : `Its last hello was ${Math.round(ago / MINUTE)} minutes ago. `}Its internet may be busy, for example with a big download. You can still add songs. They start as soon as it answers.`,
  };
  const day = dayName(now - ago, now), when = { Today: "today", Yesterday: "yesterday" }[day] ?? `on ${day}`;
  return { is: "asleep", name: "The Mac is asleep", text: `Its last hello was ${when} at ${clock(now - ago)}. You can still add songs. They wait here and start by themselves as soon as the Mac is on and has internet.` };
}
