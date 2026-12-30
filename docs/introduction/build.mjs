// Puts the pictures and the price into page.html, and prints the finished page. Used by make.sh: node build.mjs dark > dark.html
import { readFileSync } from "node:fs";
import { pictures } from "./pictures.mjs";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8"), look = process.argv[2] === "light" ? "light" : "dark";
// the price stands in one place only: START in shop.ts, where the website takes it from
const [, open, price, pads, track, days] = read("../../frontend/lib/shop.ts").match(/START: Settings = \{ open: (\w+), price: (\d+), songs: \{ pads: (\d+), track: (\d+) \}, days: (\d+)/);
const parts = { ...pictures(look, read("kit.svg")), LOOK: look, PRICE: `₹${Number(price).toLocaleString("en-IN")}`, SONGS: +pads + +track, PADS: pads, TRACK: track, DAYS: days, SOON: open === "true" ? "" : "<b>Coming soon.</b> " };
process.stdout.write(read("page.html").replace(/\{\{(\w+)\}\}/g, (_, name) => parts[name] ?? `{{${name}?}}`));
