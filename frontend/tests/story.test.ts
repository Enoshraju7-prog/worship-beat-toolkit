import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES, ROUND, STAY, arrives, from, nearest, round } from "../lib/story.ts";

const near = (a: number, b: number, why?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${why ?? ""} ${a} is not ${b}`);

test("the picture goes round without a jump, also from the end back to the start", () => {
  let before = round(0).at;
  for (let s = 0; s <= 3 * ROUND; s += 1 / 60) {
    const now = round(s).at;
    assert.ok(now >= 0 && now <= 1, `${now} at ${s}`);
    assert.ok(Math.abs(now - before) < 0.02, `a jump from ${before} to ${now} at ${s}`);
    before = now;
  }
  near(round(ROUND - 1e-9).at, 0, "it comes back to the song,");
  assert.equal(round(ROUND - 0.01).stage, 0);
});

test("it stays at every place, long enough to read the sentence", () => {
  PLACES.forEach((p, i) => {
    assert.deepEqual(round(arrives(i) + 1e-6), { at: p, stage: i });
    assert.deepEqual(round(arrives(i) + STAY[i] - 1e-6), { at: p, stage: i });
    // the sentence is there from the beginning of the way: about three words in a second
    let there = 0;
    for (let s = 0; s < ROUND; s += 0.01) if (round(s).stage === i) there += 0.01;
    assert.ok(there > [4.5, 3, 4.5][i], `the sentence ${i} is there for ${there.toFixed(1)} seconds only`);
  });
});

test("the sentences come in order", () => {
  const order: number[] = [];
  for (let s = 0; s < ROUND; s += 0.01) { const { stage } = round(s); if (order.at(-1) !== stage) order.push(stage); }
  assert.deepEqual(order, [0, 1, 2, 0]);
});

test("after a stop it goes on from where the knob is", () => {
  for (let p = 0; p <= 1.0001; p += 0.01) {
    const at = Math.min(1, p), s = from(at);
    near(round(s).at, at, `from ${at.toFixed(2)}:`);
    const later = round(s + 0.3).at;
    assert.ok(at < 1 ? later > at : later < at, `nothing moves at ${at}`); // a tap on play is answered at once
  }
});

test("the sentence for a place that you choose with the slider", () => {
  assert.deepEqual([0, 0.2, 0.3, 0.5, 0.7, 0.8, 1].map(nearest), [0, 0, 1, 1, 1, 2, 2]);
});
