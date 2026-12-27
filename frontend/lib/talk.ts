// The page brings a song to its end: it starts a server, sends the sound, asks how far it is and fetches the files.
// A phone puts this page to sleep as soon as another app is open, and cuts every connection. So a broken connection never
// ends a song. Only a clear answer does. The song itself goes on without the page.
import type { Kind } from "./play.ts";

export type Want = "pads" | "track" | "both";
export type Order = { start: number; end: number; name: string; want?: Want; link?: string };
/** stays on this device, so the page can go on after it slept or was loaded again */
export type Job = { ask: string; order: Order; at: number; lives: number; id?: string; url?: string; key?: string; sent?: boolean; here?: boolean };
export type PadInfo = { number: number; kind: Kind; bars: number; beats: number; seconds: number; from: number; level: number; word: "full" | "medium" | "soft"; rest: boolean };
type Song = {
  name: string; start: number; end: number;
  /** of the .rmxl file. 0 = this song has no pads */
  size: number;
  /** the music without the voice, an MP3 */
  track?: { name: string; size: number; seconds: number } | null;
  /** only one of two things worked out. This says why */
  sorry?: string | null;
};
type Drums = {
  bpm: number; pulses: number; pulse_bpm: number; bar: number; columns: number[][]; order: { at: number; until: number; beat: number; fill: number | null }[];
  pads: PadInfo[]; steady: number; speed: number; move: number;
};
export type WithPads = Song & Drums;
export type Result = Song & Partial<Drums>;
export const hasPads = (r: Result): r is WithPads => !!r.pads;
export type Status = { state: "waiting" | "working" | "done" | "failed"; step: string; share: number; error: string | null; version: number; result: Result | null; have?: Record<string, number> };
/** bytes = the files, one after the other: first the .rmxl, then the .mp3 */
export type Made = { result: Result; bytes: Uint8Array; job?: Job };
export type Now = { step: string; share: number; sent: boolean; lost: boolean };

/** a clear answer in words the visitor can read. It ends the song */
export class Told extends Error {}
const told = (d: { error?: string; plan?: boolean; signin?: boolean }) => Object.assign(new Told(d.error), { plan: d.plan, signin: d.signin });

export const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const newAsk = () => crypto.randomUUID().replaceAll("-", "");
/** the server of a song lives 12 minutes. A little earlier we stop counting on it */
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
  if (r.status && r.status < 500) throw told(r.data);
  return null;
}

/** files travel in parts, several at the same time: one connection across the world is slow. A part that got lost is sent again */
const PART = 1 << 20, TOGETHER = 6;
async function inParts(size: number, pause: number, here: (from: number, to: number) => boolean, share: (v: number) => void, one: (from: number, to: number, have: (bytes: number) => void) => Promise<boolean>) {
  const have = new Map<number, number>(), todo: [number, number][] = [];
  for (let from = 0; from < size; from += PART) {
    const to = Math.min(from + PART, size);
    if (here(from, to)) have.set(from, to - from);
    else todo.push([from, to]);
  }
  let good = true;
  const worker = async () => {
    for (let p = todo.shift(); p && good; p = todo.shift()) {
      const [from, to] = p, say = (n: number) => (have.set(from, n), share([...have.values()].reduce((a, b) => a + b, 0) / size));
      for (let turn = 0; !(await one(from, to, say)); turn++) {
        say(0);
        if (turn === 3 || !good) return void (good = false);
        await nap(pause * 2 ** turn);
      }
      say(to - from);
    }
  };
  await Promise.all(Array.from({ length: TOGETHER }, worker));
  return good;
}

function upload(job: Job, file: Blob, have: Record<string, number>, pause: number, share: (v: number) => void, signal?: AbortSignal) {
  return inParts(file.size, pause, (from, to) => have[from] === to - from, share, (from, to, moved) => new Promise((done, no) => {
    if (signal?.aborted) return no(new Told(""));
    const x = new XMLHttpRequest(), stop = () => x.abort();
    let still = setTimeout(stop, 30_000); // nothing moves any more: give this part up and send it again
    x.open("POST", `${job.url}/audio`);
    for (const [k, v] of Object.entries({ ...auth(job.key), "X-Part": `${from}-${to}/${file.size}` })) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => (clearTimeout(still), (still = setTimeout(stop, 30_000)), moved(e.loaded));
    x.onloadend = () => {
      clearTimeout(still);
      signal?.removeEventListener("abort", stop);
      if (x.status === 413) return no(new Told("This file is too big. The limit is 300 MB."));
      done(x.status === 200);
    };
    signal?.addEventListener("abort", stop);
    x.send(file.slice(from, to));
  }));
}

