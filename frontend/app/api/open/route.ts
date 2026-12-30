import { packKey, same, statusKey } from "@/lib/keys.ts";
import type { Visitor } from "@/lib/limits.ts";
import { ready } from "@/lib/machine.ts";
import { foreign, isId, read, reply } from "@/lib/reply.ts";
import { count, visitor } from "@/lib/visitor.ts";

export const maxDuration = 30;

/** The song is finished: count it once, then say where the file is. A song that failed is never counted.
    The page also asks here when the machine of its song does not answer any more */
export async function POST(req: Request) {
  const b = await read(req);
  if (foreign(req) || !isId(b.id) || !same(String(b.key), statusKey(b.id))) return reply({ error: "Please start again." }, 403);
  try {
    const song = await ready(b.id);
    if (song.state === "gone") return reply({ error: "The server that made this song has stopped. Please make it again." }, 410);
    if (song.state === "failed") return reply({ error: song.error }, 422);
    if (song.state !== "done") return reply({ error: "This song is not finished yet." }, 409);
    if (!song.counted) {
      // a phone may change its internet connection on the way. The free song belongs to the one where the song was started
      const v: Visitor = song.who.startsWith("n-") ? { kind: "free", who: song.who, net: "", used: { pads: 0, track: 0 } } : await visitor(song.want);
      if (v.kind === "nobody") return reply({ error: "Please sign in again to get your song.", signin: true }, 401);
      if (!(await count(v, b.id, song.want))) return reply({ error: "You have no song left.", plan: true }, 402);
      await song.count().catch(() => {}); // counting it again would change nothing
    }
    return reply(song.file ? { file: await song.file() } : { pack: packKey(b.id) });
  } catch (e) {
    console.error("open", e instanceof Error ? e.message : e);
    return reply({ error: "Please try again in a moment." }, 503);
  }
}
