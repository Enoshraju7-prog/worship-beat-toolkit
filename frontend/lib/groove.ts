// A beat of one bar that the visitor draws: four drums, eight steps ("1 & 2 & 3 & 4 &"). "x" = a hit, "." = nothing.
export const DRUMS = ["c", "h", "s", "k"] as const;
export type Drum = (typeof DRUMS)[number];
export type Groove = Record<Drum, string>;
export const STEPS = 8, SLOW = 50, FAST = 160;

export const GROOVES: { name: string; speed: number; beat: Groove }[] = [
  { name: "Rock", speed: 92, beat: { c: "........", h: "xxxxxxxx", s: "..x...x.", k: "x...xx.." } },
  { name: "Slow worship", speed: 68, beat: { c: "........", h: "x.x.x.x.", s: "....x...", k: "x..x..x." } },
  { name: "Joyful", speed: 124, beat: { c: "x.......", h: ".x.x.x.x", s: "..x...x.", k: "x.x.x.x." } },
];
export const EMPTY: Groove = { c: "........", h: "........", s: "........", k: "........" };

export const put = (b: Groove, d: Drum, i: number, hit: boolean): Groove => ({ ...b, [d]: b[d].slice(0, i) + (hit ? "x" : ".") + b[d].slice(i + 1) });
/** the letters of the drums that are hit at this step */
export const struck = (b: Groove, i: number) => DRUMS.filter((d) => b[d][i] === "x").join("");

/** a new beat by chance, but always one that a drummer would play: the kick on 1, the snare in its usual places */
export function surprise(chance: () => number = Math.random): Groove {
  const one = <T,>(of: T[]) => of[Math.floor(chance() * of.length)];
  return {
    c: one(["........", "........", "x......."]),
    h: one(["xxxxxxxx", "x.x.x.x.", ".x.x.x.x", "xxx.xxx.", "x.xxx.xx"]),
    s: one(["..x...x.", "..x...x.", "....x...", "..x..xx.", "..x...xx"]),
    k: one(["x...xx..", "x..xx...", "x...x...", "x..x.x..", "xx..x..x", "x.x.x.x."]),
  };
}

/** a beat as a short code for a link: two letters for each drum, then the speed */
export const toCode = (b: Groove, speed: number) => `${DRUMS.map((d) => [...b[d]].reduce((n, c) => n * 2 + (c === "x" ? 1 : 0), 0).toString(16).padStart(2, "0")).join("")}-${speed}`;
export function fromCode(code: string): { beat: Groove; speed: number } | null {
  const [, drums, speed] = code.match(/^([0-9a-f]{8})-(\d{2,3})$/) ?? [], s = Number(speed);
  if (!drums || s < SLOW || s > FAST) return null;
  return { speed: s, beat: Object.fromEntries(DRUMS.map((d, i) => [d, parseInt(drums.slice(i * 2, i * 2 + 2), 16).toString(2).padStart(STEPS, "0").replace(/1/g, "x").replace(/0/g, ".")])) as Groove };
}

/** the speed of somebody who taps along, from the moments of the last taps in milliseconds. null = tap once more */
export function tapped(times: number[]) {
  const last = times.slice(-6);
  if (last.length < 2) return null;
  return Math.min(FAST, Math.max(SLOW, Math.round(60_000 / ((last[last.length - 1] - last[0]) / (last.length - 1)))));
}
