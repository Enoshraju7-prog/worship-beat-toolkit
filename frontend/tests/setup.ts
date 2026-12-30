// The tests call the real routes. Only the outside world is pretend: cookies, the store, the rented machines, Google and Razorpay.
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createServer, type RequestListener } from "node:http";
import { registerHooks } from "node:module";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";

process.env.APP_SECRET = "only-for-the-tests-0123456789-0123456789";

/** a rented machine. done = its song is finished, counted = and was given to the visitor, state = what it says before that, file = its pads */
export type Machine = { file?: string; alive?: boolean; done: boolean; counted: boolean; who: string; net: string; want?: string; cpu: number; at: number; state?: string; error?: string; quiet?: number; version?: number; dead?: boolean; lives?: number; have?: Record<string, number>; size?: number; env?: Record<string, string>; gave?: number };
/** memory: null = the fast memory is switched off, as when its free month is used up */
type World = { memory: Map<string, unknown> | null; asked: number; jar: Map<string, string>; ip: string; files: Map<string, { text: string; etag: string; size?: number }>; machines: Map<string, Machine>; web: string; put?: () => Promise<void> };
export const world: World = ((globalThis as unknown as { world: World }).world = { memory: new Map(), asked: 0, jar: new Map(), ip: "49.37.1.1", files: new Map(), machines: new Map(), web: "" });
export const PADS = "the finished pads", TRACK = "the music without the voice";
export const result = { name: "Song 90", bpm: 90, size: PADS.length };
/** what a machine makes depends on the tab */
const wanted = (m: Machine) =>
  JSON.parse(m.env?.JOB ?? "{}").want === "track" ? { file: TRACK, result: { name: "Song - no voice", start: 0, end: 200, size: TRACK.length } } : { file: m.file ?? PADS, result: { ...result, size: (m.file ?? PADS).length } };
/** what the machine leaves in the store when its song is over */
export const keep = (id: string, song?: object, file = PADS) => world.files.set(`songs/${id}`, { text: `${JSON.stringify(song ?? { state: "done", version: 1, error: null, result: { ...result, size: file.length } })}\n${file}`, etag: "kept" });

