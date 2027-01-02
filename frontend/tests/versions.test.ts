// Which songs were made before the last repair? The page offers to make those again.
import assert from "node:assert/strict";
import { test } from "node:test";
import { lastMade, nextNumber, number, outdated, versions, type Version } from "../lib/versions.ts";

const v = (at: number, tool?: string, n?: number): Version => ({ at, name: "Song 90", speed: 1, move: 0, ...(tool && { tool }), ...(n && { n }) });

test("the versions have an order and a number, whichever is in use", () => {
  const s = { made: v(1), others: [v(3, "c", 3), v(2, "b", 2)] };
  assert.deepEqual([versions(s).map(number), lastMade(s), versions({}), lastMade({})], [[1, 2, 3], 3, [], 0]);
  assert.deepEqual([nextNumber(s, "c"), nextNumber(s, "d"), nextNumber({}, "d"), nextNumber({ made: v(1) }), nextNumber({ made: v(1) }, "a")], [3, 4, 1, 1, 2]);
});
test("a song is outdated when the same kind of song was made with a newer engine since then", () => {
  const old = { want: "pads", made: v(1) }, track = { want: "track", made: v(2, "t") }, fresh = { want: "pads", made: v(5, "b") }, both = { want: "pads", made: v(3, "a"), others: [v(6, "b", 2)] }, waits = { want: "pads" };
  assert.deepEqual([old, track, waits].map((s) => outdated(s, [old, track, waits])), [false, false, false], "nobody knows of a newer one");
  const all = [old, track, fresh, both, waits];
  assert.deepEqual(all.map((s) => outdated(s, all)).slice(0, 4), [true, false, false, false], "with version 2 from the newest engine nothing is missing, also when version 1 is in use");
});
