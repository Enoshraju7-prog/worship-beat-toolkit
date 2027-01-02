// Bring the songs that were reported on the website to this computer, so the engine can be tested with them. Very urgent ones come first.
//   npm run reports
//   npm run reports -- repaired 2027-01-02-abc123      these songs come out right now, so they do not count any more
// Every report gets a folder in reports/ with the song, what the website made of it, and what the visitor said. Git ignores that folder:
// the songs belong to other people, so they never go to GitHub. Afterwards: cd ../backend && .venv/bin/python try_reports.py
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { WRONG, due, ending } from "../lib/report.ts";
import { fetchFile, repaired, reports } from "../lib/reports.ts";
import { fixed } from "../lib/us.ts";

const HOME = new URL("../../reports/", import.meta.url), all = await reports();
const nameOf = (note) => `${new Date(note.at).toISOString().slice(0, 10)}-${note.id.slice(-6)}`;
const [what, ...names] = process.argv.slice(2);
if (what === "repaired") {
  const these = all.filter((note) => names.includes(nameOf(note)) && !note.fixed);
  for (const { id } of these) await repaired(id);
  await fixed(these.map((note) => note.id)); // the private page shows it within half an hour
  console.log(`${these.length} of ${names.length} marked as repaired.`);
  process.exit();
}
/** a file that was sent to the private page is on the Mac that makes the songs. For a YouTube song, try_reports.py gets the sound again */
const onMac = (id) => [`${homedir()}/.worship-beats-helper/songs/${id}`, new URL(`../../.helper/songs/${id}`, import.meta.url).pathname].find((f) => existsSync(f));
const whole = async (id, name) => {
  const r = await fetchFile(id, name);
  return r?.stream ? { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType ?? "" } : null;
};
let fresh = 0;
for (const { sound, beat, fixed: over, ...note } of all) {
  const folder = new URL(`${nameOf(note)}/`, HOME);
  note.wrong = note.wrong.map((w) => WRONG[note.want][w]); // in plain words
  const said = note.said ? "nothing was made" : note.wrong.join(", ");
  console.log(`${existsSync(folder) ? "have it" : "new    "}  ${nameOf(note)}  ${over ? "repaired: " : note.urgent ? "VERY URGENT: " : ""}${note.order.name || "A song"} (${note.want === "track" ? "without voice" : "beats"}): ${[said, note.words].filter(Boolean).join(". ")}`);
  if (existsSync(folder)) continue;
  const song = sound ? await whole(note.id, "sound") : null, made = beat ? await whole(note.id, "beat") : null;
  mkdirSync(folder, { recursive: true });
  if (song) writeFileSync(new URL(`song.${ending(song.type)}`, folder), song.bytes);
  else if (note.us && onMac(note.id)) copyFileSync(onMac(note.id), new URL("song.sound", folder));
  if (made) {
    const line = made.bytes.indexOf(10); // the first line describes the song, the file comes after it
    note.result = JSON.parse(made.bytes.subarray(0, line)).result ?? note.result;
    writeFileSync(new URL(note.want === "track" ? "website.mp3" : "website.rmxl", folder), made.bytes.subarray(line + 1));
  }
  writeFileSync(new URL("report.json", folder), JSON.stringify(note, null, 2));
  fresh++;
}
const wait = all.filter((note) => !note.fixed);
console.log(all.length ? `\n${all.length} reports, ${fresh} of them new, in the folder reports/. ${due(wait.length, wait.filter((note) => note.urgent).length)}` : "There are no reports.");
