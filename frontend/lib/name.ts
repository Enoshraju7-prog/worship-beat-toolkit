// The name of a finished song stands in three places: on the page, in the name of the file, and inside the file, where Remixlive and music apps
// look for it. Whoever changes it on the page gets it in all three. Nothing has to be made again for that, so it works at once.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Made, Want } from "./talk.ts";

/** The same rules as in the engine (pack.py and track.py). For pads only the letters A to Z, which Remixlive can read for sure.
    For a track the letters of every language, without the signs that a file name cannot have. "" = nothing is left of it */
export const cleanName = (text: string, want: Want) =>
  want === "pads"
    ? text.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").replace(/[^A-Za-z0-9 _-]+/g, " ").replace(/\s+/g, " ").replace(/^[ _-]+/, "").slice(0, 40).replace(/[ _-]+$/, "")
    : text.replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").replace(/^[ ._-]+/, "").slice(0, 60).replace(/[ ._-]+$/, "");

/** what the engine puts behind the name. With pads it is the speed, so it can be seen in the song list of Remixlive */
export const nameEnd = (want: Want, bpm?: number) => (want === "track" ? "- no voice" : bpm ? `${Number(bpm.toPrecision(6))}` : "");
/** "Song one" → "Song one 71.5" */
export const fullName = (name: string, want: Want, bpm?: number) => { const n = cleanName(name, want); return n && `${n} ${nameEnd(want, bpm)}`.trim(); };
/** "Song one 71.5" → "Song one": the part that somebody can change */
export const shortName = (full: string, want: Want, bpm?: number) => { const end = ` ${nameEnd(want, bpm)}`; return end.length > 1 && full.endsWith(end) ? full.slice(0, -end.length) : full; };

/** the name on the page and of the file: the one that somebody gave the song, or the one from the engine */
export const nameOf = ({ result: r, name }: Pick<Made, "result" | "name">) => (name && fullName(name, r.pads ? "pads" : "track", r.bpm)) || r.name;

function joined(parts: Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (all.set(p, at), at + p.length), 0);
  return all;
}
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** The same .rmxl with another name inside. An .rmxl is a ZIP: first all the parts, then a list that says where each of them begins, then 22
    bytes that say where the list begins. Only one small part is new, the project. All the others stay as they are and only move a little */
export function packNamed(zip: Uint8Array, name: string) {
  const end = zip.length - 22, v = view(zip);
  if (end < 0 || v.getUint32(end, true) !== 0x06054b50) return zip;
  const list = v.getUint32(end + 16, true), parts: { at: number; size: number; from: number; name: string }[] = [];
  for (let at = list; at < end; at += parts.at(-1)!.size) {
    const long = v.getUint16(at + 28, true);
    parts.push({ at, size: 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true), from: v.getUint32(at + 42, true), name: strFromU8(zip.subarray(at + 46, at + 46 + long)) });
  }
  const old = parts.find((p) => p.name.endsWith(".json") && !p.name.includes("/") && p.name !== "8x6.json");
  const project = old && (JSON.parse(strFromU8(unzipSync(zip, { filter: (f) => f.name === old.name })[old.name])) as { name: string; productId: string });
  if (!old || !project || project.name === name) return zip;
  project.productId = project.productId.replace(/^(com\.mixvibes\.user\.iPhone\.).*(?=\.[^.]+$)/, (_, begin: string) => begin + name.replaceAll(" ", "%20"));
  project.name = name;
  const one = zipSync({ [`${name}.json`]: strToU8(JSON.stringify(project, null, 1)) }), its = view(one).getUint32(one.length - 6, true); // a ZIP of its own, so its part and its line in the list are ready
  const next = Math.min(list, ...parts.map((p) => p.from).filter((from) => from > old.from)), moved = its - (next - old.from);
  const lines = parts.map((p) => {
    const line = p === old ? one.slice(its, -22) : zip.slice(p.at, p.at + p.size);
    view(line).setUint32(42, p.from > old.from ? p.from + moved : p.from, true);
    return line;
  });
  const last = zip.slice(end);
  view(last).setUint32(12, lines.reduce((n, l) => n + l.length, 0), true), view(last).setUint32(16, list + moved, true);
  return joined([zip.subarray(0, old.from), one.subarray(0, its), zip.subarray(next, list), ...lines, last]);
}

/** The same MP3 with another title. The title stands in front of the music. There a number has only seven bits in every byte */
export function trackNamed(mp3: Uint8Array, name: string) {
  const seven = (n: number) => [21, 14, 7, 0].map((by) => (n >> by) & 127), text = strToU8(name);
  const music = strFromU8(mp3.subarray(0, 3)) === "ID3" ? 10 + mp3.subarray(6, 10).reduce((n, b) => n * 128 + b, 0) : 0;
  const title = [...strToU8("TIT2"), ...seven(text.length + 1), 0, 0, 3, ...text]; // 3 = the letters of every language
  return joined([Uint8Array.from([...strToU8("ID3"), 4, 0, 0, ...seven(title.length), ...title]), mp3.subarray(music)]);
}
