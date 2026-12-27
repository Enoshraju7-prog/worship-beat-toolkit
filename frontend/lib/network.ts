import { stamp } from "./keys.ts";

/** one home or one phone. We never store the address, only a stamp of it that cannot be turned back */
export function network(ip: string) {
  const old = ip.toLowerCase().match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/); // the older kind of address, also when it is written the new way
  if (old) return stamp("net", old[1], 16);
  if (!ip.includes(":")) return stamp("net", ip, 16);
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const a = head.split(":").filter(Boolean), b = tail.split(":").filter(Boolean);
  const all = ip.includes("::") ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return stamp("net", all.slice(0, 4).map((h) => h.padStart(4, "0")).join(":"), 16); // the first half belongs to the home, the rest changes all the time
}
