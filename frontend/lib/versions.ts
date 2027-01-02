// The versions of a song on the private page. After a repair of the tool a song is made again. Then the new file is version 2, and version 1
// stays, so nobody loses something that was good. One of them is the song: it opens, and it is sent. Everybody can choose another one.

/** One finished file. n = its number, and a song from the time before the versions has none. tool = a short word for the state of the engine
    that made it */
export type Version = { n?: number; at: number; name: string; bpm?: number; end?: number; speed: number; move: number; tool?: string };
type Some = { n?: number; at: number };
type Song<V = Version> = { made?: V; others?: V[] };

/** so many of a song stay. Every file needs about 10 MB in the store */
export const KEEP = 3;
export const number = (v: { n?: number }) => v.n ?? 1;
/** all of them, the oldest first */
export const versions = <V extends Some>(s: Song<V>): V[] => [...(s.others ?? []), ...(s.made ? [s.made] : [])].sort((a, b) => number(a) - number(b));

/** when the newest file was made */
export const lastMade = (s: Song<Some>) => Math.max(0, ...versions(s).map((v) => v.at));

/** Was the engine repaired after this song was made? The file in the list that was made last tells what the newest engine is.
    Pads and tracks come from different parts of it, so only songs of the same kind are compared */
export function outdated<T extends Song & { want: string }>(s: T, all: T[]) {
  const last = all.filter((o) => o.want === s.want).flatMap(versions).sort((a, b) => b.at - a.at)[0];
  return !!last?.tool && versions(s).at(-1)?.tool !== last.tool;
}

/** The number of a file that is made now. Another engine makes a new version. The same engine only corrects the speed or beat 1, and that
    takes the place of the file before */
export function nextNumber(s: Song, tool?: string) {
  const last = versions(s).at(-1);
  return last ? number(last) + Number(last.tool !== tool) : 1;
}
