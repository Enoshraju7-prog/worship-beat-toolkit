// One small private note per visitor: which songs they made when, and which plans they started. No name, no e-mail:
// the file is called after a stamp of the Google account that cannot be turned back.
import { get, put } from "@vercel/blob";

/** a song that belongs to a paid month carries the name of the plan; one without it was the free song */
export type Person = { made: { id: string; at: number; plan?: string }[]; plans: string[]; ending?: string };
export const inPlan = (p: Person, plan: string, from: number) => p.made.filter((m) => m.plan === plan && m.at >= from).length;
export const forFree = (p: Person) => p.made.filter((m) => !m.plan).length;
const file = (who: string) => `people/${who}.json`;

async function load(who: string): Promise<{ p: Person; etag?: string }> {
  const r = await get(file(who), { access: "private", useCache: false });
  if (!r?.stream) return { p: { made: [], plans: [] } };
  const p = (await new Response(r.stream).json()) as Partial<Person>;
  return { p: { made: p.made ?? [], plans: p.plans ?? [], ending: p.ending }, etag: r.blob.etag };
}

export const person = async (who: string) => (await load(who)).p;

/** `how` says "write", "same" (nothing to do) or "no". Two changes at the same moment cannot overwrite each other */
export async function change(who: string, how: (p: Person) => "write" | "same" | "no") {
  for (let turn = 0; ; turn++) {
    const { p, etag } = await load(who), what = how(p);
    if (what !== "write") return what === "same";
    p.made = p.made.slice(-400);
    try {
      await put(file(who), JSON.stringify(p), { access: "private", contentType: "application/json", cacheControlMaxAge: 60, addRandomSuffix: false, ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }) });
      return true;
    } catch (e) {
      if (turn === 4) throw e;
      await new Promise((r) => setTimeout(r, 80 + Math.random() * 250));
    }
  }
}
