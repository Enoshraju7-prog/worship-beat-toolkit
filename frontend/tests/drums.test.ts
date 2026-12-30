// The drawn drum kit: it has to hit the same drums at the same time as the demo pads, and every sticker needs its picture.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { DEMO, hits, steps } from "../lib/drums.ts";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("pad 01 is a rock beat: kick on 1 and 3, snare on 2 and 4, hi-hat all the time", () => {
  assert.equal(steps(1), 32);
  assert.deepEqual([0, 1, 2, 4, 8, 10, 12].map((s) => hits(1, s)), ["kh", "", "h", "sh", "kh", "kh", "sh"]);
  assert.deepEqual([[...hits(6, 0)].sort().join(""), hits(6, 1)], ["3ck", ""]); // the ending: floor tom, crash and kick together, then nothing
});

test("every drum that the demo pads hit can be seen on the drawn kit", () => {
  const drawn = new Set([...read("components/kit.tsx").matchAll(/^  \["(\w)", "[A-Z]/gm)].map((m) => m[1]));
  assert.equal(drawn.size, 8);
  for (const pad of new Set(DEMO.flat())) for (let s = 0; s < steps(pad); s++) for (const who of hits(pad, s)) assert.ok(drawn.has(who), `${who} of pad ${pad}`);
});

test("every sticker has its picture, with the right size", () => {
  const list = [...read("components/sticker.tsx").matchAll(/(\w+): \[(\d+), (\d+)\]/g)];
  assert.deepEqual(list.map((m) => `${m[1]}.svg`).sort(), readdirSync(new URL("../public/stickers/", import.meta.url)).sort());
  for (const [, name, w, h] of list) assert.ok(read(`public/stickers/${name}.svg`).includes(`width="${w}" height="${h}"`), name);
});
