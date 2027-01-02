// The songs of the private page. The owner's own computer makes them: YouTube does not give songs to rented servers, and it costs no
// server time. Nobody can reach that computer from outside. A small program on it, the helper (backend/app/helper.py), asks here every
// few seconds for work. A file waits in the private store until the helper has fetched it.
// It starts by itself with the computer (scripts/helper.sh).
// The list is one note in the private store. Whoever only looks gets the copy in the fast memory (memory.ts).
import { recall, remember } from "./memory.ts";
import { signed } from "./signs.ts";
import { change, forgetSong, load } from "./store.ts";
import type { Want } from "./talk.ts";
import { WAITS } from "./time.ts";

const NOTE = "us/songs.json", COPY = 1800, DAY = 86_400_000;
/** a song and its file stay for this many days */
export const DAYS = 14;
const MOST = 60, WAITING = 20;
/** all files that wait for the Mac together. Vercel locks the whole store for 30 days when it gets too full, and the first page with it */
const ROOM = 320 << 20;

export type Entry = {
  id: string; at: number; start: number; end: number; name: string; want: Want; state: "waiting" | "working" | "ready" | "failed";
  /** it comes from YouTube, or it is a file with so many bytes. skip = the file is only a piece of the song. It begins at this second */
  video?: string; file?: number; skip?: number;
  /** the end was left empty: until the song is over */
  open?: true;
  /** what the listener corrected: another speed, or beat 1 somewhere else */
  speed: number; move: number;
  /** the finished file in the store, which correction it has, and where the song really ended */
  made?: { at: number; name: string; bpm?: number; end?: number; speed: number; move: number };
  error?: string;
  /** somebody has reported it. fixed = the tool was changed since then, so it is worth making it again */
  report?: { at: number; urgent?: true; fixed?: number };
  /** its own picture. No other song in the list has it (signs.ts) */
  sign?: string;
};
/** how far the Mac is with a song. title = the name of the video */
export type Now = { step: string; share: number; title: string };
type Note = { turn: number; all: Entry[] };

const young = (all: Entry[]) => all.filter((e) => Date.now() - Math.max(e.at, e.made?.at ?? 0) < DAYS * DAY).slice(0, MOST);

/** cold = the copy was gone, so the store was asked. Whoever asks all the time must then slow down, or the store is used up */
export async function look(): Promise<{ all: Entry[]; cold: boolean }> {
  const copy = await recall<Note>("us");
  if (copy) return { all: signed(young(copy.all)), cold: false };
  const note = (await load<Note>(NOTE)).note ?? { turn: 0, all: [] };
  await remember("us", note, COPY);
  return { all: signed(young(note.all)), cold: true };
}

/** `how` changes the list in place. false = nothing to change */
async function edit(how: (all: Entry[]) => boolean | void) {
  let now: Note = { turn: 0, all: [] };
  await change<Note>(NOTE, (note) => {
    const all = signed(young(note?.all ?? [])); // before the change: a song that leaves does not change the pictures of the others
    if (how(all) === false) return void (now = note ?? now);
    return (now = { turn: (note?.turn ?? 0) + 1, all: signed(young(all)) });
  });
  const copy = await recall<Note>("us"); // two changes at the same moment: the newer one stays
  if (!copy || copy.turn <= now.turn) await remember("us", now, COPY);
}

// --------------------------------------------------------------
// What the page does
// --------------------------------------------------------------
type Order = Pick<Entry, "id" | "video" | "file" | "skip" | "start" | "end" | "open" | "name" | "want">;

/** is there room for one more file? Else a sentence for the page */
export async function room(size: number) {
  if (!(size > 0) || size > WAITS << 20) return `This is more than ${WAITS} MB of sound. Use an MP3 or M4A of the song instead.`;
  const waits = (await look()).all.reduce((n, e) => n + (e.state === "waiting" ? (e.file ?? 0) : 0), 0);
  return waits + size > ROOM ? "Many files are waiting for the Mac already. Let it make those first." : null;
}

