// One song is free with pads, and one without the voice. A private window, a cleared browser, two windows at once or a forged cookie
// must not give another one.
import { ask, google, world } from "./setup.ts";
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";

const card = await google("our-site"); // before the routes, they read the address of Google's keys once
const start = await import("../app/api/start/route.ts"), open = await import("../app/api/open/route.ts"), me = await import("../app/api/me/route.ts"), stop = await import("../app/api/stop/route.ts");
const { seal, statusKey } = await import("../lib/keys.ts"), { mailCode } = await import("../lib/google.ts");
const SONG = { start: 0, end: 200, name: "Song" };

/** a whole song: start the machine, let it finish, fetch the key of the file */
async function make(want = "pads") {
  const s = await ask(start, { ...SONG, want });
  if (s.code !== 200) return s;
  world.machines.get(s.id)!.done = true;
  return { ...(await ask(open, { id: s.id, key: s.key })), id: s.id, key: s.key };
}
const privateWindow = () => world.jar.clear();

beforeEach(() => {
  world.jar.clear(), world.files.clear(), world.machines.clear();
  world.ip = "49.37.1.1";
  world.put = undefined;
  delete process.env.GOOGLE_CLIENT_ID, delete process.env.OWNER_ACCOUNTS, delete process.env.PRIMARY_OWNER_EMAIL;
});

describe("without Google sign-in: one song for one internet connection", () => {
  test("the first song is given, the second is not, a private window does not help", async () => {
    const first = await make();
    assert.equal(first.code, 200);
    assert.ok(first.pack);
    assert.equal((await ask(me)).left.pads, 0);
    const again = await make();
    assert.equal(again.code, 402);
    assert.equal(again.plan, true);
    privateWindow();
    assert.equal((await ask(me)).left.pads, 0);
    assert.equal((await make()).code, 402);
  });
  test("the other tab has its own free song, and the device remembers both", async () => {
    await make("track");
    assert.deepEqual((await ask(me)).left, { pads: 1, track: 0 });
    assert.equal((await make()).code, 200);
    world.ip = "106.51.7.7"; // only the cookie is left now
    assert.deepEqual((await ask(me)).left, { pads: 0, track: 0 });
    for (const want of ["pads", "track"]) assert.equal((await make(want)).code, 402);
  });
  test("another connection with the same browser does not help either, a new person there gets a song", async () => {
    await make();
    world.ip = "106.51.7.7";
    assert.equal((await make()).code, 402);
    privateWindow();
    assert.equal((await make()).code, 200);
  });
  test("the same home on the new kind of address stays one home", async () => {
    world.ip = "2405:201:c00a:1::1";
    await make();
    privateWindow();
    world.ip = "2405:201:c00a:1:ffff:1:2:3";
    assert.equal((await make()).code, 402);
  });
});

