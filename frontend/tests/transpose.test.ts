// Another key for the music: the finished MP3 is opened again and measured
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { MPEGDecoder } from "mpg123-decoder";
import { inWords } from "../lib/key.ts";
import { transpose, type Sound } from "../lib/transpose.ts";

const RATE = 44100, LONG = 6 * RATE, LATE = 1105; // every MP3 starts 25 ms late: this is how the format works
const sound = (left: (i: number) => number, right = left): Sound => [Float32Array.from({ length: LONG }, (_, i) => left(i)), Float32Array.from({ length: LONG }, (_, i) => right(i))];
const tone = (hz: number, loud: number) => (i: number) => loud * Math.sin((2 * Math.PI * hz * i) / RATE);

async function moved(all: Sound, steps: number, title = "Song", size = 100_000) {
  let at = 0;
  const mp3 = await transpose(async () => (at >= LONG ? null : all.map((c) => c.slice(at, at + size)).map((c, i, both) => (i === both.length - 1 && (at += size), c))), RATE, steps, title);
  const decoder = new MPEGDecoder();
  await decoder.ready;
  const { channelData, sampleRate } = decoder.decode(mp3);
  decoder.free();
  return { mp3, rate: sampleRate, left: channelData[0].subarray(LATE), right: channelData[1].subarray(LATE) };
}
/** how high a tone is: the time between the first and the last crossing of zero, from second 1 to second 5 */
function pitch(a: Float32Array) {
  const at: number[] = [];
  for (let i = RATE; i < 5 * RATE; i++) if (a[i] <= 0 && a[i + 1] > 0) at.push(i + a[i] / (a[i] - a[i + 1]));
  return ((at.length - 1) / (at.at(-1)! - at[0])) * RATE;
}
const cents = (is: number, should: number) => Math.abs(1200 * Math.log2(is / should));

for (const steps of [1, -1, 2, -3, 6, -6]) describe(inWords(steps), () => {
  let it: Awaited<ReturnType<typeof moved>>;
  before(async () => { it = await moved(sound(tone(440, 0.4), (i) => (i % (RATE / 2) ? 0 : 0.9)), steps); });

  test("the notes are where they should be", () => assert.ok(cents(pitch(it.left), 440 * 2 ** (steps / 12)) < 1, `${pitch(it.left)} Hz`));
  test("the speed stays: every click comes at its old time", () => {
    for (let click = 1; click < 11; click++) {
      const a = (click * RATE) / 2 - 2000, near = it.right.subarray(a, a + 4000), top = near.reduce((best, v, i) => (Math.abs(v) > Math.abs(near[best]) ? i : best), 0);
      assert.ok(Math.abs(top - 2000) < 0.002 * RATE, `click ${click} is ${((top - 2000) / RATE) * 1000} ms late`);
    }
  });
  test("a normal MP3 of the same length", () => {
    assert.equal(it.rate, RATE);
    assert.ok(it.left.length >= LONG - LATE && it.left.length < LONG + 0.1 * RATE, `${it.left.length / RATE} s`);
    assert.ok(Math.abs(it.mp3.length / 6 - 40_000) < 1000, "320 kbit/s");
  });
});

test("the lowest string of a bass is in tune too", async () => {
  for (const steps of [2, -2]) assert.ok(cents(pitch((await moved(sound(tone(41.2, 0.5)), steps)).left), 41.2 * 2 ** (steps / 12)) < 5);
});
test("loud music does not crackle, and soft music is not touched", async () => {
  const top = (a: Float32Array) => a.subarray(RATE, 5 * RATE).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(top((await moved(sound(tone(300, 1.2)), 1)).left) < 1);
  assert.ok(Math.abs(top((await moved(sound(tone(300, 0.5)), 1)).left) - 0.5) < 0.02);
});
test("it does not matter in which pieces the song comes", async () => {
  const all = sound(tone(330, 0.3), tone(550, 0.3)), [a, b] = await Promise.all([moved(all, 3, "Song", 441_000), moved(all, 3, "Song", 2048 * 7)]);
  assert.deepEqual(a.mp3, b.mp3);
});
test("a phone shows the name of the song, in every script", async () => {
  const { mp3 } = await moved(sound(() => 0), 2, "యేసు +2"), text = mp3.subarray(21, 21 + "యేసు +2".length * 2 + 2);
  assert.equal(new TextDecoder("latin1").decode(mp3.subarray(0, 3)), "ID3");
  assert.equal(new TextDecoder("utf-16le").decode(text), "యేసు +2");
});
