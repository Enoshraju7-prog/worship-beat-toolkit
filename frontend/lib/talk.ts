// The page talks to the machine of its song directly: send the sound, ask how far it is, fetch the file.
import type { Kind } from "./play.ts";

export type Job = { id: string; url: string; key: string; at: number; lives: number; link?: boolean };
export type PadInfo = { number: number; kind: Kind; bars: number; beats: number; seconds: number; from: number; level: number; word: "full" | "medium" | "soft"; rest: boolean };
export type Result = {
  name: string; bpm: number; pulses: number; pulse_bpm: number; bar: number; columns: number[][]; order: { at: number; until: number; beat: number; fill: number | null }[];
  pads: PadInfo[]; steady: number; start: number; end: number; speed: number; move: number; size: number;
};
export type Status = { state: "waiting" | "working" | "done" | "failed"; step: string; share: number; error: string | null; version: number; result: Result | null };

/** the server says this in words the visitor can read */
export class Told extends Error {}
export const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LOST = "The connection to the server was lost. Please try again.";
const auth = (key: string) => ({ Authorization: `Bearer ${key}` });

export async function status(job: Job, patience = 25_000, stop?: () => boolean): Promise<Status> {
  for (const until = Date.now() + patience; ; await nap(700)) {
    if (stop?.()) throw new Told("");
    try {
      const r = await fetch(`${job.url}/status`, { headers: auth(job.key), cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (r.ok) return (await r.json()) as Status;
    } catch {}
    if (Date.now() > until) throw new Told(LOST);
  }
}

/** files travel in parts, several at the same time: one connection across the world is slow. A lost part is sent again */
const PART = 1 << 20, TOGETHER = 6;
async function inParts(size: number, share: (v: number) => void, one: (from: number, to: number, have: (bytes: number) => void) => Promise<void>, stopped: () => boolean) {
  const parts = Array.from({ length: Math.ceil(size / PART) }, (_, i) => [i * PART, Math.min((i + 1) * PART, size)]), have = new Map<number, number>();
  const worker = async () => {
    for (let p = parts.shift(); p; p = parts.shift()) {
      const [from, to] = p, say = (n: number) => (have.set(from, n), share([...have.values()].reduce((a, b) => a + b, 0) / size));
      for (let turn = 0; ; turn++) {
        try {
          await one(from, to, say);
          say(to - from);
          break;
        } catch (e) {
          if (stopped() || e instanceof Told || turn === 5) throw e;
          say(0);
          await nap(700 * 2 ** turn);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(TOGETHER, parts.length) }, worker));
}

export async function upload(job: Job, file: Blob, share: (v: number) => void, hold: (cancel: () => void) => void) {
  const open = new Set<XMLHttpRequest>();
  let halt = false;
  const stop = () => { halt = true; for (const x of open) x.abort(); };
  hold(stop);
  const send = (from: number, to: number, have: (bytes: number) => void) => new Promise<void>((done, no) => {
    if (halt) return no(new Told(""));
    const x = new XMLHttpRequest();
    open.add(x);
    x.open("POST", `${job.url}/audio`);
    x.timeout = 120_000;
    for (const [k, v] of Object.entries({ ...auth(job.key), "X-Part": `${from}-${to}/${file.size}` })) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => have(e.loaded);
    x.onloadend = () => {
      open.delete(x);
      if (x.status === 200) return done();
      let error = "";
      try { error = JSON.parse(x.responseText).error; } catch {}
      no(error && x.status !== 400 ? new Told(error) : new Error("lost")); // 400: only this part broke off
    };
    x.send(file.slice(from, to));
  });
  try {
    await inParts(file.size, share, send, () => halt);
  } catch (e) {
    const why = halt ? new Told("") : e instanceof Told ? e : new Told("The upload stopped. Check your internet connection and try again.");
    stop();
    throw why;
  }
}

export async function pack(job: Job, key: string, size: number, share: (v: number) => void) {
  const all = new Uint8Array(size);
  const take = async (from: number, to: number, have: (bytes: number) => void) => {
    const r = await fetch(`${job.url}/pack`, { headers: { ...auth(key), "X-Part": `${from}-${to}` }, cache: "no-store", signal: AbortSignal.timeout(120_000) });
    if (!r.ok || !r.body) throw new Error(String(r.status));
    let at = from;
    for (const body = r.body.getReader(); ; ) {
      const { done, value } = await body.read();
      if (done) break;
      if (at + value.length > to) throw new Error("too long");
      all.set(value, at);
      have((at += value.length) - from);
    }
    if (at !== to) throw new Error("too short");
  };
  try {
    await inParts(size, share, take, () => false);
    return all;
  } catch {
    throw new Told(LOST);
  }
}

export async function fix(job: Job, speed: number, move: number) {
  const r = await fetch(`${job.url}/fix`, { method: "POST", headers: auth(job.key), body: JSON.stringify({ speed, move }) }).catch(() => null);
  if (!r?.ok) throw new Told("The server for this song has stopped. Make the song again to change it.");
}
