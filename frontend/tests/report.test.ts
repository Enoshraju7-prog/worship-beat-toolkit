// "The beat is wrong": the visitor sends the song, the beat and some words. Only the owner can read them, and they never fill the store.
import { ask, keep, world } from "./setup.ts";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const report = await import("../app/api/report/route.ts"), reports = await import("../app/api/reports/route.ts"), start = await import("../app/api/start/route.ts");
const { seal } = await import("../lib/keys.ts"), { DAYS, folderOf } = await import("../lib/report.ts");
const RESULT = { name: "Song 90", bpm: 90, speed: 2, move: 1 }, ORDER = { start: 60, end: 260, name: "Song", skip: 58 };

/** a song that somebody has started */
async function song() {
  world.machines.clear(), world.jar.clear();
  world.ip = `49.37.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const { id, key } = await ask(start, { start: 60, end: 260, name: "Song" });
  return { id, key } as { id: string; key: string };
}
const say = (s: object, more: object = {}) => ask(report, { ...s, want: "pads", wrong: ["speed"], words: "Too fast.", order: ORDER, result: RESULT, ...more });
const owner = () => world.jar.set("owner", seal("owner", "me"));

beforeEach(() => (world.files.clear(), world.jar.clear(), (world.put = undefined)));

test("the words and the beat are kept, and the page may send the sound, nothing else", async () => {
  const s = await song();
  keep(s.id);
  const r = await say(s, { wrong: ["speed", "loop", "nonsense"] });
  assert.equal(r.code, 200);
  assert.match(r.sound, new RegExp(`/put/reports/${s.id}/sound$`));
  assert.equal(r.beat, undefined, "the beat was still in the store, so nobody has to send it");
  assert.deepEqual(world.files.get(`reports/${s.id}/beat`), world.files.get(`songs/${s.id}`));
  owner();
  const [one] = (await ask(reports)).all;
  assert.deepEqual([one.id, one.wrong, one.words, one.order, one.result, one.sound], [s.id, ["speed", "loop"], "Too fast.", ORDER, RESULT, 0]);
  assert.ok(one.beat > 0 && Date.now() - one.at < 5000);
});
test("days later the finished song is gone from the store: the page is asked for the beat too", async () => {
  const r = await say(await song());
  assert.ok(r.sound && r.beat);
});
test("nothing was made: there is no beat to send, and the message of the page is enough", async () => {
  const r = await say(await song(), { wrong: [], words: "", result: undefined, said: "There are no drums in this part." });
  assert.ok(r.sound && !r.beat);
});
test("a second report about the same song replaces the first", async () => {
  const s = await song();
  await say(s), await say(s, { words: "Now I know it better." });
  owner();
  const { all } = await ask(reports);
  assert.deepEqual(all.map((r: { words: string }) => r.words), ["Now I know it better."]);
});
test("the second report brings the file of that moment, because the song can be another one by now", async () => {
  const s = await song();
  keep(s.id), await say(s);
  keep(s.id, undefined, "the corrected pads"), await say(s, { words: "Still not right." });
  assert.match(world.files.get(`reports/${s.id}/beat`)!.text, /the corrected pads$/);
  world.files.delete(`songs/${s.id}`); // days later
  assert.equal((await say(s)).beat, undefined, "the file from before is better than none");
});
test("a second report of a song gets its own folder on the owner's computer", () => {
  const there: Record<string, number> = {}, at = Date.parse("2027-01-02T12:00:00Z"), id = "beats-0123456789ab123456", folder = (at: number) => folderOf({ id, at }, (f) => there[f] ?? null);
  assert.equal(folder(at), "2027-01-02-123456");
  there["2027-01-02-123456"] = at;
  assert.equal(folder(at), "2027-01-02-123456", "it is here already");
  assert.equal(folder(at + 60_000), "2027-01-02-123456-2");
  there["2027-01-02-123456-2"] = at + 60_000;
  assert.deepEqual([folder(at), folder(at + 60_000), folder(at + 120_000)], ["2027-01-02-123456", "2027-01-02-123456-2", "2027-01-02-123456-3"]);
});
test("only for a song that the visitor made, and only with a word about it", async () => {
  const s = await song(), other = await song();
  for (const bad of [{ ...s, key: other.key }, { ...s, key: "" }, { id: "../../people", key: s.key }]) assert.equal((await say(bad)).code, 403);
  assert.equal((await ask(report, { ...s, wrong: ["speed"] }, { origin: "https://other.test" })).code, 403);
  assert.equal((await say(s, { wrong: [], words: "  " })).code, 400);
  assert.equal([...world.files.keys()].filter((f) => f.startsWith("reports/")).length, 0);
});
test("long words are cut, and a strange result does no harm", async () => {
  const s = await song();
  await say(s, { words: "x".repeat(3000), order: { start: "a", name: 5 }, result: "text" });
  owner();
  const [one] = (await ask(reports)).all;
  assert.deepEqual([one.words.length, one.order, one.result], [500, { start: 0, end: 0, name: "5" }, undefined]);
});
test("the reports never fill the store: then only the words are kept, and at last nothing", async () => {
  const s = await song(), old = (i: number, size: number) => world.files.set(`reports/beats-${String(i).padStart(18, "0")}/sound`, { text: "", etag: "x", size });
  for (let i = 0; i < 9; i++) old(i, 50 << 20);
  const r = await say(s);
  assert.deepEqual([r.code, r.sound, r.beat], [200, undefined, undefined]);
  assert.ok(world.files.has(`reports/${s.id}/note.json`));
  for (let i = 0; i < 160; i++) old(i, 10);
  assert.equal((await say(await song())).code, 503);
});
test("only the owner sees, hears and deletes them", async () => {
  const s = await song();
  await say(s);
  for (const call of [() => ask(reports), () => ask(reports, { do: "open", id: s.id }), () => ask(reports, { do: "delete", id: s.id })]) assert.equal((await call()).code, 403);
  owner();
  assert.match((await ask(reports, { do: "open", id: s.id })).sound, new RegExp(`/get/reports/${s.id}/sound$`));
  assert.equal((await ask(reports, { do: "delete", id: "../people" })).code, 404);
  assert.equal((await ask(reports, { do: "delete", id: s.id })).code, 200);
  assert.deepEqual((await ask(reports)).all, []);
});
test("a stranger cannot make it urgent, and does not hear how many reports there are. The owner can", async () => {
  const s = await song(), r = await say(s, { urgent: true });
  assert.deepEqual([r.code, r.open], [200, undefined]);
  owner();
  assert.equal((await ask(reports)).all[0].urgent, undefined);
  assert.equal((await say(s, { urgent: true })).open, 1);
  assert.equal((await ask(reports)).all[0].urgent, true);
});
test("the days on the page are the days in the store", () => assert.ok(DAYS >= 30 && DAYS <= 60)); // above 60 the store counts it twice
