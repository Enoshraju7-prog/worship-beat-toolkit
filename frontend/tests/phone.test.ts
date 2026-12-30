// A phone puts the page to sleep when you open another app, and cuts its connections. That must never cost anybody a song.
import { PADS, TRACK, ask, keep, result, world, type Machine } from "./setup.ts";
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";

const routes: Record<string, { POST: (r: Request) => Promise<Response> }> = {
  start: await import("../app/api/start/route.ts"), open: await import("../app/api/open/route.ts"), stop: await import("../app/api/stop/route.ts"),
};
const { alive, carry, newAsk } = await import("../lib/talk.ts");
type Made = Awaited<ReturnType<typeof carry>>;

// --------------------------------------------------------------
// The page: its fetch reaches our routes and the machine, unless the phone sleeps
// --------------------------------------------------------------
/** part = which bytes of a file it asks for */
type Call = { path: string; part?: string };
let calls: string[] = [], line: (c: Call) => "ok" | "cut" | "answer lost" = () => "ok";
const real = globalThis.fetch;
globalThis.fetch = (async (url: string, how: RequestInit = {}) => {
  const path = String(url).startsWith("/") ? url : new URL(url).pathname.replace(/^\/(beats-\w+|store)/, ""), ours = String(url).startsWith("/");
  if (!new Headers(how.headers).has("x-pretend") && !ours && !String(url).includes("/status") && !String(url).includes("/pack") && !String(url).includes("/store")) return real(url, how);
  calls.push(path);
  const state = line({ path, part: new Headers(how.headers).get("x-part") ?? undefined });
  if (state === "cut") throw new TypeError("Load failed");
  const answer = ours
    ? await routes[path.split("/").pop()!].POST(new Request(`https://site.test${path}`, { ...how, signal: undefined, headers: { host: "site.test", origin: "https://site.test" } } as RequestInit))
    : await real(url, how);
  if (state === "answer lost") throw new TypeError("Load failed");
  return answer;
}) as typeof fetch;
/** parts of the song that are on their way right now, the most there were, and how long one needs */
const road = { now: 0, most: 0, ms: 0 };
globalThis.XMLHttpRequest = class {
  upload = {}; status = 0; url = ""; head: Record<string, string> = {}; onloadend = () => {};
  open(_: string, url: string) { this.url = url; }
  setRequestHeader(k: string, v: string) { this.head[k] = v; }
  abort() {}
  async send(body: Blob) {
    calls.push("/audio");
    road.most = Math.max(road.most, ++road.now);
    if (road.ms) await new Promise((r) => setTimeout(r, road.ms));
    if (line({ path: "/audio" }) === "ok") this.status = await real(this.url, { method: "POST", headers: this.head, body }).then((r) => r.status, () => 0);
    road.now--;
    this.onloadend();
  }
} as unknown as typeof XMLHttpRequest;

const SONG = new Blob([new Uint8Array(0.6 * 2 ** 20)]); // three parts
const job = () => ({ ask: newAsk(), order: { start: 0, end: 200, name: "Song" }, at: Date.now(), lives: 0 });
const only = () => { assert.equal(world.machines.size, 1); return [...world.machines][0] as [string, Machine]; };
const text = (b: Uint8Array) => new TextDecoder().decode(b);
const songs = () => [...world.files].filter(([f]) => f.startsWith("people/")).flatMap(([, f]) => JSON.parse(f.text).made).length;
/** the machine finishes its song as soon as the page has asked `n` times while it works */
const finishAfter = (n: number) => { let asked = 0; return ({ path }: Call) => { const m = [...world.machines.values()].at(-1); if (path === "/status" && m?.state === "working" && ++asked >= n) m.done = true; }; };

beforeEach(() => {
  world.jar.clear(), world.files.clear(), world.machines.clear();
  world.ip = "49.37.1.1";
  calls = [], line = () => "ok";
  Object.assign(road, { now: 0, most: 0, ms: 0 });
});