/** false = too many songs are waiting already */
export async function add(order: Order) {
  let room = true;
  await edit((all) => {
    if (all.some((e) => e.id === order.id)) return false; // the page asked twice, because the first answer got lost
    if (!(room = all.filter((e) => e.state === "waiting").length < WAITING)) return false;
    all.unshift({ ...order, at: Date.now(), state: "waiting", speed: 1, move: 0 });
  });
  return room;
}

/** once more: after a failure, or with a correction */
export async function again(id: string, speed: number, move: number) {
  let found = false;
  await edit((all) => {
    const e = all.find((e) => e.id === id);
    found = !!e;
    if (!e || e.state === "waiting" || e.state === "working") return false;
    Object.assign(e, { state: "waiting", speed, move, error: undefined, ...(e.report?.fixed && { report: undefined }) });
  });
  return found;
}

/** the list shows that a song is reported, so nobody reports it twice */
export const reported = (id: string, urgent: boolean) => edit((all) => {
  const e = all.find((e) => e.id === id);
  return e ? void (e.report = { at: Date.now(), ...(urgent && { urgent: true as const }) }) : false;
});
/** the reported songs come out right now */
export const fixed = (ids: string[]) => edit((all) => {
  const ours = all.filter((e) => e.report && ids.includes(e.id));
  for (const e of ours) e.report!.fixed = Date.now();
  return ours.length > 0;
});

export async function drop(id: string) {
  await edit((all) => {
    const at = all.findIndex((e) => e.id === id);
    return at < 0 ? false : void all.splice(at, 1);
  });
  await forgetSong(id).catch(() => {}); // else the store deletes it by itself, after two weeks
}

export const progress = (id: string) => recall<Now>(`us/${id}`);
/** when the helper was here for the last time */
export const helperSeen = () => recall<number>("helper");

// --------------------------------------------------------------
// What the helper does
// --------------------------------------------------------------
export async function helperIsHere() {
  const last = await helperSeen();
  if (!last || Date.now() - last > 45_000) await remember("helper", Date.now(), 30 * 86400);
}

/** the song that has waited longest. The helper asks only when it has nothing to do. So a song that counts as "working" then is made by
    nobody: the helper was started again, or an answer got lost on the way. It must not hang in the list for ever.
    calm = nobody has used the page for an hour, so the helper may ask less often. A free month of the fast memory is not endless */
export async function next(): Promise<{ song: Entry | null; cold: boolean; calm: boolean }> {
  const { all, cold } = await look(), open = (e: Entry) => e.state === "waiting" || e.state === "working";
  const calm = !all.some((e) => Date.now() - Math.max(e.at, e.made?.at ?? 0) < 3_600_000);
  if (!all.some(open)) return { song: null, cold, calm };
  let song: Entry | null = null;
  await edit((all) => {
    for (const e of all) if (open(e)) (e.state = "waiting"), (song = e); // new songs are at the top, so the last one is the oldest
    if (!song) return false;
    song.state = "working";
  });
  if (song) await remember(`us/${(song as Entry).id}`, { step: "start", share: 0, title: "" } satisfies Now, 600);
  return { song, cold, calm };
}

/** ours: false = nobody wants this song any more. The copy in the fast memory can be a moment old, so the store has the last word before a "no" */
export async function working(id: string, now?: Now) {
  const { all, cold } = await look(), here = (all: Entry[]) => all.some((e) => e.id === id && e.state === "working");
  const ours = here(all) || (!cold && here((await load<Note>(NOTE)).note?.all ?? []));
  if (ours && now) await remember(`us/${id}`, now, 600);
  return { ours, cold };
}

/** the file is in the store, or it did not work. A correction that failed leaves the song as it was */
export const over = (id: string, how: { name: string; bpm?: number; end?: number } | { error: string }) =>
  edit((all) => {
    const e = all.find((e) => e.id === id);
    if (!e || e.state !== "working") return false;
    if (!("error" in how)) Object.assign(e, { state: "ready", error: undefined, made: { at: Date.now(), ...how, speed: e.speed, move: e.move } });
    else Object.assign(e, { state: e.made ? "ready" : "failed", error: how.error, ...(e.made && { speed: e.made.speed, move: e.made.move }) });
  });
