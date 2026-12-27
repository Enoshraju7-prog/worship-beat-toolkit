import { seen } from "@/lib/machine.ts";
import { elsewhere, foreign, read, reply } from "@/lib/reply.ts";
import { clean, invoiceKey, number, sales, save, sell, settings, stop, used, type Sale } from "@/lib/shop.ts";
import { isOwner } from "@/lib/visitor.ts";

export const maxDuration = 30;
const NO = () => reply({ error: "This page is only for the owner. Open your private link first." }, 403);
const show = (s: Sale) => ({ ...s, number: number(s.no), invoice: `/invoice/${invoiceKey(s.no)}` });

/** the owner's page: the settings, the last sales and how much of the month's computing time is used */
export async function GET(req: Request) {
  if (elsewhere(req) || !(await isOwner())) return NO();
  try {
    const [s, all, machines] = await Promise.all([settings(true), sales(), seen(30).catch(() => [])]);
    const last = await Promise.all(all.slice(-50).reverse().map(async (x, i) => ({ ...show(x), ...(i < 20 && { used: await used(x.code) }) })));
    return reply({ settings: s, count: all.length, sales: last, minutes: { used: Math.round(machines.reduce((n, m) => n + m.cpu, 0) / 60_000), all: Number(process.env.MONTH_MINUTES ?? 270) } });
  } catch (e) {
    console.error("shop", e instanceof Error ? e.message : e);
    return reply({ error: "The shop did not answer. Please try again in a minute." }, 503);
  }
}

export async function POST(req: Request) {
  if (foreign(req) || !(await isOwner())) return NO();
  const b = await read(req);
  try {
    if (b.do === "save") {
      const s = clean(b);
      return typeof s === "string" ? reply({ error: s }, 400) : (await save(s), reply({ settings: s }));
    }
    if (b.do === "sell") {
      const buyer = String(b.buyer ?? "").replace(/\s+/g, " ").trim().slice(0, 80), ref = String(b.ref ?? "").toUpperCase().replace(/[^0-9A-Z-]/g, "").slice(0, 40);
      if (!(await settings(true)).name) return reply({ error: "Fill in the name for the invoice in the settings first." }, 400);
      if (buyer.length < 2) return reply({ error: "Type the name of the customer. It goes on the invoice." }, 400);
      const price = Number(b.price);
      if (!Number.isInteger(price) || price < 1 || price > 100_000) return reply({ error: "Type the amount that arrived, in whole rupees." }, 400);
      if (ref.length < 6) return reply({ error: "Type the UPI reference number. It has 12 digits." }, 400);
      const s = await sell(buyer, ref, price);
      return typeof s === "string" ? reply({ error: s }, 409) : reply({ sale: { ...show(s), used: 0 } });
    }
    if (b.do === "stop") return (await stop(Number(b.no))) ? reply({ ok: true }) : reply({ error: "This sale does not exist." }, 404);
    return reply({ error: "Unknown request." }, 400);
  } catch (e) {
    console.error("shop", e instanceof Error ? e.message : e);
    return reply({ error: "That could not be saved. Please try again in a minute." }, 503);
  }
}
