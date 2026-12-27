import { foreign, read, reply } from "@/lib/reply.ts";
import { HOME } from "@/lib/home.ts";
import { readCode } from "@/lib/shop.ts";
import { redeem } from "@/lib/visitor.ts";

/** a customer uses the code that came after the payment. It works on every device where it is typed */
export async function POST(req: Request) {
  if (foreign(req) || HOME) return reply({ error: "Please use the page itself." }, 403);
  const code = readCode((await read(req)).code);
  if (!code) return reply({ error: "A code has 10 letters and numbers, like 7K3F9-QWDRT." }, 400);
  try {
    const no = await redeem(code);
    return no ? reply({ error: no }, 404) : reply({ ok: true });
  } catch (e) {
    console.error("code", e instanceof Error ? e.message : e);
    return reply({ error: "The code could not be checked. Please try again in a minute." }, 503);
  }
}
