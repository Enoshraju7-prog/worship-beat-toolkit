// The private page: only the owner and friends can order, only the helper can work, and nobody empties the store by asking.
import { ask, google, keep, world } from "./setup.ts";
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";

process.env.GOOGLE_CLIENT_ID = "our-site";
const google_ = await google("our-site");
const us = await import("../app/api/us/route.ts"), helper = await import("../app/api/helper/route.ts"), me = await import("../app/api/me/route.ts");
const start = await import("../app/api/start/route.ts"), shop = await import("../app/api/shop/route.ts"), reports = await import("../app/api/reports/route.ts");
const { mailCode } = await import("../lib/google.ts"), { seal } = await import("../lib/keys.ts"), { DAYS } = await import("../lib/us.ts");

const LINK = "https://www.youtube.com/live/abcdefghijk?si=x", ORDER = { do: "add", link: LINK, start: 3835, end: 4440, name: " Song  one ", want: "pads" };
const signIn = async (person: string) => ask(me, { credential: await google_(person) });
const list = () => ask(us);
let n = 0;
const order = async (more: object = {}) => (await ask(us, { ...ORDER, ask: (++n).toString(16).padStart(32, "0"), ...more })) as { code: number; id: string; error?: string };
/** the helper has no browser: no origin, but a key */
const mac = async (message: object, key = seal("helper", "1")) => {
  const r = await helper.POST(new Request("https://site.test/api/helper", { method: "POST", body: JSON.stringify(message), headers: { authorization: `Bearer ${key}` } }));
  return { code: r.status, ...(await r.json()) } as { code: number } & Record<string, any>;
};

beforeEach(async () => {
  world.files.clear(), world.jar.clear(), (world.memory = new Map()), (world.asked = 0), (world.put = undefined);
  process.env.OWNER_ACCOUNTS = mailCode("owner@visitor.test"), process.env.FRIEND_ACCOUNTS = `other-code, ${mailCode("Friend@visitor.test ")}`;
  await signIn("friend");
});

describe("a friend of the owner", () => {
  test("has no limit, but not the shop and not the reports", async () => {
    const { kind, account, left } = await ask(me);
    assert.deepEqual([kind, account, left], ["friend", true, { pads: 999, track: 999 }]);
    for (let i = 0; i < 3; i++) assert.equal((await ask(start, { start: 0, end: 200, name: "Song", want: "pads" })).code, 200);
    assert.equal([...world.machines.values()].at(-1)!.who.startsWith("g-"), true, "the list of servers tells friends apart");
    for (const page of [shop, reports]) assert.equal((await ask(page)).code, 403);
  });
  test("loses that at once when the owner takes the code away", async () => {
    process.env.FRIEND_ACCOUNTS = "";
    assert.equal((await ask(me)).kind, "free");
    assert.equal((await list()).code, 403);
  });
});

