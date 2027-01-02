// The page brings a song to its end: it starts a server, sends the sound, asks how far it is and fetches the files.
// A phone puts this page to sleep as soon as another app is open, and cuts every connection. So a broken connection never
// ends a song. Only a clear answer does. The song itself goes on without the page.
import { Coming, follow, nap } from "./coming.ts";
import type { Kind } from "./play.ts";

/** pads = the drums for Remixlive, track = the music without the voice. One order makes one of them */
export type Want = "pads" | "track";
/** a number for each of the two. They are counted and sold separately */
export type Songs = Record<Want, number>;
export const both = (n: Songs) => n.pads + n.track;
/** "8 with beats and 4 without the voice" */
export const each = (n: Songs) => [n.pads && `${n.pads} with beats`, n.track && `${n.track} without the voice`].filter(Boolean).join(" and ");
export const songs = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;
/** skip = the sent sound is only a piece of the song. It begins at this second */
export type Order = { start: number; end: number; name: string; want?: Want; link?: string; skip?: number };
/** stays on this device, so the page can go on after it slept or was loaded again. `song` finds the sound that was sent, `id` its server */
export type Job = { ask: string; song?: string; order: Order; at: number; lives: number; id?: string; url?: string; key?: string; sent?: boolean; here?: boolean };
export type PadInfo = { number: number; kind: Kind; bars: number; beats: number; seconds: number; from: number; level: number; word: "full" | "medium" | "soft"; rest: boolean; takes?: number };
/** size = the bytes of the finished file */
type Song = { name: string; start: number; end: number; size: number };
type Drums = {
  bpm: number; pulses: number; pulse_bpm: number; bar: number; columns: number[][]; order: { at: number; until: number; beat: number; fill: number | null }[];
  pads: PadInfo[]; steady: number; speed: number; move: number;
  /** the drums change so much that no beat is really even. These are the best bars there are */
  rough?: boolean;
  /** the part holds songs with different speeds. The pads come only from this one, and the others are here (seconds) */
  only?: [number, number];
  others?: [number, number][];
};
export type WithPads = Song & Drums;
export type Result = Song & Partial<Drums>;
export const hasPads = (r: Result): r is WithPads => !!r.pads;
export type Status = { state: "waiting" | "working" | "done" | "failed"; step: string; share: number; error: string | null; version: number; result: Result | null; have?: Record<string, number> };
/** bytes = the finished file: an .rmxl with the pads, or an .mp3. coming = it is still filling up, from the front to the end.
    name = somebody has given the song another name (name.ts). In `result` and in the bytes it still has the first one */
export type Made = { result: Result; bytes: Uint8Array; job?: Job; coming?: Coming; name?: string };
export type Now = { step: string; share: number; sent: boolean; lost: boolean };

/** a clear answer in words the visitor can read. It ends the song. `wrong` = the engine could not do it, so the song can be reported */
export class Told extends Error {}
const told = (d: { error?: string; plan?: boolean; signin?: boolean }) => Object.assign(new Told(d.error), { plan: d.plan, signin: d.signin });

export { nap };
export const newAsk = () => crypto.randomUUID().replaceAll("-", "");
/** the server of a song lives for a quarter of an hour or longer. A little earlier we stop counting on it */
export const alive = (job?: Job) => !!job?.id && Date.now() - job.at < job.lives - 30_000;
const auth = (key?: string) => ({ Authorization: `Bearer ${key}` });

/** ask our website. status 0 = no answer */
export async function send<T = Record<string, unknown>>(path: string, body: object): Promise<{ ok: boolean; status: number; data: T & { error?: string; plan?: boolean; signin?: boolean } }> {
  try {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(65_000) });
    return { ok: r.ok, status: r.status, data: await r.json() };
  } catch {
    return { ok: false, status: 0, data: { error: "There is no connection to the internet right now." } as T & { error: string } };
  }
}

// --------------------------------------------------------------
// One small question or errand each. null or false = the connection broke
// --------------------------------------------------------------

