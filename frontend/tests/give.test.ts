// Sharing a finished file: the menu of the device, or a download.
import assert from "node:assert/strict";
import { test } from "node:test";
import { give } from "../lib/give.ts";

const file = new File(["x"], "Song.rmxl"), fails = (name: string) => async () => { throw Object.assign(new Error(name), { name }); };

test("a phone opens its share menu with the file itself", async () => {
  let got: ShareData | undefined;
  assert.equal(await give(file, false, { canShare: () => true, share: async (d) => void (got = d) }), "sent");
  assert.equal(got?.files?.[0].name, "Song.rmxl");
});

test("closing the menu is no mistake, and a late menu asks for one more tap", async () => {
  assert.equal(await give(file, false, { canShare: () => true, share: fails("AbortError") }), "stopped");
  assert.equal(await give(file, false, { canShare: () => true, share: fails("NotAllowedError") }), "tap");
});

test("without such a menu the file is saved", async () => {
  assert.equal(await give(file, false, {}), "none");
  assert.equal(await give(file, false, { canShare: () => false, share: async () => {} }), "none");
  assert.equal(await give(file, false, { canShare: () => true, share: fails("DataError") }), "none");
});

test("Chrome promises an .rmxl and then refuses it: the file is saved, and nobody taps in vain", async () => {
  const chrome = { canShare: () => true, share: fails("NotAllowedError") };
  assert.equal(await give(file, false, { ...chrome, userActivation: { isActive: true } }), "none"); // the tap was fresh, so it was not the tap
  assert.equal(await give(file, false, { ...chrome, userActivation: { isActive: false } }), "tap");
  assert.equal(await give(file, true, { ...chrome, userActivation: { isActive: false } }), "none"); // never ask a second time
  assert.equal(await give(file, false, { ...chrome, userAgentData: {}, userActivation: { isActive: false } }), "none"); // not even once
  assert.equal(await give(new File(["x"], "Song.mp3"), false, { ...chrome, userAgentData: {}, share: async () => {} }), "sent"); // an MP3 is fine
});
