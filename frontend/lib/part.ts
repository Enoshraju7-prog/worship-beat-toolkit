// Which part of the song? The same rules for every form, and for the server
import { LONGEST, SHORTEST, readTime, showLength, showTime } from "./time.ts";

/** a text = what is wrong with it, in words for the visitor. field = where to correct it */
export type Wrong = { text: string; field: "from" | "to" };

/** 2:94, or words that are not a time */
const noTime = (text: string) => `${text.trim()} is not a time. ${/[a-z]/i.test(text) ? "Type only the numbers: 2940 becomes 29:40." : "Minutes and seconds go up to 59."}`;

/** An empty start is the beginning, and an empty end is the end of the song, as long as that is not more than we take.
    long = the length of the file in seconds, if the page knows it. most = the longest part, in seconds.
    open = nobody knows yet where the song ends, so the engine finds out */
export function readPart(from: string, to: string, long = Infinity, most = LONGEST): { start: number; end: number; open?: true } | Wrong {
  const start = from.trim() ? readTime(from) : 0;
  if (start === null) return { text: noTime(from), field: "from" };
  if (!to.trim()) {
    const end = Math.min(start + most, Math.floor(long));
    if (end - start < SHORTEST) return { text: "The start is too close to the end of the song.", field: "from" };
    return { start, end, ...(long === Infinity && { open: true }) };
  }
  const end = readTime(to);
  if (end === null) return { text: noTime(to), field: "to" };
  if (end - start < SHORTEST) return { text: end <= start ? "The end must come after the start." : `Choose at least ${SHORTEST} seconds. A whole song works best.`, field: "to" };
  if (end - start > most) return { text: `That is ${showLength(end - start)}. Choose at most ${most / 60} minutes.`, field: "to" };
  return { start, end };
}

/** how long the chosen part is, for the button. "" = there is still something wrong with it */
export function partLength(from: string, to: string, long?: number, most?: number) {
  const p = readPart(from, to, long, most);
  return "text" in p ? "" : p.open ? "to the end" : showLength(p.end - p.start);
}

/** the server checks again: the numbers may come from anybody. null = they are fine */
export function wrongPart(start: number, end: number, most = LONGEST) {
  if (!(start >= 0) || !(end > start) || end > 24 * 3600) return "Check the start and end times.";
  if (end - start < SHORTEST) return `Choose at least ${SHORTEST} seconds. A whole song works best.`;
  if (end - start > most + 1) return `Choose at most ${most / 60} minutes.`;
  return null;
}

/** "1:18 to 9:06" */
export const fromTo = ([start, end]: [number, number]) => `${showTime(start)} to ${showTime(end)}`;

/** Which part it was, in words for the list. made = where the song really ended, when that is known by now.
    more = the longest part ended before the song did. The rest begins there */
export function showPart({ start, end, open, made }: { start: number; end: number; open?: true; made?: { end?: number } }): { text: string; more?: number } {
  const till = made?.end ?? (open ? undefined : end), whole = open && start === 0;
  if (till === undefined) return { text: whole ? "the whole song" : `${showTime(start)} to the end` };
  if (open && till < end - 1) return { text: whole ? `the whole song, ${showLength(till).replaceAll(" ", "\u00a0")}` : `${showTime(start)} to the end at ${showTime(till)}` };
  return { text: fromTo([start, till]), ...(open && { more: till }) };
}
