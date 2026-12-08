// DUNGEON_1 Part 3 (paid, ≤ $3; this run's own cap below): the painter's level style from our own sketch. For each level
// of the synthetic three-level mine (Greywater's seed, the 20-turn walk's state) — our sketch → Nano Banana Pro edit (one
// call, no retry) → the painting fitted onto the grid → the fog-cut as the walk left the level. Writes PNGs and a summary
// to docs/runs/dungeon-1/paint/, one ledger line a painting. The fal key is read by name in this process only, never printed.
//   node scripts/dungeon/dungeon-1-paint.mjs --cap 0.9 --ceiling 6 --ledger docs/runs/dungeon-1/ledger.jsonl
import { mkdirSync, writeFileSync, appendFileSync, existsSync, readFileSync } from "node:fs";
import { sketchFor, paintLevel, cutPainting, paintingPriceUsdMicros, DUNGEON_PAINTER } from "../../src/lib/live2d/dungeon/server/paint.ts";
import { mineWalkState, MINE_WALK } from "../../src/lib/live2d/dungeon/mine-walk.ts";
import { MINE_IDS } from "../../src/lib/live2d/dungeon/mine-fixture.ts";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const cap = Number(opt("--cap", "0.9"));
const ceiling = Number(opt("--ceiling", "6"));
const ledger = opt("--ledger", "docs/runs/dungeon-1/ledger.jsonl");
const out = opt("--out", "docs/runs/dungeon-1/paint");
const prior = existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).reduce((sum, line) => sum + (JSON.parse(line).costUsd ?? 0), 0) : 0;
const key = process.env.APP_FAL_KEY || process.env.FAL_KEY || "";
mkdirSync(out, { recursive: true });

// Painted from the walk's end state (every room laid); cut to what the party knows at the walk's end.
const state = mineWalkState();
const levels = [[1, MINE_IDS.level1], [2, MINE_IDS.level2], [3, MINE_IDS.level3]];
const summary = { stage: "DUNGEON_1 Part 3", painter: DUNGEON_PAINTER, cap, ceiling, ceilingLeftBefore: Number((ceiling - prior).toFixed(5)), walkTurns: MINE_WALK.length, levels: [] };
let spent = 0;
for (const [depth, id] of levels) {
  const level = state.levels[id];
  const sketch = sketchFor(level);
  writeFileSync(`${out}/level-${depth}-sketch.png`, sketch.png);
  const price = paintingPriceUsdMicros(sketch.frame) / 1e6;
  const row = { depth, name: level.name, grid: level.grid, aspect: sketch.frame.aspect, sketchKey: sketch.key, prompt: sketch.prompt };
  if (!key) { summary.levels.push({ ...row, status: "not configured (the fal key is missing; by name: APP_FAL_KEY)" }); continue; }
  if (spent + price > cap || prior + spent + price > ceiling) { summary.levels.push({ ...row, status: "skipped: the cap" }); continue; }
  try {
    const painting = await paintLevel(key, sketch);
    spent += painting.priceUsdMicros / 1e6;
    writeFileSync(`${out}/level-${depth}-painting.png`, painting.png);
    const exploration = state.explorations[id];
    const cut = exploration ? cutPainting(painting.png, level, exploration) : null;
    if (cut) writeFileSync(`${out}/level-${depth}-cut.png`, cut);
    summary.levels.push({ ...row, status: "painted", model: painting.model, priceUsd: painting.priceUsdMicros / 1e6, elapsedMs: painting.elapsedMs, cut: !!cut });
    appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), part: 3, what: `level ${depth} painting`, model: painting.model, requests: 1, costUsd: painting.priceUsdMicros / 1e6 }) + "\n");
    console.log(`level ${depth}: painted in ${(painting.elapsedMs / 1000).toFixed(1)} s, $${(painting.priceUsdMicros / 1e6).toFixed(3)}`);
  } catch (error) {
    const reason = String(error?.code ?? error?.message ?? error).slice(0, 160);
    summary.levels.push({ ...row, status: `failed: ${reason}` });
    console.log(`level ${depth}: painter failed (${reason}) — the level stays drawn on the canvas`);
  }
}
summary.spentUsd = Number(spent.toFixed(4));
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 2));
console.log(`spent $${summary.spentUsd} of $${cap}`);