describe("the private page", () => {
  test("is only for the owner and friends", async () => {
    for (const person of ["stranger", null]) {
      world.jar.clear();
      if (person) await signIn(person);
      assert.equal((await list()).code, 403);
      assert.equal((await order()).code, 403);
    }
    await signIn("owner");
    assert.equal((await order()).code, 200);
    assert.equal((await ask(us, { ...ORDER }, { origin: "https://other.test" })).code, 403);
    assert.equal((await ask(us, undefined, { "sec-fetch-site": "cross-site" })).code, 403);
  });
  test("a song goes from the page to the helper and back", async () => {
    const { id } = await order();
    let [s] = (await list()).songs;
    assert.deepEqual([s.id, s.video, s.name, s.state, s.start, s.end], [id, "abcdefghijk", "Song one", "waiting", 3835, 4440]);
    assert.equal((await list()).helper, null);

    const { song, wait } = await mac({});
    assert.deepEqual(song, { id, video: "abcdefghijk", start: 3835, end: 4440, name: "Song one", want: "pads", speed: 1, move: 0 });
    assert.ok(wait >= 5);
    assert.equal((await mac({ id, step: "drums", share: 0.4, title: "A video" })).go, true);
    const now = await list();
    assert.deepEqual([now.songs[0].state, now.songs[0].now], ["working", { step: "drums", share: 0.4, title: "A video" }]);
    assert.ok(now.helper < 5000);
    assert.equal((await ask(us, { do: "open", id })).code, 409);

    assert.match((await mac({ id, link: "put" })).link, new RegExp(`/put/songs/${id}$`));
    await mac({ id, name: "Song one 138", bpm: 138 });
    [s] = (await list()).songs;
    assert.deepEqual([s.state, s.made.name, s.made.bpm], ["ready", "Song one 138", 138]);
    assert.match((await ask(us, { do: "open", id })).file, new RegExp(`/get/songs/${id}$`));
  });
  test("every song has a picture of its own, for everybody, and keeps it", async () => {
    const ids = [];
    for (const name of ["Song about a king", "Yesu raju", "Anything", "Something else"]) ids.push((await order({ name })).id);
    const signs = async () => new Map<string, string>((await list()).songs.map((s: any) => [s.id, s.sign])), first = await signs();
    assert.equal(first.get(ids[0]), "crown");
    assert.equal(new Set(first.values()).size, 4);
    await signIn("owner");
    assert.deepEqual(await signs(), first);
    await ask(us, { do: "drop", id: ids[0] }), await mac({}), await mac({ id: ids[1], name: "Yesu raju 92", bpm: 92 });
    for (const id of ids.slice(1)) assert.equal((await signs()).get(id), first.get(id), "the crown is free now, but nobody changes");
    assert.equal(new Set([...(await signs()).values()]).size, 3);
  });
  test("a list from the time before the pictures gets them, and the first change writes them down", async () => {
    for (let i = 0; i < 5; i++) await order({ name: `Song ${i}` });
    const note = JSON.parse(world.files.get("us/songs.json")!.text), look = async () => (await list()).songs.map((s: any) => [s.id, s.sign]);
    for (const e of note.all) delete e.sign;
    world.files.set("us/songs.json", { text: JSON.stringify(note), etag: "old" }), world.memory!.clear();
    const seen = await look();
    assert.equal(new Set(seen.map(([, sign]: string[]) => sign)).size, 5);
    await ask(us, { do: "drop", id: seen[4][0] }); // the oldest one, so all the others would move up
    assert.deepEqual(await look(), seen.slice(0, 4));
    assert.deepEqual(JSON.parse(world.files.get("us/songs.json")!.text).all.map((e: any) => [e.id, e.sign]), seen.slice(0, 4));
  });
  test("without an end the Mac takes the song until it is over, and then the list knows the real end", async () => {
    const { id } = await order({ start: 332, end: 332 + 900, open: true });
    assert.deepEqual((await list()).songs.map((s: { open?: true; end: number }) => [s.open, s.end]), [[true, 1232]]);
    const { song } = await mac({});
    assert.deepEqual([song.start, song.end, "open" in song], [332, 1232, false], "the helper needs no new word for it");
    await mac({ id, name: "Song one 70", bpm: 70, end: 590.6 });
    assert.equal((await list()).songs[0].made.end, 591);
    await order({ open: "yes" });
    assert.equal("open" in (await list()).songs[0], false);
  });
  test("the oldest song comes first, and a page that asks twice gets one song", async () => {
    const word = "a".repeat(32), a = await order({ ask: word }), b = await order();
    assert.equal((await order({ ask: word })).id, a.id);
    assert.equal((await list()).songs.length, 2);
    assert.equal((await mac({})).song.id, a.id);
    await mac({ id: a.id, error: "This video is private." });
    assert.equal((await mac({})).song.id, b.id);
  });
  test("a list of more than 1,000 letters can still be changed: the Mac gets its song, and a song can be cancelled", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push((await order({ name: `A song with quite a long name, number ${i}` })).id);
    assert.ok(world.files.get("us/songs.json")!.text.length > 1024);
    assert.equal((await mac({})).song.id, ids[0]);
    await mac({ id: ids[0], name: "Song one 70", bpm: 70 });
    await ask(us, { do: "drop", id: ids[1] });
    assert.deepEqual((await list()).songs.map((s: { id: string; state: string }) => [s.id, s.state]), [...ids.slice(2).reverse().map((id) => [id, "waiting"]), [ids[0], "ready"]]);
  });
  test("a wrong link or a wrong part is explained", async () => {
    for (const [more, words] of [[{ link: "https://example.com/x" }, "YouTube link"], [{ end: 3840 }, "at least 20"], [{ end: 3835 + 1802 }, "at most 30"], [{ start: "x" }, "start and end"], [{ end: -1 }, "start and end"]] as const) {
      const r = await order(more);
      assert.deepEqual([r.code, r.error!.includes(words)], [400, true], r.error);
    }
    assert.equal((await list()).songs.length, 0);
  });
  test("a file waits in the store until the Mac has it", async () => {
    const word = "b".repeat(32), sound = { do: "add", ask: word, file: true, skip: 57.9, start: 60, end: 260, name: "From a file", want: "track" };
    assert.equal((await ask(us, sound)).code, 409, "the order comes after the file");
    const { put } = await ask(us, { do: "file", ask: word, size: 5000 }), at = put.split("/put/")[1];
    world.files.set(at, { text: "", etag: "1", size: 5000 });
    const { id } = await ask(us, sound);
    assert.equal(at, `sounds/${id}`, "file and order belong together");
    const [s] = (await list()).songs;
    assert.deepEqual([s.file, s.video, s.skip, s.state], [5000, undefined, 57.9, "waiting"]);

    const { song } = await mac({});
    assert.deepEqual(song, { id, file: true, skip: 57.9, start: 60, end: 260, name: "From a file", want: "track", speed: 1, move: 0 });
    assert.match((await mac({ id, link: "get" })).link, new RegExp(`/get/sounds/${id}$`));
    await mac({ id, have: true });
    assert.equal(world.files.has(at), false);
    assert.equal((await ask(us, { ...sound, ask: "c".repeat(32), skip: 61 })).code, 400);
  });
  test("a deleted song takes its waiting file with it", async () => {
    const word = "d".repeat(32), { put } = await ask(us, { do: "file", ask: word, size: 10 }), at = put.split("/put/")[1];
    world.files.set(at, { text: "x", etag: "1" });
    const { id } = await order({ ask: word, link: undefined, file: true });
    await ask(us, { do: "drop", id });
    assert.equal(world.files.has(at), false);
  });
  test("the waiting files cannot fill the store", async () => {
    const MB = 1 << 20, may = async (size: unknown) => (await ask(us, { do: "file", ask: "e".repeat(32), size })).code;
    assert.deepEqual([await may(160 * MB), await may(161 * MB), await may(0), await may("x")], [200, 413, 413, 413]);
    for (const word of ["1", "2"]) {
      const { put } = await ask(us, { do: "file", ask: word.repeat(32), size: 150 * MB });
      world.files.set(put.split("/put/")[1], { text: "", etag: "1", size: 150 * MB });
      assert.equal((await order({ ask: word.repeat(32), link: undefined, file: true })).code, 200);
    }
    assert.deepEqual([await may(20 * MB), await may(21 * MB)], [200, 413]);
    await mac({}); // the Mac takes the first one
    assert.equal(await may(150 * MB), 200);
  });
  test("a correction that works replaces the file, one that fails leaves the song as it was", async () => {
    const { id } = await order();
    await mac({}), await mac({ id, name: "Song 69", bpm: 69 });
    assert.equal((await ask(us, { do: "again", id, speed: 2, move: -1 })).code, 200);
    const { song } = await mac({});
    assert.deepEqual([song.id, song.speed, song.move], [id, 2, -1]);
    await mac({ id, name: "Song 138", bpm: 138 });
    let [s] = (await list()).songs;
    assert.deepEqual([s.state, s.made.name, s.made.speed, s.made.move], ["ready", "Song 138", 2, -1]);
    await ask(us, { do: "again", id, speed: 2, move: 5 }), await mac({}), await mac({ id, error: "No steady drum beat was found." });
    [s] = (await list()).songs;
    assert.deepEqual([s.state, s.error, s.speed, s.move, s.made.name], ["ready", "No steady drum beat was found.", 2, -1, "Song 138"]);
    for (const bad of [{ speed: 3 }, { move: 9 }, { move: 0.5 }]) assert.equal((await ask(us, { do: "again", id, ...bad })).code, 400);
  });
  test("a song that failed can be tried again, or deleted with its file", async () => {
    const { id } = await order();
    await mac({}), await mac({ id, error: "This video is private." });
    assert.deepEqual((await list()).songs.map((s: any) => [s.state, s.error]), [["failed", "This video is private."]]);
    await ask(us, { do: "again", id });
    assert.equal((await mac({})).song.id, id);
    world.files.set(`songs/${id}`, { text: "x", etag: "1" });
    await ask(us, { do: "drop", id });
    assert.deepEqual([(await list()).songs.length, world.files.has(`songs/${id}`)], [0, false]);
    assert.equal((await mac({ id, step: "pads", share: 0 })).go, false, "the helper stops when nobody wants the song any more");
    for (const link of ["get", "put"]) assert.deepEqual(await mac({ id, link }), { code: 200, go: false });
  });
  test("when the helper was stopped in the middle of a song, it starts that song again", async () => {
    const { id } = await order();
    assert.equal((await mac({})).song.id, id);
    assert.equal((await mac({})).song.id, id, "it asks for work, so it is not making this one");
    await mac({ id, name: "Song one 138", bpm: 138 });
    assert.equal((await mac({})).song, null, "a finished song is not made twice");
  });
  test("a song does not get stuck when the fast memory is a moment behind", async () => {
    const { id } = await order(), old = structuredClone(world.memory!.get("us"));
    await mac({});
    world.memory!.set("us", old); // here the song still waits, although the helper has it already
    assert.equal((await mac({ id, step: "drums", share: 0.1 })).go, true);
    assert.match((await mac({ id, link: "put" })).link, /put/);
    await ask(us, { do: "drop", id });
    world.memory!.set("us", old);
    assert.equal((await mac({ id, step: "drums", share: 0.2 })).go, false, "deleted is deleted, whatever the old copy says");
  });
  test("old songs leave the list, and it cannot grow without end", async () => {
    const { id } = await order(), note = JSON.parse(world.files.get("us/songs.json")!.text);
    note.all[0].at -= (DAYS + 1) * 86_400_000;
    world.files.set("us/songs.json", { text: JSON.stringify(note), etag: "old" }), world.memory!.clear();
    assert.equal((await list()).songs.some((s: any) => s.id === id), false);
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await order()).code);
    assert.deepEqual(codes.slice(-3), [200, 429, 429]);
  });
});

