// Opens the finished .rmxl in the browser, so the page plays exactly the sounds that are in the file.
import { inflateSync } from "fflate";
import type { Pad } from "./play.ts";

const two = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8), four = (b: Uint8Array, i: number) => (two(b, i) | (two(b, i + 2) << 16)) >>> 0;

/** The next part of the .rmxl, as soon as all of its bytes are here. An .rmxl is a ZIP, and there the name and the length of every part stand
    in front of it. So the first pads can be played while the last ones are still on their way.
    have = so many bytes are here. at = where the part before ended. null = not yet, or there is no more */
export function next(b: Uint8Array, have: number, at: number): { end: number; number?: number; sound?: AudioBuffer } | null {
  if (have < at + 30 || four(b, at) !== 0x04034b50) return null;
  const packed = four(b, at + 18), size = four(b, at + 22), named = at + 30 + two(b, at + 26), from = named + two(b, at + 28), end = from + packed;
  if (have < end) return null;
  const name = new TextDecoder().decode(b.subarray(at + 30, named)), part = b.subarray(from, end);
  return name.endsWith(".wav") ? { end, number: parseInt(name.split("/").pop()!, 10), sound: wav(two(b, at + 8) ? inflateSync(part, { out: new Uint8Array(size) }) : part) } : { end };
}

function wav(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  let at = 12, channels = 2, rate = 44100;
  while (at + 8 <= b.length) {
    const size = v.getUint32(at + 4, true);
    if (tag(at) === "fmt ") (channels = v.getUint16(at + 10, true)), (rate = v.getUint32(at + 12, true));
    if (tag(at) === "data") {
      const frames = Math.floor(size / 2 / channels), sound = new AudioBuffer({ numberOfChannels: channels, length: frames, sampleRate: rate });
      for (let c = 0; c < channels; c++) {
        const to = sound.getChannelData(c);
        for (let i = 0, p = at + 8 + c * 2; i < frames; i++, p += channels * 2) to[i] = v.getInt16(p, true) / 32768;
      }
      return sound;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("no sound in the file");
}

/** The pads of a song, one after the other. have = so many bytes of the file are here by now */
export class Sounds {
  readonly pads = new Map<number, Pad>();
  private at = 0;
  private all: Pick<Pad, "number" | "kind" | "beats">[];
  private bytes: Uint8Array;
  private have: () => number;
  constructor(all: Pick<Pad, "number" | "kind" | "beats">[], bytes: Uint8Array, have = () => bytes.length) {
    [this.all, this.bytes, this.have] = [all, bytes, have];
  }

  /** unpack one more. false = the next one is not here yet, or there is no more */
  more() {
    for (let part = next(this.bytes, this.have(), this.at); part; part = next(this.bytes, this.have(), this.at)) {
      this.at = part.end;
      const p = part.sound && this.all.find((p) => p.number === part.number);
      if (p) return this.pads.set(p.number, { number: p.number, kind: p.kind, beats: p.beats, sound: part.sound! }), true;
    }
    return false;
  }

  /** this pad, now. undefined = its sound is not here yet */
  get(n: number) {
    while (!this.pads.has(n) && this.more());
    return this.pads.get(n);
  }
}
