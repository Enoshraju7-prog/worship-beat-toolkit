// A finished song has to open at once and to be sent at once, also on a slow line, and also when that line breaks.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { Coming, follow } from "../lib/coming.ts";
import type { Status } from "../lib/talk.ts";

// --------------------------------------------------------------
// The store, the line and this device, all pretended
// --------------------------------------------------------------
type Kept = { data: Uint8Array; mark: string };
const store = new Map<string, Kept>(), asked: string[] = [];
/** most = so many bytes come through before the line breaks, then `broke` is called. ranges = the browser may ask for a part. old = so many links do not work any more */
const GOOD = { most: Infinity, piece: 1000, ranges: true, open: true, old: 0, wait: 0, broke: () => {} };
let line = { ...GOOD };
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));

const put = (id: string, size = 10_000, first = 0) => {
  const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 7 + first) % 251), song = { state: "done", version: 1, error: null, result: { name: `Söng ${id}`, start: 0, end: 60, size } } as unknown as Status;
  store.set(id, { data: new Uint8Array(Buffer.concat([Buffer.from(`${JSON.stringify(song)}\n`), bytes])), mark: `${first}` });
  return bytes;
};
globalThis.fetch = (async (url: string, how: RequestInit = {}) => {
  if (url === "/api/us") {
    const { id: song, version } = JSON.parse(String(how.body)) as { id: string; version: number }, id = version > 1 ? `${song}-v${version}` : song;
    if (!line.open) throw new TypeError("Load failed");
    return store.has(id) ? Response.json({ file: `https://store.test/${id}` }) : Response.json({ error: "This song is not finished yet." }, { status: 409 });
  }
  const id = url.split("/").pop()!, range = new Headers(how.headers).get("range"), from = Number(range?.match(/bytes=(\d+)-/)?.[1] ?? 0);
  asked.push(range ? `${id} from ${from}` : id);
  if (!line.open || (range && !line.ranges)) throw new TypeError("Load failed");
  if (line.old-- > 0) return new Response("", { status: 403 });
  const { data, mark } = store.get(id)!, part = data.subarray(from);
  let at = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(to) {
      if (line.wait) await nap(line.wait);
      if (how.signal?.aborted) return to.error(new DOMException("", "AbortError"));
      if (at >= part.length) return to.close();
      if (at >= line.most) return line.broke(), to.error(new TypeError("network error"));
      to.enqueue(part.slice(at, (at += line.piece)));
    },
  });
  return new Response(body, { status: range ? 206 : 200, headers: { "last-modified": mark } });
}) as typeof fetch;

const boxes = new Map<string, Map<string, Response>>();
const CACHES = {
  open: async (name: string) => {
    const box = boxes.get(name) ?? boxes.set(name, new Map()).get(name)!, full = (k: string | Request) => new URL(typeof k === "string" ? k : k.url, "https://site.test").href;
    return { match: async (k: string) => box.get(full(k))?.clone(), put: async (k: string, r: Response) => void box.set(full(k), r), delete: async (k: string | Request) => box.delete(full(k)), keys: async () => [...box.keys()].map((url) => ({ url })) };
  },
  delete: async (name: string) => boxes.delete(name),
};
const notes: Record<string, string> = {};
Object.assign(globalThis, { localStorage: new Proxy(notes, { get: (o, k: string) => (k === "removeItem" ? (x: string) => delete o[x] : o[k]) }) });
const { AHEAD, ahead, fetchNow, forgetAll, later, percent } = await import("../lib/ahead.ts"), { keepList, lastList } = await import("../lib/device.ts");

const entry = (id: string, at = 1) => ({ id, made: { at } });
const kept = () => [...(boxes.get("our-songs")?.keys() ?? [])].map((k) => k.split("/our-songs/")[1]).sort();
const until = async (test: () => boolean) => { for (let i = 0; i < 400 && !test(); i++) await nap(5); assert.ok(test(), "this did not happen"); };

beforeEach(() => {
  forgetAll();
  store.clear(), boxes.clear(), (asked.length = 0);
  (globalThis as { caches?: unknown }).caches = CACHES;
  line = { ...GOOD };
});