describe("a report from the private page", () => {
  const DONE = { name: "Song 90", bpm: 90, end: 4440 };
  /** a song that the Mac has finished */
  const finished = async (more: object = {}) => {
    const { id } = await order(more);
    await mac({});
    keep(id), await mac({ id, ...DONE });
    return id;
  };
  const say = (id: string, more: object = {}) => ask(us, { do: "report", id, wrong: ["loop", "nonsense"], words: " The loop of pad 1 jumps. ", ...more });
  const all = async () => (await signIn("owner"), (await ask(reports)).all as Record<string, any>[]);

  test("keeps the words and the finished file, and nobody has to send the song", async () => {
    const id = await finished(), r = await say(id);
    assert.deepEqual([r.code, r.open, r.sound, r.beat], [200, 1, undefined, undefined]);
    assert.deepEqual(world.files.get(`reports/${id}/beat`), world.files.get(`songs/${id}`));
    assert.ok((await list()).songs[0].report.at, "the list shows it, so nobody reports it twice");
    const [one] = await all();
    assert.deepEqual([one.id, one.us, one.urgent, one.wrong, one.words, one.order.video, one.order.start, one.result.bpm], [id, true, undefined, ["loop"], "The loop of pad 1 jumps.", "abcdefghijk", 3835, 90]);
  });
  test("a very urgent one comes first, and the others are counted together", async () => {
    const urgent = await finished(), second = await finished();
    assert.equal((await say(urgent, { urgent: true })).open, 1);
    assert.equal((await say(second)).open, 2);
    assert.equal((await say(second, { words: "I know it better now." })).open, 2, "a song counts once");
    assert.deepEqual((await all()).map((r) => [r.id, r.urgent]), [[urgent, true], [second, undefined]]);
  });
  test("after the repair it does not count any more, and the song can be made again", async () => {
    const id = await finished();
    await say(id), await signIn("owner");
    assert.equal((await ask(reports, { do: "fixed", id })).code, 200);
    assert.deepEqual([(await all())[0].fixed, !!(await list()).songs[0].report.fixed], [true, true]);
    assert.equal((await ask(us, { do: "again", id })).code, 200);
    assert.equal((await list()).songs[0].report, undefined);
    await mac({}), await mac({ id, ...DONE });
    assert.equal((await say(id)).open, 1, "still wrong: it waits again");
    assert.equal((await all())[0].fixed, false);
  });
  test("a song that failed can be reported without a word, a finished one cannot", async () => {
    const { id } = await order();
    await mac({}), await mac({ id, error: "There are no drums in this part." });
    assert.equal((await say(id, { wrong: [], words: "" })).code, 200);
    assert.equal((await all())[0].said, "There are no drums in this part.");
    assert.equal((await say(await finished(), { wrong: [], words: " " })).code, 400);
  });
  test("is only for the owner and friends, and only for a song in the list", async () => {
    const id = await finished();
    assert.equal((await say("beats-000000000000000000")).code, 404);
    await signIn("stranger");
    assert.equal((await say(id)).code, 403);
    assert.equal([...world.files.keys()].some((f) => f.startsWith("reports/")), false);
  });
});

