// MERGE_ROUND_4 Parts 1 and 6: the stage checks of MERGE_ROUND_3 Part 1 item 6 and DM_PROMPT_DIET_1 Part E (15 runs),
// unchanged, one after another against one isolated server — a `next build` + `next start` with LIVE2D_ENGINE_PREVIEW=1,
// no .env.local, APP_* and *_KEY removed (never the owner's app on 3000). Each check writes its screenshots into its own
// folder under <out> (never over the committed records in docs/runs); the counts go to <out>/stage-checks.json.
//   PREVIEW_URL=http://127.0.0.1:3417 node scripts/merge-round-4/stage-checks.mjs --out <dir> [--label "Part 1 at 1b5e64bf"]
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const hit = args.find((a) => a.startsWith(`--${name}=`)); if (hit) return hit.slice(name.length + 3); const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : fallback; };
const base = process.env.PREVIEW_URL;
if (!base || /:3000\b/.test(base)) throw new Error("PREVIEW_URL must name the isolated server (never port 3000)");
const out = path.resolve(flag("out", "docs/runs/merge-round-4/stage-checks"));
const label = flag("label", "");
mkdirSync(out, { recursive: true });
const ts = ["--experimental-transform-types", "--no-warnings"];
const dir = (name) => path.join(out, name);
const CHECKS = [
  { name: "MAPS_2 (scripts/maps-2/check.mjs)", argv: [...ts, "scripts/maps-2/check.mjs", `--out=${dir("maps-2")}`] },
  { name: "MAPS_2 tokens --dry", argv: [...ts, "scripts/maps-2/tokens-check.mjs", "--dry"] },
  { name: "wizard (scripts/wizard-polish-1/wizard-check.mjs)", argv: [...ts, "scripts/wizard-polish-1/wizard-check.mjs", `--out=${dir("wizard")}`] },
  { name: "sheet (scripts/wizard-polish-1/sheet-check.mjs)", argv: [...ts, "scripts/wizard-polish-1/sheet-check.mjs", `--out=${dir("sheet")}`] },
  { name: "face chip (scripts/wizard-polish-1/face-chip-check.mjs)", argv: [...ts, "scripts/wizard-polish-1/face-chip-check.mjs", `--out=${dir("face-chip")}`] },
  { name: "TOWN_SEED_1 (scripts/town-seed-1/check.mjs)", argv: [...ts, "scripts/town-seed-1/check.mjs", `--out=${dir("town-seed")}`] },
  { name: "TOWN_SEED_1 painted (--paintings=docs/runs/town-seed-1/paintings --painted=-s0.5-v2)", argv: [...ts, "scripts/town-seed-1/check.mjs", `--out=${dir("town-seed-painted")}`, "--paintings=docs/runs/town-seed-1/paintings", "--painted=-s0.5-v2"] },
  { name: "composer (scripts/picture-composer-1/check.mjs)", argv: [...ts, "scripts/picture-composer-1/check.mjs", `--out=${dir("composer")}`] },
  { name: "VIEWS_1 (scripts/views-1/check.mjs)", argv: [...ts, "scripts/views-1/check.mjs", `--out=${dir("views-1")}`] },
  { name: "FIX_PLAY_1 (scripts/engine/fix-play-1-check.mjs)", argv: [...ts, "scripts/engine/fix-play-1-check.mjs", base, dir("fix-play-1")] },
  { name: "MERGE_PLAY_2 town (scripts/engine/merge-play-2-town-check.mjs)", argv: [...ts, "scripts/engine/merge-play-2-town-check.mjs", base, dir("merge-play-2-town")] },
  { name: "WORLD_1 (scripts/world-1/check.mjs)", argv: [...ts, "scripts/world-1/check.mjs", "--out", dir("world-1")] },
  { name: "CHECK_TURN_1 screens (scripts/check-turn-1/screens.mjs)", argv: [...ts, "scripts/check-turn-1/screens.mjs", `--out=${dir("check-turn-1")}`] },
  { name: "FIXES_2 screens (scripts/play-4-fixes-2/screens.mjs)", argv: [...ts, "scripts/play-4-fixes-2/screens.mjs", `--out=${dir("fixes-2")}`] },
  { name: "MERGE_ROUND_3 screens (scripts/merge-round-3/screens.mjs)", argv: [...ts, "scripts/merge-round-3/screens.mjs", `--out=${dir("merge-round-3")}`] },
];
const only = flag("only", null);
const results = {};
for (const check of CHECKS.filter((row) => !only || row.name.startsWith(only))) {
  const started = Date.now();
  const run = spawnSync(process.execPath, check.argv, { cwd: root, encoding: "utf8", env: process.env, timeout: 15 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  const text = `${run.stdout ?? ""}\n${run.stderr ?? ""}`;
  const lines = text.split("\n");
  const pass = lines.filter((line) => /^(✓|PASS |ok {2})/u.test(line)).length;
  const fail = lines.filter((line) => /^(✗|FAIL )/u.test(line) || /^FAIL\s/u.test(line)).map((line) => line.slice(0, 300));
  const summary = [...text.matchAll(/(\d+)\/(\d+)(?: checks pass| passed|\b)/gu)].at(-1)?.[0] ?? null;
  results[check.name] = { exit: run.status, seconds: Math.round((Date.now() - started) / 1000), summary, pass, fail, tail: lines.filter(Boolean).slice(-3) };
  console.log(`${run.status === 0 && !fail.length ? "ok  " : "FAIL"} ${check.name}: ${summary ?? `exit ${run.status}`} (${results[check.name].seconds}s)${fail.length ? ` — ${fail[0]}` : ""}`);
  writeFileSync(path.join(out, "stage-checks.json"), JSON.stringify({ stage: "MERGE_ROUND_4 — MERGE_ROUND_3 Part 1 item 6 and DM_PROMPT_DIET_1 Part E stage checks, unchanged", label,
    server: `${base}: next start, LIVE2D_ENGINE_PREVIEW=1, no .env.local, APP_* and *_KEY removed`, results }, null, 1) + "\n");
}
