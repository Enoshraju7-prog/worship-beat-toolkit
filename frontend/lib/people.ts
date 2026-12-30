// One small private note per visitor: which songs they made when, and which plans they started. No name, no e-mail:
// the file is called after a stamp of the Google account that cannot be turned back. Every code that was sold has such a note too.
import { change as edit, load } from "./store.ts";
import type { Songs, Want } from "./talk.ts";

/** a song that belongs to a paid month or a code carries its name; one without it was a free song. The first songs had no `want`: they were pads */
export type Person = { made: { id: string; at: number; want?: Want; plan?: string }[]; plans: string[]; ending?: string; code?: { songs: Songs; until: number; stopped?: number } };
const counted = (made: Person["made"]): Songs => ({ pads: made.filter((m) => (m.want ?? "pads") === "pads").length, track: made.filter((m) => m.want === "track").length });
export const inPlan = (p: Person, plan: string, from: number) => counted(p.made.filter((m) => m.plan === plan && m.at >= from));
export const forFree = (p: Person) => counted(p.made.filter((m) => !m.plan));
const file = (who: string) => `people/${who}.json`;
const full = (note: Partial<Person> | null): Person => ({ ...note, made: note?.made ?? [], plans: note?.plans ?? [] });

export const person = async (who: string) => full((await load<Partial<Person>>(file(who))).note);

/** `how` says "write", "same" (nothing to do) or "no" */
export async function change(who: string, how: (p: Person) => "write" | "same" | "no") {
  let said = "no" as "write" | "same" | "no";
  await edit<Partial<Person>>(file(who), (note) => {
    const p = full(note);
    said = how(p);
    return said === "write" ? { ...p, made: p.made.slice(-400) } : undefined;
  });
  return said !== "no";
}
