import { random, songId } from "@/lib/keys.ts";
import { refuse } from "@/lib/limits.ts";
import { again, begin, end as stop, idle, seen } from "@/lib/machine.ts";
import { planOpen } from "@/lib/pay.ts";
import { settings } from "@/lib/shop.ts";
import { foreign, read, reply } from "@/lib/reply.ts";
import { HOME } from "@/lib/home.ts";
import { LONGEST, SHORTEST, videoId } from "@/lib/time.ts";
import { visitor } from "@/lib/visitor.ts";

export const maxDuration = 60;

/** start one machine for one song. The page then sends the sound straight to that machine.
    The page may ask twice with the same word, because the first answer got lost. Then it gets the same machine */
export async function POST(req: Request) {
  if (foreign(req)) return reply({ error: "Please use the page itself." }, 403);
  const b = await read(req);
  const start = Number(b.start), end = Number(b.end), skip = Number(b.skip ?? 0), name = String(b.name ?? "").slice(0, 60);
  const want = b.want === "track" ? "track" : "pads";
  const link = HOME && b.link ? String(b.link).slice(0, 300) : undefined;
  const id = songId(/^[0-9a-f]{32}$/.test(String(b.ask)) ? String(b.ask) : random(16));
  if (!(start >= 0) || !(end > start) || end > 24 * 3600 || !(skip > -1) || skip > start) return reply({ error: "Check the start and end times." }, 400);
  if (end - start < SHORTEST) return reply({ error: `Choose at least ${SHORTEST} seconds. A whole song works best.` }, 400);
  if (end - start > LONGEST + 1) return reply({ error: `Choose at most ${LONGEST / 60} minutes.` }, 400);
  if (link && !videoId(link)) return reply({ error: "That does not look like a YouTube link." }, 400);
  try {
    const [who, all] = await Promise.all([visitor(), seen()]);
    const same = () => again(id).then((m) => (m ? reply(m) : reply({ error: "This server has stopped." }, 410)));
    if (all.some((s) => s.id === id)) return await same();
    // a forgotten machine of the same visitor would block the way for minutes
    if (who.kind === "free" || who.kind === "plan")
      for (const s of all) if (s.running && !s.done && s.who === who.who && (await idle(s.id))) (s.running = false), await stop(s.id).catch(() => {});
    // all places are taken: a finished machine whose page is gone makes room
    if (all.filter((s) => s.running).length >= 9)
      for (const s of all) if (s.running && s.done && (await idle(s.id))) { (s.running = false), await stop(s.id).catch(() => {}); break; }
    const no = refuse(who, want, all, planOpen() || (!HOME && (await settings()).open));
    if (no) return reply({ error: no.error, plan: no.plan, signin: no.signin }, no.status);
    try {
      return reply(await begin(id, { start, end, name, want, link, skip }, who.who, who.kind === "free" ? who.net : "none"));
    } catch (e) {
      if (!String(e).includes("already exists")) throw e;
      return await same(); // two questions at the same moment
    }
  } catch (e) {
    console.error("start", e instanceof Error ? e.message : e);
    const text = String(e);
    return reply({ error: HOME ? text.replace(/^Error: /, "") : text.includes("402") ? "This month's songs have all been made. Please come back later." : "The server did not start. Please try again in a minute." }, 503);
  }
}
