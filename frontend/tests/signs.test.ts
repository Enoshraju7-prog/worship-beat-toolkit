// The pictures of the songs: there is one for every song in the list, no two songs have the same, and a song keeps its own.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ART, SIGNS } from "../lib/sign-art.ts";
import { FITS, signed, wishes } from "../lib/signs.ts";

type Song = { id: string; name: string; sign?: string };
/** the newest song comes first, as in the list */
const songs = (n: number, name = "Song"): Song[] => Array.from({ length: n }, (_, i) => ({ id: `beats-${(i * 7919).toString(16).padStart(18, "0")}`, name: `${name} ${n - i}` }));
const signs = (all: Song[]) => all.map((s) => s.sign);

describe("the drawings", () => {
  test("are different, and every piece can be read", () => {
    assert.equal(new Set(Object.values(ART)).size, SIGNS.length);
    for (const name of SIGNS) for (const piece of ART[name].split("|")) assert.match(piece, /^ ?[abld][\d.]* ?M[-\d.\sMmLlHhVvCcSsAaZz]+$/, name);
  });
  test("fit into their field", () => {
    for (const name of SIGNS) for (const [, x, y] of ART[name].matchAll(/M ?(-?[\d.]+)[ ,]?(-?[\d.]+)/g)) assert.ok([x, y].every((v) => +v >= 0 && +v <= 100), `${name} begins a line at ${x}, ${y}`);
  });
});

describe("the choice", () => {
  test("a full list of 60 songs has 60 different pictures", () => {
    for (const name of ["No word in it", "Prema"]) { // the second one asks for the heart 60 times
      const all = signs(signed(songs(60, name)));
      assert.equal(new Set(all).size, 60);
      assert.ok(all.every((s) => s! in ART));
    }
  });
  test("a song keeps its picture when others come and go", () => {
    const before = signed(songs(30)), of = (all: Song[]) => new Map(all.map((s) => [s.id, s.sign]));
    const after = of(signed([{ id: "beats-new", name: "Prema" }, ...before.filter((_, i) => i % 3)]));
    for (const s of before.filter((_, i) => i % 3)) assert.equal(after.get(s.id), s.sign);
    assert.equal(new Set(after.values()).size, after.size);
  });
  test("it is the same on every device, also before it is written down", () => assert.deepEqual(signed(songs(25)), signed(songs(25))));
  test("a word in the name asks for a picture. The older song gets it, the next one another", () => {
    const [last, blessing, second, first] = signed<Song>([{ id: "4", name: "S03 NEEVU NANNU KALUGA Fin Mix 107.43" }, { id: "3", name: "BlessingDec31st 70" }, { id: "2", name: "Yesu janminche" }, { id: "1", name: "Yesu puttadanta 138" }]);
    assert.deepEqual([first.sign, second.sign, blessing.sign], ["star", "comet", "gift"]);
    assert.deepEqual(wishes(last.name), []);
    assert.deepEqual(["Priyathama Bandhama 63", "Nee velugu", "Raja Raja", "Start again", "Rainbow", "Kingdom"].map((n) => wishes(n)[0]), ["heart", "candle", "crown", undefined, "rainbow", "crown"]);
  });
  test("every picture that a word asks for exists", () => {
    for (const [pictures, begins] of FITS) {
      for (const p of pictures) assert.ok(p in ART, p);
      for (const b of begins) assert.ok(pictures.every((p) => wishes(b.replace("-", "")).includes(p)), b);
    }
  });
  test("a picture that is gone, and more songs than pictures, are no problem", () => {
    assert.ok(signed([{ id: "1", name: "Old", sign: "not there any more" }])[0].sign! in ART);
    assert.ok(signs(signed(songs(SIGNS.length + 9))).every((s) => s! in ART));
  });
  test("the list that comes in is not changed", () => {
    const all = songs(3);
    signed(all);
    assert.deepEqual(signs(all), [undefined, undefined, undefined]);
  });
});
