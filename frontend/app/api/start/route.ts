import { refuse } from "@/lib/limits.ts";
import { begin, seen } from "@/lib/machine.ts";
import { planOpen } from "@/lib/pay.ts";
import { settings } from "@/lib/shop.ts";
import { foreign, read, reply } from "@/lib/reply.ts";
import { HOME } from "@/lib/home.ts";
import { LONGEST, SHORTEST, videoId } from "@/lib/time.ts";
import { visitor } from "@/lib/visitor.ts";

export const maxDuration = 60;

/** start one machine for one song. The page then sends the sound straight to that machine */
export async function POST(req: Request) {
  if (foreign(req)) return reply({ error: "Please use the page itself." }, 403);
  const b = await read(req);
  const start = Number(b.start), end = Number(b.end), name = String(b.name ?? "").slice(0, 60);
  const link = HOME && b.link ? String(b.link).slice(0, 300) : undefined;
  if (!(start >= 0) || !(end > start) || end > 24 * 3600) return reply({ error: "Check the start and end times." }, 400);
  if (end - start < SHORTEST) return reply({ error: `Choose at least ${SHORTEST} seconds. A whole song works best.` }, 400);
  if (end - start > LONGEST + 1) return reply({ error: `Choose at most ${LONGEST / 60} minutes.` }, 400);
  if (link && !videoId(link)) return reply({ error: "That does not look like a YouTube link." }, 400);
  try {
    const who = await visitor();
    const no = refuse(who, await seen(), planOpen() || (!HOME && (await settings()).open));
    if (no) return reply({ error: no.error, plan: no.plan, signin: no.signin }, no.status);
    return reply(await begin({ start, end, name, link }, who.who, who.kind === "free" ? who.net : "none"));
  } catch (e) {
    console.error("start", e instanceof Error ? e.message : e);
    const text = String(e);
    return reply({ error: HOME ? text.replace(/^Error: /, "") : text.includes("402") ? "This month's songs have all been made. Please come back later." : "The server did not start. Please try again in a minute." }, 503);
  }
}
