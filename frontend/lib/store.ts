// The private store in Vercel Blob: small notes, and the finished songs of the last day.
// Two changes of a note at the same moment cannot overwrite each other.
import { del, get, head, issueSignedToken, presignUrl, put } from "@vercel/blob";

/** a test site keeps its notes in an own folder, so it never touches the real sales */
export const place = (file: string) => (process.env.NOTES_IN ?? "") + file;

/** etag = the number of this version. A note of more than about 1,000 letters comes packed, and then its number begins with W/. The store
    knows only the number without it: with it, it refuses every change */
export async function load<T>(file: string): Promise<{ note: T | null; etag?: string }> {
  const r = await get(place(file), { access: "private", useCache: false });
  return r?.stream ? { note: (await new Response(r.stream).json()) as T, etag: r.blob.etag?.replace(/^W\//, "") } : { note: null };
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

// --------------------------------------------------------------
// Finished songs. Their machine disappears after a few minutes, so a copy waits here for one to two days
// --------------------------------------------------------------
/** n = the version. Only songs of the private page have more than one (versions.ts) */
export const song = (id: string, n = 1) => `songs/${id}${n > 1 ? `-v${n}` : ""}`;

/** a link that can do one thing with one file for a short time. A new file is at most `most` bytes, and is deleted by itself after `days` */
export async function link(file: string, operation: "put" | "get", minutes: number, { most = 100 << 20, days = 1 } = {}) {
  const pathname = place(file), size = { maximumSizeInBytes: most };
  const ticket = await issueSignedToken({ pathname, operations: [operation], validUntil: Date.now() + minutes * 60_000, ...(operation === "put" && size) });
  const how = operation === "put" ? { ...size, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, ttlDays: days } : { useCache: false };
  return (await presignUrl(ticket, { operation, pathname, access: "private", ...how } as Parameters<typeof presignUrl>[1])).presignedUrl;
}
export const linkToKeep = (id: string, days = 1, n = 1) => link(song(id, n), "put", 30, { days }); // longer than any machine lives
export const linkToFetch = (id: string, n = 1) => link(song(id, n), "get", 15);
export const forgetFiles = (files: string[]) => del(files.map(place));

/** a file of the private page. It waits here only until the owner's Mac has it */
export const sound = (id: string) => `sounds/${id}`;
export const linkToSend = (id: string, most: number, days: number) => link(sound(id), "put", 30, { most, days });
export const linkToHear = (id: string) => link(sound(id), "get", 30);
export const forgetSound = (id: string) => forgetFiles([sound(id)]);
/** how many bytes have arrived. 0 = it is not there */
export const arrived = (id: string) => head(place(sound(id))).then((b) => b.size, () => 0);

/** the copy begins with one line about the song. null = there is no copy.
    We ask for the beginning only: inside Next.js, letting go of a file in the middle can take a minute */
export async function keptSong<T>(id: string): Promise<T | null> {
  const r = await get(place(song(id)), { access: "private", useCache: false, headers: { Range: "bytes=0-262143" } });
  if (!r?.stream) return null;
  const text = await new Response(r.stream).text();
  return JSON.parse(text.slice(0, text.indexOf("\n"))) as T;
}