// --------------------------------------------------------------
describe("a song on its way", () => {
  const go = (c: Coming, tries = 6) => follow(c, async () => "https://store.test/a", { pause: 1, tries });

  test("says what is in it before the file is here", async () => {
    const bytes = put("a"), c = new Coming(), seen: string[] = [];
    c.watch(() => seen.push(`${c.song?.result?.name} ${Math.round(c.share * 100)}`));
    assert.equal(await go(c), true);
    assert.equal(seen[0].startsWith("Söng a ") && Number(seen[0].split(" ")[2]) < 15, true, seen[0]);
    assert.deepEqual([seen.at(-1), c.whole, c.have], ["Söng a 100", true, 10_000]);
    assert.deepEqual(c.bytes, bytes);
    assert.deepEqual(asked, ["a"]);
  });
  test("the first line may come in pieces", async () => {
    const bytes = put("a", 50), c = new Coming();
    line.piece = 3;
    assert.equal(await go(c), true);
    assert.deepEqual([c.song?.result?.name, c.bytes], ["Söng a", bytes]);
  });
  test("goes on where the line broke, and gets no byte twice", async () => {
    const bytes = put("a"), c = new Coming();
    line.most = 3000;
    assert.equal(await go(c), true);
    assert.deepEqual(c.bytes, bytes);
    assert.deepEqual(asked, ["a", "a from 3000", "a from 6000", "a from 9000"]);
  });
  test("a browser that may not ask for a part gets all of it once more", async () => {
    const bytes = put("a"), c = new Coming();
    line = { ...GOOD, most: 6000, ranges: false, broke: () => (line.most = Infinity) };
    assert.equal(await go(c), true);
    assert.deepEqual(c.bytes, bytes);
    assert.deepEqual(asked, ["a", "a from 6000", "a"]);
  });
  test("begins again when the song was corrected meanwhile", async () => {
    for (const ranges of [true, false]) {
      put("a");
      const c = new Coming();
      let bytes: Uint8Array;
      line = { ...GOOD, most: 4000, ranges, broke: () => ((bytes = put("a", 8000, 5)), (line.most = Infinity)) };
      assert.equal(await go(c), true);
      assert.deepEqual([c.bytes, c.whole], [bytes!, true]);
    }
  });
  test("asks for a new link when the old one does not work any more", async () => {
    const bytes = put("a"), c = new Coming();
    let links = 0;
    line.old = 1;
    assert.equal(await follow(c, async () => (links++, "https://store.test/a"), { pause: 1 }), true);
    assert.deepEqual([links, c.bytes], [2, bytes]);
  });
  test("gives up after a while, and stops when it should", async () => {
    put("a");
    line.open = false;
    assert.equal(await go(new Coming(), 3), false);
    assert.equal(asked.length, 3);
    line = { ...line, open: true, wait: 5 };
    const c = new Coming(), halt = new AbortController(), all = follow(c, async () => "https://store.test/a", { stop: halt.signal, pause: 1 });
    await until(() => c.at > 2000);
    halt.abort();
    assert.equal(await all, false);
    assert.ok(c.at > 2000 && !c.whole, "what is here stays here");
  });
});