describe("what was ordered is what comes", () => {
  const steps = async (want?: string) => {
    const seen: string[] = [], finish = finishAfter(1), j = { ...job(), order: { ...job().order, want } } as ReturnType<typeof job>;
    line = (c) => (finish(c), "ok");
    const made = await carry(j, { file: SONG, pause: 1, say: (n) => seen.push(n.step) });
    return { made, seen, asked: JSON.parse(only()[1].env!.JOB).want };
  };

  test("the pads, if nothing else was said, or something that we do not make", async () => {
    for (const want of [undefined, "a pizza", "both"]) {
      world.machines.clear(), world.files.clear(), world.jar.clear();
      const { made, asked } = await steps(want);
      assert.equal(asked, "pads");
      assert.equal(text(made.bytes), PADS);
    }
  });

  test("the music without the voice: nobody listens for a beat then", async () => {
    const { made, seen, asked } = await steps("track");
    assert.equal(asked, "track");
    assert.equal(text(made.bytes), TRACK);
    assert.equal(made.result.size, TRACK.length);
    assert.ok(!seen.includes("listen"));
    assert.equal(songs(), 1);
  });
});

describe("a song reaches the phone", () => {
  test("when nothing goes wrong", async () => {
    const finish = finishAfter(3), steps: string[] = [];
    line = (c) => (finish(c), "ok");
    const made = await carry(job(), { file: SONG, pause: 1, say: (n) => steps.push(`${n.step}${n.sent ? "+" : ""}${n.lost ? "!" : ""}`) });
    assert.equal(text(made.bytes), PADS);
    assert.deepEqual([...new Set(steps)], ["start", "send", "drums+", "file+"]);
    assert.equal(songs(), 1);
    assert.equal(only()[1].size, SONG.size);
  });

  test("when it falls asleep right after the tap: the answer is lost, but not the server", async () => {
    let first = true;
    const finish = finishAfter(1);
    line = (c) => (finish(c), c.path === "/api/start" && first ? ((first = false), "answer lost") : "ok");
    assert.equal(text((await carry(job(), { file: SONG, pause: 1 })).bytes), PADS);
    assert.equal(calls.filter((c) => c === "/api/start").length, 2);
    only();
  });

  test("when two questions for a server arrive at the same moment", async () => {
    const order = { ask: newAsk(), start: 0, end: 200, name: "Song" };
    const both = await Promise.all([ask(routes.start, order), ask(routes.start, order)]);
    assert.deepEqual(both.map((b) => b.code), [200, 200]);
    assert.equal(both[0].id, both[1].id);
    only();
  });

  test("when it sleeps while the song is sent: only the missing parts are sent again", async () => {
    let sent = 0;
    const finish = finishAfter(1);
    line = (c) => (finish(c), c.path === "/audio" && ++sent > 1 && sent < 10 ? "cut" : "ok");
    const made = await carry(job(), { file: SONG, pause: 1 });
    assert.equal(text(made.bytes), PADS);
    assert.equal(only()[1].size, SONG.size);
  });

  test("over a slow line: only two parts travel at the same time, so none of them waits for ever", async () => {
    road.ms = 150;
    const finish = finishAfter(1), small = SONG.slice(0, 1 << 20);
    line = (c) => (finish(c), "ok");
    await carry(job(), { file: small, pause: 1, quick: 100 });
    assert.equal(road.most, 2);
    assert.equal(calls.filter((c) => c === "/audio").length, 3, "nothing was sent twice");
  });

  test("over a quick line: more and more parts together, up to six", async () => {
    const finish = finishAfter(1);
    line = (c) => (finish(c), "ok");
    await carry(job(), { file: new Blob([new Uint8Array(6 << 20)]), pause: 1 });
    assert.equal(road.most, 6);
    assert.equal(calls.filter((c) => c === "/audio").length, 24);
    assert.equal(only()[1].size, 6 << 20);
  });

  test("when it sleeps while the server works: nothing is stopped, and it goes on by itself", async () => {
    let away = 30, told = false;
    line = ({ path }) => {
      const m = [...world.machines.values()][0];
      if (m?.state !== "working") return "ok";
      if (path === "/audio" || away-- <= 0) return (m.done = true), "ok";
      return "cut";
    };
    const made = await carry(job(), { file: SONG, pause: 1, say: (n) => (told ||= n.lost) });
    assert.equal(text(made.bytes), PADS);
    assert.ok(told, "the page says that there is no connection");
    assert.ok(!calls.includes("/api/stop"));
    assert.equal(only()[1].alive, true);
  });

  test("when it comes back after hours: the server is gone, the pads wait in the store", async () => {
    const j = job();
    line = ({ path }) => {
      const e = [...world.machines][0];
      if (path === "/status" && e?.[1].state === "working") (e[1].alive = false), keep(e[0]);
      return "ok";
    };
    const made = await carry(j, { file: SONG, pause: 1 });
    assert.equal(text(made.bytes), PADS);
    assert.deepEqual(made.result, result);
    assert.equal(songs(), 1);
  });

  test("when the page was loaded again in the meantime: this device only knows the song by its note", async () => {
    const j = job(), halt = new AbortController();
    line = ({ path }) => (path === "/status" && [...world.machines.values()][0].state === "working" && halt.abort(), "ok");
    await assert.rejects(carry(j, { file: SONG, pause: 1, signal: halt.signal }));
    const after = JSON.parse(JSON.stringify(j)), m = only()[1];
    assert.equal(after.sent, true);
    m.done = true;
    line = () => "ok";
    assert.equal(text((await carry(after, { pause: 1 })).bytes), PADS);
  });

  test("when the server is gone before the song was sent: a new one starts by itself", async () => {
    const finish = finishAfter(1);
    line = (c) => {
      const [first] = world.machines.values();
      if (c.path === "/audio" && world.machines.size === 1) first.alive = false;
      return finish(c), "ok";
    };
    assert.equal(text((await carry(job(), { file: SONG, pause: 1 })).bytes), PADS);
    assert.equal(world.machines.size, 2);
    assert.equal(songs(), 1);
  });

  test("when it changes from Wi-Fi to mobile data: the free song belongs to the connection where it was started", async () => {
    world.ip = "106.51.7.7";
    const other = job(), end = finishAfter(1);
    line = (c) => (end(c), "ok");
    await carry(other, { file: SONG, pause: 1 }); // somebody else uses up the free song of the mobile connection
    world.jar.clear(), (world.ip = "49.37.1.1");
    const finish = finishAfter(1);
    line = (c) => (finish(c), c.path === "/audio" && (world.ip = "106.51.7.7"), "ok");
    assert.equal(text((await carry(job(), { file: SONG, pause: 1 })).bytes), PADS);
    assert.equal(songs(), 2);
  });
});

