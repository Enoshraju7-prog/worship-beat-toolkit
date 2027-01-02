import { elsewhere, foreign, isId, read, reply } from "@/lib/reply.ts";
import { linksOf, remove, repaired, reports } from "@/lib/reports.ts";
import { fixed } from "@/lib/us.ts";
import { isOwner } from "@/lib/visitor.ts";

export const maxDuration = 60;
const NO = () => reply({ error: "This page is only for the owner." }, 403);
const failed = (e: unknown) => (console.error("reports", e instanceof Error ? e.message : e), reply({ error: "The store did not answer. Please try again in a minute." }, 503));

/** the owner's list of songs that went wrong */
export async function GET(req: Request) {
  if (elsewhere(req) || !(await isOwner())) return NO();
  return reports().then((all) => reply({ all }), failed);
}

/** hear one of them, mark it as repaired, or delete it */
export async function POST(req: Request) {
  if (foreign(req) || !(await isOwner())) return NO();
  const b = await read(req);
  if (!isId(b.id)) return reply({ error: "This report does not exist." }, 404);
  if (b.do === "open") return linksOf(b.id).then(reply, failed);
  if (b.do === "fixed") return Promise.all([repaired(b.id), fixed([b.id])]).then(() => reply({ ok: true }), failed);
  if (b.do === "delete") return remove(b.id).then(() => reply({ ok: true }), failed);
  return reply({ error: "Unknown request." }, 400);
}
