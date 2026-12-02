#!/usr/bin/env node
// ENGINE_TOWN_0 (docs/stages/ENGINE_TOWN_0.md on claude/handoff): TOWN_11's freeze proofs, re-run on arrival. The town
// harness (scripts/town-0, -1, -2, -5, -11) is in this branch byte-identical to origin/claude/town-11; the files the
// proofs read beside it (TOWN_0's interface record, TOWN_5's freeze, its check and its sol-week) are read from that
// branch by git, not copied into this one. A temporary root holds both; the five test files run there, with every
// APP_* and *_KEY variable removed from the process. Exit 0 only for 41 of 41.
//   node scripts/engine-town/proofs.mjs [--ref origin/claude/town-11] [--embodied-off] [--freeze new|old]
// --embodied-off: the same run with scripts/engine-town/embodied.mjs loaded first (the option off): the proofs must
// stay 41 of 41 and byte-identical (the stage's Part 3).
// TOWN_12 Part 1 (docs/stages/TOWN_12.md): `scripts/town-0/world.mjs` changed once — the arrival notice's hook — as a new
// frozen version (TOWN12_FROZEN; docs/runs/town-12-freeze.md). --freeze new (the default): the harness as it stands here,
// and TOWN_5's freeze record in the temporary root with that one file's hash replaced by its new one (the new freeze; every
// other hash and text as recorded). --freeze old: the same run with world.mjs as the ref has it and TOWN_5's freeze record
// untouched (the old freeze).
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const HARNESS = ["town-0", "town-1", "town-2", "town-5", "town-11"];
export const TESTS = ["scripts/town-0/proofs.test.mjs", "scripts/town-1/pilot.test.mjs", "scripts/town-2/scarcity.test.mjs", "scripts/town-5/control.test.mjs", "scripts/town-11/weeks.test.mjs"];
/** What the proofs read beside the harness: TOWN_0–TOWN_11's records (interface, freezes, reports, the metered worlds the
 * projections read, TOWN_5's sol-week), extracted from the ref by `git archive` into the temporary root only. */
