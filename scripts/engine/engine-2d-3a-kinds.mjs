// ENGINE_2D_3A Part 3 item 7: the kind map as a document, written from the code (no hand copy): per place kind its
// record words (PLACE_KIND_WORDS), the building head nouns, its scene theme's layout and lights, its map thing; and the
// two synthetic campaigns' roles with the kind each falls to. Writes docs/runs/engine-2d-3a/kind-map.md.
import { writeFileSync } from "node:fs";
import { BUILDING_NOUNS, PLACE_KINDS, PLACE_KIND_WORDS, placeKindOf } from "../../src/lib/live2d/engine/scene-state.ts";
import { SCENE_THEMES } from "../../src/lib/live2d-gl/themes.ts";
import { MAP_THINGS } from "../../src/lib/live2d-gl/region-things.ts";
import { greywaterPrep } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { coastPrep } from "../../src/lib/ui/preview/coast-fixture.ts";

const lines = [
  "# The kind map (ENGINE_2D_3A)",
  "",
  "The record read is the DM's region prep `role` of a place («what it is, 1–4 English words»; Russian words too). Whole",
  "words; the **head noun** (the last word) first, then the others; a word of no kind → `other` (the honest grey theme and",
  "a plain cairn on the map, never a guess); no role → no kind. When the head noun names a building of some trade",
  `(${BUILDING_NOUNS.map((w) => `«${w}»`).join(", ")}), only a building kind (inn, hall, temple, market, gate, tower, farm) among the other words`,
  "counts: «manor house» → hall, «mine office» → other.",
  "",
  "| kind | the record's words | scene layout · light | map thing |",
  "|---|---|---|---|",
  ...PLACE_KINDS.map((kind) => `| \`${kind}\` | ${kind === "other" ? "— (any word no kind knows)" : PLACE_KIND_WORDS[kind].join(", ")} | ${SCENE_THEMES[kind].layout} · ${SCENE_THEMES[kind].lights.map((l) => l.name).join(", ")} | ${MAP_THINGS[kind].words} |`),
  "",
  "## The two synthetic campaigns' roles",
  "",
  "| campaign | role | kind |",
  "|---|---|---|",
  ...greywaterPrep("en").places.map((row) => `| Greywater | ${row.role} | ${placeKindOf(row.role)} |`),
  ...coastPrep("en").places.map((row) => `| the Saltreach (fresh) | ${row.role} | ${placeKindOf(row.role)} |`),
];
writeFileSync("docs/runs/engine-2d-3a/kind-map.md", lines.join("\n") + "\n");
console.log(lines.length, "lines");
