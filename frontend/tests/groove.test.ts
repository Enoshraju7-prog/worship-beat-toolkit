// The beat that a visitor draws.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bar } from "../lib/drums.ts";
import { DRUMS, EMPTY, GROOVES, STEPS, fromCode, put, struck, surprise, tapped, toCode } from "../lib/groove.ts";
import { wav } from "../lib/wav.ts";

test("every beat has eight steps, and a dot can be put in and taken out", () => {
  for (const { beat } of GROOVES) for (const d of DRUMS) assert.equal(beat[d].length, STEPS);
  const b = put(put(EMPTY, "k", 0, true), "h", 0, true);
  assert.deepEqual([struck(b, 0), struck(b, 1), struck(put(b, "k", 0, false), 0)], ["hk", "", "h"]);
  assert.equal(b.k, "x.......");
});

test("a surprise is always a beat: kick on 1, and a snare", () => {
  for (let i = 0; i < 200; i++) { const b = surprise(); assert.equal(b.k[0], "x"); assert.ok(b.s.includes("x") && b.h.includes("x")); }
});

test("tapping along finds the speed", () => {
  assert.equal(tapped([0]), null);
  assert.equal(tapped([0, 500, 1000, 1500]), 120);
  assert.equal(tapped([0, 100]), 160); // never faster than the slider
});

test("a beat survives the way through a link, and a broken link does nothing", () => {
  for (const { beat, speed } of GROOVES) assert.deepEqual(fromCode(toCode(beat, speed)), { beat, speed });
  for (const wrong of ["", "ff", "zz000000-92", "ff000000-9", "ff000000-900", "#code=abc"]) assert.equal(fromCode(wrong), null, wrong);
});

test("a saved beat is exactly one bar long, loops, and is never too loud", () => {
  const { beat, speed } = GROOVES[0], sound = bar(beat, speed), file = new DataView(wav(sound).buffer);
  assert.equal(sound.length, Math.round((44100 * 240) / speed));
  assert.ok(sound.every((v) => Math.abs(v) <= 0.951) && sound.some((v) => Math.abs(v) > 0.3));
  assert.deepEqual([file.getUint32(24, true), file.getUint16(22, true), file.getUint32(40, true)], [44100, 2, sound.length * 4]);
  const ring = bar({ ...EMPTY, c: ".......x" }, 120); // a crash at the very end still sounds at the start
  assert.ok(ring.slice(0, 4000).some((v) => Math.abs(v) > 0.01));
});
