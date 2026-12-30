// Pictures made of a net of dots, like the dots on the paper that join up. All of them lie on the same net, so one can turn into another.
type Point = [x: number, y: number];
/** at = where the dot sits, on = does it belong to the picture? */
export type Node = { x: number; y: number; on: boolean };
export const STEP = 5.4, ACROSS = 23, DOWN = 28; // the net: a field of 100 by 130 and a little more around it

/** a piece of a circle. 0 = right, 90 = down */
const arc = (x: number, y: number, r: number, from: number, to: number, ry = r): Point[] => {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / 12));
  return Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + r * Math.cos(a), y + ry * Math.sin(a)]; });
};
const box = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const star: Point[] = Array.from({ length: 11 }, (_, i) => { const a = ((i * 36 - 90) * Math.PI) / 180, r = i % 2 ? 21 : 48; return [50 + r * Math.cos(a), 66 + r * Math.sin(a)]; });

/** every picture is a few lines in a field of 100 by 130 */
const LINES = {
  ask: [[...arc(50, 38, 29, 190, 405), [57, 68], [51, 76], [50, 84]], [[50, 121], [50, 121.5]]],
  pads: [box(20, 37, 11, 11), box(69, 37, 11, 11), box(20, 85, 11, 11), box(69, 85, 11, 11)],
  clock: [arc(50, 66, 44, -90, 270), [[50, 42], [50, 66], [66, 76]]],
  film: [box(4, 40, 62, 52), [[66, 58], [96, 42], [96, 90], [66, 74]]],
  star: [star, ...[0, 2, 4, 6, 8].map((i): Point[] => [star[i], [50, 66]])],
  levels: [[[12, 106], [12, 68]], [[37, 106], [37, 26]], [[62, 106], [62, 50]], [[87, 106], [87, 82]]],
  mic: [[[50, 26], [50, 62]], [[44, 28], [44, 60]], [[56, 28], [56, 60]], arc(50, 60, 31, 0, 180), [[50, 91], [50, 112]], [[32, 112], [68, 112]]],
  both: [arc(34, 66, 30, 0, 360), arc(66, 66, 30, 0, 360)],
  keys: [box(6, 34, 88, 64), [[28, 98], [28, 34]], [[50, 34], [50, 98]], [[72, 98], [72, 34]]],
  drum: [arc(50, 44, 44, 180, 540, 15), [[6, 44], [6, 88], ...arc(50, 88, 44, 180, 0, 15), [94, 44]]],
  play: [box(3, 32, 94, 68), [[43, 57], [43, 75], [58, 66], [43, 57]]],
  lock: [box(16, 60, 68, 52), [[28, 60], ...arc(50, 40, 22, 180, 360), [72, 60]], [[50, 84], [50, 88]]],
  note: [arc(28, 102, 9, 0, 360, 6), [[41, 102], [41, 26], [88, 16], [88, 92]], arc(75, 92, 9, 0, 360, 6)],
  sun: [arc(50, 66, 15, 0, 360), arc(50, 66, 6, 0, 360), ...[0, 45, 90, 135, 180, 225, 270, 315].map((d): Point[] => [arc(50, 66, 33, d, d + 1)[0], arc(50, 66, 45, d, d + 1)[0]])],
  moon: [arc(46, 66, 37, 62, 298), arc(50, 66, 31, 84, 276), arc(55, 66, 26, 118, 242)],
  yes: [arc(50, 66, 44, -90, 270), [[33, 67], [45, 79], [66, 54]]],
} satisfies Record<string, Point[][]>;
export type FigureName = keyof typeof LINES;
export const NAMES = Object.keys(LINES) as FigureName[];

/** how thick the lines of a picture are */
const THICK: Partial<Record<FigureName, number>> = { ask: 10, pads: 9.5, star: 6, levels: 6.5, mic: 7, note: 6.5, drum: 5.8 };
/** always the same number between 0 and 1 for the same place */
export const luck = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** the nearest point on the lines of a picture */
function nearest(lines: Point[][], x: number, y: number) {
  let best = { d: Infinity, x, y };
  for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0, px = ax + t * (bx - ax), py = ay + t * (by - ay), d = Math.hypot(x - px, y - py);
    if (d < best.d) best = { d, x: px, y: py };
  }
  return best;
}

/** the whole net, row by row. Dots close to the edge of the picture move onto it, so the edge is smooth */
export function figure(name: FigureName): Node[] {
  const lines = LINES[name] as Point[][], thick = THICK[name] ?? 5;
  return Array.from({ length: ACROSS * DOWN }, (_, k) => {
    const i = k % ACROSS, j = Math.floor(k / ACROSS), x = -10 + (i + (j % 2) / 2) * STEP, y = -8 + j * STEP, n = nearest(lines, x, y), out = n.d - thick;
    if (out > STEP * 0.5) return { x, y, on: false };
    if (out > -STEP * 0.42 && n.d > 0.01) return { x: n.x + ((x - n.x) / n.d) * thick, y: n.y + ((y - n.y) / n.d) * thick, on: true };
    return { x: x + (luck(i, j) - 0.5) * 2.2, y: y + (luck(j, i) - 0.5) * 2.2, on: true };
  });
}