describe("the pads are on the page before their file is", () => {
  const PART = 1 << 18, BIG = Array.from({ length: 700 }, (_, i) => String(i).padEnd(1000, "abcdefghij")).join(""); // three parts, and every one is different
  /** what the page saw: every file it was told about, and how much of it could be played by then */
  const watch = () => {
    const files: Made[] = [], have: number[] = [];
    return { files, have, early: (m: Made) => (files.push(m), have.push(m.coming!.have), void m.coming!.watch(() => have.push(m.coming!.have))) };
  };
  /** a machine with the big file. `more` can break the line */
  const big = (more: (c: Call, m: Machine, id: string) => "ok" | "cut" | void = () => {}) => {
    const finish = finishAfter(1);
    line = (c) => {
      const e = [...world.machines].at(-1);
      if (e) e[1].file = BIG;
      finish(c);
      return (e && more(c, e[1], e[0])) || "ok";
    };
  };
  const rises = (have: number[]) => assert.deepEqual(have, [...have].sort((a, b) => a - b), "what could be played stays playable");

  test("the page knows them at once, and the file fills up from the front", async () => {
    const { files, have, early } = watch();
    big();
    const made = await carry(job(), { file: SONG, pause: 1, early });
    assert.equal(text(made.bytes), BIG);
    assert.equal(files.length, 1);
    assert.equal(files[0].result.name, "Song 90");
    assert.equal(have[0], 0, "nothing had arrived by then");
    assert.ok(have.some((n) => n >= PART && n < BIG.length), "the first pads were playable before the last ones");
    rises(have);
    assert.equal(made.coming, files[0].coming, "the page goes on with the pads it has");
    assert.equal(made.coming!.whole, true);
  });

  test("a part gets lost again and again: only what is missing is asked for, and the pads stay on the page", async () => {
    const { files, have, early } = watch(), asked: string[] = [], second = `${PART}-${2 * PART}`;
    big(({ path, part }) => { if (path === "/pack") return asked.push(part!), part === second && asked.filter((p) => p === second).length < 6 ? "cut" : "ok"; });
    const made = await carry(job(), { file: SONG, pause: 1, early });
    assert.equal(text(made.bytes), BIG);
    assert.equal(files.length, 1);
    rises(have);
    assert.equal(asked.filter((p) => p.startsWith("0-")).length, 1, "the first part came only once");
    assert.equal(songs(), 1);
  });

  test("the server stops in the middle: the song comes from the store, and the page hears about it", async () => {
    const { files, early } = watch(), lost: boolean[] = [];
    big(({ path, part }, m, id) => { if (path === "/pack" && part!.startsWith(`${PART}-`)) (m.alive = false), keep(id, undefined, BIG); });
    const made = await carry(job(), { file: SONG, pause: 1, early, say: (n) => lost.push(n.lost) });
    assert.equal(text(made.bytes), BIG);
    assert.equal(files.length, 2);
    assert.equal(made.coming, files[1].coming);
    assert.ok(!lost.includes(true), "the website still answers, so nobody reads about a lost connection");
    assert.equal(songs(), 1);
  });

  test("somebody comes back much later: from the store, also at once", async () => {
    const { files, have, early } = watch(), j = job();
    big(({ path }, m, id) => { if (path === "/status" && m.state === "working") (m.alive = false), keep(id, undefined, BIG); });
    assert.equal(text((await carry(j, { file: SONG, pause: 1, early })).bytes), BIG);
    assert.equal(files.length, 1);
    rises(have);
  });

  test("after a correction only the new pads count", async () => {
    big();
    const made = await carry(job(), { file: SONG, pause: 1 }), m = only()[1], { files, early } = watch();
    let asked = 0;
    line = ({ path }) => (path === "/status" && ++asked === 3 && ((m.version = 2), (m.file = BIG.toUpperCase())), "ok");
    const after = await carry(made.job!, { after: 1, pause: 1, early });
    assert.equal(files.length, 1);
    assert.equal(text(after.bytes), BIG.toUpperCase());
    assert.equal(text(made.bytes), BIG, "the pads from before are untouched, so the page can go back to them");
  });
});

