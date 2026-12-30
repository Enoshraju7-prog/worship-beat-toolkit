// Bring the songs that visitors reported from the website to this computer, so the engine can be tested with them.
//   npm run reports
// Every report gets a folder in reports/ with the song, what the website made of it, and what the visitor said. Git ignores that folder:
// the songs belong to other people, so they never go to GitHub. Afterwards: cd ../backend && .venv/bin/python try_reports.py
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { WRONG, ending } from "../lib/report.ts";
import { fetchFile, reports } from "../lib/reports.ts";

const HOME = new URL("../../reports/", import.meta.url), all = await reports();
const whole = async (id, name) => {
  const r = await fetchFile(id, name);
  return r?.stream ? { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType ?? "" } : null;
};
let fresh = 0;
for (const { sound, beat, ...note } of all) {
  const folder = new URL(`${new Date(note.at).toISOString().slice(0, 10)}-${note.id.slice(-6)}/`, HOME);
  note.wrong = note.wrong.map((w) => WRONG[note.want][w]); // in plain words
  const said = note.said ? "nothing was made" : note.wrong.join(", ");
  console.log(`${existsSync(folder) ? "have it" : "new    "}  ${note.order.name || "A song"} (${note.want === "track" ? "without voice" : "beats"}): ${[said, note.words].filter(Boolean).join(". ")}`);
  if (existsSync(folder)) continue;
  const song = sound ? await whole(note.id, "sound") : null, made = beat ? await whole(note.id, "beat") : null;
  mkdirSync(folder, { recursive: true });
  if (song) writeFileSync(new URL(`song.${ending(song.type)}`, folder), song.bytes);
  if (made) {
    const line = made.bytes.indexOf(10); // the first line describes the song, the file comes after it
    note.result = JSON.parse(made.bytes.subarray(0, line)).result ?? note.result;
    writeFileSync(new URL(note.want === "track" ? "website.mp3" : "website.rmxl", folder), made.bytes.subarray(line + 1));
  }
  writeFileSync(new URL("report.json", folder), JSON.stringify(note, null, 2));
  fresh++;
}
console.log(all.length ? `\n${all.length} reports, ${fresh} of them new, in the folder reports/.` : "There are no reports.");
