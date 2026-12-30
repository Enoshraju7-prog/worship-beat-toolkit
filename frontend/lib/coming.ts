// A finished song on its way to this device. In the store it begins with one line that says what is in it, then comes the file itself.
// From the server that has just made it, only the file comes: there the page knows already what is in it.
// So both pages know the pads at once, and each of them can be played as soon as its own sound is here.
// When the line breaks, the song goes on where it stopped.
import type { Status } from "./talk.ts";

/** nothing moves for so long: ask again */
const QUIET = 30_000;
export const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Coming {
  /** the first line. null = it is not here yet */
  song: Status | null = null;
  /** the finished file. It fills up from the front, as far as `have` */
  bytes = new Uint8Array(0);
  have = 0;
  whole = false;
  /** how much of the copy in the store is here, the line and the file together */
  at = 0;
  /** when that copy was written. Another time = another file */
  mark = "";
  private line = new Uint8Array(0);
  private eyes = new Set<() => void>();
  /** song = we know what is in it, so only the file itself has to come */
  constructor(song: Status | null = null) {
    if (song) this.begin(song);
  }
  private begin(song: Status) {
    this.song = song;
    this.bytes = new Uint8Array(song.result?.size ?? 0);
  }

  get share() {
    return this.whole ? 1 : this.have / (this.bytes.length || 1);
  }
  /** call `eye` whenever something has arrived. The answer ends it */
  watch = (eye: () => void) => (this.eyes.add(eye), () => void this.eyes.delete(eye));
  private call() {
    for (const eye of [...this.eyes]) eye();
  }

  /** The parts from a server do not come in order. Now everything is here up to this place, without a gap */
  reach(front: number) {
    if (front <= this.have) return; // a part that is sent again was here before
    this.have = front;
    this.whole = front === this.bytes.length;
    this.call();
  }

  take(piece: Uint8Array) {
    this.at += piece.length;
    if (!this.song) {
      const cut = piece.indexOf(10), more = cut < 0 ? piece : piece.subarray(0, cut), line = new Uint8Array(this.line.length + more.length);
      line.set(this.line), line.set(more, this.line.length);
      this.line = line;
      if (cut < 0) return;
      this.begin(JSON.parse(new TextDecoder().decode(line)) as Status);
      piece = piece.subarray(cut + 1);
    }
    const fits = piece.subarray(0, this.bytes.length - this.have);
    this.bytes.set(fits, this.have);
    this.have += fits.length;
    this.whole = this.have === this.bytes.length;
    this.call();
  }

  /** from the beginning */
  empty() {
    [this.song, this.bytes, this.line] = [null, new Uint8Array(0), new Uint8Array(0)];
    [this.have, this.at, this.mark, this.whole] = [0, 0, "", false];
    this.call();
  }
}

/** Get the song, or the rest of it. `link` asks for a link into the store: null = no answer right now, and a `final` mistake ends everything.
    tries = so often without a single new byte, then we give up. false = it was stopped, or the line broke too often */
export async function follow(c: Coming, link: () => Promise<string | null>, { stop, pause = 1000, tries = 6 }: { stop?: AbortSignal; pause?: number; tries?: number } = {}) {
  let at: string | null = null;
  for (let bad = 0, first = true; bad < tries; first = false) {
    if (!first) await nap(pause * 2 ** bad);
    if (stop?.aborted) return false;
    const had = c.at, halt = new AbortController(), off = () => halt.abort();
    let still = setTimeout(off, QUIET);
    stop?.addEventListener("abort", off);
    try {
      if ((at ??= await link())) {
        // Not every browser may ask for the rest of a file. So every second try asks for all of it and skips what is here already
        const r = await fetch(at, { cache: "no-store", signal: halt.signal, headers: had && bad % 2 === 0 ? { Range: `bytes=${had}-` } : {} });
        if (r.status >= 400 && r.status < 500) at = null; // a link is good for a quarter of an hour
        if (r.ok) {
          const mark = r.headers.get("last-modified") ?? "", other = !!had && mark !== c.mark; // somebody has corrected the song meanwhile
          if (other) c.empty();
          c.mark = mark;
          let skip = r.status === 206 ? 0 : c.at;
          const body = other && r.status === 206 ? null : r.body!.getReader(); // the rest of another file is of no use. The next turn asks for all of it
          while (body) {
            const { done, value } = await body.read();
            if (done) break;
            clearTimeout(still), (still = setTimeout(off, QUIET));
            if (value.length > skip) c.take(value.subarray(skip));
            skip = Math.max(0, skip - value.length);
          }
          if (!body) halt.abort();
          if (c.whole) return true;
        }
      }
    } catch (e) {
      if ((e as { final?: boolean }).final) throw e;
    } finally {
      clearTimeout(still);
      stop?.removeEventListener("abort", off);
    }
    bad = c.at > had ? 0 : bad + 1;
  }
  return false;
}
