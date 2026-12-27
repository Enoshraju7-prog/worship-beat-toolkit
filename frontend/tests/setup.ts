// The tests call the real routes. Only the outside world is pretend: cookies, the store, the machines, Google and Razorpay.
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createServer, type RequestListener } from "node:http";
import { registerHooks } from "node:module";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";

process.env.APP_SECRET = "only-for-the-tests-0123456789-0123456789";

type World = { jar: Map<string, string>; ip: string; files: Map<string, { text: string; etag: string }>; machines: Map<string, { done: boolean; counted: boolean; who: string; net: string; cpu: number; at: number }>; put?: () => Promise<void> };
export const world: World = ((globalThis as unknown as { world: World }).world = { jar: new Map(), ip: "49.37.1.1", files: new Map(), machines: new Map() });

const PRETEND: Record<string, string> = {
  "next/headers": `const w = globalThis.world;
    export const cookies = async () => ({ get: (k) => (w.jar.has(k) ? { value: w.jar.get(k) } : undefined), set: (k, v) => void w.jar.set(k, v), delete: (k) => void w.jar.delete(k) });
    export const headers = async () => new Headers({ "x-real-ip": w.ip });`,
  "@vercel/blob": `const w = globalThis.world; let n = 0;
    export async function get(path) { const f = w.files.get(path); return f ? { stream: new Response(f.text).body, blob: { etag: f.etag } } : null; }
    export async function put(path, text, o) {
      await w.put?.();
      const f = w.files.get(path);
      if (f ? !o.allowOverwrite || o.ifMatch !== f.etag : !!o.ifMatch) throw new Error("someone else was faster");
      w.files.set(path, { text, etag: String(++n) });
    }`,
  "machine.ts": `const w = globalThis.world; let n = 0; import { statusKey } from ${JSON.stringify(new URL("../lib/keys.ts", import.meta.url).href)};
    export async function begin(order, who, net) { const id = "beats-" + String(++n).padStart(18, "0"); w.machines.set(id, { done: false, counted: false, who, net, cpu: 60000, at: Date.now() }); return { id, url: "http://machine", key: statusKey(id), lives: 1 }; }
    export async function end(id) { w.machines.delete(id); }
    export async function ready(id) { const m = w.machines.get(id); if (!m) throw new Error("stopped"); return { done: m.done, counted: m.counted, count: async () => { m.counted = true; } }; }
    export const seen = async () => [...w.machines].map(([id, m]) => ({ id, at: m.at, running: !m.done, done: m.counted, cpu: m.cpu, who: m.who, net: m.net }));`,
};
registerHooks({
  resolve(name, where, next) {
    if (name in PRETEND) return { url: `pretend:${name}`, format: "module", shortCircuit: true };
    if (/(^|\/)machine\.ts$/.test(name)) return { url: "pretend:machine.ts", format: "module", shortCircuit: true };
    return next(name.startsWith("@/") ? new URL(`../${name.slice(2)}`, import.meta.url).href : name, where);
  },
  load(url, how, next) {
    return url.startsWith("pretend:") ? { format: "module", source: PRETEND[url.slice(8)], shortCircuit: true } : next(url, how);
  },
});

/** a small server on this computer that plays Google or Razorpay */
export async function pretend(answer: RequestListener) {
  const s = createServer(answer);
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  s.unref();
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
}

export async function google(clientId: string) {
  const real = await generateKeyPair("RS256"), forged = await generateKeyPair("RS256");
  const keys = { keys: [{ ...(await exportJWK(real.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] };
  process.env.GOOGLE_KEYS = await pretend((_, r) => r.setHeader("Content-Type", "application/json").end(JSON.stringify(keys)));
  return (person: string, change: { audience?: string; issuer?: string; at?: number; verified?: boolean; forged?: boolean } = {}) =>
    new SignJWT({ email_verified: change.verified ?? true }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject(person)
      .setIssuer(change.issuer ?? "https://accounts.google.com").setAudience(change.audience ?? clientId)
      .setIssuedAt(change.at ?? Math.floor(Date.now() / 1000)).setExpirationTime((change.at ?? Math.floor(Date.now() / 1000)) + 3600)
      .sign((change.forged ? forged : real).privateKey);
}

/** ask a route as our own page would */
export async function ask(route: { POST?: (r: Request) => Promise<Response>; GET?: (r: Request) => Promise<Response> }, body?: object, headers: Record<string, string> = {}) {
  const r = body
    ? await route.POST!(new Request("https://site.test/api", { method: "POST", body: JSON.stringify(body), headers: { host: "site.test", origin: "https://site.test", ...headers } }))
    : await route.GET!(new Request("https://site.test/api", { headers: { host: "site.test", "sec-fetch-site": "same-origin", ...headers } }));
  return { code: r.status, ...((await r.json()) as Record<string, never>) } as { code: number } & Record<string, any>;
}
export const here = fileURLToPath(new URL("..", import.meta.url));