describe("a clear answer ends the song", () => {
  test("the engine cannot use it: the visitor reads why, also when the server is gone by then", async () => {
    for (const gone of [false, true]) {
      world.machines.clear();
      line = ({ path }) => {
        const e = [...world.machines][0];
        if (path === "/status" && e?.[1].state === "working") {
          Object.assign(e[1], { state: "failed", error: "There are no drums in this part of the song.", alive: !gone });
          keep(e[0], { state: "failed", version: 0, error: e[1].error });
        }
        return "ok";
      };
      await assert.rejects(carry(job(), { file: SONG, pause: 1 }), /no drums/);
      assert.equal(songs(), 0);
    }
  });
  test("the server is gone and the song is not on this device any more", async () => {
    const s = await ask(routes.start, { ask: newAsk(), start: 0, end: 200, name: "Song" });
    only()[1].alive = false;
    await assert.rejects(carry({ ...job(), ...s, sent: true }, { pause: 1 }), /make the song again/);
  });
  test("the page was thrown away while it was sending, and the song was too big to remember", async () => {
    const s = await ask(routes.start, { ask: newAsk(), start: 0, end: 200, name: "Song" });
    await assert.rejects(carry({ ...job(), ...s }, { pause: 1 }), /did not arrive completely/);
  });
  test("a server whose program has crashed is not waited for", async () => {
    let turn = 0;
    line = ({ path }) => {
      const m = [...world.machines.values()].at(-1);
      if (path === "/status" && m?.state === "working") Object.assign(m, { dead: true, at: Date.now() - 90_000 }), turn++;
      return "ok";
    };
    await assert.rejects(carry(job(), { file: SONG, pause: 1 }), /make the song again/);
    assert.equal(world.machines.size, 3, "it tried two more servers");
  });
  test("a connection that blocks our song server, or big files, or is too slow: the visitor reads what to do", async () => {
    line = ({ path }) => (path === "/status" ? "cut" : "ok");
    await assert.rejects(carry(job(), { file: SONG, pause: 0 }), /does not let you reach our song server/);
    world.machines.clear();
    line = ({ path }) => (path === "/audio" ? "cut" : "ok");
    await assert.rejects(carry(job(), { file: SONG, pause: 0 }), /cannot be sent over this internet connection/);
    world.machines.clear(), (calls = []);
    line = ({ path }) => {
      const m = [...world.machines.values()][0];
      if (path === "/audio" && calls.filter((c) => c === "/audio").length === 3) (m.alive = false), (slow.at = Date.now() - slow.lives + 1000);
      return "ok";
    };
    const slow = job();
    await assert.rejects(carry(slow, { file: SONG, pause: 0 }), /took too long/);
    assert.equal(world.machines.size, 1, "a second server would not be faster");
  });
  test("cancel stops at once", async () => {
    const halt = new AbortController();
    line = ({ path }) => (path === "/audio" && halt.abort(), "ok");
    await assert.rejects(carry(job(), { file: SONG, pause: 1, signal: halt.signal }), (e: Error) => e.message === "");
  });
});

