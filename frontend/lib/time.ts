/** "1:55:45", "8min 30 sec", "2:47:55 min", "1 hr 3 min 55 sec", "90" … → seconds. null if it makes no sense */
export function readTime(text: string): number | null {
  const t = text.toLowerCase().replace(/[;,]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "").replace(/:$/, ":00");
  if (!t) return null;
  const clock = t.match(/^(?:(\d{1,2})\s*[:.]\s*)?(\d{1,3})\s*[:.]\s*(\d{1,2})\s*(?:h|hr|hrs|hours?|m|mins?|minutes?|s|secs?|seconds?)?$/);
  if (clock) {
    const [h, m, s] = [Number(clock[1] ?? 0), Number(clock[2]), Number(clock[3])];
    if (s > 59 || (clock[1] !== undefined && m > 59)) return null;
    return h * 3600 + m * 60 + s;
  }
  if (/^\d+$/.test(t)) return Number(t);
  let total = 0;
  let found = false;
  const rest = t.replace(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?![a-z])/g, (_, n: string, unit: string) => {
    total += Number(n) * (unit[0] === "h" ? 3600 : unit[0] === "m" ? 60 : 1);
    found = true;
    return "";
  });
  return found && /^[\s:.]*$/.test(rest) ? Math.round(total) : null;
}

/** What a time field shows while somebody types. They type only the numbers, and the colons come by themselves. The numbers fill up from the
    right, as on a microwave: 2940 → "29:40", and 20538 → "2:05:38". So the field shows at every moment what it means.
    before = what stood there until now. Whoever types the colons too gets the same, also with "3:4:22" */
export function typeTime(next: string, before = ""): string {
  if (/[a-z]/i.test(next)) return /[a-z]/i.test(before) ? next : next.replace(/^0:0?(?=\d)/, ""); // "1 hr 3 min": it is read when the field is left
  const more = next.length > before.length, groups = next.split(/[:.,;]/).map(Number);
  if (more && /\d[:.,;]$/.test(next)) { // the colon ends these numbers
    while (groups.length > 2 && !groups[0]) groups.shift();
    if (groups.length < 4) return groups.slice(0, -1).map((g, i) => String(g).padStart(i ? 2 : 1, "0")).join(":") + ":";
  }
  if (more && before.endsWith(":") && next.slice(0, -1) === before && /\d$/.test(next)) return next;
  const numbers = next.replace(/\D/g, "").replace(/^0+/, "").slice(0, 6);
  if (!numbers) return more && /\d/.test(next) ? "0:00" : "";
  return numbers.padStart(3, "0").replace(/\d(?=(\d\d)+$)/g, "$&:");
}
/** where the cursor belongs after that: as many numbers as before stand on its right side */
export function cursorIn(text: string, right: number): number {
  let at = text.length;
  if (!right) return at;
  for (let n = right; n && at; ) if (/\d/.test(text[--at])) n--;
  return at && !/\d/.test(text[at - 1]) ? at - 1 : at;
}

/** 6945 → "1:55:45" */
export function showTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`;
}

/** 200 → "3 min 20 s" */
export function showLength(seconds: number): string {
  const s = Math.round(seconds);
  const [m, r] = [Math.floor(s / 60), s % 60];
  return [m ? `${m} min` : "", r || !m ? `${r} s` : ""].filter(Boolean).join(" ");
}

export function videoId(link: string): string | null {
  const m = link.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/|embed\/|v\/))([\w-]{11})(?![\w-])/);
  return m ? m[1] : null;
}

/** what the page says about a link that is not from YouTube. Spotify, Apple Music and JioSaavn lock their songs: no other program can read them */
export function otherLink(link: string): string | null {
  if (videoId(link) || !/^\s*(https?:\/\/|www\.)?[\w-]+(\.[\w-]+)+\/\S/i.test(link)) return null; // still typing, or a good one
  if (/youtu\.?be/i.test(link)) return "This link does not lead to one video. Open the song on YouTube, tap Share and copy the link.";
  const [, name] = Object.entries({ "spotify": "Spotify", "music\\.apple": "Apple Music", "saavn": "JioSaavn", "gaana": "Gaana", "wynk": "Wynk", "music\\.amazon": "Amazon Music" }).find(([w]) => new RegExp(w, "i").test(link)) ?? [];
  return `${name ? `${name} locks its songs, so no other program can read them.` : "Only YouTube links work here."} Find the same song on YouTube and paste that link, or choose a file.`;
}

/** the start time inside a shared link: …?t=6945 or …&t=1h55m45s */
export function linkTime(link: string): number | null {
  const m = link.match(/[?&#](?:t|start)=([0-9hms]+)/);
  return m ? readTime(m[1].replace(/(\d)([hms])/g, "$1 $2 ")) : null;
}

export const SHORTEST = 20;
/** a rented server works on a song nearly as long as it plays, so there a part has at most so many seconds */
export const LONGEST = 15 * 60;
/** on the private page and on your own computer no server is rented, and a Mac is much faster */
export const LONGEST_US = 30 * 60;
/** the biggest file, in MB */
export const BIGGEST = 900;
/** the biggest sound that waits in the store for the Mac, in MB: 15 minutes of a WAV file, or more than an hour of an MP3 */
export const WAITS = 160;
/** a bigger file is cut on the device first (only-sound.ts). A smaller one is sent in a few seconds */
export const SMALL = 6;
