// "The beat is wrong": the visitor sends us the part of the song they chose, the beat it gave and what is wrong with it.
// Nothing of this leaves the device before they press the button.
import { inPocket } from "./device.ts";
import { Told, send, toStore, type Job, type Made, type Order, type Result, type Want } from "./talk.ts";

/** what can be wrong. The short words are saved, the long ones are for the page */
export const WRONG: Record<Want, Record<string, string>> = {
  pads: { speed: "Too fast or too slow", one: "It starts in the wrong place", mixed: "Beats and fillers are mixed up", loop: "A loop stumbles", dirty: "Other instruments are in it" },
  track: { voice: "The voice is still in it", missing: "Music is missing", noise: "It sounds bad" },
};
/** so many songs are collected, then they are repaired together. A very urgent one does not wait for the others */
export const TOGETHER = 5;
/** after so many days a report is deleted by itself */
export const DAYS = 60;
/** the biggest sound that we take: 15 minutes of a good MP3 are 36 MB */
export const MOST = 60 << 20;

const ENDS: Record<string, string> = { "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "application/ogg": "ogg", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/flac": "flac", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
/** the end of the file name for a kind of sound */
export const ending = (type: string) => ENDS[type.split(";")[0]] ?? "mkv";

/** what we keep about a report. said = the message on the page when nothing was made. urgent = only the owner and friends can say that.
    us = it comes from the private page. Then the song itself is not in the store: the owner's Mac has it, or gets it from YouTube again */
export type Note = { id: string; at: number; want: Want; wrong: string[]; words: string; order: Order & { video?: string }; said?: string; result?: Partial<Result>; urgent?: true; us?: true };
/** The folder of a report on the owner's computer, for example 2027-01-02-abc123. A song that is reported once more gets a second one, or its
    new words would never arrive. there = when the report in that folder was written. null = no such folder */
export function folderOf({ id, at }: Pick<Note, "id" | "at">, there: (folder: string) => number | null) {
  const first = `${new Date(at).toISOString().slice(0, 10)}-${id.slice(-6)}`;
  for (let n = 1; ; n++) {
    const folder = n > 1 ? `${first}-${n}` : first, old = there(folder);
    if (old === null || old === at) return folder;
  }
}
/** what somebody chose and wrote in the box */
export type Said = { wrong: string[]; words: string; urgent?: boolean };
/** what the page says after that. noSong = only the song itself is missing, open = so many reports wait for a repair now */
export type Arrived = { noSong?: boolean; open?: number };

/** what was chosen and written, checked. null = nothing at all */
export function heard(b: Record<string, unknown>, want: Want): Omit<Said, "urgent"> | null {
  const given = Array.isArray(b.wrong) ? b.wrong : [], wrong = Object.keys(WRONG[want]).filter((w) => given.includes(w)), words = String(b.words ?? "").trim().slice(0, 500);
  return wrong.length || words ? { wrong, words } : null;
}

/** the first page: the words go to the website, the song from this device straight into the store */
export async function report(want: Want, job: Job, { said, made }: { said?: string; made?: Made }, { wrong, words, urgent }: Said, share: (v: number) => void): Promise<Arrived> {
  const { start, end, name, skip } = job.order, result = made?.result;
  const r = await send<{ sound?: string; beat?: string; open?: number }>("/api/report", { id: job.id, key: job.key, want, wrong, words, urgent, said, order: { start, end, name, skip }, result });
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
  return { noSong: !files.some(([, f]) => f === sound), open: r.data.open };
}

/** the private page: the finished file is in the store already, and the Mac has the song itself. So only the words go out */
export async function reportOurs(id: string, { wrong, words, urgent }: Said): Promise<Arrived> {
  const r = await send<{ open?: number }>("/api/us", { do: "report", id, wrong, words, urgent });
  if (!r.ok) throw new Told(r.data.error ?? "Please try again in a moment.");
  return { open: r.data.open };
}

/** is it time to repair? In words for the owner */
export const due = (open: number, urgent: number) =>
  !open ? "No song is waiting for a repair." : urgent ? `${urgent === 1 ? "One song is" : `${urgent} songs are`} very urgent. Repair ${urgent === 1 ? "it" : "them"} now, without waiting for others.`
    : open < TOGETHER ? `${open} of ${TOGETHER} songs are waiting. At ${TOGETHER} they are repaired together.` : `${open} songs are waiting. It is time to repair them together.`;