// --------------------------------------------------------------
describe("the songs of the private page", () => {
  test("the newest ones come by themselves, one after the other", async () => {
    const all = ["a", "b", "c", "d", "e"];
    all.forEach((id) => put(id));
    await ahead([...all.map((id, i) => entry(id, 10 - i)), { id: "waits" }]);
    await until(() => kept().length === AHEAD);
    await nap(20);
    assert.deepEqual(asked, ["a", "b", "c"], "the newest first, and no more than these");
    asked.length = 0;
    await ahead(all.map((id, i) => entry(id, 10 - i)));
    await nap(20);
    assert.deepEqual(asked, [], "what is here is not fetched again");
  });
  test("a song that is here opens and is sent without the internet", async () => {
    const bytes = put("a");
    await ahead([entry("a")]);
    await until(() => kept().length === 1);
    (line.open = false), (asked.length = 0);
    const made = await fetchNow(entry("a")).file();
    assert.deepEqual([made.result.name, made.bytes, asked], ["Söng a", bytes, []]);
    assert.equal(percent(entry("a")), null);
  });
  test("a tapped song goes first, and the others go on later where they were", async () => {
    ["a", "b"].forEach((id) => put(id, 40_000));
    line.wait = 2;
    await ahead([entry("a", 2)]);
    await until(() => (percent(entry("a", 2)) ?? 0) > 10);
    const way = fetchNow(entry("b", 1)), a = percent(entry("a", 2))!;
    assert.equal((await way.file(false)).result.name, "Söng b", "it opens before all of it is here");
    assert.equal(way.coming.whole, false);
    await way.file();
    assert.ok(percent(entry("a", 2))! <= a + 5, "the other one has waited");
    await until(() => kept().length === 2);
    assert.deepEqual([asked[0], asked[1], asked[2].startsWith("a from ")], ["a", "b", true]);
  });
  test("two taps on the same song fetch it once", async () => {
    put("a", 40_000);
    line.wait = 1;
    await Promise.all([fetchNow(entry("a")).file(), fetchNow(entry("a")).file(), ahead([entry("a")])]);
    assert.deepEqual(asked, ["a"]);
  });
  test("going back to the list lets the newest one go first again", async () => {
    ["a", "b"].forEach((id) => put(id, 60_000));
    line.wait = 2;
    const way = fetchNow(entry("b", 1));
    await ahead([entry("a", 2), entry("b", 1)]);
    await way.file(false);
    later(way);
    await until(() => (percent(entry("a", 2)) ?? 0) > 0);
    assert.equal(way.coming.whole, false);
    await until(() => kept().length === 2);
  });
  test("a corrected or deleted song leaves this device", async () => {
    ["a", "b"].forEach((id) => put(id));
    await ahead([entry("a"), entry("b")]);
    await until(() => kept().length === 2);
    const bytes = put("a", 9000, 3);
    await ahead([entry("a", 2)]);
    await until(() => kept().join() === "a/2");
    assert.deepEqual((await fetchNow(entry("a", 2)).file()).bytes, bytes);
  });
  test("both versions of a song stay here, so changing between them needs no internet", async () => {
    const one = put("a"), two = put("a-v2", 9000, 3), now = { id: "a", made: { n: 2, at: 2 }, others: [{ at: 1 }] }, before = { id: "a", made: { at: 1 }, others: [{ n: 2, at: 2 }] };
    await ahead([entry("a")]);
    await until(() => kept().length === 1);
    await ahead([now]);
    await until(() => kept().join() === "a/1,a/2");
    line.open = false;
    assert.deepEqual([(await fetchNow(before).file()).bytes, (await fetchNow(now).file()).bytes], [one, two]);
    await ahead([before]);
    assert.deepEqual(kept(), ["a/1", "a/2"]);
  });
  test("an older version comes only when somebody chooses it", async () => {
    put("a"), put("a-v2");
    await ahead([{ id: "a", made: { n: 2, at: 2 }, others: [{ at: 1 }] }]);
    await until(() => kept().length === 1);
    await nap(20);
    assert.deepEqual(asked, ["a-v2"]);
  });
  test("says why a song does not come, and tries again when asked", async () => {
    await assert.rejects(fetchNow(entry("gone")).file(), /not finished yet/);
    put("a", 40_000);
    line.wait = 2;
    const way = fetchNow(entry("a"));
    await way.file(false);
    await ahead([]);
    await assert.rejects(way.file(), /not in the list any more/);
    const again = fetchNow(entry("a"));
    await again.file(false);
    await ahead([entry("a", 2)]);
    await assert.rejects(again.file(), /just changed/);
  });
  test("a device that keeps nothing still has the song until the page is closed", async () => {
    (globalThis as { caches?: unknown }).caches = undefined;
    const bytes = put("a");
    await ahead([entry("a")]);
    await until(() => percent(entry("a")) === null);
    line.open = false;
    assert.deepEqual((await fetchNow(entry("a")).file()).bytes, bytes);
  });
  test("a damaged copy is fetched again", async () => {
    const bytes = put("a");
    await (await CACHES.open("our-songs")).put("/our-songs/a/1", new Response("{broken\nx"));
    assert.deepEqual((await fetchNow(entry("a")).file()).bytes, bytes);
  });
  test("nothing stays here after signing out", async () => {
    ["a", "b"].forEach((id) => put(id, 40_000));
    keepList([{ id: "a" }]);
    await ahead([entry("a", 2)]);
    await until(() => kept().length === 1);
    line.wait = 2;
    await ahead([entry("a", 2), entry("b", 1)]);
    await until(() => (percent(entry("b", 1)) ?? 0) > 10);
    assert.deepEqual(lastList(), [{ id: "a" }]);
    forgetAll();
    await nap(150);
    assert.deepEqual([kept(), lastList(), percent(entry("b", 1))], [[], null, null]);
  });
});
