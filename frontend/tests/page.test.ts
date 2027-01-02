// The parts of the page that think: reading times and links, playing pads in time, opening the finished file.
import { strToU8, zipSync } from "fflate";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { partLength, readPart, showPart, wrongPart } from "../lib/part.ts";
import { Deck, type Pad } from "../lib/play.ts";
import { stuck, way } from "../lib/signin.ts";
import { LONGEST_US, cursorIn, linkTime, otherLink, readTime, showLength, showTime, typeTime, videoId } from "../lib/time.ts";

test("times the way people write them", () => {
  const right: [string, number | null][] = [
    ["1:55:45", 6945], ["1:59:05 sec..", 7145], ["8min:30 sec", 510], ["16 min", 960], ["2:33:42sec", 9222], ["1 hr 3 min 55 sec", 3835], ["55min", 3300], ["1hr 2min", 3720],
    ["0:05", 5], ["90", 90], ["1.55.45", 6945], ["8.30", 510], ["10m", 600], ["1h55m45s", 6945], ["100:20", 6020], ["1:75", null], ["abc", null], ["", null], ["12:00:61", null], ["-5", null],
  ];
  for (const [text, seconds] of right) assert.equal(readTime(text), seconds, text);
  assert.deepEqual([showTime(6945), showTime(65), showLength(200), showLength(60)], ["1:55:45", "1:05", "3 min 20 s", "1 min"]);
});

test("a time is typed with numbers only, and the colons come by themselves", () => {
  /** every letter is one tap, and < takes the last one away */
  const type = (taps: string, from = "") => [...taps].reduce((t, tap) => typeTime(tap === "<" ? t.slice(0, -1) : t + tap, t), from);
  const steps = (taps: string, from: string) => [...taps].map((_, i) => type(taps.slice(0, i + 1), from));
  assert.deepEqual(steps("2940", "0:00"), ["0:02", "0:29", "2:94", "29:40"]);
  assert.deepEqual(steps("20538", ""), ["0:02", "0:20", "2:05", "20:53", "2:05:38"]);
  assert.deepEqual(steps("<<<<", "29:40"), ["2:94", "0:29", "0:02", ""], "an empty end is still possible");
  assert.deepEqual([type("0"), type("0", "0:00"), type("030"), type("1234567")], ["0:00", "0:00", "0:30", "12:34:56"]);
  // whoever types the colons, or words, gets the same as before
  for (const [taps, seconds] of [["3:04:22", 11062], ["3:4:22", 11062], ["3.04.22", 11062], ["3;04;22", 11062], ["3 04 22", 11062], ["0:30", 30], ["12:05:07", 43507], ["1:5", 65], ["3:", 180], ["1 hr 3 min", 3780], ["8min 30 sec", 510], ["90s", 90]] as const)
    for (const from of ["", "0:00"]) assert.equal(readTime(type(taps, from)), seconds, `${taps} on ${from}`);
  assert.equal(typeTime("1:55:45 sec..", "0:00"), "1:55:45 sec..", "a copied time is read when the field is left");
});

test("a wrong number in the middle of a time can be corrected: the cursor stays there", () => {
  let text = "3:04:22", at = 4;
  const key = (k: string) => {
    const next = k === "<" ? text.slice(0, at - 1) + text.slice(at) : text.slice(0, at) + k + text.slice(at), right = text.slice(at).replace(/\D/g, "").length;
    text = typeTime(next, text), at = cursorIn(text, right);
    return `${text.slice(0, at)}|${text.slice(at)}`;
  };
  assert.deepEqual(["<", "5"].map(key), ["30|:22", "3:05|:22"]);
  assert.deepEqual([cursorIn("3:05:22", 0), cursorIn("3:", 0), cursorIn("3:05:22", 5)], [7, 2, 0]);
});