describe("the helper", () => {
  test("needs the right key", async () => {
    for (const key of ["", "1", "1.nonsense", seal("owner", "me"), seal("helper", "2")]) assert.equal((await mac({}, key)).code, 401);
    process.env.HELPER_KEY_NUMBER = "2"; // the old key was lost
    assert.equal((await mac({})).code, 401);
    assert.equal((await mac({}, seal("helper", "2"))).code, 200);
    delete process.env.HELPER_KEY_NUMBER;
  });
  test("may ask all day: the store is hardly used", async () => {
    const { id } = await order();
    await mac({}), await mac({ id, name: "Song 90", bpm: 90 });
    assert.equal((await mac({})).wait, 10);
    const old = world.memory!.get("us") as { all: { at: number; made: { at: number } }[] };
    old.all[0].at -= 2 * 3_600_000, old.all[0].made.at -= 2 * 3_600_000;
    assert.equal((await mac({})).wait, 30, "nobody has used the page for an hour");
    world.asked = 0;
    for (let i = 0; i < 200; i++) assert.equal((await mac({})).cold, false), await list();
    assert.equal(world.asked, 0);
  });
  test("is told to slow down when the fast memory does not work, and songs still arrive", async () => {
    world.memory = null;
    const { id } = await order();
    const { song, cold } = await mac({});
    assert.deepEqual([song.id, cold], [id, true]);
    assert.deepEqual([(await mac({ id, step: "drums", share: 0.5 })).cold, (await list()).cold], [true, true]);
    await mac({ id, name: "Song 90", bpm: 90 });
    assert.equal((await list()).songs[0].state, "ready");
  });
  test("two changes at the same moment are both kept", async () => {
    const { id } = await order();
    await mac({});
    world.put = async () => ((world.put = undefined), void (await order({ name: "Second" }))); // somebody orders while the helper says it is done
    await mac({ id, name: "Song 90", bpm: 90 });
    const { songs } = await list();
    assert.deepEqual(songs.map((s: any) => [s.name, s.state]), [["Second", "waiting"], ["Song one", "ready"]]);
    assert.equal((await mac({})).song.name, "Second", "and the helper sees the new one at once");
  });
});