const PRETEND: Record<string, string> = {
  "next/headers": `const w = globalThis.world;
    export const cookies = async () => ({ get: (k) => (w.jar.has(k) ? { value: w.jar.get(k) } : undefined), set: (k, v) => void w.jar.set(k, v), delete: (k) => void w.jar.delete(k) });
    export const headers = async () => new Headers({ "x-real-ip": w.ip });`,
  "@vercel/functions": `const w = globalThis.world;
    export const getCache = () => ({ get: async (k) => structuredClone(w.memory?.get(k)) ?? null, set: async (k, v) => void w.memory?.set(k, structuredClone(v)) });`,
  "@vercel/blob": `const w = globalThis.world; let n = 0;
    export const issueSignedToken = async (o) => o;
    export const presignUrl = async (ticket, o) => ({ presignedUrl: w.web + "/store/" + o.operation + "/" + o.pathname });
    export async function get(path) { w.asked++; const f = w.files.get(path); return f ? { stream: new Response(f.text).body, blob: { etag: (f.text.length > 1024 ? "W/" : "") + f.etag } } : null; } // the real one packs longer notes and marks their number
    export async function put(path, text, o) {
      await w.put?.();
      const f = w.files.get(path);
      if (f ? !o.allowOverwrite || (o.ifMatch !== f.etag && !path.startsWith("reports/")) : !!o.ifMatch) throw new Error("someone else was faster");
      w.files.set(path, { text, etag: String(++n) });
    }
    export async function head(path) { if (!w.files.has(path)) throw new Error("not found"); return { size: w.files.get(path).size ?? w.files.get(path).text.length }; }
    export async function copy(from, to) { if (!w.files.has(from)) throw new Error("not found"); w.files.set(to, w.files.get(from)); }
    export async function del(paths) { for (const p of [paths].flat()) w.files.delete(p); }
    export const list = async ({ prefix }) => ({ blobs: [...w.files].filter(([p]) => p.startsWith(prefix)).map(([pathname, f]) => ({ pathname, size: f.size ?? f.text.length })) });`,
  "@vercel/sandbox": `const w = globalThis.world;
    export class Sandbox {
      constructor(name, m) { Object.assign(this, { name, m }); }
      get status() { return this.m.alive ? "running" : "stopped"; }
      get createdAt() { return new Date(this.m.at); }
      get timeout() { return this.m.lives; }
      get tags() { return { who: this.m.who, net: this.m.net, want: this.m.want, ...(this.m.counted && { done: "1" }) }; }
      domain() { return w.web + "/" + this.name; }
      async writeFiles() {}
      async runCommand(c) { this.m.env = c.env; }
      async stop() { this.m.alive = false; }
      async update({ tags }) { this.m.counted = tags.done === "1"; }
      static async create({ name, tags, timeout }) {
        if (w.machines.has(name)) throw new Error("Status code 400 is not ok: A sandbox with the name '" + name + "' already exists for this project.");
        if (Object.keys(tags).length > 4) throw new Error("Vercel allows five tags, and the fifth one comes later: done");
        const m = { alive: true, done: false, counted: false, who: tags.who, net: tags.net, want: tags.want, cpu: 60000, at: Date.now(), lives: timeout };
        w.machines.set(name, m);
        return new Sandbox(name, m);
      }
      static async get({ name }) {
        if (!w.machines.has(name)) throw Object.assign(new Error("not found"), { response: { status: 404 } });
        return new Sandbox(name, w.machines.get(name));
      }
      static async list() { return [...w.machines].reverse().map(([name, m]) => { const b = new Sandbox(name, m); return { name, createdAt: m.at, status: b.status, tags: b.tags, totalActiveCpuDurationMs: m.cpu }; }); }
    }`,
};
registerHooks({
  resolve(name, where, next) {
    if (name in PRETEND) return { url: `pretend:${name}`, format: "module", shortCircuit: true };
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

/** the web address of every rented machine, and of the store */
world.web = await pretend((q, r) => {
  const [, id, what, ...path] = q.url!.split("/"), m = world.machines.get(id);
  const say = (code: number, body: string | object = "") => void r.writeHead(code).end(typeof body === "string" ? body : JSON.stringify(body));
  if (id === "store") return say(world.files.has(path.join("/")) ? 200 : 404, world.files.get(path.join("/"))?.text);
  if (!m?.alive) return say(410);
  if (m.dead) return say(502);
  if (what === "pack") {
    const [from, to] = String(q.headers["x-part"]).split("-").map(Number);
    m.gave = (m.gave ?? 0) + to - from;
    return say(200, wanted(m).file.slice(from, to));
  }
  if (what === "audio") {
    const [from, to, size] = String(q.headers["x-part"]).split(/[-/]/).map(Number);
    (m.have ??= {})[from] = to - from;
    if (Object.values(m.have).reduce((a, b) => a + b, 0) === size) (m.state = "working"), (m.size = size);
    return void q.resume().on("end", () => say(200, {}));
  }
  const state = m.done ? "done" : (m.state ?? "waiting");
  say(200, { state, step: "drums", share: 0.5, error: m.error ?? null, version: m.done ? (m.version ?? 1) : 0, result: m.done ? wanted(m).result : null, quiet: m.quiet ?? 0, ...(state === "waiting" && { have: m.have ?? {} }) });
});

export async function google(clientId: string) {
  const real = await generateKeyPair("RS256"), forged = await generateKeyPair("RS256");
  const keys = { keys: [{ ...(await exportJWK(real.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] };
  process.env.GOOGLE_KEYS = await pretend((_, r) => r.setHeader("Content-Type", "application/json").end(JSON.stringify(keys)));
  return (person: string, change: { audience?: string; issuer?: string; at?: number; verified?: boolean; forged?: boolean; mail?: string } = {}) =>
    new SignJWT({ email: change.mail ?? `${person}@visitor.test`, email_verified: change.verified ?? true }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject(person)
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
