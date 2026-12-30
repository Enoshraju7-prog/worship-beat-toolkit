// No limit for a Google account: this makes the code for the settings OWNER_ACCOUNTS and FRIEND_ACCOUNTS from its e-mail address.
//   npm run -s account-code         it asks for the address. Nothing is sent or saved
// The code only works with your APP_SECRET. Nobody can turn it back into the address.
import { createInterface } from "node:readline";
import { mailCode } from "../lib/google.ts";

if (process.stdin.isTTY) process.stderr.write("E-mail address of the Google account: ");
for await (const line of createInterface({ input: process.stdin })) {
  if (!/^\S+@\S+\.\S+$/.test(line.trim())) {
    console.error("That is not an e-mail address.");
    process.exit(1);
  }
  process.stdout.write(mailCode(line));
  if (process.stdout.isTTY) console.log("\n\nPut this into OWNER_ACCOUNTS (your own) or FRIEND_ACCOUNTS (family and friends), deploy the site, and sign in with this account.");
  break;
}
process.exit(0);
