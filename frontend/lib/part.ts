// Which part of the song? The same rules for every form, and for the server
import { LONGEST, SHORTEST, readTime, showLength } from "./time.ts";

/** a text = what is wrong with it, in words for the visitor. field = where to correct it */
export type Wrong = { text: string; field: "from" | "to" };

/** An empty start is the beginning, and an empty end is the end of the song, as long as that is not more than we take.
    long = the length of the file in seconds, if the page knows it. open = nobody knows yet where the song ends, so the engine finds out */
export function readPart(from: string, to: string, long = Infinity): { start: number; end: number; open?: true } | Wrong {
  const start = from.trim() ? readTime(from) : 0;
  if (start === null) return { text: "Write the start like 1:30.", field: "from" };
  if (!to.trim()) {
    const end = Math.min(start + LONGEST, Math.floor(long));
    if (end - start < SHORTEST) return { text: "The start is too close to the end of the song.", field: "from" };
    return { start, end, ...(long === Infinity && { open: true }) };
  }
  const end = readTime(to);
  if (end === null) return { text: "Write the end like 4:45, or leave it empty.", field: "to" };
  if (end - start < SHORTEST) return { text: end <= start ? "The end must come after the start." : `Choose at least ${SHORTEST} seconds. A whole song works best.`, field: "to" };
  if (end - start > LONGEST) return { text: `That is ${showLength(end - start)}. Choose at most ${LONGEST / 60} minutes.`, field: "to" };
  return { start, end };
}

/** how long the chosen part is, for the button. "" = there is still something wrong with it */
export function partLength(from: string, to: string, long?: number) {
  const p = readPart(from, to, long);
  return "text" in p ? "" : p.open ? "to the end" : showLength(p.end - p.start);
}

/** the server checks again: the numbers may come from anybody. null = they are fine */
export function wrongPart(start: number, end: number) {
  if (!(start >= 0) || !(end > start) || end > 24 * 3600) return "Check the start and end times.";
  if (end - start < SHORTEST) return `Choose at least ${SHORTEST} seconds. A whole song works best.`;
  if (end - start > LONGEST + 1) return `Choose at most ${LONGEST / 60} minutes.`;
  return null;
}
