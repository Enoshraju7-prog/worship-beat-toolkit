// Songs that are paid by UPI: the owner's settings, the codes and the invoices. The store is a pretend one, and no money is involved.
import { ask, world } from "./setup.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const start = await import("../app/api/start/route.ts"), open = await import("../app/api/open/route.ts"), me = await import("../app/api/me/route.ts");
const code = await import("../app/api/code/route.ts"), shop = await import("../app/api/shop/route.ts");
const { seal } = await import("../lib/keys.ts"), { invoice, settings, START } = await import("../lib/shop.ts");
const SHOP = { price: "250", pads: "5", track: "2", days: "30", upi: "beats.test@okbank", name: "Test Seller", address: "Street 1\n Hyderabad ", phone: "098765 43210", mail: "", open: true };
const DAY = 86_400_000;

/** do something as the owner, then be the same visitor as before again */
async function owner(body?: object, headers = {}) {
  const before = [...world.jar];
  world.jar.clear(), world.jar.set("owner", seal("owner", "me"));
  const r = await ask(shop, body, headers);
  return world.jar.clear(), before.forEach(([k, v]) => world.jar.set(k, v)), r;
}
const sell = async (buyer: string, ref: string, price = "250") => owner({ do: "sell", buyer, ref, price });
async function make(want: "pads" | "track" = "pads") {
  const s = await ask(start, { start: 0, end: 200, want });
  if (s.code !== 200) return s;
  world.machines.get(s.id)!.done = true;
  return ask(open, { id: s.id, key: s.key });
}

beforeEach(async () => {
  world.jar.clear(), world.files.clear(), world.machines.clear();
  world.ip = "49.37.1.1";
  assert.equal((await owner({ do: "save", ...SHOP })).code, 200);
});

test("the shop begins with 8 songs with beats and 4 without the voice for 1,200 rupees, and it is closed", async () => {
  world.files.clear();
  const { open, price, songs, days } = await settings(true);
  assert.deepEqual([open, price, songs, days], [false, 1200, { pads: 8, track: 4 }, 30]);
});
test("nobody but the owner can see or change the shop", async () => {
  for (const cookie of [null, "me", "me.forged-forged-forged-forged-forged"]) {
    if (cookie) world.jar.set("owner", cookie);
    assert.equal((await ask(shop)).code, 403);
    for (const b of [{ do: "save", ...SHOP, upi: "thief@okbank" }, { do: "sell", buyer: "Thief", ref: "412345678901", price: "250" }, { do: "stop", no: 1 }]) assert.equal((await ask(shop, b)).code, 403);
  }
  assert.equal((await owner({ do: "save", ...SHOP, upi: "thief@okbank" }, { origin: "https://other.test" })).code, 403);
  assert.equal((await owner()).settings.upi, "beats.test@okbank");
  world.jar.set("owner", seal("owner", "me"));
  for (const [site, answer] of [["same-origin", 200], ["", 403], ["cross-site", 403], [undefined, 200]] as const) { // undefined: an older iPad
    const r = await shop.GET(new Request("https://site.test/api/shop", { headers: site === undefined ? {} : { "sec-fetch-site": site } }));
    assert.equal(r.status, answer, String(site));
  }
});

test("a closed shop shows only what it will cost, and it opens only when everything is filled in", async () => {
  const { plan, soon } = await ask(me);
  assert.equal(soon, undefined);
  assert.deepEqual(plan, { price: "₹250", songs: { pads: 5, track: 2 }, days: 30, upi: { id: "beats.test@okbank", name: "Test Seller", amount: 250, phone: "919876543210", mail: "" } });
  for (const wrong of [{ upi: "" }, { name: " " }, { phone: "", mail: "" }, { price: "0" }, { price: "2.5" }, { price: "abc" }, { pads: "0", track: "0" }, { pads: "-1" }, { track: "101" }, { track: "1.5" }, { track: undefined }, { days: "9999" }, { upi: "no-at-sign" }, { upi: "a b@bank" }, { phone: "12" }, { mail: "x" }])
    assert.equal((await owner({ do: "save", ...SHOP, ...wrong })).code, 400, JSON.stringify(wrong));
  assert.equal((await owner({ do: "save", ...SHOP, upi: "", open: false })).code, 200);
  const closed = await ask(me);
  assert.equal(closed.plan, null);
  assert.deepEqual(closed.soon, { price: "₹250", songs: { pads: 5, track: 2 }, days: 30 }); // no UPI ID, no name, no phone number
  assert.doesNotMatch(JSON.stringify(closed), /okbank|Test Seller|9876543210/);
});