describe("a correction", () => {
  test("waits for the new pads, not for the old ones", async () => {
    const finish = finishAfter(1);
    line = (c) => (finish(c), "ok");
    const made = await carry(job(), { file: SONG, pause: 1 }), m = only()[1];
    let asked = 0;
    line = ({ path }) => (path === "/status" && ++asked === 4 && (m.version = 2), "ok");
    await carry(made.job!, { after: 1, pause: 1 });
    assert.ok(asked >= 4);
    assert.equal(songs(), 1);
  });
  test("says so when the server is gone", async () => {
    const finish = finishAfter(1);
    line = (c) => (finish(c), "ok");
    const made = await carry(job(), { file: SONG, pause: 1 }), [id, m] = only();
    m.alive = false;
    keep(id);
    await assert.rejects(carry({ ...made.job!, lives: 1 }, { after: 1, pause: 1 }), /Make the song again to change it/);
  });
});

describe("a forgotten server does not block the way", () => {
  const START = { start: 0, end: 200, name: "Song" }, fresh = () => ask(routes.start, { ...START, ask: newAsk() });
  test("its page is gone and it never got a song, or nobody fetched the pads: the next song replaces it", async () => {
    for (const old of [{ quiet: 40 }, { quiet: 40, done: true }]) {
      world.machines.clear();
      await fresh();
      Object.assign(only()[1], old);
      assert.equal((await fresh()).code, 200);
      assert.deepEqual([...world.machines.values()].map((m) => m.alive), [false, true]);
    }
  });
  test("it is still working, or its page is still there: the next song has to wait", async () => {
    for (const old of [{ quiet: 300, state: "working" }, { quiet: 3 }]) {
      world.machines.clear();
      await fresh();
      Object.assign(only()[1], old);
      assert.equal((await fresh()).code, 409);
      assert.equal(only()[1].alive, true);
    }
  });
  test("tries that never got a song do not use up the tries of the day", async () => {
    await fresh();
    const { who, net } = only()[1];
    world.machines.clear();
    for (let i = 0; i < 8; i++) world.machines.set(`beats-old${i}`, { done: false, counted: false, who, net, cpu: 5000, at: Date.now() - 3_600_000 });
    assert.equal((await fresh()).code, 200);
    for (const m of world.machines.values()) Object.assign(m, { alive: false, cpu: 200_000 });
    assert.equal((await fresh()).code, 429);
  });
  test("all places are taken: a finished server that nobody looks at any more makes room", async () => {
    const full = (quiet: number) => { world.machines.clear(); for (let i = 0; i < 9; i++) world.machines.set(`beats-${i}`, { alive: true, done: true, counted: true, who: `n-${i}`, net: `${i}`, cpu: 200_000, at: Date.now(), quiet }); };
    full(300);
    assert.equal((await fresh()).code, 200);
    assert.equal([...world.machines.values()].filter((m) => m.alive).length, 9);
    full(3); // somebody is still correcting the beat there
    assert.equal((await fresh()).code, 503);
  });
  test("finished servers of other people do not take the places of working ones", async () => {
    for (let i = 0; i < 6; i++) world.machines.set(`beats-done${i}`, { alive: true, done: true, counted: true, who: `n-${i}`, net: `${i}`, cpu: 200_000, at: Date.now() });
    assert.equal((await fresh()).code, 200);
  });
});

test("a note from yesterday is only good for the store, not for a server", () => {
  const j = { ...job(), id: "beats-1", at: Date.now() - 86_000_000, lives: 720_000 };
  assert.equal(alive(j), false);
  assert.equal(alive({ ...j, at: Date.now() }), true);
  assert.equal(alive({ ...j, at: Date.now(), id: undefined }), false);
});
