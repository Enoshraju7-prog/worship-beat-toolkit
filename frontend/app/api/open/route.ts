import { packKey, same, statusKey } from "@/lib/keys.ts";
import { ready } from "@/lib/machine.ts";
import { foreign, isId, read, reply } from "@/lib/reply.ts";
import { count, visitor } from "@/lib/visitor.ts";

export const maxDuration = 30;

/** the song is finished: count it once, then hand out the key to the file. A song that failed is never counted */
export async function POST(req: Request) {
  const b = await read(req);
  if (foreign(req) || !isId(b.id) || !same(String(b.key), statusKey(b.id))) return reply({ error: "Please start again." }, 403);
  try {
    const song = await ready(b.id);
    if (!song.done) return reply({ error: "This song is not finished yet." }, 409);
    if (!song.counted) {
      const v = await visitor();
      if (v.kind === "nobody") return reply({ error: "Please sign in again to get your song.", signin: true }, 401);
      if (!(await count(v, b.id))) return reply({ error: "Your free song is used. You need the plan for more songs.", plan: true }, 402);
      await song.count();
    }
    return reply({ pack: packKey(b.id) });
  } catch (e) {
    console.error("open", e instanceof Error ? e.message : e);
    return reply({ error: "The server that made this song has stopped. Please make it again." }, 410);
  }
}
