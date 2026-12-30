// The list of songs, day by day, the newest first.
export const FEW = 3;
type Dated = { id: string; at: number; state: string };
const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** "Today", "Yesterday", or the day itself */
export function dayName(at: number, now = Date.now()) {
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", ...(new Date(at).getFullYear() !== new Date(now).getFullYear() && { year: "numeric" }) }).replace(",", "");
}

/** 21:30 → "9:30 pm". Next to the name of a song, 21:30 looks like its length */
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s/, " ").toLowerCase();

/** The songs in groups, one for each day. Not `all`: only the newest few, and every song that is still being made or went wrong */
export function byDay<T extends Dated>(songs: T[], all: boolean, now = Date.now()) {
  const sorted = [...songs].sort((a, b) => b.at - a.at), shown = all ? sorted : sorted.filter((s, i) => i < FEW || s.state !== "ready"), days: { day: string; songs: T[] }[] = [];
  for (const s of shown) {
    const day = dayName(s.at, now);
    if (days.at(-1)?.day === day) days.at(-1)!.songs.push(s);
    else days.push({ day, songs: [s] });
  }
  return { days, hidden: sorted.length - shown.length };
}
