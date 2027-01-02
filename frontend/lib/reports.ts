// The reports in the private store: reports/<song>/note.json, sound, beat, and "fixed" after the repair. Only the owner can read them.
// Vercel's free plan locks the whole store for 30 days when it gets too full, and the counting of songs with it.
// So all reports together get a fixed room. When it is full, only the words are kept.
import { copy, del, get, list, put } from "@vercel/blob";
import { DAYS, MOST, type Note } from "./report.ts";
import { link, place, song } from "./store.ts";

const ROOM = 400 << 20, AT_MOST = 150;
const file = (id: string, name: string) => `reports/${id}/${name}`;
type Sizes = { note?: number; sound?: number; beat?: number; fixed?: number };
export type Filed = Note & { sound: number; beat: number; fixed: boolean };
const open = (all: Map<string, Sizes>) => [...all.values()].filter((s) => s.note && !s.fixed).length;

/** every report, and how big its files are */
async function sizes() {
  const all = new Map<string, Sizes>(), { blobs } = await list({ prefix: place("reports/"), limit: 1000 });
  for (const b of blobs) {
    const [id, name] = b.pathname.slice(place("reports/").length).split("/");
    all.set(id, { ...all.get(id), [name.replace(".json", "")]: b.size });
  }
  return all;
}

/** keep the words and the beat, and answer with the links for what is still missing. null = there are too many reports already.
    made = where the finished song waits */
export async function keepReport(note: Note, made = song(note.id)): Promise<{ sound?: string; beat?: string; open: number } | null> {
  const all = await sizes(), old = all.get(note.id), count = open(all.set(note.id, { note: 1 }));
  all.delete(note.id);
  if (all.size >= AT_MOST) return null;
  const long = { access: "private", addRandomSuffix: false, allowOverwrite: true, ttlDays: DAYS } as const;
  await put(place(file(note.id, "note.json")), JSON.stringify(note), { ...long, contentType: "application/json", cacheControlMaxAge: 60 });
  if (old?.fixed) await del(place(file(note.id, "fixed"))); // still wrong after the repair: it waits again
  if ([...all.values()].reduce((n, s) => n + (s.sound ?? 0) + (s.beat ?? 0), 0) > ROOM) return { open: count };
  // The finished song waits in the store for a day or two, so it does not have to be sent again. It can be another one than at the first report
  const beat = (await copy(place(made), place(file(note.id, "beat")), long).then(() => true, () => false)) || !!old?.beat;
  if (note.us) return { open: count };
  const size = { most: MOST, days: DAYS };
  return { open: count, sound: await link(file(note.id, "sound"), "put", 30, size), ...(!beat && note.result && { beat: await link(file(note.id, "beat"), "put", 30, size) }) };
}

/** the very urgent ones first, then the newest. What is repaired comes last */
export async function reports(): Promise<Filed[]> {
  const all = await Promise.all([...(await sizes())].map(async ([id, s]) => {
    const r = await get(place(file(id, "note.json")), { access: "private", useCache: false }).catch(() => null);
    return r?.stream ? { ...((await new Response(r.stream).json()) as Note), sound: s.sound ?? 0, beat: s.beat ?? 0, fixed: !!s.fixed } : null;
  }));
  return all.filter((r) => !!r).sort((a, b) => Number(a.fixed) - Number(b.fixed) || Number(!!b.urgent) - Number(!!a.urgent) || b.at - a.at);
}
/** the tool was changed, and the song comes out right now */
export const repaired = (id: string) => put(place(file(id, "fixed")), "yes", { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "text/plain", ttlDays: DAYS });

/** one file of a report, for the script that brings them to your computer */
export const fetchFile = (id: string, name: "sound" | "beat") => get(place(file(id, name)), { access: "private", useCache: false });
export const linksOf = async (id: string) => ({ sound: await link(file(id, "sound"), "get", 30), beat: await link(file(id, "beat"), "get", 30) });
export const remove = (id: string) => del(["note.json", "sound", "beat", "fixed"].map((n) => place(file(id, n))));
