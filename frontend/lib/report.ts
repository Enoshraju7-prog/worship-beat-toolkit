// "The beat is wrong": the visitor sends us the part of the song they chose, the beat it gave and what is wrong with it.
// Nothing of this leaves the device before they press the button.
import { inPocket } from "./device.ts";
import { Told, send, toStore, type Job, type Made, type Order, type Result, type Want } from "./talk.ts";

/** what can be wrong. The short words are saved, the long ones are for the page */
export const WRONG: Record<Want, Record<string, string>> = {
  pads: { speed: "Too fast or too slow", one: "It starts in the wrong place", mixed: "Beats and fillers are mixed up", loop: "A loop stumbles", dirty: "Other instruments are in it" },
  track: { voice: "The voice is still in it", missing: "Music is missing", noise: "It sounds bad" },
};
/** after so many days a report is deleted by itself */
export const DAYS = 60;
/** the biggest sound that we take: 15 minutes of a good MP3 are 36 MB */
export const MOST = 60 << 20;

const ENDS: Record<string, string> = { "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "application/ogg": "ogg", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/flac": "flac", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
/** the end of the file name for a kind of sound */
export const ending = (type: string) => ENDS[type.split(";")[0]] ?? "mkv";

/** what we keep about a report. said = the message on the page when nothing was made */
export type Note = { id: string; at: number; want: Want; wrong: string[]; words: string; order: Order; said?: string; result?: Result };
export type Said = { wrong: string[]; words: string; said?: string; made?: Made };

/** true = the song itself has arrived too */
export async function report(want: Want, job: Job, { wrong, words, said, made }: Said, share: (v: number) => void) {
  const { start, end, name, skip } = job.order, result = made?.result;
  const r = await send<{ sound?: string; beat?: string }>("/api/report", { id: job.id, key: job.key, want, wrong, words, said, order: { start, end, name, skip }, result });
  if (!r.ok) throw new Told(r.data.error ?? "Please try again in a moment.");
  const sound = r.data.sound ? await inPocket(want, job) : null, files: [string, Blob][] = [];
  if (sound && sound.size <= MOST) files.push([r.data.sound!, sound]);
  if (r.data.beat && made) files.push([r.data.beat, new Blob([`${JSON.stringify({ state: "done", version: 1, error: null, result })}\n`, made.bytes as BlobPart])]);
  const all = files.reduce((n, [, f]) => n + f.size, 0);
  let before = 0;
  for (const [link, file] of files) {
    if (!(await toStore(link, file, (n) => share((before + n) / all)))) throw new Told("Your words have arrived, but the song did not. Please try again with a better connection.");
    before += file.size;
  }
  return files.some(([, f]) => f === sound);
}
