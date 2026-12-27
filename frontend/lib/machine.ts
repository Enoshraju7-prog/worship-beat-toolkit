// Where the beat engine (backend/app) runs: on the website in a throw-away Vercel machine, at home as a normal program.
import { HOME } from "./home.ts";
import * as cloud from "./machine.cloud.ts";
import * as home from "./machine.home.ts";

export type Order = { start: number; end: number; name: string; link?: string };
export type Started = { id: string; url: string; key: string; lives: number };
export type Seen = { id: string; at: number; running: boolean; done: boolean; cpu: number; who: string; net: string };

export const { begin, end, ready, seen } = HOME ? home : cloud;
