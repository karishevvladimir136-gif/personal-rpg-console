// FIX_FROM_FLAGS_1 Part 1 (flags 2, 5): the screen takes its width — one rule for every page (the content grid spans the
// viewport minus the rail, the prose held to a measure), Story's two columns from 1800 px, the Journal's three columns;
// and the sandbox stand-in's script and town seed that the round's checks use. $0, no model.
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("one rule for every page: --content-max spans, --measure only for prose", () => {
  const globals = src("src/app/globals.css");
  assert.match(globals, /--content-max: 100%;/);
  assert.match(globals, /--measure: 540px;/);
  assert.match(globals, /@media \(min-width: 2200px\) \{\s*:root \{\s*--measure: 580px;/);
  const gameplay = src("src/app/gameplay.css");
  assert.match(gameplay, /\.gameplay-turn \.prose \{\s*max-width: var\(--measure\);/);
  const journal = src("src/components/registry/journal-codex.module.css");
  assert.match(journal, /\.page \{[^}]*max-width: var\(--content-max, 100%\);/);
  assert.doesNotMatch(journal, /max-width: 1180px/, "the journal and the codex no longer stop at 1180 px");
});

test("flag 2: reading layout keeps its two columns from 1800 px (picture and cards | prose), the picture above the prose below that", () => {
  const layout = src("src/components/turn-layout.tsx");
  assert.match(layout, /export const STORY_SPLIT_FROM = 1800;/);
  const surface = src("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /const storyWide = useMinWidth\(STORY_SPLIT_FROM\) && story && !theatre;/);
  assert.match(surface, /data-table=\{theatre \? "1" : "0"\}/);
  assert.match(surface, /<IllustratedStage\b/);
  assert.match(surface, /split: storyWide, pictureFirst: story && !storyWide/);
  assert.match(surface, /<TurnLayoutProvider value=\{turnLayout\}>\s*<NarrationNamesProvider[^>]*>\s*<Ribbon/);
  const turn = src("src/components/gameplay-turn.tsx");
  assert.match(turn, /<div className="gameplay-turn-media" data-testid="turn-media">\s*\{picture\}\s*\{timeline\("cards"\)\}/);
  assert.match(turn, /<div className="gameplay-turn-prose" data-testid="turn-prose">\s*\{ownerInput\}\s*\{failed\}\s*\{timeline\("text"\)\}/);
  assert.match(turn, /\{layout\.pictureFirst && picture\}[\s\S]*\{timeline\("all"\)\}[\s\S]*\{!layout\.pictureFirst && picture\}/);
  const timeline = src("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /const items = part === "all" \? built\.items : built\.items\.filter\(\(item\) => \(item\.kind === "text"\) === \(part === "text"\)\);/);
  assert.match(timeline, /const pause = part === "cards" \? null : built\.pause;/);
  const gameplay = src("src/app/gameplay.css");
  assert.match(gameplay, /\.gameplay-turn-split \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, var\(--measure\)\);[^}]*grid-template-areas: "media prose";/);
  assert.match(gameplay, /\.gameplay-turn-cards \{\s*width: min\(100%, var\(--measure\)\);/, "the card at the prose's width");
  const css = src("src/components/play-surface/play-surface.module.css");
  assert.match(css, /@media \(min-width: 1800px\) \{\s*\.surface\[data-layout="story"\] \.stage \{ --surface-columns: minmax\(0, 1fr\) 480px !important; \}/, "the rail's thumbnail twice the area");
  assert.match(css, /\.surface\[data-layout="story"\]\[data-split="1"\] \.ribbon :global\(\.gameplay-channel\) > form \{ margin-left: auto;/, "the box docked under the prose");
  // Classic: the same split on a very wide window
  const game = src("src/components/registry/game-screen.tsx");
  assert.match(game, /const classicWide = useMinWidth\(CLASSIC_SPLIT_FROM\);/);
  assert.match(game, /<TurnLayoutProvider value=\{classicLayout\}>/);
});

test("flag 5: the Journal — three columns on a wide screen, heard-of as a grid of name and one line, leads as cards", () => {
  const tsx = src("src/components/registry/journal-codex.tsx");
  assert.match(tsx, /<div className=\{s\.columns\} data-columns=\{heard \? 3 : 2\} data-testid="journal-columns">\s*<div className=\{s\.column\} data-column="quests">\s*\{\/\* Polish group 9[^}]*\}\s*\{goal && \(/, "the current goal heads the quests' column");
  assert.match(tsx, /<div className=\{s\.column\} data-column="heard">[\s\S]*<ul className=\{s\.heardGrid\} data-testid="journal-heard-of">/);
  assert.match(tsx, /<div className=\{s\.column\} data-column="leads">[\s\S]*\{entries\(journal\.threads, "", true\)\}/);
  const css = src("src/components/registry/journal-codex.module.css");
  assert.match(css, /@media \(min-width: 1800px\) \{\s*\.columns\[data-columns="3"\] \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\) minmax\(0, 1fr\);/);
  assert.match(css, /\.heardGrid \{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 240px\), 1fr\)\);/);
  assert.match(css, /\.heardLine \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/, "one line");
  assert.match(css, /\.leadCards \{[^}]*grid-template-columns: repeat\(auto-fill/);
});

test("the stand-in's script: inline JSON or @name from the sandbox folder; anything else is plain words", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "stand-in-"));
  writeFileSync(path.join(dir, "walk.json"), JSON.stringify({ text: "You walk.", calls: [{ name: "move_party", arguments: { placeRef: "n1", minutes: 5 } }, { bad: true }] }));
  process.env.RPG_STAND_IN_SCRIPTS = dir;
  const { standInScriptOf, standInTownSeed } = await import("../src/lib/server/dm/model/fake.ts");
  assert.deepEqual(standInScriptOf("We go. [stand-in: script @walk]"), { text: "You walk.", calls: [{ name: "move_party", arguments: { placeRef: "n1", minutes: 5 } }] });
  assert.deepEqual(standInScriptOf('Look. [stand-in: script {"calls":[{"name":"roll","arguments":{"formula":"1d20"}}]}]'), { text: null, calls: [{ name: "roll", arguments: { formula: "1d20" } }] });
  assert.equal(standInScriptOf("We go to the inn."), null);
  assert.equal(standInScriptOf("[stand-in: script @missing]"), null, "a missing file is no script");
  // the town seed: none without the file, the app's own parser with it
  assert.equal((await standInTownSeed({ known: [] })).error, "not_configured");
  writeFileSync(path.join(dir, "town-seed.json"), JSON.stringify({ settlement: { name: "Saltwick", is: "current", theme: "market_town", size: "small", districts: [{ key: "sq", name: "The Square", side: "centre" }] },
    current: null, places: [{ name: "The Lantern and Hook", line: "An inn.", district: "sq", kind: "inn", near: "the square", basis: "landmark" }] }));
  const seeded = await standInTownSeed({ known: [] });
  assert.equal(seeded.error, null);
  assert.equal(seeded.costUsdMicros, 0);
  assert.equal(seeded.seed.settlement.name, "Saltwick");
  assert.deepEqual(seeded.seed.places.map((row) => row.name), ["The Lantern and Hook"]);
  delete process.env.RPG_STAND_IN_SCRIPTS;
  const service = src("src/lib/server/gameplay-service.ts");
  assert.match(service, /: fakeDmModelEnabled\(\) \? \{ townSeed: standInTownSeed \} : \{\}\),/, "only on the stand-in");
});