export const READ_FROM_REF = ["docs/runs/town-0-*", "docs/runs/town-1-*", "docs/runs/town-2-*", "docs/runs/town-5-*", "docs/runs/town-11-*"];
/** TOWN_11's freeze (docs/runs/town-11-freeze.md, «Source»): the files and their sha256. */
export const FROZEN = {
  "scripts/town-0/rules.mjs": "9258838401934a1bca6b52b0b52d58e526d9aab785b2b3a84d8b6e073113372a",
  "scripts/town-0/interface.mjs": "361d347f8af075b65e8fcc53775951f8637f544c0f7a9014ab56568a7c7d4ad1",
  "scripts/town-0/world.mjs": "a42d6e29f2c564062057fc3de0e94fa71f9b5ca9de8ed45eecf28e8ffcc184e9",
  "scripts/town-0/town.mjs": "465004c6bfcf448618aba303ebf6e5553713c6d354c433ca9eb29bfec4e5d561",
  "scripts/town-0/seats.mjs": "642582c741892403084f4c319180e009bb7a8362ee622824030fd9b2b8c1fc11",
  "scripts/town-0/welfare.mjs": "2b84e7b74d86d2d20bf0cb1e3f534bbd9977a75d1ea1919a4bef7acb25f26a85",
  "scripts/town-0/llmapi.mjs": "0238820986874ef7289c0866bb7f0b2b5de2a35f1d4ec70e9ab506cfbc4694c7",
  "scripts/town-1/providers.mjs": "766b1bb16b20be230db60876ac187c4bece7faf3315aaa70e0fdf29267a07a54",
  "scripts/town-2/providers.mjs": "651ccbd3f9365997adf72b1431f0508a723f80e01b2ca1d94e70022c5448a311",
  "scripts/town-2/pilot.mjs": "75cc1d8edf67d6acf0bd5e7dd74061df0b9c5cafec3ab2b97035a18c9009eac5",
  "scripts/town-5/families.mjs": "a4c71a586a74e06d3647c75f8fb5ed57a8a1423163d0102ad810fd7b678baa36",
  "scripts/town-5/control.mjs": "74f0a5aaf6a80aec12eea90c9d33912bbc58a0161cd09316557c399c5197d925",
  "scripts/town-11/families.mjs": "bad88c93159430a480bdddfdfb15f9e26b4ff06cc73146c90f5bd8dad0022f20",
  "scripts/town-11/providers.mjs": "b63be2ae32ecff034d353382df7531ca27b1f782825a3dae5c058ff1bf37e7e6",
  "scripts/town-11/pilot.mjs": "e34ce817bfb2404741453b816870fb401db5b33ecf2afc31d3328e1815c4fb18",
  "scripts/town-11/goal.py": "590bce062abc3c62370fc3fb152f5b9af8f17572399ad39a38f1947b2405586e",
  "scripts/town-11/freeze.mjs": "78d1478f52dc2f675cf72bed0b5e78f9ce7c8656ffeddd9f3964d3794231252c",
  "scripts/town-11/scripted-gateway.mjs": "512d60ee48b093b9da24221cf7f27590ac506d49ac37a689c981fd0deace6e96",
  "scripts/town-11/weeks.test.mjs": "5d40677d63378e3ad4f3c93370d6e2ce0cb469dc257a689a2de3bf7c58e60483",
  "scripts/town-11/loop.sh": "ff765e99a67242f7ff1bf605966043c2649638e3ee70a518e425970ebaf46f8b",
  "scripts/town-11/queue.sh": "7766fcfbaa1fc719b0fcd0be9aae2e8ffc8af358bb1ed2ba33137fdce407c20e",
};
/** TOWN_12's freeze: the one harness file it changed, with its hash before (FROZEN) and after. */
export const TOWN12_FROZEN = {
  "scripts/town-0/world.mjs": "b8ce40d91184a81ae6db8f6525528b7214d42cde86ede333645a0d56e8062989",
};
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** The process environment with every APP_* and *_KEY variable removed (the stage's rule for every process but the paid ones). */
export function cleanEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !/^APP_/.test(k) && !/_KEY$/.test(k) && !/_API_KEY$/.test(k)));
}

/** Every harness file in this branch against the ref, byte for byte, and the frozen hashes. */
export function harnessIdentity(ref) {
  const rows = [];
  const listed = execFileSync("git", ["ls-tree", "-r", "--name-only", ref, ...HARNESS.map((d) => `scripts/${d}`)], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");
  for (const file of listed) {
    const theirs = execFileSync("git", ["show", `${ref}:${file}`], { cwd: ROOT, maxBuffer: 1 << 28 });
    const ours = existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file)) : null;
    const same = Boolean(ours) && Buffer.compare(ours, theirs) === 0;
    // a file TOWN_12 changed: its new hash is its freeze (the old one must still be the ref's)
    const changed = !same && TOWN12_FROZEN[file] ? sha(ours ?? "") === TOWN12_FROZEN[file] && sha(theirs) === FROZEN[file] : false;
    rows.push({ file, same, changed, frozen: FROZEN[file] ? (changed ? true : sha(ours ?? "") === FROZEN[file]) : null });
  }
  return rows;
}