/** the same `ask` always gets the same server, also when the first answer got lost on the way */
async function begin(job: Job) {
  const r = await send<{ id: string; url: string; key: string; lives: number }>("/api/start", { ask: job.ask, ...job.order });
  if (r.ok) return !!Object.assign(job, r.data, { at: Date.now() });
  if (r.status === 410) job.ask = newAsk(); // that server has ended meanwhile
  else if (r.status) throw told(r.data);
  return false;
}

export async function status(job: Job): Promise<Status | null> {
  try {
    const r = await fetch(`${job.url}/status`, { headers: auth(job.key), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return r.ok ? ((await r.json()) as Status) : null;
  } catch {
    return null;
  }
}

/** the website looks after the song: it counts a finished one and says where the file is */
type Place = { pack?: string; file?: string };
async function open(job: Job): Promise<Place | "working" | "gone" | null> {
  const r = await send<Place>("/api/open", { id: job.id, key: job.key });
  if (r.ok) return r.data;
  if (r.status === 409) return "working";
  if (r.status === 410) return "gone";
  if (r.status && r.status < 500) throw Object.assign(told(r.data), { wrong: r.status === 422 });
  return null;
}

/** Files travel in small parts. Two lanes at first, and every quick part opens one more: across the world several are faster, but on
    weak mobile data they would only take the line away from each other. A part that got lost is sent again. `quiet` is how long nothing
    may move until we think so. It doubles every time, because a slow line often looks as if it stood still */
const LANES = 6, QUIET = 30_000; // after 30 quiet seconds a part is sent again
/** quick = when a part took less time than this, one more travels at the same time */
type Pace = { pause: number; quick: number };
/** front = so many bytes are here from the beginning without a gap */
async function inParts(size: number, pace: Pace, here: (from: number, to: number) => boolean, share: (v: number, front: number) => void, one: (from: number, to: number, have: (bytes: number) => void, quiet: number) => Promise<boolean>) {
  const have = new Map<number, number>(), todo: [number, number][] = [], part = size > 32 << 20 ? 1 << 20 : 1 << 18;
  for (let from = 0; from < size; from += part) {
    const to = Math.min(from + part, size);
    if (here(from, to)) have.set(from, to - from);
    else todo.push([from, to]);
  }
  const front = () => {
    let n = 0;
    while (n < size && have.get(n) === Math.min(part, size - n)) n += part;
    return Math.min(n + (have.get(n) ?? 0), size);
  };
  let good = true, lanes = 0;
  const lane = async (): Promise<void> => {
    const more: Promise<void>[] = [];
    lanes++;
    for (let p = todo.shift(); p && good; p = todo.shift()) {
      const [from, to] = p, began = Date.now(), say = (n: number) => (have.set(from, n), share([...have.values()].reduce((a, b) => a + b, 0) / size, front()));
      for (let turn = 0; !(await one(from, to, say, QUIET * 2 ** turn)); turn++) {
        say(0);
        if (turn === 3 || !good) return void (good = false);
        await nap(pace.pause * 2 ** turn);
      }
      say(to - from);
      if (lanes < LANES && Date.now() - began < pace.quick) more.push(lane());
    }
    await Promise.all(more);
  };
  await Promise.all([lane(), lane()]);
  return good;
}

function upload(job: Job, file: Blob, have: Record<string, number>, pace: Pace, share: (v: number) => void, signal?: AbortSignal) {
  return inParts(file.size, pace, (from, to) => have[from] === to - from, share, (from, to, moved, quiet) => new Promise((done, no) => {
    if (signal?.aborted) return no(new Told(""));
    const x = new XMLHttpRequest(), stop = () => x.abort();
    let still = setTimeout(stop, quiet); // nothing moves any more: give this part up and send it again
    x.open("POST", `${job.url}/audio`);
    for (const [k, v] of Object.entries({ ...auth(job.key), "X-Part": `${from}-${to}/${file.size}` })) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => (clearTimeout(still), (still = setTimeout(stop, quiet)), moved(e.loaded));
    x.onloadend = () => {
      clearTimeout(still);
      signal?.removeEventListener("abort", stop);
      if (x.status === 413) return no(new Told("This file is too big. The limit is 900 MB."));
      done(x.status === 200);
    };
    signal?.addEventListener("abort", stop);
    x.send(file.slice(from, to));
  }));
}

/** The finished file, from the server that made it. What is here already is not asked for again. false = the line broke too often */
function fromServer(job: Job, key: string, c: Coming, pace: Pace) {
  return inParts(c.bytes.length, pace, (_, to) => to <= c.have, (_, front) => c.reach(front), async (from, to, moved, quiet) => {
    try {
      const r = await fetch(`${job.url}/pack`, { headers: { ...auth(key), "X-Part": `${from}-${to}` }, cache: "no-store", signal: AbortSignal.timeout(4 * quiet) });
      let at = from;
      for (const body = r.ok && r.body ? r.body.getReader() : null; body; ) {
        const { done, value } = await body.read();
        if (done || at + value.length > to) break;
        c.bytes.set(value, at);
        moved((at += value.length) - from);
      }
      return at === to;
    } catch {
      return false;
    }
  });
}

/** the copy in the store: one line about the song, then the file. null = it was stopped, or the line broke too often */
export async function fromStore(link: string, share?: (v: number) => void, stop?: AbortSignal, pause?: number) {
  const c = new Coming(), off = share && c.watch(() => share(c.share)), good = await follow(c, async () => link, { stop, pause, tries: 3 });
  off?.();
  return good ? { song: c.song!, bytes: c.bytes } : null;
}

/** put one file into the store, with a link that can do only this. A broken line is tried again. false = it did not get through */
export async function toStore(link: string, file: Blob, moved: (bytes: number) => void, signal?: AbortSignal) {
  for (let turn = 0; turn < 4 && !signal?.aborted; turn++) {
    if (turn) await nap(1000 * 2 ** (turn - 1));
    const good = await new Promise<boolean>((done) => {
      const x = new XMLHttpRequest(), stop = () => x.abort(), later = () => setTimeout(stop, QUIET * 2 ** turn);
      let still = later(); // nothing moves any more: give up and start again
      x.open("PUT", link);
      x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      x.upload.onprogress = (e) => (clearTimeout(still), (still = later()), moved(e.loaded));
      x.onloadend = () => (clearTimeout(still), signal?.removeEventListener("abort", stop), done(x.status === 200));
      signal?.addEventListener("abort", stop);
      x.send(file);
    });
    if (good) return true;
  }
  return false;
}

export async function fix(job: Job, speed: number, move: number) {
  const r = await fetch(`${job.url}/fix`, { method: "POST", headers: auth(job.key), body: JSON.stringify({ speed, move }) }).catch(() => null);
  return !!r?.ok;
}

// --------------------------------------------------------------
// The whole way. Every turn looks where the song is and does the next thing, so it can go on from anywhere
// --------------------------------------------------------------
type Way = {
  file?: Blob | null; say?: (now: Now) => void; note?: (job: Job) => void; signal?: AbortSignal;
  /** the song is finished and we know what is in it. The file itself is still on its way (`made.coming`) */
  early?: (made: Made) => void;
  /** after a correction: wait for a newer version than this one */
  after?: number; pause?: number; quick?: number;
};

export async function carry(job: Job, { file, say, note, signal, early, after = 0, pause = 700, quick = 12_000 }: Way = {}): Promise<Made> {
  const byLink = !!job.order.link; // then the server gets the song itself. Only at home
  const first = job.order.want === "track" ? "voice" : "listen";
  let now: Now = { step: job.sent ? first : job.id ? "send" : "start", share: 0, sent: !!job.sent, lost: false };
  const tell = (news: Partial<Now>) => say?.((now = { ...now, lost: false, sent: !!job.sent, ...news }));
  tell({});

  // The file on its way, from the server that made it or from the store. When the line breaks, it stays the same one:
  // nothing comes twice, and a pad that somebody plays goes on playing
  let live: Coming | null = null, kept: Coming | null = null;
  const shown = new Set<Coming>();
  const take = async (at: Place, s: Status | null): Promise<Made | null> => {
    if (!at.file && !(at.pack && s?.result)) return null;
    const c = at.file ? (kept ??= new Coming()) : live?.song?.version === s!.version ? live : (live = new Coming(s));
    const newer = () => !!c.song?.result && c.song.version > after, made = (): Made => ({ result: c.song!.result!, bytes: c.bytes, job, coming: c });
    const look = () => {
      if (newer() && !shown.has(c)) shown.add(c), early?.(made());
      tell({ step: "file", share: c.share });
    }, off = c.watch(look);
    look();
    const good = await (at.file ? follow(c, async () => at.file!, { stop: signal, pause, tries: 3 }) : fromServer(job, at.pack!, c, { pause, quick }));
    off();
    if (good && !newer()) throw new Told("The server for this song has stopped. Make the song again to change it.");
    return good ? made() : null;
  };

  // lost = questions without an answer, up = the server has answered us, seen = when it last did
  let lost = 0, up = false, seen = 0, servers = 1, shut = 0, stuck = 0, arrived = 0;
  for (; ; await nap(pause * Math.min(1 + lost / 5, 8))) {
    if (signal?.aborted) throw new Told("");
    if (!job.id) {
      tell({ step: "start", share: 0, lost: lost > 1 });
      lost = (await begin(job)) ? 0 : lost + 1;
      note?.(job);
      continue;
    }

    const s = await status(job);
    if (s) {
      (lost = 0), (up = true), (seen = Date.now());
      if (s.state === "failed") throw Object.assign(new Told(s.error ?? ""), { wrong: true });
      if (s.state === "waiting" && !byLink) {
        if (!file) throw new Told("Your song did not arrive completely. Please choose it again.");
        const have = Object.keys(s.have ?? {}).length;
        stuck = have > arrived ? 0 : stuck + 1;
        if (stuck > 6) throw new Told("Your song cannot be sent over this internet connection. Please try another one, for example mobile data instead of Wi-Fi.");
        arrived = have;
        tell({ step: "send" });
        await upload(job, file, s.have ?? {}, { pause, quick }, (share) => ((seen = Date.now()), tell({ step: "send", share })), signal);
        continue; // the next turn sees whether something is still missing
      }
      if (!job.sent) (job.sent = true), note?.(job);
      if (s.state === "done" && s.version > after) {
        const at = await open(job), made = at && typeof at === "object" && (await take(at, s));
        if (made) return made;
      } else if (s.step === "fetch" || !s.step) tell(byLink ? { step: "send", share: s.share } : { step: first, share: 0 });
      else tell({ step: s.step, share: s.share });
      continue;
    }

    // no answer. For a moment that is normal: the server is starting, or the phone comes back from another app
    lost++;
    const early = lost === 3 && (up || job.sent);
    if (!early && lost % 8 && alive(job)) continue;
    const at = await open(job); // the website knows what happened to the server
    tell({ lost: !at }); // the website does not answer either, so it is the internet
    if (at === "working" && !up && ++shut > 5) throw new Told("This internet connection does not let you reach our song server. Please try another one, for example mobile data instead of Wi-Fi.");
    if (at === "gone") {
      if (seen > job.at + job.lives - 60_000) throw new Told("This took too long, so the server has stopped. A smaller file, for example an MP3, is sent faster.");
      if ((!file && !byLink) || ++servers > 3) throw new Told("The server for this song has stopped before it was finished. Please make the song again.");
      Object.assign(job, { ask: newAsk(), id: undefined, sent: false }); // we were away for too long. The song itself is still here, so start again
      note?.(job);
      (lost = 0), (up = false), (stuck = arrived = 0);
    } else if (at && typeof at === "object" && at.file) {
      const made = await take(at, null);
      if (made) return made;
    }
  }
}