test("YouTube links, and nothing else", () => {
  for (const l of ["https://youtu.be/DJ0z2k7Svrk?si=JJE3", "https://www.youtube.com/live/DJ0z2k7Svrk?si=odu", "https://m.youtube.com/watch?app=desktop&v=DJ0z2k7Svrk"]) assert.equal(videoId(l), "DJ0z2k7Svrk", l);
  for (const l of ["https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "hello"]) assert.equal(videoId(l), null, l);
  // a link from somewhere else gets an answer, and not just a grey button
  assert.match(otherLink("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc")!, /^Spotify locks its songs.*Find the same song on YouTube/);
  assert.match(otherLink("https://music.apple.com/in/album/x/1?i=2")!, /^Apple Music locks/);
  assert.match(otherLink("https://vimeo.com/123")!, /^Only YouTube links work here/);
  assert.match(otherLink("https://www.youtube.com/@somebody/videos")!, /does not lead to one video/);
  for (const l of ["", "htt", "https://you", "a song", "https://youtu.be/DJ0z2k7Svrk?si=JJE3", "https://music.youtube.com/watch?v=DJ0z2k7Svrk"]) assert.equal(otherLink(l), null, l);
  assert.equal(linkTime("https://youtu.be/DJ0z2k7Svrk?t=6945"), 6945);
});

/** a pretend sound system whose clock we move by hand */
function stage() {
  const ctx = { currentTime: 0, destination: {}, resume: async () => {}, createGain: () => ({ connect: () => {}, disconnect: () => {} }), createBufferSource: () => ({ buffer: null, loop: false, connect: (x: unknown) => x, start: () => {}, stop: () => {} }) };
  const pad = (number: number, kind: Pad["kind"], bars: number): [number, Pad] => [number, { number, kind, beats: bars * 4, sound: { duration: bars * 2, length: bars * 88200, sampleRate: 44100 } as AudioBuffer }];
  const deck = new Deck(() => ctx as unknown as AudioContext, new Map([pad(1, "beat", 2), pad(2, "fill", 1), pad(3, "beat", 2)]), [[1, 2], [1, 3], [3, 2]]);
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

test("the private page takes half an hour", () => {
  assert.deepEqual(readPart("", "", undefined, LONGEST_US), { start: 0, end: 1800, open: true });
  assert.deepEqual(readPart("0:00", "21:30", undefined, LONGEST_US), { start: 0, end: 1290 });
  assert.match((readPart("0:00", "30:01", undefined, LONGEST_US) as { text: string }).text, /at most 30 minutes/);
  assert.equal(partLength("0:00", "", 7200, LONGEST_US), "30 min");
  assert.deepEqual([wrongPart(0, 1800, LONGEST_US), wrongPart(0, 1802, LONGEST_US), wrongPart(0, 1800)], [null, "Choose at most 30 minutes.", "Choose at most 15 minutes."]);
});

test("the list says how much of the song it is", () => {
  const right: [Parameters<typeof showPart>[0], string, number?][] = [
    [{ start: 0, end: 1800, open: true }, "the whole song"], // it is not finished yet, so nobody knows how long it is
    [{ start: 0, end: 1800, open: true, made: { end: 610 } }, "the whole song, 10\u00a0min\u00a010\u00a0s"],
    [{ start: 332, end: 2132, open: true }, "5:32 to the end"],
    [{ start: 332, end: 2132, open: true, made: { end: 591 } }, "5:32 to the end at 9:51"],
    [{ start: 0, end: 1800, open: true, made: { end: 1800 } }, "0:00 to 30:00", 1800], // the video is longer than we take
    [{ start: 60, end: 271, made: { end: 271 } }, "1:00 to 4:31"],
  ];
  for (const [part, text, more] of right) assert.deepEqual(showPart(part), { text, ...(more && { more }) }, text);
});

test("an empty end means: until the song is over", () => {
  const right: [string, string, number | undefined, object, string][] = [
    ["5:32", "9:51", undefined, { start: 332, end: 591 }, "4 min 19 s"],
    ["5:32", "", undefined, { start: 332, end: 332 + 900, open: true }, "to the end"], // a video: only the engine knows how long it is
    ["", " ", undefined, { start: 0, end: 900, open: true }, "to the end"],
    ["1:00", "", 245.7, { start: 60, end: 245 }, "3 min 5 s"], // a file: the page knows it
    ["10:00", "", 7200, { start: 600, end: 1500 }, "15 min"],
  ];
  for (const [from, to, long, part, words] of right) assert.deepEqual([readPart(from, to, long), partLength(from, to, long)], [part, words], `${from} to ${to}`);
  const wrong: [string, string, number | undefined, string, string][] = [
    ["abc", "", undefined, "from", "abc is not a time. Type only the numbers"], ["1:00", "2:94", undefined, "to", "2:94 is not a time. Minutes and seconds go up to 59"], ["4:00", "", 245, "from", "too close to the end"],
    ["5:00", "4:00", undefined, "to", "after the start"], ["1:00", "1:10", undefined, "to", "at least 20 seconds"], ["0:00", "20:00", undefined, "to", "at most 15 minutes"],
  ];
  for (const [from, to, long, field, words] of wrong) {
    const w = readPart(from, to, long);
    assert.ok("text" in w && w.field === field && w.text.includes(words), `${from} to ${to}: ${JSON.stringify(w)}`);
    assert.equal(partLength(from, to, long), "");
  }
});

describe("the finished file is opened again for the pads on the page", () => {
  const frames = 100, all = [1, 2, 3].map((number) => ({ number, kind: "beat" as const, beats: 4 }));
  /** a WAV with one loud moment, so we know it again */
  const wav = (loud: number) => {
    const v = new DataView(new ArrayBuffer(44 + frames * 4)), put = (at: number, t: string) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    put(0, "RIFF"), v.setUint32(4, 36 + frames * 4, true), put(8, "WAVEfmt "), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 2, true), v.setUint32(24, 44100, true), v.setUint32(28, 176400, true), v.setUint16(32, 4, true), v.setUint16(34, 16, true), put(36, "data"), v.setUint32(40, frames * 4, true);
    v.setInt16(44 + 4 * 7, loud, true), v.setInt16(44 + 4 * 7 + 2, -loud, true);
    return new Uint8Array(v.buffer);
  };
  const file = (level: 0 | 6) => zipSync({ "8x6.json": strToU8("{}"), "samples/01.wav": wav(16384), "samples/01.json": strToU8("{}"), "samples/02.wav": wav(8192), "samples/03.wav": wav(4096) }, { level });
  const open = async () => {
    Object.assign(globalThis, { AudioBuffer: class { constructor(o: { numberOfChannels: number; length: number; sampleRate: number }) { const d = Array.from({ length: o.numberOfChannels }, () => new Float32Array(o.length)); return { ...o, duration: o.length / o.sampleRate, getChannelData: (c: number) => d[c] } as never; } } });
    return (await import("../lib/unpack.ts")).Sounds;
  };
  const loud = (p?: { sound: AudioBuffer }) => p && [p.sound.length, +p.sound.getChannelData(0)[7].toFixed(3), +p.sound.getChannelData(1)[7].toFixed(3)];

  for (const level of [0, 6] as const) test(`the sounds come out exactly (${level ? "packed" : "not packed"})`, async () => {
    const Sounds = await open(), s = new Sounds(all, file(level));
    assert.deepEqual(loud(s.get(2)), [frames, 0.25, -0.25], "a tap does not wait for its turn");
    assert.deepEqual([...s.pads.keys()], [1, 2], "one after the other");
    assert.equal(s.more(), true);
    assert.equal(s.more(), false, "there is no more");
    assert.deepEqual([loud(s.get(1)), loud(s.get(3)), s.get(9)], [[frames, 0.5, -0.5], [frames, 0.125, -0.125], undefined]);
  });
  test("a pad is ready as soon as its own sound is here", async () => {
    const Sounds = await open(), bytes = file(6), seen: number[] = [];
    let have = 0;
    const s = new Sounds(all, bytes, () => have);
    for (; have <= bytes.length; have++) if (s.more()) seen.push(have);
    assert.equal(seen.length, 3);
    assert.ok(seen[0] < bytes.length * 0.45 && seen[1] < bytes.length * 0.75 && seen[2] < bytes.length, String(seen));
    assert.deepEqual([...s.pads.values()].map((p) => loud(p)![1]), [0.5, 0.25, 0.125], "and it is whole");
  });
});

test("signing in still works when a blocker took the pop-ups away", () => {
  const open = () => null, IdentityCredential = class {};
  assert.equal(way({ open, IdentityCredential }), "popup");
  assert.equal(way({ open }), "popup"); // Safari and Firefox
  assert.equal(way({ open: undefined, IdentityCredential }), "browser"); // Chrome asks by itself
  assert.equal(way({ open: undefined }), "none");
  for (const w of ["popup", "browser", "none"] as const) assert.match(stuck(w), /blocker/);
});
