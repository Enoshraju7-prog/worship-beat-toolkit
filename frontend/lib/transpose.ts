// Another key for the music: every note moves by the same number of half steps, and the speed stays.
//
//   1. signalsmith-stretch makes the song longer or shorter without touching the notes
//   2. LAME writes it as an MP3 that plays so much faster or slower that the old length is back. That moves the notes
//
// Moving the notes directly would be one step less, but it leaves the bass up to a quarter of a half step out of tune. This way is exact.
// It runs on the visitor's own device (key.worker.ts). So it needs no server, and it works as long as the song is on the device.

import { createMp3Encoder } from "wasm-media-encoders";

/** left and right */
export type Sound = Float32Array[];

type Wasm = { _process(into: number, out: number): void; HEAP8: Int8Array; exports?: { memory: WebAssembly.Memory } };
type Stretcher = { config: object; wasmReady: boolean; wasmModule: Wasm; buffersIn: number[]; buffersOut: number[]; inputLatencySeconds: number; outputLatencySeconds: number };
let Stretcher: new (options: object) => Stretcher;

/** The library is written for the sound thread of a browser. We give it the few things it expects there, and run it as fast as we can */
async function stretcher(rate: number) {
  Object.assign(globalThis, {
    sampleRate: rate, currentTime: 0, AudioWorkletProcessor: class { port = { postMessage() {} }; },
    registerProcessor: (_: string, made: typeof Stretcher) => (Stretcher = made),
  });
  await import("signalsmith-stretch");
  const s = new Stretcher({ numberOfOutputs: 1, outputChannelCount: [2] });
  s.config = { blockMs: 140, intervalMs: 35 }; // measured: exact down to the lowest string of a bass, and the drum hits stay sharp
  while (!s.wasmReady) await new Promise((r) => setTimeout(r, 1));
  return s;
}

/** notes that moved add up differently, so some peaks get higher than before. Above 0.85 they are bent softly and never reach 1 */
const KNEE = 0.85, ROOM = 0.12;
const soft = (v: number) => (Math.abs(v) <= KNEE ? v : Math.sign(v) * (KNEE + ROOM * Math.tanh((Math.abs(v) - KNEE) / ROOM)));

/** the name of the song inside the MP3, for the music app of a phone */
function label(title: string) {
  const text = new Uint8Array(new Uint16Array([0xfeff, ...Array.from({ length: title.length }, (_, i) => title.charCodeAt(i))]).buffer), n = text.length + 1;
  const letters = (s: string) => [...s].map((c) => c.charCodeAt(0)), seven = (v: number) => [21, 14, 7, 0].map((b) => (v >> b) & 127);
  return Uint8Array.of(...letters("ID3"), 3, 0, 0, ...seven(n + 10), ...letters("TIT2"), 0, 0, n >> 8, n & 255, 0, 0, 1, ...text);
}

const BLOCK = 2048;

/** `next` gives the sound piece by piece, so a long song does not lie in the memory of a phone twice. null = that was all */
export async function transpose(next: () => Promise<Sound | null>, rate: number, steps: number, title: string) {
  const [s, lame] = await Promise.all([stretcher(rate), createMp3Encoder()]);
  const played = Math.round(rate * 2 ** (steps / 12)), longer = played / rate; // LAME wants a whole number
  lame.configure({ sampleRate: played, outputSampleRate: 44100, channels: 2, bitrate: 320 });
  const mp3: Uint8Array[] = [label(title)];
  const ahead = Math.round(s.inputLatencySeconds * rate), behind = Math.round(s.outputLatencySeconds * rate);
  let late = Math.round(ahead * longer) + behind, rest = 0; // so much silence comes out before the song

  const work = (sound: Sound) => {
    for (let a = 0; a < sound[0].length; a += BLOCK) {
      const n = Math.min(BLOCK, sound[0].length - a), out = Math.floor(n * longer + rest), m = s.wasmModule;
      const memory = (at: number, size: number) => new Float32Array((m.exports?.memory ?? m.HEAP8).buffer, at, size);
      rest += n * longer - out;
      sound.forEach((c, i) => memory(s.buffersIn[i], n).set(c.subarray(a, a + n)));
      m._process(n, out);
      const cut = Math.min(late, out);
      late -= cut;
      if (cut < out) mp3.push(lame.encode(s.buffersOut.map((at) => memory(at, out).subarray(cut).map(soft))).slice());
    }
  };
  for (let sound = await next(); sound; sound = await next()) work(sound);
  const quiet = new Float32Array(ahead + Math.ceil(behind / longer)); // silence pushes the last notes out
  work([quiet, quiet]);
  mp3.push(lame.finalize().slice());
  return new Uint8Array(await new Blob(mp3 as BlobPart[]).arrayBuffer());
}
