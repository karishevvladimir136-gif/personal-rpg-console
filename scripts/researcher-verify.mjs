#!/usr/bin/env node
// One reproducible, offline-only acceptance command for the researcher distribution.
import { spawnSync } from "node:child_process";
import { doctor, root } from "./researcher-doctor.mjs";

const tests = ["anthropic-providers-1", "game-player-1", "game-player-2", "game-player-same-world-1",
  "game-player-replicate-1", "game-party-1", "multi-hero-1", "multi-hero-1-app", "researcher-kit"];
const env = { ...process.env };
for (const key of Object.keys(env)) if (/^(APP_)?(OPENAI|ANTHROPIC|OPENROUTER)_API_KEY$/.test(key)) env[key] = "";
try {
  doctor();
  const steps = [
    ["--test", "--test-concurrency=2", "--test-reporter=spec", ...tests.map(t => `tests/${t}.test.mjs`)],
    ["scripts/researcher-smoke.mjs", "--mode", "company"],
    ["scripts/researcher-smoke.mjs", "--mode", "solo"],
  ];
  for (const args of steps) {
    const result = spawnSync(process.execPath, ["--experimental-transform-types", ...args], { cwd: root, env, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Verification step failed (${result.signal ?? result.status}). See the first failure above.`);
  }
  console.log("\nRESEARCHER CHECK PASSED: regression suite + company + solo. Actual provider charges: $0.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
