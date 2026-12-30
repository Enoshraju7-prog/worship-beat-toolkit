// The drum kit of the front page: made of numbers, so no song is used. It plays the demo pads and the drawn kit.
import { speakers, type Kind, type Pad } from "./play.ts";

const RATE = 44100, BPM = 92, STEP = Math.round((RATE * 60) / BPM / 4);

type Hit = (out: Float32Array, at: number, loud: number) => void;
const noise = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) / 1073741823.5 - 1);
})();
const each = (out: Float32Array, at: number, seconds: number, f: (t: number) => number) => {
  for (let i = 0, n = seconds * RATE; i < n && at + i < out.length; i++) out[at + i] += f(i / RATE);
};
const tone = (from: number, to: number, fall: number) => (t: number) => Math.sin(2 * Math.PI * (to * t + ((from - to) / fall) * (1 - Math.exp(-fall * t))));

const kick: Hit = (o, at, v) => { const w = tone(150, 48, 32); each(o, at, 0.32, (t) => v * 0.95 * w(t) * Math.exp(-9 * t)); };
const snare: Hit = (o, at, v) => { const w = tone(260, 185, 30); let q = 0; each(o, at, 0.22, (t) => { const n = noise(), h = n - q; q = n; return v * (0.32 * w(t) * Math.exp(-22 * t) + 0.34 * h * Math.exp(-17 * t)); }); };
const hat: Hit = (o, at, v) => { let q = 0, r = 0; each(o, at, 0.06, (t) => { const n = noise(), h = n - q, k = h - r; q = n; r = h; return v * 0.12 * k * Math.exp(-70 * t); }); };
const crash: Hit = (o, at, v) => { let q = 0; each(o, at, 1.6, (t) => { const n = noise(), h = n - q; q = n; return v * 0.16 * h * Math.exp(-3 * t); }); };
const tom = (hz: number): Hit => (o, at, v) => { const w = tone(hz * 1.6, hz, 24); each(o, at, 0.34, (t) => v * 0.75 * w(t) * Math.exp(-10 * t)); };
const ride: Hit = (o, at, v) => { let q = 0; each(o, at, 1.3, (t) => { const n = noise(), h = n - q; q = n; return v * (0.05 * (Math.sin(20106 * t) + Math.sin(29720 * t) + Math.sin(12315 * t)) * Math.exp(-4.5 * t) + 0.05 * h * Math.exp(-6 * t)); }); };
const kit: Record<string, Hit> = { k: kick, s: snare, h: hat, c: crash, r: ride, 1: tom(210), 2: tom(160), 3: tom(110) };

const single = new Map<string, AudioBuffer>();
/** one drum, once: now, or at a moment of the clock of the sound system */
export function strike(who: string, at = 0) {
  const ctx = speakers(), src = ctx.createBufferSource();
  if (!single.has(who)) {
    const b = new AudioBuffer({ numberOfChannels: 1, length: RATE * 1.7, sampleRate: RATE });
    kit[who](b.getChannelData(0), 0, 0.8);
    single.set(who, b);
  }
  src.buffer = single.get(who)!;
  src.connect(ctx.destination);
  src.start(at);
}

/** one bar of a drawn beat (eight steps), made to loop: what still rings at the end goes on at the start */
export function bar(lines: Record<string, string>, speed: number) {
  const step = (RATE * 30) / speed, long = Math.round(step * 8), all = new Float32Array(long + RATE * 2), out = new Float32Array(long);
  for (const [who, line] of Object.entries(lines)) [...line].forEach((c, i) => c === "x" && kit[who](all, Math.round(i * step), 0.8));
  all.forEach((v, i) => (out[i % long] += v));
  const loudest = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return loudest > 0.95 ? out.map((v) => (v * 0.95) / loudest) : out;
}

/** one string per instrument, one letter per sixteenth: "x" loud, "o" soft, "." nothing. Four beats = 16 letters */
function sound(lines: Record<string, string>) {
  const steps = Object.values(lines)[0].length, b = new AudioBuffer({ numberOfChannels: 1, length: steps * STEP, sampleRate: RATE }), out = b.getChannelData(0);
  for (const [who, line] of Object.entries(lines)) [...line].forEach((c, i) => c !== "." && kit[who](out, i * STEP, c === "x" ? 0.8 : 0.4));
  for (let i = 0; i < 200; i++) out[out.length - 1 - i] *= i / 200;
  return b;
}

const H = "x.o.x.o.x.o.x.o.", P: [Kind, Record<string, string>][] = [
  ["beat", { k: "x.......x.x.....x.......x.x.....", s: "....x.......x.......x.......x...", h: H + H }],
  ["fill", { k: "x.......x.......", s: "....x...x.xxxxxx", h: "x.o.x.o........." }],
  ["beat", { c: "x...............................", k: "x..x....x.x...x.x..x....x.x...x.", s: "....x..o.o..x.......x..o.o..x..o", h: H + H }],
  ["fill", { k: "x...............", s: "x.xx............", 1: "....x.xx........", 2: "........x.xx....", 3: "............x.xx" }],
  ["beat", { k: "x...x...x...x...x...x...x...x...", s: "............o...........o.......", h: "..x...x...x...x...x...x...x...x." }],
  ["end", { c: "x...............", k: "x...............", 3: "x..............." }],
];

export const DEMO = [[1, 2, 3], [1, 4, 3], [5, 2, 6]];
export const demo = () =>
  new Map<number, Pad>(P.map(([kind, lines], i) => [i + 1, { number: i + 1, kind, beats: Object.values(lines)[0].length / 4, sound: sound(lines) }]));

/** how long a sixteenth of the demo pads is, in seconds */
export const SIXTEENTH = STEP / RATE;
export const once = (n: number) => P[n - 1][0] !== "beat";
/** how many sixteenths a demo pad has, and the letters of the drums that are hit at one of them */
export const steps = (n: number) => Object.values(P[n - 1][1])[0].length;
export const hits = (n: number, step: number) => Object.entries(P[n - 1][1]).filter(([, line]) => line[step] !== ".").map(([who]) => who).join("");
