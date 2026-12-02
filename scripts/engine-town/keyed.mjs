#!/usr/bin/env node
// ENGINE_TOWN_0: runs one paid script with exactly the keys it needs, by name, and nothing else of the kind: every APP_*
// and *_KEY variable is removed from the child's environment, then each NAME=SOURCE pair sets NAME from the variable
// SOURCE of this environment. No value is printed. `.env.local` is never read or written.
//   node scripts/engine-town/keyed.mjs FAL_KEY=APP_FAL_KEY -- node scripts/engine-town/paint.mjs …
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2), cut = args.indexOf("--");
if (cut < 1) { console.error("usage: keyed.mjs NAME=SOURCE … -- command …"); process.exit(2); }
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^APP_/.test(k) && !/_KEY$/.test(k)));
for (const pair of args.slice(0, cut)) {
  const [name, source] = pair.split("=");
  if (!process.env[source]) { console.error(`${source} is not set in this environment: stop`); process.exit(2); }
  env[name] = process.env[source];
}
const [cmd, ...rest] = args.slice(cut + 1);
const run = spawnSync(cmd, rest, { env, stdio: "inherit" });
process.exit(run.status ?? 1);
