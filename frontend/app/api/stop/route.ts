import { same, statusKey } from "@/lib/keys.ts";
import { end } from "@/lib/machine.ts";
import { foreign, isId, read, reply } from "@/lib/reply.ts";

export async function POST(req: Request) {
  const b = await read(req);
  if (foreign(req) || !isId(b.id) || !same(String(b.key), statusKey(b.id))) return reply({ error: "Not allowed." }, 403);
  await end(b.id).catch(() => {});
  return reply({ stopped: true });
}
