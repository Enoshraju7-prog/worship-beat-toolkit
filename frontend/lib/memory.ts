// A small, fast memory that all our functions on Vercel share. Things may disappear from it at any time, so nothing lives only here.
// It is for what is asked every few seconds: the private store allows 10,000 questions in a month, this memory a million.
import { getCache } from "@vercel/functions";

const memory = () => getCache({ namespace: "worship-beats" }), place = (what: string) => (process.env.NOTES_IN ?? "") + what;

/** null = it is not here (any more) */
export const recall = async <T>(what: string) => ((await memory().get(place(what)).catch(() => null)) ?? null) as T | null;
export const remember = (what: string, value: unknown, seconds: number) => memory().set(place(what), value, { ttl: seconds }).catch(() => {});
