// Small private notes in Vercel Blob. Two changes at the same moment cannot overwrite each other.
import { get, put } from "@vercel/blob";

/** a test site keeps its notes in an own folder, so it never touches the real sales */
const place = (file: string) => (process.env.NOTES_IN ?? "") + file;

export async function load<T>(file: string): Promise<{ note: T | null; etag?: string }> {
  const r = await get(place(file), { access: "private", useCache: false });
  return r?.stream ? { note: (await new Response(r.stream).json()) as T, etag: r.blob.etag } : { note: null };
}

/** `how` gets the note, or null if there is none yet, and gives back the new one. undefined = leave it as it is */
export async function change<T>(file: string, how: (note: T | null) => T | undefined) {
  for (let turn = 0; ; turn++) {
    const { note, etag } = await load<T>(file), next = how(note);
    if (next === undefined) return;
    try {
      await put(place(file), JSON.stringify(next), { access: "private", contentType: "application/json", cacheControlMaxAge: 60, addRandomSuffix: false, ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }) });
      return;
    } catch (e) {
      if (turn === 4) throw e;
      await new Promise((r) => setTimeout(r, 80 + Math.random() * 250));
    }
  }
}
