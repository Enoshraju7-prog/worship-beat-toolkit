// On the website every song gets its own throw-away machine. It is made from a saved image, runs backend/app/main.py,
// talks to the visitor's page directly and disappears after a few minutes. No song is stored.
import { Sandbox } from "@vercel/sandbox";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { packKey, random, statusKey } from "./keys.ts";
import type { Order, Seen, Started } from "./machine.ts";
import image from "./server-image.json" with { type: "json" };

const APP = "worship-beats";
const LIVES = 12 * 60_000;
const PORT = 8080;

async function engine() {
  const root = path.resolve(process.cwd(), "../backend/app");
  const names = (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile() && !f.name.endsWith(".pyc") && !f.name.startsWith("."))
    .map((f) => path.relative(root, path.join(f.parentPath, f.name)));
  return Promise.all(names.map(async (n) => ({ path: `/beats/app/${n}`, content: await readFile(path.join(root, n)) })));
}

export async function begin(order: Order, who: string, net: string): Promise<Started> {
  const id = `beats-${random()}`;
  const [box, files] = await Promise.all([
    Sandbox.create({
      name: id, region: image.region, source: { type: "snapshot", snapshotId: image.id }, resources: { vcpus: 4 },
      ports: [PORT], timeout: LIVES, persistent: false, tags: { app: APP, who, net },
    }),
    engine(),
  ]);
  try {
    await box.writeFiles(files);
    await box.runCommand({
      cmd: "sh", args: ["-c", `cd /beats/app && exec /beats/v/bin/python main.py ${PORT} > /tmp/log 2>&1`], detached: true,
      env: {
        PATH: "/beats/v/bin:/usr/local/bin:/usr/bin:/bin", TORCH_HOME: "/beats/models", DRUM_MODEL: "/beats/models/drums.th",
        DNNL_DEFAULT_FPMATH_MODE: "BF16", JOB_TOKEN: statusKey(id), PACK_TOKEN: packKey(id), JOB: JSON.stringify(order),
      },
    });
  } catch (e) {
    await box.stop().catch(() => {});
    throw e;
  }
  return { id, url: box.domain(PORT), key: statusKey(id), lives: LIVES };
}

export async function end(id: string) {
  const box = await Sandbox.get({ name: id });
  await box.stop();
}

/** ask the machine itself, not the page, whether the song is ready */
export async function ready(id: string) {
  const box = await Sandbox.get({ name: id });
  const r = await fetch(`${box.domain(PORT)}/status`, { headers: { Authorization: `Bearer ${statusKey(id)}` }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  const s = r.ok ? ((await r.json()) as { state?: string; version?: number }) : null;
  const done = !!s && (s.state === "done" || (s.version ?? 0) > 0);
  return { done, counted: box.tags?.done === "1", count: async () => void (await box.update({ tags: { ...box.tags, done: "1" } })) };
}

/** the machines of the last `days`, newest first: who made songs, and how much computing time they took */
export async function seen(days = 31): Promise<Seen[]> {
  const since = Date.now() - days * 86_400_000, out: Seen[] = [];
  for await (const s of await Sandbox.list({ limit: 50, sortBy: "createdAt", sortOrder: "desc", tags: { app: APP } })) {
    if (s.createdAt < since) break;
    out.push({
      id: s.name, at: s.createdAt, running: s.status === "pending" || s.status === "running", done: s.tags?.done === "1",
      cpu: s.totalActiveCpuDurationMs ?? 0, who: s.tags?.who ?? "", net: s.tags?.net ?? "",
    });
  }
  return out;
}
