// On your own computer the engine is a normal program that only this computer can reach.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { packKey, statusKey } from "./keys.ts";
import type { Order, Ready, Seen, Started } from "./machine.ts";

const LIVES = 60 * 60_000;
type Engine = { program: ChildProcess; url: string; at: number; want: Order["want"] };
const engines = ((globalThis as { engines?: Map<string, Engine> }).engines ??= new Map<string, Engine>());

const freePort = () =>
  new Promise<number>((ok, no) => {
    const s = createServer().once("error", no);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => ok(port));
    });
  });

const started = (id: string, e: Engine): Started => ({ id, url: e.url, key: statusKey(id), lives: LIVES - (Date.now() - e.at) });

export async function begin(id: string, order: Order, _who?: string, _net?: string): Promise<Started> {
  for (const [old, e] of engines) if (e.want === order.want && (await idle(old))) await end(old); // the song in the other tab can still be corrected
  const app = path.resolve(process.cwd(), "../backend/app"), bin = path.resolve(process.cwd(), "../backend/.venv/bin");
  if (!existsSync(path.join(bin, "python"))) throw new Error("backend/.venv is missing. Run scripts/setup.sh first.");
  const port = await freePort();
  const program = spawn(path.join(bin, "python"), ["main.py", String(port)], {
    cwd: app, stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env, PATH: `${bin}:${process.env.PATH}`, HOST: "127.0.0.1", LIVES: String(LIVES / 1000), JOB: JSON.stringify(order), KEEP: "",
      JOB_TOKEN: statusKey(id), PACK_TOKEN: packKey(id), DRUM_DEVICE: process.platform === "darwin" && process.arch === "arm64" ? "mps" : "cpu",
    },
  });
  const engine = { program, url: `http://127.0.0.1:${port}`, at: Date.now(), want: order.want };
  engines.set(id, engine);
  program.once("exit", () => engines.delete(id));
  return started(id, engine);
}

/** the page asks a second time, because the first answer got lost on the way */
export const again = async (id: string): Promise<Started | null> => (engines.has(id) ? started(id, engines.get(id)!) : null);

export async function end(id: string) {
  engines.get(id)?.program.kill();
  engines.delete(id);
}

async function ask(id: string) {
  const e = engines.get(id);
  if (!e) return null;
  try {
    const r = await fetch(`${e.url}/status`, { headers: { Authorization: `Bearer ${statusKey(id)}` }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    return (await r.json()) as { state: string; version: number; error?: string | null; quiet: number };
  } catch {
    return "silent"; // it is just starting
  }
}

export async function ready(id: string): Promise<Ready> {
  const s = await ask(id), song = { who: "home", want: engines.get(id)?.want ?? "pads", counted: true, count: async () => {} };
  if (!s) return { ...song, state: "gone" };
  if (s === "silent") return { ...song, state: "working" };
  return { ...song, state: s.version > 0 ? "done" : s.state === "failed" ? "failed" : "working", error: s.error };
}

/** nobody waits for this program any more */
export async function idle(id: string) {
  const s = await ask(id);
  return s !== "silent" && (!s || (s.state !== "working" && s.quiet > 20));
}

export const seen = async (): Promise<Seen[]> => [...engines].map(([id, e]) => ({ id, at: e.at, running: true, done: true, cpu: 0, who: "home", net: "" }));
