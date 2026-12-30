// What stays on this device: a note about the song that is being made, the finished song, and the sound that was sent for it.
// A phone may throw the page away at any time. Every tab keeps its own three things.
import { hasPads, type Job, type Made, type Result, type Want } from "./talk.ts";

const DAY = 86_400_000;
const NAMES = {
  pads: { job: "job", facts: "/last-song.json", file: "/last-song.rmxl", send: "/to-send" },
  track: { job: "job-track", facts: "/last-track.json", file: "/last-track.mp3", send: "/to-send-track" },
};
const box = () => caches.open("last-song");

/** a reload goes on with this song */
export const note = (want: Want, job: Job) => { try { localStorage[NAMES[want].job] = JSON.stringify(job); } catch {} };
const read = (want: Want) => JSON.parse(localStorage[NAMES[want].job] ?? "null") as Job | null;
export function noted(want: Want): Job | null {
  try {
    const job = read(want);
    return job?.ask && Date.now() - job.at < (job.sent ? DAY : Math.max(job.lives, 12 * 60_000)) ? job : null;
  } catch {
    return null;
  }
}
export const forget = (want: Want, job?: Job) => { try { if (!job || read(want)?.ask === job.ask) localStorage.removeItem(NAMES[want].job); } catch {} };

/** the last finished song, and which order it was. true = it is safe here */
export async function store(want: Want, { result, bytes, job }: Made) {
  try {
    const c = await box();
    await Promise.all([c.put(NAMES[want].facts, Response.json({ ...result, job: job && { ...job, lives: 0 } })), c.put(NAMES[want].file, new Response(bytes as BlobPart))]);
    return true;
  } catch {
    return false;
  }
}
export async function stored(want: Want): Promise<Made | null> {
  try {
    const c = await box(), [a, b] = await Promise.all([c.match(NAMES[want].facts), c.match(NAMES[want].file)]);
    if (!a || !b) return null;
    const { job, ...result } = (await a.json()) as Result & { job?: Job };
    return hasPads(result) === (want === "pads") ? { result, bytes: new Uint8Array(await b.arrayBuffer()), job } : null;
  } catch {
    return null;
  }
}

/** the sound of the new song. It is needed again when its server stops too early. null = put it away */
export async function pocket(want: Want, job: Job, file: Blob | null) {
  try {
    const c = await box();
    if (file && file.size < 100 << 20) await c.put(NAMES[want].send, new Response(file, { headers: { "X-Song": job.song! } }));
    else await c.delete(NAMES[want].send);
  } catch {}
}
/** null = it is not here, or it belongs to another song */
export async function inPocket(want: Want, job?: Job) {
  try {
    const r = await (await box()).match(NAMES[want].send);
    return r && job?.song && r.headers.get("X-Song") === job.song ? await r.blob() : null;
  } catch {
    return null;
  }
}
