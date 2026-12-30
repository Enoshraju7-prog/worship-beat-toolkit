// The key for the helper: the program on your own computer that makes the songs of the private page.
//   npm run -s helper-key https://your-site.vercel.app
// It is written into .helper/key.json in the folder of the toolkit. Only you can read that file, and Git leaves it out.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { seal } from "../lib/keys.ts";

const site = process.argv[2];
if (!URL.canParse(site)) {
  console.error("Say which site it is for, like this:  npm run -s helper-key https://your-site.vercel.app");
  process.exit(1);
}
const file = path.resolve(import.meta.dirname, "../../.helper/key.json");
mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
writeFileSync(file, JSON.stringify({ site: new URL(site).origin, key: seal("helper", process.env.HELPER_KEY_NUMBER ?? "1") }) + "\n", { mode: 0o600 });
console.log(`The key is in ${file}\nNow double-click Helper.command, and keep its window open.`);
