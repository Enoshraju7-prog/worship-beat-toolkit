import { noLimit } from "@/lib/limits.ts";
import { buy, cancel, planOf, planOpen, publicKey } from "@/lib/pay.ts";
import { change, person } from "@/lib/people.ts";
import { foreign, read, reply } from "@/lib/reply.ts";
import { visitor } from "@/lib/visitor.ts";

/** buy or cancel the plan. It belongs to the Google account, so it works on every device */
export async function POST(req: Request) {
  if (foreign(req)) return reply({ error: "Please use the page itself." }, 403);
  const b = await read(req);
  try {
    if (!planOpen()) return reply({ error: "The plan is not open yet." }, 503);
    const v = await visitor();
    if (v.kind === "nobody") return reply({ error: "Sign in with Google first.", signin: true }, 401);
    if (noLimit(v)) return reply({ error: "You have no limit here, so you need no plan." }, 400);
    if (b.do === "buy") {
      if (v.kind === "plan" && !v.ending) return reply({ error: "You already have the plan." }, 409);
      // someone who closed the payment window comes back to the same order, so nobody can pay twice
      const last = (await person(v.who)).plans[0], old = last ? await planOf(last) : null;
      const subscription = old?.open && old.who === v.who ? last : await buy(v.who);
      await change(v.who, (p) => (p.plans.includes(subscription) ? "same" : ((p.plans = [subscription, ...p.plans].slice(0, 4)), "write")));
      return reply({ subscription, key: publicKey() });
    }
    if (b.do === "cancel") {
      if (v.kind !== "plan") return reply({ error: "There is no plan on this account." }, 400);
      if (!v.ending) await cancel(v.plan);
      await change(v.who, (p) => ((p.ending = v.plan), "write"));
      return reply({ ok: true });
    }
    return reply({ error: "Unknown request." }, 400);
  } catch (e) {
    console.error("plan", e instanceof Error ? e.message : e);
    return reply({ error: "The payment service did not answer. Please try again in a minute." }, 503);
  }
}
