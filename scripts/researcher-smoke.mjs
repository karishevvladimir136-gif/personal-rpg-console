#!/usr/bin/env node
// Offline entry point for a fresh researcher checkout. Original stage runners stay unchanged.
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
if (argv.includes("--help")) {
  console.log("Offline only: node --experimental-transform-types scripts/researcher-smoke.mjs [--mode company|solo] [--out NEW_DIRECTORY]\nDefault: company, six scripted rounds. Solo: two sessions of three turns. No API keys or paid calls.");
  process.exit(0);
}
const opts = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!["--mode", "--out"].includes(argv[i]) || !argv[i + 1] || argv[i + 1].startsWith("--")) {
    throw new Error("Expected --mode company|solo and/or --out NEW_DIRECTORY; see --help.");
  }
  opts[argv[i].slice(2)] = argv[i + 1];
}
const mode = opts.mode ?? "company";
if (!["company", "solo"].includes(mode)) throw new Error("Mode must be company or solo.");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const isCheckout = existsSync(join(root, ".git"));
const sourceFile = join(root, "SOURCE_COMMIT.txt");
if (!isCheckout && !existsSync(sourceFile)) throw new Error("This source export needs SOURCE_COMMIT.txt from the package builder. Use a Git checkout or the researcher kit.");
const sourceCommit = isCheckout ? git("rev-parse", "HEAD") : readFileSync(sourceFile, "utf8").trim();
if (!/^[0-9a-f]{40}$/.test(sourceCommit)) throw new Error("Invalid source commit; expected a full 40-character Git SHA.");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const out = resolve(opts.out ?? join(root, "artifacts", "researcher-smoke", `${mode}-${stamp}-${randomUUID().slice(0, 8)}`));
const inside = relative(root, out);
if (inside === "" || (inside !== ".." && !inside.startsWith(`..${sep}`) && !inside.startsWith(`artifacts${sep}`))) {
  throw new Error("Inside this checkout, outputs must be under artifacts/; an external new directory also works.");
}
if (existsSync(out)) throw new Error(`Output already exists; choose a new directory: ${out}`);
await mkdir(dirname(out), { recursive: true });
await mkdir(out); // Exclusive creation: do not overwrite another run.
const sha256 = (path) => createHash("sha256").update(readFileSync(join(root, path))).digest("hex");
const manifest = {
  schemaVersion: 1, mode, startedAt: new Date().toISOString(), node: process.version,
  sourceCommit, sourceKind: isCheckout ? "git-checkout" : "source-export",
  workingTreeBeforeRun: isCheckout ? git("status", "--porcelain", "--untracked-files=normal") : null,
  lockfileSha256: sha256("pnpm-lock.yaml"), runnerSha256: sha256("scripts/researcher-smoke.mjs"),
  providerMode: "scripted", networkFallback: "blocked", billedUsd: 0,
  note: "Infrastructure verification only. Scripted model names, judgments and cost estimates are not empirical model results or actual charges.",
};
const saveManifest = () => writeFile(join(out, "verification.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await saveManifest();
// The stage installs a scripted fetcher. Any unexpected fallback to the original fetch fails closed.
globalThis.fetch = async () => { throw new Error("Network fetch is disabled in researcher-smoke."); };
try {
  if (mode === "company") {
    const { dryRun } = await import("./multi-hero-1/run.mjs");
    const record = await dryRun({ dry: true, rounds: 6, coin: 0, dir: join(out, "frozen"), out });
    manifest.completedRounds = record.table?.rounds?.length ?? 0;
    manifest.seats = record.table?.seats?.length ?? 0;
    manifest.designSha256 = record.design;
    manifest.checks = { frameHits: record.audit.frame.length, paraphrase: record.measures.paraphrase.holds, initiative: record.measures.a7.holds, neutralPrep: record.a8.holds };
    if (manifest.completedRounds !== 6 || manifest.seats !== 3) throw new Error("Company smoke did not complete six rounds with three seats; inspect the run JSON.");
  } else {
    const { run } = await import("./game-player-1/run.mjs");
    const record = await run({ dry: true, only: ["A-opus", "B-sol"], turns: 3, lanes: 1, score: false, out });
    await writeFile(join(out, "solo-run.json"), `${JSON.stringify(record, null, 2)}\n`);
    manifest.sessions = record.sessions.map((s) => ({ key: s.key, turns: s.turns?.length ?? 0, crashed: s.crashed ?? null }));
    manifest.designSha256 = record.designSha256;
    if (record.undone.length || manifest.sessions.length !== 2 || manifest.sessions.some((s) => s.crashed || s.turns !== 3)) throw new Error("Solo smoke did not complete both three-turn sessions; inspect solo-run.json.");
  }
  manifest.status = "passed";
  manifest.finishedAt = new Date().toISOString();
  await saveManifest();
  console.log(`\nPASS: ${mode} offline smoke. Actual provider charges: $0.\nResults: ${out}\nRead verification.json first.`);
  process.exit(0); // Stage hosts can leave nonessential background handles alive.
} catch (error) {
  manifest.status = "failed";
  manifest.error = String(error?.stack ?? error);
  manifest.finishedAt = new Date().toISOString();
  await saveManifest();
  console.error(manifest.error);
  process.exit(1);
}
