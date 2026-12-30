// Who may make a song now? One song is free in each tab, more need a code or the plan. The computing time of the whole site is limited too.
import type { Seen } from "./machine.ts";
import type { Want } from "./talk.ts";

export type Visitor =
  | { kind: "owner" | "friend" | "home"; who: string }
  | { kind: "nobody"; who: string }
  | { kind: "plan"; who: string; plan: string; used: number; songs: number; from: number; until: number; ending: boolean; code?: boolean }
  | { kind: "free"; who: string; used: Record<Want, number>; net: string };

export type No = { status: number; error: string; plan?: boolean; signin?: boolean };

/** in each tab: one song with pads, and one without the voice */
export const FREE = 1;
const DAY = 86_400_000;
/** a machine that never got its song has computed for a few seconds only. That is no real try */
const WORKED = 30_000;

/** the owner, the owner's friends, and everybody on their own computer */
export const noLimit = (v: Visitor): v is Extract<Visitor, { kind: "owner" | "friend" | "home" }> => v.kind === "owner" || v.kind === "friend" || v.kind === "home";
export const left = (v: Visitor, want: Want) =>
  noLimit(v) ? 999 : v.kind === "nobody" ? FREE : Math.max(0, v.kind === "plan" ? v.songs - v.used : FREE - v.used[want]);

/** `selling`: when people pay for songs, free songs may use only a part of the month's computing time */
export function refuse(v: Visitor, want: Want, seen: Seen[], selling = false, now = Date.now()): No | null {
  const minutes = Number(process.env.MONTH_MINUTES ?? 270), together = Number(process.env.AT_ONCE ?? 5);
  const day = (when: number) => new Date(when).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  if (v.kind === "home") return null;
  if (v.kind === "nobody") return { status: 401, signin: true, error: "Sign in with Google to make your free song." };
  if (left(v, want) < 1)
    return v.kind === "plan" && v.code
      ? { status: 402, plan: true, error: `All ${v.songs} songs of your code are used.${selling ? " You can buy new ones below." : ""}` }
      : v.kind === "plan"
      ? { status: 402, error: `You have used all ${v.songs} songs of this month.${v.until > now && !v.ending ? ` New ones start on ${day(v.until)}.` : ""}` }
      : { status: 402, plan: true, error: (want === "pads" ? "Your free song with pads is used." : "Your free song without the voice is used.") + (selling ? " You can buy more songs below." : " More songs will come with the plan.") };
  const running = seen.filter((s) => s.running), month = seen.filter((s) => s.at > now - 30 * DAY);
  if (!noLimit(v)) {
    if (running.some((s) => s.who === v.who && !s.done)) return { status: 409, error: "Your other song is still being made. Wait for it, or cancel it first." };
    const today = seen.filter((s) => s.who === v.who && s.at > now - DAY), most = v.kind === "free" ? 6 : 40;
    if (today.filter((s) => s.running || s.cpu > WORKED).length >= most || today.length >= 4 * most) return { status: 429, error: "That was a lot of tries for one day. Please come back tomorrow." };
    if (v.kind === "free" && seen.filter((s) => s.net === v.net && s.done && s.at > now - DAY).length >= 10)
      return { status: 429, plan: true, error: "Your internet connection has used its free songs for today. Come back tomorrow" + (selling ? ", or buy more songs below." : ".") };
    const used = month.reduce((n, s) => n + s.cpu, 0) / 60_000 + running.length * 5; // five minutes of music need a little more than four
    if (used >= minutes * (v.kind === "free" && selling ? 0.6 : 1)) {
      const oldest = Math.min(now, ...month.filter((s) => s.cpu > 0).map((s) => s.at));
      return { status: 503, error: `This month's ${v.kind === "free" && selling ? "free songs" : "songs"} have all been made. There is room again from ${day(oldest + 30 * DAY)}.` };
    }
  }
  // a finished machine waits a few minutes for corrections. It takes a place, but no computing time
  if (running.filter((s) => !s.done).length >= together || running.length >= 9) return { status: 503, error: "Many songs are being made right now. Try again in two minutes." };
  return null;
}
