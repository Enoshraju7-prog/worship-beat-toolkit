// Where the beat engine (backend/app) runs: on the website in a throw-away Vercel machine, at home as a normal program.
import { HOME } from "./home.ts";
import * as cloud from "./machine.cloud.ts";
import * as home from "./machine.home.ts";
import type { Want } from "./talk.ts";

export type Order = { start: number; end: number; name: string; want: Want; link?: string; skip?: number };
export type Started = { id: string; url: string; key: string; lives: number };
/** a machine of the last weeks. done = its song was counted */
export type Seen = { id: string; at: number; running: boolean; done: boolean; cpu: number; who: string; net: string };
/** how far a song is. who = the visitor who started it, file = a link to the copy in the store when the machine is gone */
export type Ready = { state: "working" | "done" | "failed" | "gone"; error?: string | null; who: string; want: Want; counted: boolean; count: () => Promise<void>; file?: () => Promise<string> };

export const { begin, again, end, idle, ready, seen } = HOME ? home : cloud;
