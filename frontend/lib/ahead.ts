// The finished songs of the private page come to this device before anybody taps, and they stay here (device.ts). So a song opens at once,
// and it can be sent at once: the share menu of a phone does not wait for a slow line.
import { Coming, follow } from "./coming.ts";
import { forgetOurs, keepOurs, ours, tidyOurs } from "./device.ts";
import { Told, send, type Made } from "./talk.ts";
import { number, versions } from "./versions.ts";

/** so many of the newest songs come by themselves. The others come when somebody opens them */
export const AHEAD = 3;
const LATER = 60_000, LOST = "The song did not arrive. Check your internet and try again.", GONE = "This song is not in the list any more.", OTHER = "This song was just changed. Open it again.";

type Kept = { n?: number; at: number };
type Song = { id: string; made?: Kept; others?: Kept[] };
/** a correction makes another file, and so does another version. So each has its own key */
const key = (s: Pick<Song, "id" | "made">) => `${s.id}/${s.made?.at}`;

const ways = new Map<string, Way>(), eyes = new Set<() => void>();
const call = () => { for (const eye of [...eyes]) eye(); };
/** call `eye` whenever a song has moved on. The answer ends it */
export const watch = (eye: () => void) => (eyes.add(eye), () => void eyes.delete(eye));

/** one song on its way to this device */
export class Way {
  readonly coming = new Coming();
  /** somebody has tapped it, so it goes first */
  wanted = false;
  /** why it did not arrive, in words for the page */
  bad = "";
  /** when it did not arrive */
  lost = 0;
  private halt: AbortController | null = null;
  private seen = "";
  readonly song: Song;
  constructor(song: Song) {
    this.song = song;
    this.coming.watch(() => this.look() !== this.seen && ((this.seen = this.look()), call()));
  }

  /** what a page shows of it. It changes a hundred times, not with every piece */
  look = () => `${this.coming.song ? "open" : ""} ${Math.floor(this.coming.share * 100)} ${this.coming.whole} ${this.bad}`;

  /** the finished file. whole = false: when we know what is in it, and the rest may follow */
  file(whole = true) {
    return new Promise<Made>((yes, no) => {
      const see = () => {
        const { coming, bad } = this, result = coming.song?.result;
        if (!(whole ? coming.whole : coming.song) && !bad) return;
        off();
        if (result && !bad) yes({ result, bytes: coming.bytes });
        else no(new Told(bad || LOST));
      }, off = watch(see);
      see();
    });
  }

  go() {
    if (this.halt || this.coming.whole) return;
    const halt = (this.halt = new AbortController());
    void this.bring(halt.signal).catch((e) => {
      if (halt.signal.aborted) return;
      if (!(e instanceof Told)) console.error(e);
      this.fail(e instanceof Told && e.message ? e.message : LOST);
    }).finally(() => {
      if (this.halt !== halt) return;
      this.halt = null;
      call(), pump();
    });
  }
  /** what is here stays here */
  rest() {
    this.halt?.abort();
    this.halt = null;
  }
  fail(why: string) {
    [this.bad, this.lost, this.wanted] = [why, Date.now(), false];
    call();
  }

  private async bring(stop: AbortSignal) {
    const { coming, song } = this, k = key(song), here = coming.at ? null : await ours(k);
    if (stop.aborted) return;
    try {
      if (here) coming.take(here);
    } catch {}
    if (!coming.whole) {
      if (here) coming.empty(); // it was damaged
      const link = async () => {
        const { ok, status, data } = await send<{ file: string }>("/api/us", { do: "open", id: song.id, version: number(song.made!) });
        if (!ok && status && status < 500) throw Object.assign(new Told(data.error), { final: true });
        return ok ? data.file : null;
      };
      const good = await follow(coming, link, { stop });
      if (stop.aborted) return;
      if (!good) return this.fail(LOST);
      if (!(await keepOurs(k, coming))) return; // this device keeps nothing, so it stays in the memory
    }
    if (ways.get(k) === this) ways.delete(k);
  }
}

/** One song at a time, the newest first. What somebody has tapped goes before that, and the others wait */
function pump() {
  const open = [...ways.values()].filter((w) => !w.coming.whole && !w.bad).sort((a, b) => b.song.made!.at - a.song.made!.at), now = open.filter((w) => w.wanted);
  const go = now.length ? now : open.slice(0, 1);
  for (const w of open) if (!go.includes(w)) w.rest();
  for (const w of go) w.go();
}

/** somebody wants this song now */
export function fetchNow(song: Song) {
  const k = key(song), way = ways.get(k) ?? new Way(song);
  ways.set(k, way);
  [way.wanted, way.bad] = [true, ""];
  pump();
  return way;
}

/** nobody looks at it any more. It still comes, but not before the others */
export function later(way: Way) {
  way.wanted = false;
  pump();
}

/** how much of it is here, in percent. null = it is not on its way: it is here already, or nobody has asked for it */
export function percent(song: Song) {
  const way = ways.get(key(song));
  return way && !way.coming.whole && !way.bad ? Math.floor(way.coming.share * 100) : null;
}

/** The list has changed: forget what is not in it any more, and get the newest songs. An older version stays when it is here, but it does not
    come by itself */
export async function ahead(songs: Song[]) {
  const made = songs.filter((s) => s.made), keys = new Set(made.flatMap((s) => versions(s).map((v) => key({ id: s.id, made: v }))));
  for (const [k, w] of ways) {
    if (keys.has(k)) continue;
    ways.delete(k);
    w.rest();
    if (!w.coming.whole) w.fail(made.some((s) => s.id === w.song.id) ? OTHER : GONE);
  }
  const here = await tidyOurs(keys);
  if ((globalThis.navigator as { connection?: { saveData?: boolean } })?.connection?.saveData) return; // this phone counts every megabyte
  for (const s of made.sort((a, b) => b.made!.at - a.made!.at).slice(0, AHEAD)) {
    const k = key(s), w = ways.get(k);
    if (w?.bad && Date.now() - w.lost > LATER) w.bad = "";
    if (!w && !here.has(k)) ways.set(k, new Way(s));
  }
  pump();
}

/** signed out: nothing of the private page stays on this device */
export function forgetAll() {
  for (const w of ways.values()) w.rest();
  ways.clear();
  forgetOurs();
}
