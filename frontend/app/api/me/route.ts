import { account, clientId } from "@/lib/google.ts";
import { HOME } from "@/lib/home.ts";
import { left } from "@/lib/limits.ts";
import { offer } from "@/lib/pay.ts";
import { elsewhere, foreign, read, reply } from "@/lib/reply.ts";
import { forSale, soon } from "@/lib/shop.ts";
import { enter, leave, own, signedIn, visitor } from "@/lib/visitor.ts";

/** by UPI if the owner opened the shop, else the monthly plan if there is one */
const selling = async () => (await forSale()) ?? (await offer());

/** the same number in both tabs */
const same = (n: number) => ({ pads: n, track: n });

/** what the page shows at the top: who you are, how many songs are left in each tab, and what more songs cost, now or soon */
export async function GET(req: Request) {
  const google = clientId();
  if (HOME) return reply({ kind: "home", left: same(999), google: null, plan: null });
  if (elsewhere(req)) return reply({ kind: "unknown", left: same(1), google, plan: null });
  try {
    const [v, plan, account] = await Promise.all([visitor(), selling().catch(() => null), signedIn()]), later = plan ? null : await soon().catch(() => null);
    const t = v.kind === "plan" && v.code ? await visitor("track") : v; // with two codes, the songs of each kind may come from another one
    return reply({ kind: v.kind, account: !!account, left: { pads: left(v, "pads"), track: left(t, "track") }, google, plan, ...(later && { soon: later }), ...(v.kind === "plan" && { songs: { ...v.songs, ...(t.kind === "plan" && { track: t.songs.track }) }, until: v.until, ending: v.ending, code: v.code }) });
  } catch (e) {
    console.error("me", e instanceof Error ? e.message : e);
    return reply({ kind: "unknown", left: same(1), google, plan: null });
  }
}

export async function POST(req: Request) {
  if (foreign(req)) return reply({ error: "Please use the page itself." }, 403);
  const b = await read(req);
  if (b.do === "leave") return await leave(), reply({ ok: true });
  if (typeof b.owner === "string") return (await own(b.owner)) ? reply({ ok: true }) : reply({ error: "This link is not complete." }, 400);
  const who = await account(String(b.credential ?? ""));
  if (!who) return reply({ error: "Google did not confirm this sign-in. Please try again." }, 401);
  await enter(who);
  return reply({ ok: true });
}
