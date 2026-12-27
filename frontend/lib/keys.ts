// Everything that must not be forged goes through here: the keys of a machine and the visitor's cookies.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { HOME } from "./home.ts";

const atHome = randomBytes(32).toString("hex");

function secret() {
  const s = process.env.APP_SECRET ?? (HOME ? ((globalThis as { secret?: string }).secret ??= atHome) : undefined);
  if (!s || s.length < 32) throw new Error("APP_SECRET is missing");
  return s;
}

/** a stamp that only our server can make. `what` keeps the kinds apart, so a stamp for one thing is useless for another */
export function stamp(what: string, value: string, size = 32) {
  return createHmac("sha256", secret()).update(`${what}:${value}`).digest("base64url").slice(0, size);
}

export function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** value.stamp */
export const seal = (what: string, value: string) => `${value}.${stamp(what, value)}`;

export function unseal(what: string, sealed: string | undefined | null) {
  const at = sealed ? sealed.lastIndexOf(".") : -1;
  if (!sealed || at < 1 || sealed.length > 300) return null;
  const value = sealed.slice(0, at);
  return same(sealed.slice(at + 1), stamp(what, value)) ? value : null;
}

/** two keys per machine: one to ask how far it is, one to take the file */
export const statusKey = (id: string) => stamp("status", id);
export const packKey = (id: string) => stamp("pack", id);

/** the page asks with a random word. The same word always means the same machine, so a lost answer can be asked for again */
export const songId = (ask: string) => `beats-${Buffer.from(stamp("song", ask, 43), "base64url").toString("hex").slice(0, 18)}`;

export const random = (bytes = 9) => randomBytes(bytes).toString("hex");
