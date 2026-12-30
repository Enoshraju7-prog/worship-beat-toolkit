import { HOME } from "@/lib/home.ts";
import { same, statusKey } from "@/lib/keys.ts";
import { foreign, isId, read, reply } from "@/lib/reply.ts";
import { WRONG } from "@/lib/report.ts";
import { keepReport } from "@/lib/reports.ts";
import type { Result } from "@/lib/talk.ts";

export const maxDuration = 60;

/** Something is wrong with a song. Only who made it has its key, and every song has one report. The page then sends the sound straight
    into the store: a file is too big for this address */
export async function POST(req: Request) {
  const b = await read(req, 40_000);
  if (HOME || foreign(req) || !isId(b.id) || !same(String(b.key), statusKey(b.id))) return reply({ error: "This song cannot be reported any more. Make it again, then report it." }, 403);
  const want = b.want === "track" ? "track" : "pads", given = Array.isArray(b.wrong) ? b.wrong : [], wrong = Object.keys(WRONG[want]).filter((w) => given.includes(w));
  const words = String(b.words ?? "").trim().slice(0, 500), said = b.said ? String(b.said).slice(0, 300) : undefined;
  if (!wrong.length && !words && !said) return reply({ error: "First say what is wrong." }, 400);
  const o = (b.order ?? {}) as Record<string, unknown>, order = { start: Number(o.start) || 0, end: Number(o.end) || 0, name: String(o.name ?? "").slice(0, 60), skip: o.skip === undefined ? undefined : Number(o.skip) || 0 };
  try {
    const links = await keepReport({ id: b.id, at: Date.now(), want, wrong, words, said, order, result: b.result && typeof b.result === "object" ? (b.result as Result) : undefined });
    return links ? reply(links) : reply({ error: "We have many reports at the moment. Please try again next week." }, 503);
  } catch (e) {
    console.error("report", e instanceof Error ? e.message : e);
    return reply({ error: "Your report did not arrive. Please try again in a minute." }, 503);
  }
}
