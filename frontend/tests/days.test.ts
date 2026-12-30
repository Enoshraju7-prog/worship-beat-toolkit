// The list of songs, day by day, and whether the Mac is there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { byDay, clock, dayName } from "../lib/days.ts";
import { macNow } from "../lib/mac.ts";

const now = new Date(2026, 11, 30, 17, 40).getTime(), at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const song = (id: string, day: number, hour: number, state = "ready") => ({ id, at: at(day, hour), state });

test("days have the names people use", () => {
  assert.deepEqual([at(30, 0), at(29, 23), at(28, 9), new Date(2025, 11, 28).getTime()].map((t) => dayName(t, now)), ["Today", "Yesterday", "Monday 28 December", "Sunday 28 December 2025"]);
});

test("the time of day cannot be mistaken for the length of a song", () => {
  assert.deepEqual([[21, 30], [9, 5], [0, 0], [12, 10]].map(([h, m]) => clock(new Date(2026, 11, 30, h, m).getTime())), ["9:30 pm", "9:05 am", "12:00 am", "12:10 pm"]);
});

test("the newest three are shown, and all of them on request", () => {
  const songs = [song("a", 26, 9), song("e", 30, 16), song("c", 29, 9), song("b", 28, 9), song("d", 30, 10)];
  const few = byDay(songs, false, now), all = byDay(songs, true, now);
  assert.deepEqual(few.days.map((d) => [d.day, d.songs.map((s) => s.id).join("")]), [["Today", "ed"], ["Yesterday", "c"]]);
  assert.equal(few.hidden, 2);
  assert.deepEqual([all.days.length, all.hidden, all.days.flatMap((d) => d.songs).map((s) => s.id).join("")], [4, 0, "edcba"]);
});

test("a song that is being made or went wrong is never hidden", () => {
  const songs = [song("a", 30, 16), song("b", 30, 15), song("c", 30, 14), song("d", 28, 9), song("e", 27, 9, "waiting"), song("f", 26, 9, "failed")];
  const { days, hidden } = byDay(songs, false, now);
  assert.equal(days.flatMap((d) => d.songs).map((s) => s.id).join(""), "abcef");
  assert.equal(hidden, 1);
});

test("a little silence is not sleep", () => {
  const MINUTE = 60_000, is = (minutes: number) => macNow(minutes * MINUTE, true, now).is;
  assert.deepEqual([0, 1, 2.9, 3, 14.9, 15, 600].map(is), ["awake", "awake", "awake", "slow", "slow", "asleep", "asleep"]);
  assert.match(macNow(4 * MINUTE, true, now).text!, /^Its last hello was 4 minutes ago\. Its internet may be busy/);
  assert.equal(macNow(5000, true, now).text, undefined); // all is well: nothing to explain
});

test("whoever asks about a sleeping Mac reads when it was here for the last time", () => {
  const said = (day: number, hour: number) => macNow(now - at(day, hour), true, now).text!.split(".")[0];
  assert.deepEqual([said(30, 9), said(29, 21), said(28, 21)], ["Its last hello was today at 9:00 am", "Its last hello was yesterday at 9:00 pm", "Its last hello was on Monday 28 December at 9:00 pm"]);
});

test("without any hello: a new page explains the helper, an old one waits", () => {
  assert.deepEqual([macNow(null, false).is, macNow(null, true).is], ["new", "slow"]);
  assert.match(macNow(null, false).text!, /double-click Helper\.command/);
  assert.match(macNow(null, true).text!, /^Its internet may be busy/);
});
