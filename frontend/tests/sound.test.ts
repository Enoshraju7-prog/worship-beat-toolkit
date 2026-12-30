// The sound system of the page. Another app can take the loudspeaker away and does not always give it back. The next tap must bring the
// sound back, and a pad must never blink for ever. The device is pretend here, and we move its two clocks by hand.
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { Deck as Player, Pad } from "../lib/play.ts";

let wall = 0;
class Speaker {
  static all: Speaker[] = [];
  static next: Partial<Speaker> = {};
  state = "running";
  frozen = false;
  heals = false;
  currentTime = 0;
  calls: string[] = [];
  destination = {};
  type = session.type;
  constructor() {
    Object.assign(this, Speaker.next);
    Speaker.all.push(this);
  }
  resume = async () => void (this.calls.push("resume"), this.heals && this.calls.includes("suspend") && (this.frozen = false));
  suspend = async () => void this.calls.push("suspend");
  close = async () => void (this.state = "closed");
  createGain = () => ({ connect: () => {}, disconnect: () => {} });
  createBufferSource = () => ({ buffer: null, loop: false, connect: (x: unknown) => x, start: () => {}, stop: () => {} });
}
const session = { type: "auto" }, page = Object.assign(new EventTarget(), { hidden: false });
Object.assign(globalThis, { document: page, AudioContext: Speaker });
Object.defineProperty(globalThis, "navigator", { value: { audioSession: session, maxTouchPoints: 5 }, configurable: true });
mock.method(performance, "now", () => wall);
const { Deck, isIphone, noSound, onNoSound, speakers } = await import("../lib/play.ts");

const now = () => Speaker.all.at(-1)!;
/** time goes by, and the page draws its lights ten times a second */
const wait = async (ms: number, deck?: Player) => {
  for (const until = wall + ms; wall < until; ) {
    wall += 100;
    for (const s of Speaker.all) if (s.state === "running" && !s.frozen) s.currentTime += 0.1;
    deck?.lights();
    await Promise.resolve();
  }
};
const leave = async (ms: number, then: () => void = () => {}) => {
  page.hidden = true, page.dispatchEvent(new Event("visibilitychange"));
  then();
  await wait(ms);
  page.hidden = false, page.dispatchEvent(new Event("visibilitychange"));
};
const pads = () => new Map([1, 2].map((number): [number, Pad] => [number, { number, kind: "beat", beats: 4, sound: { duration: 2, length: 88200, sampleRate: 44100 } as AudioBuffer }]));
const shows = (deck: Player) => deck.lights().map((l) => `${l.on ?? "-"}${l.wait ? `>${l.wait}` : ""}`).join(" ");
let deck: Player;

beforeEach(async () => {
  Speaker.next = {};
  await wait(5000);
  if (Speaker.all.length) now().state = "interrupted"; // so every test begins with a new one
  deck = new Deck(speakers, pads(), [[1], [2]]);
  await wait(3000, deck);
});

test("an iPhone in silent mode plays too, and all pads share one sound system", async () => {
  assert.equal(isIphone(), true);
  assert.equal(now().type, "playback", "it is said before the sound system starts");
  const first = now();
  deck.tap(0, 1);
  await wait(4000, deck);
  deck.tap(1, 2);
  await wait(2000, deck);
  assert.deepEqual([now() === first, shows(deck), noSound()], [true, "1 2", false]);
});

test("back from another app, the first tap plays again: with a new sound system", async () => {
  for (const broken of [{ state: "interrupted" }, { frozen: true }, {}]) { // the last one looks fine, but nobody would hear it
    const old = now();
    await leave(60_000, () => Object.assign(old, broken));
    await wait(1000, deck);
    deck.tap(0, 1);
    await wait(300, deck);
    assert.deepEqual([now() !== old, old.state, shows(deck)], [true, "closed", "1 -"], JSON.stringify(broken));
    deck.stop();
    await wait(3000, deck);
  }
});

test("a beat that plays on in the background is not cut off by the next tap", async () => {
  const old = now();
  deck.tap(0, 1);
  await wait(3000, deck);
  await leave(60_000);
  await wait(1000, deck);
  deck.tap(1, 2);
  await wait(2500, deck);
  assert.deepEqual([now() === old, shows(deck)], [true, "1 2"]);
});

test("no pad blinks for ever: the page says that there is no sound, and one more tap helps", async () => {
  const told: boolean[] = [], off = onNoSound(() => told.push(noSound()));
  deck.tap(0, 1);
  await wait(1000, deck);
  assert.equal(shows(deck), "1 -");
  now().frozen = true;
  await wait(300, deck);
  assert.deepEqual([shows(deck), noSound(), told], ["- -", true, [true]]);
  deck.tap(0, 1);
  await wait(300, deck);
  assert.deepEqual([shows(deck), noSound(), told], ["1 -", false, [true, false]]);
  off();
});

test("a new sound system that says it runs but stands still gets one push", async () => {
  now().state = "interrupted";
  Speaker.next = { frozen: true, heals: true };
  deck.tap(0, 1);
  await wait(300, deck);
  assert.deepEqual([shows(deck), now().calls], ["->1 -", []], "it may need a moment");
  await wait(600, deck);
  assert.deepEqual([shows(deck), now().calls, noSound()], ["1 -", ["suspend", "resume"], false]);
  await wait(4000, deck);
  assert.equal(now().calls.length, 2);
});
