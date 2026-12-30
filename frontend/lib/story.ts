// The picture "What happens to your song" goes round: the song, taken apart, the result, and back like a tape.

/** the three places on the slider */
export const PLACES = [0, 0.5, 1];
/** seconds: how long it stays at each place, so that the sentence can be read, and how long the way to the next place takes */
export const STAY = [2.6, 2, 3.8];
const WAY = [1.5, 1.7, 2.2];
export const ROUND = [...STAY, ...WAY].reduce((a, b) => a + b);

/** a soft start and a soft stop, and the same curve read backwards */
const soft = (t: number) => t * t * (3 - 2 * t), back = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3);

/** s seconds after the start: where it is, and which sentence belongs to it. The sentence is there as soon as the way to its place begins */
export function round(s: number): { at: number; stage: number } {
  s = ((s % ROUND) + ROUND) % ROUND;
  for (let i = 0; i < 3; i++) {
    if (s < STAY[i]) return { at: PLACES[i], stage: i };
    s -= STAY[i];
    const next = (i + 1) % 3;
    if (s < WAY[i]) return { at: PLACES[i] + (PLACES[next] - PLACES[i]) * soft(s / WAY[i]), stage: next };
    s -= WAY[i];
  }
  return { at: 0, stage: 0 };
}

/** the second in which it arrives at a place */
export const arrives = (stage: number) => STAY.slice(0, stage).reduce((a, b) => a + b, 0) + WAY.slice(0, stage).reduce((a, b) => a + b, 0);

/** the second in which it can go on from here without a jump. At a place, it leaves at once */
export function from(at: number): number {
  const i = at < 0.5 ? 0 : at < 1 ? 1 : 2;
  return arrives(i) + STAY[i] + (i < 2 ? WAY[i] * back((at - PLACES[i]) * 2) : 0);
}

/** the place that is nearest, for the sentence below the picture */
export const nearest = (at: number) => PLACES.reduce((best, p, i) => (Math.abs(p - at) < Math.abs(PLACES[best] - at) ? i : best), 0);
