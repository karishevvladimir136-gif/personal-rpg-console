// MERGE_PLAY_2 — the lead's integration tests: the places where the four workers' contracts meet on the merged branch
// (the workers' own files: tests/merge-play-2-{dm,gl,pipeline,surface}.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { damageCardOf, damageDiceInLine, turnCards } from "../src/components/play-surface/turn-cards.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("amendment 9: the damage roll's dice travel in the server's public line and the card draws each die in its own shape", () => {
  const execute = read("src/lib/gameplay/dm-loop/execute.ts");
  assert.match(execute, /\[\$\{damage\.value\.formula\}: \$\{dice\.join\(", "\)\}\]/, "the chip carries «[formula: dice]» after the damage");
  assert.deepEqual(damageDiceInLine("Bren: sword at the wolf: 17 — success · damage 9 [2d6+3: 4, 2]"), { formula: "2d6+3", dice: [4, 2] });
  assert.deepEqual(damageDiceInLine("Бренн: меч: 20 — получилось · урон 18 (крит, кости вдвойне) [2d6+3: 4, 2, 6, 3] · Волк 20 → 2/20"), { formula: "2d6+3", dice: [4, 2, 6, 3] });
  assert.equal(damageDiceInLine("Bren: sword: 17 — success · damage 9"), null, "an older line: the total only");
  const card = damageCardOf({ id: "c1", actorName: "Bren", kind: "attack", success: true, natural: null }, "Bren: sword: 17 — success · damage 9 [2d6+3: 4, 2]");
  assert.deepEqual(card.faces, [{ sides: 6, value: 4 }, { sides: 6, value: 2 }]);
  assert.equal(card.sumLine, "4 + 2 + 3 = 9");
  assert.equal(card.total, 9);
});

test("step 3: the surface's change cards fold the hero's noise as the classic list does (no «+ Dagger; + Dagger; − Dagger ×2»)", () => {
  const turn = { id: "t1", status: "committed", narration: "", checks: [], changes: [
    { tool: "inventory", summary: "Gained: Dagger" }, { tool: "inventory", summary: "Gained: Dagger" }, { tool: "inventory", summary: "Lost: Dagger ×2" },
    { tool: "inventory", summary: "Gained: Rope" }] };
  const texts = turnCards(turn, { heroId: null }).filter((card) => card.kind === "change").map((card) => card.text);
  assert.ok(!texts.some((text) => /Dagger/.test(text)), `a thing got and given up in the turn nets out: ${JSON.stringify(texts)}`);
});

test("the surface meets the contracts: the look and the grade, the maps in the lifecycle, the region's painting, the hour, the region prep", () => {
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /useStyleLook\(campaignId/);
  assert.match(surface, /gradeStrength: prefs\.gradeStrength, look/);
  assert.match(surface, /placements, mapOnScreen \}\)/, "the maps enter the place lifecycle (amendment 6)");
  assert.match(surface, /paintingOf \}\)/, "the region state carries the map's painting");
  assert.match(surface, /\{ hour: true \}/, "the ribbon's clock shows the hour (step 3)");
  // MERGE_PLAY_2B: the side colours are read once (the crit card takes them too); the accent is still the foe colour.
  assert.match(surface, /const sides = useMemo\(\(\) => sideColorsOf\(look\?\.palette\), \[look\]\);\s+const accent = sides\?\.foe \?\? DEFAULT_ACCENT/, "the hotspot dot takes the campaign's warm accent (amendment 5)");
  assert.match(surface, /aria-hidden="true" inert><GlScene state=\{fading\.sketch\}/, "the layer fading out is not focusable");
  const lifecycle = read("src/components/play-surface/use-place-lifecycle.ts");
  assert.match(lifecycle, /send\("region\.prep", campaignId/, "amendment 10 (f): the region's prep is asked when a map first needs it");
  const paint = read("src/lib/server/media/paint-place.ts");
  assert.match(paint, /markThingWords\(\{ placeKind/, "the map painter's words follow amendment 1 (an office is a house with a sign)");
});

test("amendment 10 (f), found on the paid run: the region prep made for a map that was never painted is saved — its map row is made first", () => {
  const region = read("src/lib/live2d/server/region.ts");
  const ensure = region.slice(region.indexOf("export async function ensureRegionPrep"), region.indexOf("/** The paid chain of one region map"));
  const create = ensure.indexOf('if (!existing) await saveRegionMap(ctx, { anchorId, pictureId: null, signature: "", status: "ready" });');
  assert.ok(create > 0, "the row is made (no picture) when the region has none");
  assert.ok(create < ensure.indexOf("await prepareRegion("), "before the prep is drafted and saved on it");
  // the painter's own chain still makes its row as «drawing» (unchanged)
  assert.match(region, /await saveRegionMap\(ctx, \{ anchorId, pictureId: existing\?\.pictureId \?\? null, signature: existing\?\.signature \?\? "", status: "drawing" \}\);/);
});
