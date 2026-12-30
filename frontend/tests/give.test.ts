// Sharing a finished file: the menu of the device, or a download.
import assert from "node:assert/strict";
import { test } from "node:test";
import { give } from "../lib/give.ts";

const file = new File(["x"], "Song.rmxl"), fails = (name: string) => async () => { throw Object.assign(new Error(name), { name }); };

test("a phone opens its share menu with the file itself", async () => {
  let got: ShareData | undefined;
  assert.equal(await give(file, { canShare: () => true, share: async (d) => void (got = d) }), "sent");
  assert.equal(got?.files?.[0].name, "Song.rmxl");
});

test("closing the menu is no mistake, and a late menu asks for one more tap", async () => {
  assert.equal(await give(file, { canShare: () => true, share: fails("AbortError") }), "stopped");
  assert.equal(await give(file, { canShare: () => true, share: fails("NotAllowedError") }), "tap");
});

test("without such a menu the file is saved", async () => {
  assert.equal(await give(file, {}), "none");
  assert.equal(await give(file, { canShare: () => false, share: async () => {} }), "none");
  assert.equal(await give(file, { canShare: () => true, share: fails("DataError") }), "none");
});