describe("with Google sign-in: one song in each tab for one account", () => {
  const signIn = async (who: string, change = {}) => ask(me, { credential: await card(who, change) });
  beforeEach(() => void (process.env.GOOGLE_CLIENT_ID = "our-site"));

  test("nobody makes a song without signing in", async () => {
    const r = await make();
    assert.equal(r.code, 401);
    assert.equal(r.signin, true);
  });
  test("private window and another phone: the account has used its song", async () => {
    assert.equal((await signIn("111")).code, 200);
    assert.equal((await make()).code, 200);
    privateWindow();
    world.ip = "106.51.7.7";
    assert.equal((await make()).code, 401);
    await signIn("111");
    assert.equal((await ask(me)).left.pads, 0);
    assert.equal((await make()).code, 402);
  });
  test("one song in each tab, and not one more", async () => {
    await signIn("111");
    assert.deepEqual((await ask(me)).left, { pads: 1, track: 1 });
    assert.equal((await make("track")).code, 200);
    const again = await make("track");
    assert.equal(again.code, 402);
    assert.match(again.error, /without the voice is used/);
    assert.equal((await make("pads")).code, 200);
    assert.match((await make("pads")).error, /with pads is used/);
    assert.deepEqual((await ask(me)).left, { pads: 0, track: 0 });
  });
  test("the server says which tab a song belongs to, not the page", async () => {
    await signIn("111");
    const s = await ask(start, { ...SONG, want: "track" });
    world.machines.get(s.id)!.done = true;
    await ask(open, { id: s.id, key: s.key, want: "pads" });
    assert.deepEqual((await ask(me)).left, { pads: 1, track: 0 });
  });
  test("songs from the time before the tabs were pads", async () => {
    await signIn("111");
    await make();
    const [file, note] = [...world.files][0], old = JSON.parse(note.text);
    delete old.made[0].want;
    world.files.set(file, { ...note, text: JSON.stringify(old) });
    assert.deepEqual((await ask(me)).left, { pads: 0, track: 1 });
  });
  test("two people in one home each get their song", async () => {
    await signIn("111");
    assert.equal((await make()).code, 200);
    await signIn("222");
    assert.equal((await make()).code, 200);
  });
  test("one connection cannot use up endless accounts in a day", async () => {
    const codes = [];
    for (let i = 0; i < 12; i++) {
      await signIn(`account-${i}`);
      const song = await make();
      codes.push(song.code);
      if (song.id) world.machines.get(song.id)!.alive = false; // else all the servers would be taken
    }
    assert.deepEqual(codes, [...Array(10).fill(200), 429, 429]);
  });
  test("a forged, old or foreign Google answer is refused", async () => {
    const old = Math.floor(Date.now() / 1000) - 7200;
    for (const change of [{ forged: true }, { audience: "another-site" }, { issuer: "https://evil.test" }, { at: old }, { verified: false }])
      assert.equal((await signIn("111", change)).code, 401, JSON.stringify(change));
    assert.equal((await ask(me, { credential: "nonsense" })).code, 401);
    assert.equal(world.jar.size, 0);
  });
  test("the primary owner's verified Google email is recognized without an OWNER_ACCOUNTS code", async () => {
    process.env.PRIMARY_OWNER_EMAIL = "primary-owner@example.test";
    assert.equal((await signIn("primary-owner-subject", { mail: "primary-owner@example.test" })).code, 200);
    const { kind, account } = await ask(me);
    assert.deepEqual([kind, account], ["owner", true]);
    for (const want of ["pads", "track", "pads"]) assert.equal((await make(want)).code, 200);
    assert.equal(world.files.size, 0); // owner usage is not counted
  });
  test("the owner's account has no limit on any device, and nobody else gets that", async () => {
    process.env.OWNER_ACCOUNTS = `some-other-code, ${mailCode(" Owner@Site.test")}`;
    const owner = { mail: "owner@site.test" };
    await signIn("111");
    assert.equal((await ask(me)).kind, "free");
    for (const wrong of [{ ...owner, forged: true }, { ...owner, verified: false }]) assert.equal((await signIn("222", wrong)).code, 401);
    world.jar.set("me", `g-1~${mailCode(owner.mail)}.forged-forged-forged-forged-forged`);
    assert.equal((await ask(me)).kind, "nobody");
    for (const device of ["phone", "tablet"]) {
      privateWindow();
      await signIn("333", owner);
      const { kind, account } = await ask(me);
      assert.deepEqual([device, kind, account], [device, "owner", true]);
      for (const want of ["pads", "track", "pads"]) assert.equal((await make(want)).code, 200);
    }
    assert.equal(world.files.size, 0); // nothing was counted
    delete process.env.OWNER_ACCOUNTS; // taken away again: it works at once, without a new sign-in
    assert.equal((await ask(me)).kind, "free");
    await ask(me, { do: "leave" });
    assert.equal((await ask(me)).kind, "nobody");
  });
  test("a sign-in from before the owner's account was known is asked for once more", async () => {
    world.jar.set("me", seal("me", "g-from-yesterday"));
    assert.equal((await ask(me)).kind, "nobody");
    assert.equal((await ask(start, SONG)).code, 401);
  });
  test("signing out and in again changes nothing", async () => {
    await signIn("111");
    await make();
    await ask(me, { do: "leave" });
    await signIn("111");
    assert.equal((await make()).code, 402);
  });
});

