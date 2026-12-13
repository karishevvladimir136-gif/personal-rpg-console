// FIX_FROM_FLAGS_1 Part 6 (the owner's «где наш модуль World»): WORLD_1's world → region → town zoom is the Map page's top
// tiers, from the campaign's own world sheet; the page says «World: <name> · sheet built <date>», with the World Lab one
// click away; with no sheet, «Build the world sheet · ≈ $0.34»; with nothing to build from, the region alone, as before. $0.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("the top tiers are one zoom, opened at the tier the page is on, on the party's chain", () => {
  const screen = src("src/components/live2d/live2d-screen.tsx");
  assert.match(screen, /const zoomTier = world && onPartyChain && \(level === "world" \|\| level === "region" \|\| level === "town"\) \? level : null;/);
  assert.match(screen, /if \(zoomTier && world\) body = <WorldLevel world=\{world\} [^>]*start=\{zoomTier\} \/>;/);
  assert.match(src("src/components/live2d/world/world-level.tsx"), /<WorldZoom world=\{world\} region=\{region\} town=\{town\} language=\{language\} onIntent=\{onIntent\} start=\{start\} \/>/);
  // no sheet: the region and the town as before (the town tier is Part 2's plan)
  assert.match(screen, /\} else if \(level === "town" \|\| level === "district"\) \{/);
});

test("the world line: the sheet's name and date and the World Lab; or the build at its cost; or nothing to build from", () => {
  const level = src("src/components/live2d/world/world-level.tsx");
  assert.match(level, /export function WorldLine\(/);
  assert.match(level, /<b>\{c\("Мир", "World"\)\}: \{world\.name\}<\/b>\{built \? c\(` · лист построен \$\{built\}`, ` · sheet built \$\{built\}`\) : ""\}/);
  assert.match(level, /<a href=\{labHref\}>\{c\("Мастерская мира", "World Lab"\)\}<\/a>/, "the World Lab stays the sheet's workshop");
  assert.match(level, /`Build the world sheet · ≈ \$\$\{WORLD_SHEET_USD\.toFixed\(2\)\}`/);
  assert.match(level, /export const WORLD_SHEET_USD = 0\.34;/, "WORLD_1's reported cost");
  assert.match(level, /if \(!hasPremise\) return null;/, "nothing to build from: no line, the region alone");
  assert.match(level, /try \{ await buildWorld\(campaignId\); setAsking\("idle"\); onBuilt\(\); \}/, "the owner's press only");
  const screen = src("src/components/live2d/live2d-screen.tsx");
  assert.match(screen, /\{entry === "map" && <WorldLine campaignId=\{campaignId\} view=\{worldState\.view\} hasPremise=\{snapshot\.documents\.some\(\(doc\) => doc\.status === "canon" && !!doc\.body\?\.trim\(\)\)\} labHref=\{href\("world"\)\}/);
});
