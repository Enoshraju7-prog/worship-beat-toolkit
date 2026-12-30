// The parts of the page that think: reading times and links, playing pads in time, opening the finished file.
import { strToU8, zipSync } from "fflate";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Deck, type Pad } from "../lib/play.ts";
import { stuck, way } from "../lib/signin.ts";
import { linkTime, readTime, showLength, showTime, videoId } from "../lib/time.ts";

test("times the way people write them", () => {
  const right: [string, number | null][] = [
    ["1:55:45", 6945], ["1:59:05 sec..", 7145], ["8min:30 sec", 510], ["16 min", 960], ["2:33:42sec", 9222], ["1 hr 3 min 55 sec", 3835], ["55min", 3300], ["1hr 2min", 3720],
    ["0:05", 5], ["90", 90], ["1.55.45", 6945], ["8.30", 510], ["10m", 600], ["1h55m45s", 6945], ["100:20", 6020], ["1:75", null], ["abc", null], ["", null], ["12:00:61", null], ["-5", null],
  ];
  for (const [text, seconds] of right) assert.equal(readTime(text), seconds, text);
  assert.deepEqual([showTime(6945), showTime(65), showLength(200), showLength(60)], ["1:55:45", "1:05", "3 min 20 s", "1 min"]);
});

test("YouTube links, and nothing else", () => {
  for (const l of ["https://youtu.be/DJ0z2k7Svrk?si=JJE3", "https://www.youtube.com/live/DJ0z2k7Svrk?si=odu", "https://m.youtube.com/watch?app=desktop&v=DJ0z2k7Svrk"]) assert.equal(videoId(l), "DJ0z2k7Svrk", l);
  for (const l of ["https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "hello"]) assert.equal(videoId(l), null, l);
  assert.equal(linkTime("https://youtu.be/DJ0z2k7Svrk?t=6945"), 6945);
});

/** a pretend sound system whose clock we move by hand */
function stage() {
  const ctx = { currentTime: 0, destination: {}, resume: async () => {}, createGain: () => ({ connect: () => {}, disconnect: () => {} }), createBufferSource: () => ({ buffer: null, loop: false, connect: (x: unknown) => x, start: () => {}, stop: () => {} }) };
  const pad = (number: number, kind: Pad["kind"], bars: number): [number, Pad] => [number, { number, kind, beats: bars * 4, sound: { duration: bars * 2, length: bars * 88200, sampleRate: 44100 } as AudioBuffer }];
  const deck = new Deck(ctx as unknown as AudioContext, new Map([pad(1, "beat", 2), pad(2, "fill", 1), pad(3, "beat", 2)]), [[1, 2], [1, 3], [3, 2]]);
  const at = (t: number) => ((ctx.currentTime = t), deck.lights().map((l) => `${l.on ?? "-"}${l.wait ? `>${l.wait}` : ""}`).join(" "));
  return { deck, at };
}

test("a beat keeps going, a filler waits for the next four beats and plays once", () => {
  const { deck, at } = stage();
  deck.tap(0, 1);
  assert.equal(at(0.1), "1 - -");
  assert.equal(at(50.5), "1 - -");
  deck.tap(0, 2); // tapped in the middle of a bar
  assert.equal(at(50.6), "1>2 - -");
  assert.equal(at(52.2), "2 - -");
  deck.tap(0, 1); // the next beat, tapped while the filler plays
  assert.equal(at(52.3), "2>1 - -");
  assert.equal(at(54.2), "1 - -");
});

test("the same column replaces, another column plays along, a second tap stops", () => {
  const { deck, at } = stage();
  deck.tap(0, 1);
  at(0.5);
  deck.tap(1, 3);
  assert.equal(at(2.2), "1 3 -");
  deck.tap(0, 1);
  assert.equal(at(4.2), "- 3 -");
});

test("the song order shows only the pad that comes next", () => {
  const { deck, at } = stage();
  deck.line([1, 2, 3, 2, 1]);
  assert.equal(at(1), "1>2 - -");
  assert.equal(at(5), "2 >3 -".replace(" >", " ->"));
});

test("the finished file is opened again for the pads on the page", async () => {
  const ctx = { createBuffer: (channels: number, length: number, sampleRate: number) => { const d = Array.from({ length: channels }, () => new Float32Array(length)); return { length, sampleRate, duration: length / sampleRate, numberOfChannels: channels, getChannelData: (c: number) => d[c], copyToChannel: (x: Float32Array, c: number) => d[c].set(x) }; } };
  Object.assign(globalThis, { AudioContext: class { state = "running"; createBuffer = ctx.createBuffer; resume = async () => {}; }, AudioBuffer: class { constructor(o: { numberOfChannels: number; length: number; sampleRate: number }) { return ctx.createBuffer(o.numberOfChannels, o.length, o.sampleRate) as never; } } });
  const { unpack } = await import("../lib/unpack.ts");
  const frames = 100, wav = new DataView(new ArrayBuffer(44 + frames * 4)), put = (at: number, t: string) => [...t].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"), wav.setUint32(4, 36 + frames * 4, true), put(8, "WAVEfmt "), wav.setUint32(16, 16, true), wav.setUint16(20, 1, true), wav.setUint16(22, 2, true), wav.setUint32(24, 44100, true), wav.setUint32(28, 176400, true), wav.setUint16(32, 4, true), wav.setUint16(34, 16, true), put(36, "data"), wav.setUint32(40, frames * 4, true);
  wav.setInt16(44 + 4 * 7, 16384, true), wav.setInt16(44 + 4 * 7 + 2, -16384, true);
  const sounds = unpack(zipSync({ "Song.json": strToU8("{}"), "samples/01.wav": new Uint8Array(wav.buffer) }));
  const s = sounds.get(1)!;
  assert.equal(s.length, frames);
  assert.ok(Math.abs(s.getChannelData(0)[7] - 0.5) < 0.001 && Math.abs(s.getChannelData(1)[7] + 0.5) < 0.001);
});

test("signing in still works when a blocker took the pop-ups away", () => {
  const open = () => null, IdentityCredential = class {};
  assert.equal(way({ open, IdentityCredential }), "popup");
  assert.equal(way({ open }), "popup"); // Safari and Firefox
  assert.equal(way({ open: undefined, IdentityCredential }), "browser"); // Chrome asks by itself
  assert.equal(way({ open: undefined }), "none");
  for (const w of ["popup", "browser", "none"] as const) assert.match(stuck(w), /blocker/);
});