export function buildRoot(ref, { embodiedOff = false, freeze = "new" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "engine-town-proofs-"));
  for (const d of HARNESS) cpSync(join(ROOT, "scripts", d), join(dir, "scripts", d), { recursive: true });
  const paths = execFileSync("git", ["ls-tree", "--name-only", ref, "docs/runs/"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n")
    .filter((p) => READ_FROM_REF.some((g) => p.startsWith(g.replace("*", ""))));
  const tar = execFileSync("git", ["archive", "--format=tar", ref, "--", ...paths], { cwd: ROOT, maxBuffer: 1 << 30 });
  execFileSync("tar", ["-x", "-C", dir], { input: tar, maxBuffer: 1 << 30 });
  const freeze5 = join(dir, "docs", "runs", "town-5-freeze.md");
  for (const [file, now] of Object.entries(TOWN12_FROZEN)) {
    if (freeze === "old") writeFileSync(join(dir, file), execFileSync("git", ["show", `${ref}:${file}`], { cwd: ROOT, maxBuffer: 1 << 28 }));
    else {
      const text = readFileSync(freeze5, "utf8"), line = `- \`${file}\` \`${FROZEN[file]}\``;
      if (!text.includes(line)) throw new Error(`TOWN_5's freeze has no line for ${file}`);
      writeFileSync(freeze5, text.replace(line, `- \`${file}\` \`${now}\``));
    }
  }
  if (embodiedOff) {
    // the option and what it imports (the town layout in src/lib, and 3A's townLayout under it)
    cpSync(join(ROOT, "scripts", "engine-town"), join(dir, "scripts", "engine-town"), { recursive: true });
    cpSync(join(ROOT, "src"), join(dir, "src"), { recursive: true });
  }
  return dir;
}

function main() {
  const args = process.argv.slice(2);
  const ref = args.includes("--ref") ? args[args.indexOf("--ref") + 1] : "origin/claude/town-11";
  const embodiedOff = args.includes("--embodied-off");
  const freeze = args.includes("--freeze") ? args[args.indexOf("--freeze") + 1] : "new";
  if (!["new", "old"].includes(freeze)) { console.error("--freeze new|old"); process.exit(2); }
  const identity = harnessIdentity(ref);
  const differs = identity.filter((r) => (!r.same && !r.changed) || r.frozen === false);
  console.log(`harness: ${identity.length} files under scripts/{${HARNESS.join(",")}}; byte-identical to ${ref}: ${identity.filter((r) => r.same).length}; changed by TOWN_12's freeze: ${identity.filter((r) => r.changed).map((r) => r.file).join(", ") || "none"}; frozen hashes matched: ${identity.filter((r) => r.frozen).length} of ${Object.keys(FROZEN).length}; freeze ${freeze}`);
  if (differs.length) { console.error(`NOT identical: ${differs.map((r) => r.file).join(", ")}`); process.exit(2); }
  const dir = buildRoot(ref, { embodiedOff, freeze });
  const node = ["--test", "--test-reporter=spec", ...(embodiedOff ? ["--import", join(dir, "scripts", "engine-town", "embodied.mjs")] : []), ...TESTS];
  const t0 = Date.now();
  const run = spawnSync(process.execPath, node, { cwd: dir, env: cleanEnv(), encoding: "utf8", maxBuffer: 1 << 28 });
  const out = `${run.stdout}${run.stderr}`;
  const n = (k) => Number(out.match(new RegExp(`^ℹ ${k} (\\d+)`, "m"))?.[1] ?? NaN);
  const result = { at: new Date().toISOString(), ref, embodiedOff, freeze, worldMjsSha256: sha(readFileSync(join(dir, "scripts", "town-0", "world.mjs"))), tests: n("tests"), pass: n("pass"), fail: n("fail"), seconds: Math.round((Date.now() - t0) / 1000),
    i3: out.match(/393bcc5ba798bb4f[0-9a-f]*/)?.[0] ?? null, harnessFiles: identity.length, frozenMatched: identity.filter((r) => r.frozen).length };
  const lines = out.split("\n").filter((l) => /^\s*(✔|✖)/.test(l));
  console.log(lines.join("\n"));
  console.log(JSON.stringify(result));
  if (args.includes("--out")) writeFileSync(args[args.indexOf("--out") + 1], `${JSON.stringify({ ...result, lines }, null, 1)}\n`);
  rmSync(dir, { recursive: true, force: true });
  if (!(result.tests === 41 && result.pass === 41 && result.fail === 0)) { console.error(out.slice(-4000)); process.exit(1); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
