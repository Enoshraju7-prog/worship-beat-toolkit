// Who is asking? With Google sign-in the free song belongs to the Google account, so a private window does not give another one.
// As long as no Google key is set, the free song belongs to the internet connection instead. A bought code goes before all of that.
import { cookies, headers } from "next/headers";
import { clientId, mailCode } from "./google.ts";
import { HOME } from "./home.ts";
import { seal, unseal } from "./keys.ts";
import { FREE, noLimit, type Visitor } from "./limits.ts";
import { network } from "./network.ts";
import { SONGS, planOf } from "./pay.ts";
import { change, forFree, inPlan, person } from "./people.ts";
import { holder } from "./shop.ts";
import type { Want } from "./talk.ts";

const keep = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 400 * 86400 } as const;

export async function visitor(): Promise<Visitor> {
  if (HOME) return { kind: "home", who: "home" };
  const jar = await cookies(), h = await headers();
  if (await isOwner()) return { kind: "owner", who: "owner" };
  if (await isFriend()) return { kind: "friend", who: (await signedIn())!.who };
  const bought = await fromCode(codes(jar.get("codes")?.value));
  if (bought) return bought;
  const net = network(h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local");
  const me = (await signedIn())?.who;
  if (clientId() && !me) return { kind: "nobody", who: "" };
  const who = me ?? `n-${net}`, p = await person(who);
  for (const plan of p.plans) {
    const s = await planOf(plan);
    if (s.paid && s.who === who)
      return { kind: "plan", who, plan, from: s.from, until: s.until, songs: SONGS, ending: s.ending || p.ending === plan, used: inPlan(p, plan, s.from) };
  }
  const here = clientId() ? [] : madeHere(jar.get("made")?.value), used = (want: Want) => Math.max(forFree(p, want), here.includes(want) ? 1 : 0);
  return { kind: "free", who, net, used: { pads: used("pads"), track: used("track") } };
}

/** without Google sign-in this device remembers its free songs too */
const madeHere = (cookie?: string) => unseal("made", cookie)?.split(" ") ?? [];

const codes = (cookie?: string) => unseal("codes", cookie)?.split("~") ?? [];

/** the codes on this device: first the one with songs left that ends first */
async function fromCode(all: string[]): Promise<Visitor | null> {
  const good = [];
  for (const [code, { code: c, made }] of await Promise.all(all.map(async (code) => [code, await person(holder(code))] as const)))
    if (c && !c.stopped && c.until > Date.now()) good.push({ kind: "plan" as const, code: true, who: holder(code), plan: code, used: made.length, songs: c.songs, from: 0, until: c.until, ending: true });
  return good.sort((a, b) => Number(b.used < b.songs) - Number(a.used < a.songs) || a.until - b.until)[0] ?? null;
}

/** the customer typed a code, or opened the link that came with it. A text back = why it does not work */
export async function redeem(code: string) {
  const { code: c } = await person(holder(code)), jar = await cookies();
  if (!c) return "This code does not exist. Check the letters and numbers.";
  if (c.stopped) return "This code was cancelled. Please write to us.";
  if (c.until < Date.now()) return "This code has ended. You can buy new songs below.";
  jar.set("codes", seal("codes", [code, ...codes(jar.get("codes")?.value).filter((x) => x !== code)].slice(0, 4).join("~")), keep);
  return null;
}

/** the Google account of this visitor. A sign-in from before 28 December 2026 has no second code: the page asks them to sign in again */
export async function signedIn() {
  const [who, mail] = (clientId() && unseal("me", (await cookies()).get("me")?.value)?.split("~")) || [];
  return who && mail ? { who, mail } : null;
}

/** is the account of this visitor in one of the two lists? They hold codes, no addresses: npm run account-code */
async function listed(list = "") {
  const mail = (await signedIn())?.mail;
  return !HOME && !!mail && list.split(",").some((s) => s.trim() === mail);
}

/** no limit, and the shop: private link, configured owner codes, or the primary owner's verified Google account */
export const isOwner = async () => {
  if (HOME) return false;
  if (unseal("owner", (await cookies()).get("owner")?.value)) return true;
  const mail = (await signedIn())?.mail;
  if (!mail) return false;
  const primary = process.env.PRIMARY_OWNER_EMAIL?.trim();
  return (!!primary && mail === mailCode(primary)) || (process.env.OWNER_ACCOUNTS ?? "").split(",").some((s) => s.trim() === mail);
};
/** no limit too, but not the shop: family and friends of the owner */
export const isFriend = () => listed(process.env.FRIEND_ACCOUNTS);
/** the private page for songs from YouTube links is for both */
export const isOneOfUs = async () => (await isOwner()) || (await isFriend());

/** a song is finished: it counts once, however often the page asks. false = this visitor has no song left */
export async function count(v: Visitor, id: string, want: Want) {
  if (noLimit(v)) return true;
  if (v.kind === "nobody") return false;
  const ok = await change(v.who, (p) => {
    if (p.made.some((m) => m.id === id)) return "same";
    if (v.kind === "plan" ? inPlan(p, v.plan, v.from) >= v.songs : forFree(p, want) >= FREE) return "no";
    p.made.push({ id, at: Date.now(), want, ...(v.kind === "plan" && { plan: v.plan }) });
    return "write";
  });
  if (ok && !clientId()) {
    const jar = await cookies();
    jar.set("made", seal("made", [...new Set([...madeHere(jar.get("made")?.value), want])].join(" ")), keep);
  }
  return ok;
}

export const enter = async ({ who, mail }: { who: string; mail: string }) => void (await cookies()).set("me", seal("me", `${who}~${mail}`), keep);
export const leave = async () => void (await cookies()).delete("me");

/** the private link of the owner of this site */
export async function own(key: string) {
  if (!unseal("owner", key)) return false;
  (await cookies()).set("owner", key, keep);
  return true;
}
