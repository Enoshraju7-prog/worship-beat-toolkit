// A big file stays on the device: only the sound of the chosen part is sent. Here with a made-up recording.
import assert from "node:assert/strict";
import { test } from "node:test";
import { onlySound } from "../lib/only-sound.ts";

const RATE = 8000, SECONDS = 600, go = new AbortController().signal, quiet = () => {};
/** ten minutes of sound. Every sample says when it is: its value is the time in tenths of a second */
const wav = (tracks = 2) => {
  const n = RATE * SECONDS, d = new DataView(new ArrayBuffer(44 + n * 2 * tracks)), text = (at: number, t: string) => [...t].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"), d.setUint32(4, d.byteLength - 8, true), text(8, "WAVEfmt "), d.setUint32(16, 16, true), d.setUint16(20, 1, true), d.setUint16(22, tracks, true);
  d.setUint32(24, RATE, true), d.setUint32(28, RATE * 2 * tracks, true), d.setUint16(32, 2 * tracks, true), d.setUint16(34, 16, true), text(36, "data"), d.setUint32(40, n * 2 * tracks, true);
  for (let i = 0; i < n * tracks; i++) d.setInt16(44 + 2 * i, Math.floor(i / tracks / (RATE / 10)), true);
  return new Blob([d.buffer], { type: "audio/wav" });
};
const big = wav();

test("only the chosen part is left, with a little sound around it, and we know where it begins", async () => {
  const shares: number[] = [], p = (await onlySound(big, 300, 400, (v) => shares.push(v), go))!;
  assert.ok(p.file.size < big.size / 5, `${p.file.size} of ${big.size}`);
  assert.ok(p.skip > 297 && p.skip <= 298, `begins at ${p.skip}`);
  assert.equal(p.file.type, "audio/wav");
  const d = new DataView(await p.file.arrayBuffer()), at = (second: number) => d.getInt16(d.byteLength - (p.file.size - 44) + Math.round((second - p.skip) * RATE) * 4, true);
  for (const s of [300, 350.05, 399.95]) assert.equal(at(s), Math.floor(s * 10 + 1e-6), `the sound of second ${s}`);
  assert.ok(shares.every((v, i) => v <= 1 && v >= (shares[i - 1] ?? 0)));
});
test("from the very beginning", async () => {
  const p = (await onlySound(big, 0, 60, quiet, go))!;
  assert.equal(p.skip, 0);
});
test("nothing to gain: the whole song was chosen", async () => assert.equal(await onlySound(big, 0, SECONDS, quiet, go), null));
test("a file this device cannot read is sent as it is", async () => assert.equal(await onlySound(new Blob([new Uint8Array(8 << 20).fill(7)]), 0, 60, quiet, go), null));
test("cancel stops it", async () => {
  const halt = new AbortController();
  halt.abort();
  await assert.rejects(onlySound(wav(8), 0, 400, quiet, halt.signal), (e: Error) => e.message === "");
});
