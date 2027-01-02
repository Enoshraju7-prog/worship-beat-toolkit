import { unseal } from "@/lib/keys.ts";
import { isId, read, reply } from "@/lib/reply.ts";
import { forgetSound, linkToHear, linkToKeep } from "@/lib/store.ts";
import { DAYS, bringing, helperIsHere, next, over, working } from "@/lib/us.ts";

/** seconds until the helper asks again when there is nothing to do */
const WAIT = 10, CALM = 30;

/** The helper on the owner's computer (backend/app/helper.py) talks to us here. It has no browser, so it shows a key.
 *    { }                            is there a song to make? It asks only when it has none
 *    { id, step, share, title }     that is how far I am
 *    { id, link: "get" }            where is the file that was sent?
 *    { id, have }                   I have it, so the store can forget it
 *    { id, link: "put", tool }      where do I put the finished one?
 *    { id, name, bpm, end, tool }   it is there. tool = a short word for the state of the engine: another one makes a new version of the song
 *    { id, error }                  it did not work
 */
export async function POST(req: Request) {
  const key = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (unseal("helper", key) !== (process.env.HELPER_KEY_NUMBER ?? "1")) return reply({ error: "This key is not valid." }, 401);
  const b = await read(req), text = (v: unknown, most: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, most), tool = text(b.tool, 12) || undefined;
  try {
    await helperIsHere();
    if (b.id === undefined) {
      const { song, cold, calm } = await next();
      return reply({ song: song && { id: song.id, ...(song.video ? { video: song.video } : { file: true, skip: song.skip }), start: song.start, end: song.end, name: song.name, want: song.want, speed: song.speed, move: song.move }, wait: calm ? CALM : WAIT, cold });
    }
    if (!isId(b.id)) return reply({ error: "This is not a song." }, 400);
    if (b.link) return (await working(b.id)).ours ? reply({ go: true, link: await (b.link === "get" ? linkToHear(b.id) : linkToKeep(b.id, DAYS, await bringing(b.id, tool))) }) : reply({ go: false });
    if (b.have) return await forgetSound(b.id), reply({ go: true });
    if (b.error !== undefined) return await over(b.id, { error: text(b.error, 300) || "Something went wrong on the Mac. Please try again." }), reply({ go: true });
    if (b.name !== undefined) return await over(b.id, { name: text(b.name, 90), ...(Number(b.bpm) > 0 && { bpm: Number(b.bpm) }), ...(Number(b.end) > 0 && { end: Math.round(Number(b.end)) }), ...(tool && { tool }) }), reply({ go: true });
    const { ours, cold } = await working(b.id, { step: text(b.step, 12), share: Math.min(1, Math.max(0, Number(b.share) || 0)), title: text(b.title, 120) });
    return reply({ go: ours, cold });
  } catch (e) {
    console.error("helper", e instanceof Error ? e.message : e);
    return reply({ error: "Please try again in a moment." }, 503);
  }
}