describe("tricks", () => {
  test("two songs at the same moment: only one is given", async () => {
    const a = await ask(start, SONG);
    world.machines.get(a.id)!.done = true;
    const b = await ask(start, SONG); // the first one is ready but not yet fetched
    if (b.code === 200) world.machines.get(b.id)!.done = true;
    const wait = Promise.withResolvers<void>();
    let writes = 0;
    world.put = async () => { if (++writes === 2) wait.resolve(); if (writes <= 2) await Promise.race([wait.promise, new Promise((r) => setTimeout(r, 100))]); };
    const got = await Promise.all([a, b].filter((x) => x.code === 200).map((x) => ask(open, { id: x.id, key: x.key })));
    assert.equal(got.filter((x) => x.pack).length, 1);
  });
  test("a second song cannot start while the first is being made", async () => {
    await ask(start, SONG);
    assert.equal((await ask(start, SONG)).code, 409);
  });
  test("a song that fails or is cancelled costs nothing", async () => {
    const s = await ask(start, SONG);
    assert.equal((await ask(open, { id: s.id, key: s.key })).code, 409);
    await ask(stop, { id: s.id, key: s.key });
    assert.equal((await ask(me)).left.pads, 1);
    assert.equal((await make()).code, 200);
  });
  test("asking twice for the same song counts it once, and a correction is free", async () => {
    const s = await make();
    assert.equal((await ask(open, { id: s.id, key: s.key })).pack, s.pack);
    assert.equal(JSON.parse([...world.files.values()][0].text).made.length, 1);
  });
  test("forged cookies and keys are worth nothing", async () => {
    const s = await make();
    for (const bad of ["1", "owner.me", seal("me", "owner"), seal("made", "0")]) world.jar.set("owner", bad), assert.equal((await ask(me)).kind, "free");
    assert.equal((await ask(open, { id: s.id, key: "x" })).code, 403);
    assert.equal((await ask(open, { id: "beats-000000000000000099", key: statusKey(s.id) })).code, 403);
    assert.notEqual(s.key, s.pack);
  });
  test("other websites cannot use our server", async () => {
    assert.equal((await ask(start, SONG, { origin: "https://other.test" })).code, 403);
    assert.equal((await ask(open, {}, { origin: "https://other.test" })).code, 403);
  });
  test("the private link of the owner has no limit, and only the real one works", async () => {
    assert.equal((await ask(me, { owner: "me.wrong" })).code, 400);
    assert.equal((await ask(me, { owner: seal("owner", "me") })).code, 200);
    for (let i = 0; i < 3; i++) assert.equal((await make()).code, 200);
    assert.equal(world.files.size, 0);
  });
  test("wrong times are refused before a machine starts", async () => {
    for (const t of [{ start: 0, end: 10 }, { start: 50, end: 40 }, { start: 0, end: 1000 }, { start: -5, end: 100 }, { start: "a", end: "b" }, { ...SONG, skip: 1 }, { ...SONG, skip: -2 }, { ...SONG, skip: "x" }]) assert.equal((await ask(start, t)).code, 400);
    assert.equal(world.machines.size, 0);
  });
  test("fifteen minutes are fine, and the server stays long enough for them", async () => {
    const minutes = async (long: number) => { world.machines.clear(); const s = await ask(start, { ...SONG, start: 60, end: 60 + long * 60, skip: 58 }); return [s.code, Math.round(s.lives / 60_000), JSON.parse(world.machines.get(s.id)!.env!.JOB).skip]; };
    assert.deepEqual(await minutes(4), [200, 14, 58]);
    assert.deepEqual(await minutes(15), [200, 25, 58]);
  });
  test("a YouTube link is ignored on the website: it works only on your own computer", async () => {
    const s = await ask(start, { ...SONG, link: "https://youtu.be/DJ0z2k7Svrk" });
    assert.equal(s.code, 200);
  });
});

describe("the computing time of the month", () => {
  test("when it is used up, new songs wait; the owner can go on", async () => {
    for (let i = 0; i < 90; i++) world.machines.set(`old-${i}`, { done: true, counted: true, who: `w${i}`, net: `n${i}`, cpu: 184_000, at: Date.now() - 2 * 86_400_000 });
    const r = await make();
    assert.equal(r.code, 503);
    assert.match(r.error, /have all been made/);
    await ask(me, { owner: seal("owner", "me") });
    assert.equal((await make()).code, 200);
  });
});
