// On the website every song gets its own throw-away machine. It is made from a saved image, runs backend/app/main.py,
// talks to the visitor's page directly and disappears after a few minutes. Only the finished files are copied into the store.
import { Sandbox } from "@vercel/sandbox";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { packKey, statusKey } from "./keys.ts";
import type { Order, Ready, Seen, Started } from "./machine.ts";
import image from "./server-image.json" with { type: "json" };
import { keptSong, linkToFetch, linkToKeep } from "./store.ts";

const APP = "worship-beats";
/** ten minutes, and as long as the chosen part: 25 minutes at most. Vercel's free plan would allow 45 */
const lives = ({ start, end }: Order) => (10 * 60 + end - start) * 1000;
const PORT = 8080;
const YOUNG = 60_000; // so long it may take until a new machine answers

async function engine() {
  const root = path.resolve(process.cwd(), "../backend/app");
  const names = (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile() && !f.name.endsWith(".pyc") && !f.name.startsWith("."))
    .map((f) => path.relative(root, path.join(f.parentPath, f.name)));
  return Promise.all(names.map(async (n) => ({ path: `/beats/app/${n}`, content: await readFile(path.join(root, n)) })));
}

/** a machine by its name, also one that has stopped. null = there never was one */
const find = (id: string) =>
  Sandbox.get({ name: id }).catch((e) => {
    if (e?.response?.status === 404) return null;
    throw e;
  });
const runs = (status: string) => status === "pending" || status === "running";
const started = (id: string, box: Sandbox): Started => ({ id, url: box.domain(PORT), key: statusKey(id), lives: (box.timeout ?? 10 * 60_000) - (Date.now() - box.createdAt.getTime()) });

export async function begin(id: string, order: Order, who: string, net: string): Promise<Started> {
  const [box, files, keep] = await Promise.all([
    Sandbox.create({
      name: id, region: image.region, source: { type: "snapshot", snapshotId: image.id }, resources: { vcpus: 4 },
      ports: [PORT], timeout: lives(order), persistent: false, tags: { app: APP, who, net, want: order.want }, // Vercel allows five. The fifth is `done`
    }),
    engine(),
    linkToKeep(id).catch((e) => (console.error("keep", e.message), "")), // without a copy the song still works
  ]);
  try {
    await box.writeFiles(files);
    await box.runCommand({
      cmd: "sh", args: ["-c", `cd /beats/app && exec /beats/v/bin/python main.py ${PORT} > /tmp/log 2>&1`], detached: true,
      env: {
        PATH: "/beats/v/bin:/usr/local/bin:/usr/bin:/bin", TORCH_HOME: "/beats/models", PART_MODELS: "/beats/models",
        DNNL_DEFAULT_FPMATH_MODE: "BF16", JOB_TOKEN: statusKey(id), PACK_TOKEN: packKey(id), JOB: JSON.stringify(order), KEEP: keep,
      },
    });
  } catch (e) {
    await box.stop().catch(() => {});
    throw e;
  }
  return started(id, box);
}

/** the page asks a second time, because the first answer got lost on the way */
export async function again(id: string): Promise<Started | null> {
  for (let turn = 0; ; turn++) {
    const box = await find(id);
    if (box?.status !== "pending" || turn === 20) return box && runs(box.status) ? started(id, box) : null;
    await new Promise((r) => setTimeout(r, 1000)); // the first question is still being worked on
  }
}

export async function end(id: string) {
  const box = await Sandbox.get({ name: id });
  await box.stop();
}

type Said = { state: string; version: number; error?: string | null; quiet?: number };

/** ask the machine itself, not the page. "silent" = it is there, but too busy to answer */
async function ask(box: Sandbox | null, id: string): Promise<Said | "silent" | null> {
  if (!box || !runs(box.status)) return null;
  try {
    const r = await fetch(`${box.domain(PORT)}/status`, { headers: { Authorization: `Bearer ${statusKey(id)}` }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (r.ok) return (await r.json()) as Said;
    return Date.now() - box.createdAt.getTime() < YOUNG ? "silent" : null;
  } catch {
    return "silent";
  }
}

/** how far is this song? The machine knows, or the copy in the store when the machine is gone */
export async function ready(id: string): Promise<Ready> {
  const box = await find(id), tags = box?.tags ?? {};
  const song = { who: tags.who ?? "", want: tags.want === "track" ? "track" as const : "pads" as const, counted: tags.done === "1", count: async () => void (await box?.update({ tags: { ...tags, done: "1" } })) };
  const said = await ask(box, id);
  if (said === "silent") return { ...song, state: "working" };
  const kept = said ? null : await keptSong<Said>(id), s = said ?? kept;
  if (!s) return { ...song, state: "gone" };
  return { ...song, state: s.version > 0 ? "done" : s.state === "failed" ? "failed" : "working", error: s.error, ...(kept && { file: () => linkToFetch(id) }) };
}

/** nobody waits for this machine any more: it does not work on a song, and its page has been silent for a while */
export async function idle(id: string) {
  const said = await ask(await find(id), id);
  return said !== "silent" && (!said || (said.state !== "working" && (said.quiet ?? 0) > 20));
}

/** the machines of the last `days`, newest first: who made songs, and how much computing time they took */
export async function seen(days = 31): Promise<Seen[]> {
  const since = Date.now() - days * 86_400_000, out: Seen[] = [];
  for await (const s of await Sandbox.list({ limit: 50, sortBy: "createdAt", sortOrder: "desc", tags: { app: APP } })) {
    if (s.createdAt < since) break;
    out.push({
      id: s.name, at: s.createdAt, running: runs(s.status), done: s.tags?.done === "1",
      cpu: s.totalActiveCpuDurationMs ?? 0, who: s.tags?.who ?? "", net: s.tags?.net ?? "",
    });
  }
  return out;
}
