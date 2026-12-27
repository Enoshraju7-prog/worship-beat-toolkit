// Your own site has no limit for you: open the private link that this writes once on each of your devices.
//   npm run owner-link -- https://your-site.vercel.app
// Run it again after a change of APP_SECRET.
import { writeFileSync } from "node:fs";
import { seal } from "../lib/keys.ts";

const site = process.argv[2];
if (!site || !URL.canParse(site)) {
  console.error("Give the address of your site, for example: npm run owner-link -- https://your-site.vercel.app");
  process.exit(1);
}
const link = `${new URL(site).origin}/#owner=${encodeURIComponent(seal("owner", "me"))}`;
writeFileSync("../my-private-link.txt", `Open this link once on every phone or computer that you use. After that, Worship Beats has no limit for you there.
Do not share it: anyone who has it can use up the songs of your site.

${link}
`, { mode: 0o600 });
console.log("Written to my-private-link.txt. Git ignores this file. Do not share the link.");
