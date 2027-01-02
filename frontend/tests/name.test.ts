// A finished song can get another name. Then the new name also stands in the file, and nothing else in it has changed.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cleanName, fullName, packNamed, shortName, trackNamed } from "../lib/name.ts";

describe("the name of a song", () => {
  test("is the same as the engine would make it", () => {
    // what pack.plain_name and track.plain_name in the engine answer
    for (const [text, name] of [["Song one", "Song one"], ["New song 35:40 to 46:35", "New song 35 40 to 46 35"], ["  -_Song: one!! ", "Song one"], ["Café Noël 2", "Cafe Noel 2"], ["a".repeat(60), "a".repeat(40)], [`${"x".repeat(39)} - y`, "x".repeat(39)], ["Tab\tand\nline", "Tab and line"], ["Song_one-two", "Song_one-two"], ["ﬁre", "fire"], ["పాట", ""]])
      assert.equal(cleanName(text, "pads"), name, text);
    for (const [text, name] of [["  -_Song: one!! ", "Song one!!"], ["పాట", "పాట"], ['a/b\\c:d*e?"f"<g>|h', "a b c d e f g h"], ["..Song.. ", "Song"], ["a".repeat(70), "a".repeat(60)], [" . ", ""]])
      assert.equal(cleanName(text, "track"), name, text);
  });
  test("keeps its ending, and the ending is not in the way while somebody writes", () => {
    assert.deepEqual([fullName("My song", "pads", 121.79), fullName("My song", "pads", 71), fullName("My song", "track"), fullName(" : ", "pads", 90)], ["My song 121.79", "My song 71", "My song - no voice", ""]);
    for (const [name, want, bpm] of [["My song 121.79", "pads", 121.79], ["Psalm 23 71", "pads", 71], ["My song - no voice", "track", undefined]] as const)
      assert.equal(fullName(shortName(name, want, bpm), want, bpm), name);
    assert.deepEqual([shortName("Psalm 23 71", "pads", 71), shortName("Something else", "pads", 71)], ["Psalm 23", "Something else"]);
  });
});

describe("the new name in the file", () => {
  const project = { name: "Old name 90", bpm: 90, productId: "com.mixvibes.user.iPhone.Old%20name%2090.5.0A1B2C3D-0000-4000-8000-00000000000F", sessions: ["8x6.json"] };
  const sound = (n: number) => Uint8Array.from({ length: 5000 + n * 311 }, (_, i) => (i * n * 7) % 251);
  /** the same order as in the engine: the grid, the project, then the sounds */
  const zip = (level: 0 | 6) => zipSync({ "8x6.json": strToU8('{"grids":[]}'), "Old name 90.json": strToU8(JSON.stringify(project)), "samples/01.wav": sound(1), "samples/01.json": strToU8('{"name":"01.wav"}'), "samples/02.wav": sound(2) }, { level });

  for (const level of [0, 6] as const)
    test(`changes only the project (${level ? "packed" : "not packed"})`, () => {
      for (const name of ["A much longer name than before 90", "X 90"]) {
        const old = unzipSync(zip(level)), made = packNamed(zip(level), name), now = unzipSync(made);
        assert.deepEqual(Object.keys(now), ["8x6.json", `${name}.json`, "samples/01.wav", "samples/01.json", "samples/02.wav"]);
        for (const part of Object.keys(old)) if (part !== "Old name 90.json") assert.deepEqual(now[part], old[part], part);
        assert.deepEqual(JSON.parse(strFromU8(now[`${name}.json`])), { ...project, name, productId: `com.mixvibes.user.iPhone.${name.replaceAll(" ", "%20")}.0A1B2C3D-0000-4000-8000-00000000000F` });
        assert.deepEqual(unzipSync(packNamed(made, "Once more 90"))["samples/02.wav"], sound(2), "and it can be changed again");
      }
    });
  test("leaves a file alone that has this name already, or that is not a pack", () => {
    const same = zip(6), other = strToU8("this is not a ZIP, but it is long enough to look at");
    assert.equal(packNamed(same, "Old name 90"), same);
    assert.equal(packNamed(other, "New"), other);
    assert.equal(packNamed(new Uint8Array(0), "New").length, 0);
  });
  test("is the title of an MP3, and the music does not change", () => {
    const music = Uint8Array.from({ length: 3000 }, (_, i) => (i ? (i * 13) % 251 : 0xff));
    const first = trackNamed(music, "Old - no voice"), second = trackNamed(first, `పాట ${"long ".repeat(30)}- no voice`);
    for (const mp3 of [first, second]) assert.deepEqual(mp3.subarray(mp3.length - music.length), music);
    assert.equal(first.length, music.length + 10 + 10 + 1 + "Old - no voice".length, "only one title, whatever was there before");
    assert.match(strFromU8(second.subarray(0, 300), false), /^ID3\u0004.*TIT2/);
    assert.ok(strFromU8(second.subarray(21, second.length - music.length)).startsWith("పాట long"));
  });
});
