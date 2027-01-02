import { random, songId } from "@/lib/keys.ts";
import { cleanName } from "@/lib/name.ts";
import { wrongPart } from "@/lib/part.ts";
import { elsewhere, foreign, isId, read, reply } from "@/lib/reply.ts";
import { heard } from "@/lib/report.ts";
import { keepReport } from "@/lib/reports.ts";
import { arrived, linkToFetch, linkToSend, song } from "@/lib/store.ts";
import { LONGEST_US, videoId } from "@/lib/time.ts";
import { DAYS, add, again, choose, drop, helperSeen, look, progress, rename, reported, room } from "@/lib/us.ts";
import { number, versions } from "@/lib/versions.ts";
import { isOneOfUs } from "@/lib/visitor.ts";

const NO = () => reply({ error: "This page is private. Sign in with your own Google account." }, 403);
const LATER = (e: unknown) => (console.error("us", e instanceof Error ? e.message : e), reply({ error: "Please try again in a moment." }, 503));

/** the private page asks this every few seconds: the songs, how far they are, and whether the Mac is awake */
export async function GET(req: Request) {
  if (elsewhere(req) || !(await isOneOfUs())) return NO();
  try {
    const [{ all, cold }, seen] = await Promise.all([look(), helperSeen()]);
    const songs = await Promise.all(all.map(async (e) => (e.state === "working" ? { ...e, now: await progress(e.id) } : e)));
    return reply({ songs, helper: seen && Date.now() - seen, cold });
  } catch (e) {
    return LATER(e);
  }
}

export async function POST(req: Request) {
  if (foreign(req) || !(await isOneOfUs())) return NO();
  const b = await read(req), mine = () => songId(/^[0-9a-f]{32}$/.test(String(b.ask)) ? String(b.ask) : random(16));
  try {
    if (b.do === "file") { // first the file goes into the store, then comes the order for it, with the same word
      const size = Math.floor(Number(b.size)), no = await room(size);
      return no ? reply({ error: no }, 413) : reply({ put: await linkToSend(mine(), size, DAYS) });
    }
    if (b.do === "add") {
      const start = Number(b.start), end = Number(b.end), skip = Number(b.skip ?? 0), name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
      const wrong = wrongPart(start, end, LONGEST_US) ?? (!(skip > -1) || skip > start ? "Check the start and end times." : null), id = mine(), video = b.file ? undefined : videoId(String(b.link).slice(0, 300));
      if (video === null) return reply({ error: "That does not look like a YouTube link." }, 400);
      if (wrong) return reply({ error: wrong }, 400);
      const file = video ? undefined : await arrived(id);
      if (file === 0) return reply({ error: "The file did not arrive completely. Please send it again." }, 409);
      return (await add({ id, ...(video ? { video } : { file, skip }), start, end, ...(b.open === true && { open: true }), name, want: b.want === "track" ? "track" : "pads" })) ? reply({ id }) : reply({ error: "Many songs are waiting already. Let the Mac make those first." }, 429);
    }
    if (!isId(b.id)) return reply({ error: "This song is not in the list." }, 404);
    if (b.do === "drop") return await drop(b.id), reply({ ok: true });
    if (b.do === "again") {
      const speed = Number(b.speed ?? 1), move = Number(b.move ?? 0);
      if (![0.5, 1, 2].includes(speed) || !Number.isInteger(move) || Math.abs(move) > 5) return reply({ error: "That is not possible." }, 400);
      return (await again(b.id, b.speed === undefined && b.move === undefined ? undefined : { speed, move })) ? reply({ ok: true }) : reply({ error: "This song is not in the list any more." }, 404);
    }
    if (b.do === "choose") return (await choose(b.id, Number(b.version))) ? reply({ ok: true }) : reply({ error: "This version is not there any more." }, 404);
    if (b.do === "rename") {
      const e = (await look()).all.find((e) => e.id === b.id), name = e && cleanName(String(b.name ?? "").slice(0, 200), e.want);
      if (name === "") return reply({ error: "Please write the name with letters or numbers." }, 400);
      return name && (await rename(b.id, name)) ? reply({ ok: true }) : reply({ error: "This song is not in the list any more." }, 404);
    }
    if (b.do === "report") {
      const e = (await look()).all.find((e) => e.id === b.id), said = e && (heard(b, e.want) ?? (e.made ? null : { wrong: [], words: "" })), urgent = b.urgent === true;
      if (!e) return reply({ error: "This song is not in the list any more." }, 404);
      if (!said) return reply({ error: "First say what is wrong." }, 400);
      const { start, end, video, skip, made, want } = e, name = made?.name ?? e.name;
      const kept = await keepReport({ id: e.id, at: Date.now(), us: true, ...(urgent && { urgent }), want, ...said, said: made ? undefined : e.error, order: { start, end: made?.end ?? end, name, video, skip }, result: made && { name, bpm: made.bpm, speed: made.speed, move: made.move } }, song(e.id, number(made ?? {})));
      if (!kept) return reply({ error: "There are very many reports already. Let us repair those first." }, 503);
      return await reported(e.id, urgent), reply({ open: kept.open });
    }
    if (b.do === "open") {
      const e = (await look()).all.find((e) => e.id === b.id), v = e && (b.version === undefined ? e.made : versions(e).find((v) => number(v) === b.version));
      return v ? reply({ file: await linkToFetch(b.id, number(v)) }) : reply({ error: e?.made ? "This version is not there any more." : "This song is not finished yet." }, 409);
    }
    return reply({ error: "Please use the page itself." }, 400);
  } catch (e) {
    return LATER(e);
  }
}
