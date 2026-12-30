// The reports in the private store: reports/<song>/note.json, sound and beat. Only the owner can read them.
// Vercel's free plan locks the whole store for 30 days when it gets too full, and the counting of songs with it.
// So all reports together get a fixed room. When it is full, only the words are kept.
import { copy, del, get, list, put } from "@vercel/blob";
import { DAYS, MOST, type Note } from "./report.ts";
import { link, place, song } from "./store.ts";

const ROOM = 400 << 20, AT_MOST = 150;
const file = (id: string, name: string) => `reports/${id}/${name}`;
type Sizes = { note?: number; sound?: number; beat?: number };
export type Filed = Note & { sound: number; beat: number };

/** every report, and how big its files are */
async function sizes() {
  const all = new Map<string, Sizes>(), { blobs } = await list({ prefix: place("reports/"), limit: 1000 });
  for (const b of blobs) {
    const [id, name] = b.pathname.slice(place("reports/").length).split("/");
    all.set(id, { ...all.get(id), [name.replace(".json", "")]: b.size });
  }
  return all;
}

/** keep the words and the beat, and answer with the links for what is still missing. null = there are too many reports already */
export async function keepReport(note: Note): Promise<{ sound?: string; beat?: string } | null> {
  const all = await sizes(), old = all.get(note.id);
  all.delete(note.id);
  if (all.size >= AT_MOST) return null;
  const long = { access: "private", addRandomSuffix: false, allowOverwrite: true, ttlDays: DAYS } as const;
  await put(place(file(note.id, "note.json")), JSON.stringify(note), { ...long, contentType: "application/json", cacheControlMaxAge: 60 });
  if ([...all.values()].reduce((n, s) => n + (s.sound ?? 0) + (s.beat ?? 0), 0) > ROOM) return {};
  // the finished song waits in the store for a day or two, so it does not have to be sent again
  const beat = !!old?.beat || (await copy(place(song(note.id)), place(file(note.id, "beat")), long).then(() => true, () => false));
  const size = { most: MOST, days: DAYS };
  return { sound: await link(file(note.id, "sound"), "put", 30, size), ...(!beat && note.result && { beat: await link(file(note.id, "beat"), "put", 30, size) }) };
}

/** newest first */
export async function reports(): Promise<Filed[]> {
  const all = await Promise.all([...(await sizes())].map(async ([id, s]) => {
    const r = await get(place(file(id, "note.json")), { access: "private", useCache: false }).catch(() => null);
    return r?.stream ? { ...((await new Response(r.stream).json()) as Note), sound: s.sound ?? 0, beat: s.beat ?? 0 } : null;
  }));
  return all.filter((r) => !!r).sort((a, b) => b.at - a.at);
}

/** one file of a report, for the script that brings them to your computer */
export const fetchFile = (id: string, name: "sound" | "beat") => get(place(file(id, name)), { access: "private", useCache: false });
export const linksOf = async (id: string) => ({ sound: await link(file(id, "sound"), "get", 30), beat: await link(file(id, "beat"), "get", 30) });
export const remove = (id: string) => del(["note.json", "sound", "beat"].map((n) => place(file(id, n))));
