// The monthly plan, run by Razorpay. It is switched off until the three keys and the number of songs are set in Vercel.
// Who has paid is never taken from the page: we ask Razorpay itself, each time.
import { clientId } from "./google.ts";
import type { Songs } from "./talk.ts";

const env = process.env;
const API = env.VERCEL ? "https://api.razorpay.com" : (env.RAZORPAY_API ?? "https://api.razorpay.com");
/** songs with beats, and songs without the voice. If only the first number is set, it is the same for both */
export const SONGS: Songs = { pads: Number(env.PLAN_SONGS ?? 0), track: Number(env.PLAN_TRACKS ?? env.PLAN_SONGS ?? 0) };

/** a plan belongs to a Google account. Test keys take no real money, so on the public site only live keys count */
export const planOpen = () =>
  !!(clientId() && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_PLAN_ID && SONGS.pads > 0) &&
  (env.VERCEL_ENV !== "production" || env.RAZORPAY_KEY_ID!.startsWith("rzp_live_"));

async function ask<T>(path: string, body?: object): Promise<T> {
  const r = await fetch(`${API}/v1${path}`, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12_000),
    headers: { Authorization: "Basic " + Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64"), "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Razorpay ${r.status} ${path.split("/")[1]}`);
  return r.json() as Promise<T>;
}

export type Offer = { price: string; every: string; songs: Songs };
let offered: { at: number; offer: Offer } | null = null;

/** the price comes from Razorpay itself, so the page can never show a different one */
export async function offer(): Promise<Offer | null> {
  if (!planOpen()) return null;
  if (offered && Date.now() - offered.at < 600_000) return offered.offer;
  const p = await ask<{ period: string; interval: number; item: { amount: number; currency: string } }>(`/plans/${env.RAZORPAY_PLAN_ID}`);
  const price = new Intl.NumberFormat("en-IN", { style: "currency", currency: p.item.currency, minimumFractionDigits: p.item.amount % 100 ? 2 : 0 }).format(p.item.amount / 100);
  const unit = { daily: "day", weekly: "week", monthly: "month", yearly: "year" }[p.period] ?? p.period;
  offered = { at: Date.now(), offer: { price, every: p.interval === 1 ? unit : `${p.interval} ${unit}s`, songs: SONGS } };
  return offered.offer;
}

/** the plan is written for one account, so a payment cannot be used for another one */
export async function buy(who: string) {
  const s = await ask<{ id: string }>("/subscriptions", { plan_id: env.RAZORPAY_PLAN_ID, total_count: 60, quantity: 1, customer_notify: true, notes: { app: "worship-beats", who } });
  return s.id;
}
export const publicKey = () => env.RAZORPAY_KEY_ID!;

export type Plan = { paid: boolean; from: number; until: number; ending: boolean; open: boolean; who?: string };

export async function planOf(subscription: string): Promise<Plan> {
  if (!/^sub_\w{6,40}$/.test(subscription)) return { paid: false, open: false, from: 0, until: 0, ending: true };
  const s = await ask<{ status: string; current_start: number | null; current_end: number | null; created_at: number; notes?: { app?: string; who?: string } | [] }>(`/subscriptions/${subscription}`);
  const until = (s.current_end ?? 0) * 1000, left = until > Date.now();
  // "authenticated" is the short time between the first payment and the start of the first month
  const paid = s.status === "active" || s.status === "authenticated" || ((s.status === "cancelled" || s.status === "completed") && left);
  const notes = Array.isArray(s.notes) ? undefined : s.notes;
  return { paid, open: s.status === "created", who: notes?.who, from: (s.current_start ?? s.created_at) * 1000, until, ending: s.status === "cancelled" || s.status === "completed" };
}

/** the month that is paid for still counts */
export const cancel = (subscription: string) => ask(`/subscriptions/${subscription}/cancel`, { cancel_at_cycle_end: true });
