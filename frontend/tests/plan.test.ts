// The paid plan. Razorpay is a pretend one on this computer; no money and no real account is involved.
import { ask, google, pretend, world } from "./setup.ts";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

type Sub = { id: string; status: string; current_start: number | null; current_end: number | null; created_at: number; notes: { app: string; who: string } };
const subs = new Map<string, Sub>(), now = () => Math.floor(Date.now() / 1000), MONTH = 30 * 86_400;
let broken = false;
Object.assign(process.env, {
  GOOGLE_CLIENT_ID: "our-site", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s", RAZORPAY_PLAN_ID: "plan_1", PLAN_SONGS: "3",
  RAZORPAY_API: await pretend((q, r) => {
    let text = "";
    q.on("data", (d) => (text += d)).on("end", () => {
      const say = (o: unknown, code = 200) => r.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(o));
      if (broken) return say({}, 500);
      if (q.headers.authorization !== `Basic ${Buffer.from("rzp_test_x:s").toString("base64")}`) return say({}, 401);
      if (q.url === "/v1/plans/plan_1") return say({ period: "monthly", interval: 1, item: { amount: 9900, currency: "INR" } });
      if (q.url === "/v1/subscriptions") {
        const id = `sub_${String(subs.size + 1).padStart(8, "0")}`, s = { id, status: "created", current_start: null, current_end: null, created_at: now(), notes: JSON.parse(text).notes };
        return subs.set(id, s), say(s);
      }
      const s = subs.get(q.url!.split("/")[3]);
      if (s && q.url!.endsWith("/cancel")) s.status = "cancelled";
      return s ? say(s) : say({}, 404);
    });
  }),
});
const card = await google("our-site");
const start = await import("../app/api/start/route.ts"), open = await import("../app/api/open/route.ts"), me = await import("../app/api/me/route.ts"), plan = await import("../app/api/plan/route.ts");
const signIn = async (who: string) => ask(me, { credential: await card(who) });
const pay = (id: string) => Object.assign(subs.get(id)!, { status: "active", current_start: now(), current_end: now() + MONTH });
async function make() {
  const s = await ask(start, { start: 0, end: 200 });
  if (s.code !== 200) return s.code;
  world.machines.get(s.id)!.done = true;
  return (await ask(open, { id: s.id, key: s.key })).code;
}

beforeEach(() => (world.jar.clear(), world.files.clear(), world.machines.clear(), subs.clear(), (broken = false)));

test("free song, then the plan, then its songs, then the end", async () => {
  await signIn("111");
  assert.equal(await make(), 200);
  assert.equal(await make(), 402);
  const shown = (await ask(me)).plan;
  assert.equal(shown.price.replace(/\s/g, ""), "₹99");
  assert.deepEqual([shown.every, shown.songs], ["month", { pads: 3, track: 3 }]);
  const { subscription } = await ask(plan, { do: "buy" });
  assert.equal(await make(), 402); // ordered, but not paid
  pay(subscription);
  assert.equal((await ask(me)).left.pads, 3); // the free song from before is not taken off
  for (let i = 0; i < 3; i++) assert.equal(await make(), 200);
  assert.equal(await make(), 402);
  Object.assign(subs.get(subscription)!, { current_start: now() + 1, current_end: now() + MONTH + 1 }); // a new month
  assert.equal((await ask(me)).left.pads, 3);
});

test("the plan belongs to the account: it works on another phone, and nobody else can use it", async () => {
  await signIn("111");
  const { subscription } = await ask(plan, { do: "buy" });
  pay(subscription);
  world.jar.clear();
  await signIn("111");
  assert.equal((await ask(me)).kind, "plan");
  world.jar.clear();
  await signIn("222");
  const mine = [...world.files.keys()][0], other = `people/${world.jar.get("me")!.split("~")[0]}.json`;
  world.files.set(other, { text: world.files.get(mine)!.text, etag: "x" }); // even with a copied note
  assert.equal((await ask(me)).kind, "free");
});

test("closing the payment window and trying again does not make a second order", async () => {
  await signIn("111");
  const a = await ask(plan, { do: "buy" }), b = await ask(plan, { do: "buy" });
  assert.equal(a.subscription, b.subscription);
  pay(a.subscription);
  assert.equal((await ask(plan, { do: "buy" })).code, 409);
  assert.equal(subs.size, 1);
});

test("after cancelling, the paid month still counts, then it is over", async () => {
  await signIn("111");
  const { subscription } = await ask(plan, { do: "buy" });
  pay(subscription);
  assert.equal((await ask(plan, { do: "cancel" })).code, 200);
  const m = await ask(me);
  assert.deepEqual([m.kind, m.ending, m.left.pads], ["plan", true, 3]);
  subs.get(subscription)!.current_end = now() - 5;
  assert.equal((await ask(me)).kind, "free");
});

test("when Razorpay does not answer, nobody gets free songs and nobody sees a broken page", async () => {
  await signIn("111");
  const { subscription } = await ask(plan, { do: "buy" });
  pay(subscription);
  broken = true;
  assert.equal((await ask(me)).code, 200);
  assert.equal(await make(), 503);
});

test("without sign-in nobody can buy, and without the keys there is no plan", async () => {
  assert.equal((await ask(plan, { do: "buy" })).code, 401);
  const key = process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_ID;
  assert.equal((await ask(plan, { do: "buy" })).code, 503);
  process.env.RAZORPAY_KEY_ID = key;
});
