#!/usr/bin/env node
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyPackage } from "./researcher-checks.mjs";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export function doctor() {
  if (Number(process.versions.node.split(".")[0]) < 24) throw new Error("Install Node.js 24 or later. Tested: Node 24.22.3.");
  for (const dependency of ["@electric-sql/pglite", "typescript", "next"]) {
    try { import.meta.resolve(dependency); }
    catch { throw new Error(`Missing dependency ${dependency}. Run pnpm install --frozen-lockfile in the kit folder.`); }
  }
  for (const file of ["pnpm-lock.yaml", "supabase/migrations", "tests/game-player-1.test.mjs",
    "docs/runs/game-player-replicate-1-group1.json", "docs/runs/game-player-replicate-1-group1-tags.json",
    "docs/runs/game-player-2-run-20261025-092000.json"]) {
    if (!existsSync(join(root, file))) throw new Error(`Missing required file: ${file}. Re-extract the complete kit or use a full source checkout.`);
  }
  const payload = verifyPackage(root);
  if (!payload && !existsSync(join(root, ".git"))) throw new Error("No package manifest or Git checkout. Download the complete researcher kit.");
  if (payload) console.log(`Package integrity: ${payload.verifiedFiles} files verified; source ${payload.sourceCommit}.`);
  else console.log("Source checkout: no ZIP manifest; local edits are recorded by each smoke run.");
  console.log(`Ready for offline verification on ${process.version} (${process.platform}). No API keys needed.`);
  return payload;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { doctor(); }
  catch (error) { console.error(`Preflight failed: ${error.message}`); process.exitCode = 1; }
}