test("a payment becomes a code: five songs with beats, two without the voice, on every device, and the free songs stay free", async () => {
  const { sale } = await sell("  Grace   Church ", "4123 4567 8901");
  assert.deepEqual([sale.number, sale.buyer, sale.ref, sale.price], ["WB-0001", "Grace Church", "412345678901", 250]);
  assert.equal((await make()).code, 200); // the free one
  assert.equal((await make()).code, 402);
  assert.equal((await ask(code, { code: ` ${sale.code.slice(0, 5).toLowerCase()}-${sale.code.slice(5)} ` })).code, 200);
  for (let left = 5; left > 0; left--) {
    const m = await ask(me);
    assert.deepEqual([m.kind, m.left, m.songs], ["plan", { pads: left, track: 2 }, { pads: 5, track: 2 }]);
    if (left === 3) world.jar.clear(), (world.ip = "106.51.7.7"), await ask(code, { code: sale.code }); // another phone
    assert.equal((await make()).code, 200);
  }
  const over = await make();
  assert.deepEqual([over.code, over.plan], [402, true]);
  assert.match(over.error, /no song with beats left/);
  assert.equal((await owner()).sales[0].used, 5);
  for (const left of [2, 1]) assert.equal((await ask(me)).left.track, left), assert.equal((await make("track")).code, 200); // the other kind is not touched by that
  assert.match((await make("track")).error, /no song without the voice left/);
  assert.equal((await owner()).sales[0].used, 7);
});

test("wrong, ended and cancelled codes do not work", async () => {
  for (const [typed, answer] of [["", 400], ["ABC", 400], ["0000000000", 400], ["ABCDEFGHJK", 404]] as const) assert.equal((await ask(code, { code: typed })).code, answer, typed);
  const { sale } = await sell("Ravi", "412345678901");
  await ask(code, { code: sale.code });
  assert.equal((await ask(me)).left.pads, 5);
  assert.equal((await owner({ do: "stop", no: 1 })).code, 200);
  assert.equal((await ask(me)).kind, "free");
  assert.equal((await ask(code, { code: sale.code })).code, 404);
  const second = (await sell("Ravi", "412345678902")).sale, file = world.files.get(`people/c-${second.code}.json`)!;
  assert.ok(second.until > Date.now() + 30 * DAY && second.until < Date.now() + 31 * DAY); // to the end of the last day
  await ask(code, { code: second.code });
  world.files.set(`people/c-${second.code}.json`, { ...file, text: JSON.stringify({ ...JSON.parse(file.text), code: { songs: { pads: 5, track: 2 }, until: Date.now() - 1 } }) });
  assert.equal((await ask(me)).kind, "free");
  assert.equal((await owner({ do: "stop", no: 7 })).code, 404);
});

test("one payment gives one code, and invoice numbers have no gaps", async () => {
  await sell("Ravi", "412345678901");
  const again = await sell("Somebody", "4123-4567-8901".replaceAll("-", " "));
  assert.equal(again.code, 409);
  assert.match(again.error, /WB-0001, Ravi/);
  const jar = [...world.jar];
  world.jar.set("owner", seal("owner", "me"));
  const both = await Promise.all(["Asha", "John"].map((buyer, i) => ask(shop, { do: "sell", buyer, ref: `50000000000${i}`, price: "250" }))); // at the same moment
  world.jar.clear(), jar.forEach(([k, v]) => world.jar.set(k, v));
  assert.deepEqual(both.map((r) => r.sale.no).sort(), [2, 3]);
  await owner({ do: "stop", no: 1 });
  assert.equal((await sell("Ravi", "412345678901")).sale.no, 4); // cancelled by mistake: the payment can be used again
  assert.equal((await sell("", "412345678909")).code, 400);
  assert.equal((await sell("Ravi", "12")).code, 400);
  for (const amount of ["", "0", "-5", "2.5", "free"]) assert.equal((await sell("Ravi", "412345678909", amount)).code, 400, amount);
});

