// What Git keeps out because it is private, a deploy has to keep out too. Vercel reads only .vercelignore when there is one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const lines = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8").split("\n").map((l) => l.trim());
const bare = (l: string) => l.replace(/^\/|\/$/g, "");

test("keys, private links and songs stay on this computer when the website is published", () => {
  const git = lines(".gitignore"), from = git.indexOf("# secrets and private links");
  assert.ok(from > 0, "the private part of .gitignore has another name now");
  const secret = git.slice(from).filter((l) => l && !/^[#!]/.test(l)).map(bare), kept = new Set(lines(".vercelignore").filter((l) => l && !l.startsWith("#")).map(bare));
  assert.ok(secret.includes("reports") && secret.includes(".helper") && secret.includes("*.rmxl"), "the list is complete");
  assert.deepEqual(secret.filter((l) => !kept.has(l)), [], "these would travel to Vercel with the next deploy");
});
