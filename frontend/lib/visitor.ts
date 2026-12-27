// Who is asking? With Google sign-in the free song belongs to the Google account, so a private window does not give another one.
// As long as no Google key is set, the free song belongs to the internet connection instead.
import { cookies, headers } from "next/headers";
import { clientId } from "./google.ts";
import { HOME } from "./home.ts";
import { seal, unseal } from "./keys.ts";
import { FREE, type Visitor } from "./limits.ts";
import { network } from "./network.ts";
import { SONGS, planOf } from "./pay.ts";
import { change, forFree, inPlan, person } from "./people.ts";

const keep = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 400 * 86400 } as const;

export async function visitor(): Promise<Visitor> {
  if (HOME) return { kind: "home", who: "home" };
  const jar = await cookies(), h = await headers();
  if (unseal("owner", jar.get("owner")?.value)) return { kind: "owner", who: "owner" };
  const net = network(h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local");
  const me = unseal("me", jar.get("me")?.value);
  if (clientId() && !me) return { kind: "nobody", who: "" };
  const who = clientId() ? me! : `n-${net}`, p = await person(who);
  for (const plan of p.plans) {
    const s = await planOf(plan);
    if (s.paid && s.who === who)
      return { kind: "plan", who, plan, from: s.from, until: s.until, songs: SONGS, ending: s.ending || p.ending === plan, used: inPlan(p, plan, s.from) };
  }
  const here = clientId() ? 0 : Number(unseal("made", jar.get("made")?.value) ?? 0);
  return { kind: "free", who, net, used: Math.max(forFree(p), here) };
}

/** a song is finished: it counts once, however often the page asks. false = this visitor has no song left */
export async function count(v: Visitor, id: string) {
  if (v.kind === "owner" || v.kind === "home") return true;
  if (v.kind === "nobody") return false;
  const ok = await change(v.who, (p) => {
    if (p.made.some((m) => m.id === id)) return "same";
    if (v.kind === "plan" ? inPlan(p, v.plan, v.from) >= v.songs : forFree(p) >= FREE) return "no";
    p.made.push({ id, at: Date.now(), ...(v.kind === "plan" && { plan: v.plan }) });
    return "write";
  });
  if (ok && !clientId()) (await cookies()).set("made", seal("made", "1"), keep);
  return ok;
}

export const enter = async (who: string) => void (await cookies()).set("me", seal("me", who), keep);
export const leave = async () => void (await cookies()).delete("me");

/** the private link of the owner of this site */
export async function own(key: string) {
  if (!unseal("owner", key)) return false;
  (await cookies()).set("owner", key, keep);
  return true;
}