test("two codes on one device: the one that ends first goes first", async () => {
  await owner({ do: "save", ...SHOP, pads: "1", track: "1", days: "60" });
  const late = (await sell("Ravi", "412345678901")).sale;
  await owner({ do: "save", ...SHOP, pads: "2", track: "1", days: "10" });
  const soon = (await sell("Ravi", "412345678902")).sale;
  await ask(code, { code: soon.code }), await ask(code, { code: late.code });
  assert.equal((await ask(me)).until, soon.until);
  await make(), await make();
  assert.deepEqual([(await ask(me)).until, (await ask(me)).left], [late.until, { pads: 1, track: 1 }]);
  const used = async () => (await owner()).sales.map((s: any) => s.used); // the newest sale first
  await make("track");
  assert.deepEqual(await used(), [3, 0], "the first code still had a song without the voice");
  await make();
  assert.deepEqual(await used(), [3, 1]);
  assert.equal((await make()).code, 402);
  assert.equal((await make("track")).code, 200);
  assert.deepEqual(await used(), [3, 2]);
});

test("the invoice keeps what was true at the sale. Its address cannot be guessed and does not contain the code", async () => {
  const { sale } = await sell("Grace Church", "412345678901"), key = sale.invoice.split("/").pop();
  await owner({ do: "save", ...SHOP, price: "400", name: "New Name" });
  const paper = (await invoice(key))!;
  assert.deepEqual([paper.no, paper.price, paper.buyer, paper.seller.name, paper.seller.address], [1, 250, "Grace Church", "Test Seller", "Street 1\nHyderabad"]);
  assert.ok(!sale.invoice.includes(sale.code));
  assert.equal(paper.seller.noGst, false); // the invoice says nothing about GST until the owner has confirmed it
  for (const guess of ["1", "1.", "1.abc", key.replace("1.", "2."), sale.code]) assert.equal(await invoice(guess), null, guess);
  await owner({ do: "stop", no: 1 });
  assert.ok((await invoice(key))!.stopped);
  const late = (await sell("Ravi", "412345678902", "300")).sale; // paid ₹300 before the price became ₹400
  assert.equal((await invoice(late.invoice.split("/").pop()))!.price, 300);
});

test("a closed shop still honours its codes, and paid songs have room when the free ones are used up", async () => {
  const { sale } = await sell("Ravi", "412345678901");
  world.machines.set("beats-x", { done: true, counted: true, who: "n-x", net: "x", cpu: 200 * 60_000, at: Date.now() - DAY });
  assert.equal((await make()).code, 503);
  await ask(code, { code: sale.code });
  assert.equal((await make()).code, 200);
  await owner({ do: "save", ...SHOP, open: false });
  const m = await ask(me);
  assert.deepEqual([m.plan, m.kind, m.left.pads], [null, "plan", 4]);
});

test("the introduction and the small guide name the price of the shop", () => {
  const docs = (f: string) => fileURLToPath(new URL(`../../docs/${f}`, import.meta.url)), price = `₹${START.price.toLocaleString("en-IN")}`, all = START.songs.pads + START.songs.track;
  assert.ok(readFileSync(docs("first-song/guide.html"), "utf8").includes(`More songs: ${price} for ${all},`), "change the last page of guide.html, and print it again");
  const page = execFileSync(process.execPath, [docs("introduction/build.mjs")], { encoding: "utf8" });
  assert.ok(page.includes(`${price}<small> for ${all} songs</small>`) && !/\{\{|undefined/.test(page), "docs/introduction/build.mjs does not find the price any more");
});
