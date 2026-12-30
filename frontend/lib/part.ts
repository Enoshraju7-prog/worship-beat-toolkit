// Which part of the song? The same rules for every form, and for the server
import { LONGEST, SHORTEST, readTime, showLength } from "./time.ts";

/** a text = what is wrong with it, in words for the visitor. field = where to correct it */
export type Wrong = { text: string; field: "from" | "to" };

export function readPart(from: string, to: string): { start: number; end: number } | Wrong {
  const start = readTime(from), end = readTime(to);
  if (start === null) return { text: "Write the start like 1:30.", field: "from" };
  if (end === null) return { text: "Where does the song end? Write it like 4:45.", field: "to" };
  if (end - start < SHORTEST) return { text: end <= start ? "The end must come after the start." : `Choose at least ${SHORTEST} seconds. A whole song works best.`, field: "to" };
  if (end - start > LONGEST) return { text: `That is ${showLength(end - start)}. Choose at most ${LONGEST / 60} minutes.`, field: "to" };
  return { start, end };
}

/** the server checks again: the numbers may come from anybody. null = they are fine */
export function wrongPart(start: number, end: number) {
  if (!(start >= 0) || !(end > start) || end > 24 * 3600) return "Check the start and end times.";
  if (end - start < SHORTEST) return `Choose at least ${SHORTEST} seconds. A whole song works best.`;
  if (end - start > LONGEST + 1) return `Choose at most ${LONGEST / 60} minutes.`;
  return null;
}
