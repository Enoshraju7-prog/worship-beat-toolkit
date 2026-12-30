export const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** only our own page may call these addresses */
export function foreign(req: Request) {
  const from = req.headers.get("origin");
  const here = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return !from || !URL.canParse(from) || new URL(from).host !== here;
}

/** the same for addresses that only answer. Browsers before iOS 16.4 do not say where a question comes from, so nothing is fine too */
export const elsewhere = (req: Request) => !["same-origin", null].includes(req.headers.get("sec-fetch-site"));

export async function read(req: Request, most = 4000): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > most) return {};
  try {
    const j = JSON.parse(text || "{}");
    return j && typeof j === "object" && !Array.isArray(j) ? j : {};
  } catch {
    return {};
  }
}

/** ids that we made ourselves look like this */
export const isId = (v: unknown): v is string => typeof v === "string" && /^beats-[0-9a-f]{18}$/.test(v);
