// Selling songs without a payment service. The customer pays by UPI, the owner sees the money in the own UPI app and makes a code here.
// Every sale gets an invoice with the next number. Settings, sales and codes are private notes in the store.
import { randomInt } from "node:crypto";
import { seal, unseal } from "./keys.ts";
import { change as note, inPlan, person } from "./people.ts";
import { change, load } from "./store.ts";
import { both, type Songs } from "./talk.ts";

const DAY = 86_400_000, INDIA = 5.5 * 3_600_000;

export type Settings = { open: boolean; price: number; songs: Songs; days: number; upi: string; name: string; address: string; phone: string; mail: string; noGst: boolean };
export const START: Settings = { open: false, price: 1200, songs: { pads: 8, track: 4 }, days: 30, upi: "", name: "", address: "", phone: "", mail: "", noGst: false };
let known: { at: number; s: Settings } | null = null;

/** the page asks for them all the time, so they are remembered for half a minute */
export async function settings(fresh = false) {
  if (fresh || !known || Date.now() - known.at > 30_000) known = { at: Date.now(), s: { ...START, ...(await load<Partial<Settings>>("shop/settings.json")).note } };
  return known.s;
}

/** what the owner typed, cleaned. A text back = what is wrong with it */
export function clean(b: Record<string, unknown>): Settings | string {
  const line = (k: string, most: number) => String(b[k] ?? "").replace(/\s+/g, " ").trim().slice(0, most);
  const digits = line("phone", 30).replace(/\D/g, "").replace(/^0+/, "");
  const s: Settings = {
    open: b.open === true, price: Number(b.price), songs: { pads: Number(b.pads), track: Number(b.track) }, days: Number(b.days), upi: line("upi", 120), name: line("name", 80),
    address: String(b.address ?? "").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n").slice(0, 200),
    phone: digits.length === 10 ? `91${digits}` : digits, mail: line("mail", 120), noGst: b.noGst === true,
  };
  const whole = (n: number, least: number, most: number) => Number.isInteger(n) && n >= least && n <= most;
  if (!whole(s.price, 1, 2000)) return "Choose a price from ₹1 to ₹2,000."; // up to 2,000 rupees UPI costs a seller nothing
  if (!whole(s.songs.pads, 0, 100) || !whole(s.songs.track, 0, 100) || !both(s.songs)) return "Choose how many songs of each kind: 0 to 100.";
  if (!whole(s.days, 1, 366)) return "Choose 1 to 366 days.";
  if (s.upi && !/^[a-z0-9._-]{2,}@[a-z][a-z0-9]+$/i.test(s.upi)) return "Check the UPI ID. It looks like name@bank.";
  if (s.phone && !whole(s.phone.length, 11, 15)) return "Check the WhatsApp number.";
  if (s.mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.mail)) return "Check the e-mail address.";
  if (s.open && !s.upi) return "Fill in your UPI ID before you open the shop.";
  if (s.open && !s.name) return "Fill in the name for the invoice before you open the shop.";
  if (s.open && !s.phone && !s.mail) return "Customers have to reach you: fill in a WhatsApp number or an e-mail address.";
  return s;
}

export async function save(s: Settings) {
  await change<Settings>("shop/settings.json", () => s);
  known = { at: Date.now(), s };
}

export const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** what everybody may see while the shop is still closed: only what it will cost */
export async function soon() {
  const s = await settings();
  return s.open ? null : { price: rupees(s.price), songs: s.songs, days: s.days };
}

/** what the page may show to everybody. null = the shop is closed */
export async function forSale() {
  const s = await settings();
  return s.open ? { price: rupees(s.price), songs: s.songs, days: s.days, upi: { id: s.upi, name: s.name, amount: s.price, phone: s.phone, mail: s.mail } } : null;
}

// ---- codes: ten letters and numbers, without the ones that look alike
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const holder = (code: string) => `c-${code}`;
export function readCode(typed: unknown) {
  const c = String(typed ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  return c.length === 10 && [...c].every((l) => LETTERS.includes(l)) ? c : null;
}

// ---- the book of sales
export type Sale = { no: number; code: string; at: number; buyer: string; ref: string; price: number; songs: Songs; until: number; seller: { name: string; address: string; phone: string; mail: string; noGst: boolean }; stopped?: number };
type Book = { sales: Sale[] };
const BOOK = "shop/book.json";
export const sales = async () => (await load<Book>(BOOK)).note?.sales ?? [];

/** the money is there: make a code and write the sale into the book. One payment cannot be used twice.
 * `price` is what really arrived: the price on the page may have changed since the customer paid */
export async function sell(buyer: string, ref: string, price: number): Promise<Sale | string> {
  const { songs, days, name, address, phone, mail, noGst } = await settings(true), at = Date.now();
  const twice = (all: Sale[]) => all.find((s) => s.ref === ref && !s.stopped), taken = (s: Sale) => `You already made a code for this payment: ${number(s.no)}, ${s.buyer}.`;
  let before = twice(await sales());
  if (before) return taken(before);
  const until = Math.ceil((at + days * DAY + INDIA) / DAY) * DAY - INDIA - 1; // to the end of that day in India
  const code = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  // the code comes first: if something fails now, nobody knows it, and no invoice number is lost
  await note(holder(code), (p) => ((p.code = { songs, until }), "write"));
  let sale: Sale | undefined;
  await change<Book>(BOOK, (b) => {
    const all = b?.sales ?? [];
    before = twice(all);
    if (before) return undefined;
    sale = { no: (all.at(-1)?.no ?? 0) + 1, code, at, buyer, ref, price, songs, until, seller: { name, address, phone, mail, noGst } };
    return { sales: [...all, sale] };
  });
  return sale ?? taken(before!);
}

/** the code stops working and the invoice says that it was cancelled. The money goes back in the UPI app, by hand */
export async function stop(no: number) {
  const now = Date.now(), sale = (await sales()).find((s) => s.no === no);
  if (!sale) return false;
  await change<Book>(BOOK, (b) => (b!.sales.find((s) => s.no === no)!.stopped ? undefined : { sales: b!.sales.map((s) => (s.no === no ? { ...s, stopped: now } : s)) }));
  await note(holder(sale.code), (p) => (!p.code || p.code.stopped ? "same" : ((p.code.stopped = now), "write")));
  return true;
}

export const used = async (code: string) => both(inPlan(await person(holder(code)), code, 0));

// ---- the invoice: its address cannot be guessed, and it does not give away the code
export const number = (no: number) => `WB-${String(no).padStart(4, "0")}`;
export const invoiceKey = (no: number) => seal("invoice", String(no));
export async function invoice(key: string) {
  const no = unseal("invoice", key);
  return (no && (await sales()).find((s) => s.no === Number(no))) || null;
}