/** the finished files, from the server that made them */
async function fromServer(job: Job, key: string, size: number, pause: number, share: (v: number) => void) {
  const all = new Uint8Array(size);
  const good = await inParts(size, pause, () => false, share, async (from, to, moved) => {
    try {
      const r = await fetch(`${job.url}/pack`, { headers: { ...auth(key), "X-Part": `${from}-${to}` }, cache: "no-store", signal: AbortSignal.timeout(120_000) });
      let at = from;
      for (const body = r.ok && r.body ? r.body.getReader() : null; body; ) {
        const { done, value } = await body.read();
        if (done || at + value.length > to) break;
        all.set(value, at);
        moved((at += value.length) - from);
      }
      return at === to;
    } catch {
      return false;
    }
  });
  return good ? all : null;
}

function joined(a: Uint8Array, b: Uint8Array) {
  const all = new Uint8Array(a.length + b.length);
  all.set(a), all.set(b, a.length);
  return all;
}

/** the copy in the store: one line about the song, then the files */
async function fromStore(link: string) {
  try {
    const all = new Uint8Array(await (await fetch(link, { signal: AbortSignal.timeout(120_000) })).arrayBuffer()), cut = all.indexOf(10);
    return { song: JSON.parse(new TextDecoder().decode(all.subarray(0, cut))) as Status, bytes: all.slice(cut + 1) };
  } catch {
    return null;
  }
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
  /** after a correction: wait for a newer version than this one */
  after?: number; pause?: number;
  /** a correction changes only the pads. So the MP3 that is here already does not travel again */
  track?: Uint8Array;
};

export async function carry(job: Job, { file, say, note, signal, after = 0, pause = 700, track }: Way = {}): Promise<Made> {
  const byLink = !!job.order.link; // then the server gets the song itself. Only at home
  const first = job.order.want === "track" ? "voice" : "listen";
  let now: Now = { step: job.sent ? first : job.id ? "send" : "start", share: 0, sent: !!job.sent, lost: false };
  const tell = (news: Partial<Now>) => say?.((now = { ...now, lost: false, sent: !!job.sent, ...news }));
  tell({});

  const take = async (at: Place, s: Status | null): Promise<Made | null> => {
    tell({ step: "file", share: 0 });
    if (at.file) {
      const copy = await fromStore(at.file);
      if (copy && !(copy.song.result && copy.song.version > after)) throw new Told("The server for this song has stopped. Make the song again to change it.");
      return copy && { result: copy.song.result!, bytes: copy.bytes, job };
    }
    if (!at.pack || !s?.result) return null;
    const { size } = s.result, more = s.result.track?.size ?? 0, here = more > 0 && track?.length === more;
    const bytes = await fromServer(job, at.pack, size + (here ? 0 : more), pause, (share) => tell({ step: "file", share }));
    return bytes && { result: s.result, bytes: here ? joined(bytes, track) : bytes, job };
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
      if (s.state === "failed") throw new Told(s.error ?? "");
      if (s.state === "waiting" && !byLink) {
        if (!file) throw new Told("Your song did not arrive completely. Please choose it again.");
        const have = Object.keys(s.have ?? {}).length;
        stuck = have > arrived ? 0 : stuck + 1;
        if (stuck > 6) throw new Told("Your song cannot be sent over this internet connection. Please try another one, for example mobile data instead of Wi-Fi.");
        arrived = have;
        tell({ step: "send" });
        await upload(job, file, s.have ?? {}, pause, (share) => ((seen = Date.now()), tell({ step: "send", share })), signal);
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
      if (seen > job.at + job.lives - 60_000) throw new Told("Your song needed more than 12 minutes, so its server has stopped. A smaller file, for example an MP3, is sent faster.");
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
