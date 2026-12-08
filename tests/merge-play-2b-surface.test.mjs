// MERGE_PLAY_2B Part 3, the surface side of amendments 11, 12, 14 and the continuation of 9: the player's choice as chips
// and a split on the picture, the changes card (every record change, a revision with its undo, «not recorded yet»), the
// companion's line by its speaker, the names linked, the hour line first, the critical card. Synthetic records only; no
// browser (the headless check is scripts/engine/merge-play-2b-check.mjs --part 3), no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { turnCards, changeCardTone, unrecordedText } from "../src/components/play-surface/turn-cards.ts";
import { choiceOf, splitAdd, splitLine, splitSentence, splitUsed, optionOfToken, targetOfToken } from "../src/components/play-surface/choice-model.ts";
import { speakerOf } from "../src/components/play-surface/ribbon-model.ts";
import { linkNames } from "../src/lib/ui/link-names.ts";
import { worldClock } from "../src/lib/ui/campaign-view.ts";
import { revisedItemOf } from "../src/lib/inventory/owner-moves.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const turn = (over) => ({ id: "t1", status: "committed", narration: "", checks: [], changes: [], ...over });

// ---- amendment 12: the changes card ----

test("every record change is a card: a revision, a disposition, a place, a journal line; equipping stays the doll's", () => {
  assert.equal(changeCardTone({ tool: "item", summary: "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire" }), "changed");
  assert.equal(changeCardTone({ tool: "item", summary: "Изменено: Секира (Карлах) → Секира адской крови · +1, +1к4 огонь" }), "changed");
  assert.equal(changeCardTone({ tool: "upsert_character", summary: "Rhylla: none → wary" }), "changed");
  assert.equal(changeCardTone({ tool: "upsert_place", summary: "Known: The Drowned Bell" }), "changed");
  assert.equal(changeCardTone({ tool: "item", summary: "Equipped: Shield (off hand)" }), null, "a thing worn is not a change of the thing");
  assert.equal(changeCardTone({ tool: "roll", summary: "Arcana: 17 — success" }), null, "a roll has its own card");
  assert.equal(changeCardTone({ tool: "item", summary: "Gained: Cellar key" }), "gained");
  const cards = turnCards(turn({ changes: [
    { tool: "item", ok: true, summary: "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire" },
    { tool: "upsert_character", ok: true, summary: "Joren: wary → hostile" },
    { tool: "item", ok: true, summary: "Equipped: Shield (off hand)" },
  ] }), { heroId: "hero" });
  assert.deepEqual(cards.map((card) => [card.tone, card.text, card.revision ?? false]), [
    ["changed", "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire", true],
    ["changed", "Joren: wary → hostile", false],
  ]);
});

test("a failed write shows as «not recorded yet», never as a chore for the player", () => {
  assert.equal(unrecordedText("not recorded: the vial of hellblood"), "the vial of hellblood");
  assert.equal(unrecordedText("не записано: седло Дирка"), "седло Дирка");
  assert.equal(unrecordedText("Not recorded yet: a lantern"), "a lantern");
  const cards = turnCards(turn({ changes: [{ tool: "item", ok: true, summary: "Gained: Cellar key" }], stats: { unrecorded: ["not recorded: the vial of hellblood"] } }), { heroId: "hero" });
  assert.deepEqual(cards.map((card) => [card.tone, card.text]), [["gained", "Gained: Cellar key"], ["pending", "the vial of hellblood"]]);
  const cardsSource = read("src/components/play-surface/surface-cards.tsx");
  assert.match(cardsSource, /not recorded yet/u);
  assert.doesNotMatch(cardsSource + read("src/lib/gameplay/dm-loop/roles.ts").replace(/never ask the player to update a record by hand \(«update it in the UI»\)/u, ""),
    /update it in the UI/u, "the words appear only as the DM's prohibition");
});

test("the changes card: one collapsed «n changes» line that opens into the cards; undo on a revision the record keeps", () => {
  const source = read("src/components/play-surface/surface-cards.tsx");
  assert.match(source, /data-testid="changes-card"/u);
  assert.match(source, /data-testid="changes-toggle"/u);
  assert.match(source, /aria-expanded=\{open\}/u);
  assert.match(source, /data-testid="change-undo"/u);
  const edge = read("src/components/play-surface/edge-cards.tsx");
  assert.match(edge, /revisedItemOf/u);
  assert.match(edge, /revisionUndoPlan/u);
  const items = [
    { id: "i1", name: "Hellblood greataxe", quantity: 1, detail: { revisedFrom: { at: 10, name: "Karlach's Greataxe", mechanics: "1d12 slashing", rarity: "common", rule: null, bonuses: [] } } },
    { id: "i2", name: "Rope", quantity: 1, detail: {} },
  ];
  assert.equal(revisedItemOf(items, "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire")?.id, "i1");
  assert.equal(revisedItemOf(items, "Gained: Rope"), null, "a thing with no revision kept has no undo");
});

// ---- amendment 11: the player's choice ----

test("the turn's choice: two to six distinct options, a split of 2..12; anything else is no choice", () => {
  assert.deepEqual(choiceOf({ options: ["the cultist by the door", "the cultist at the altar"], split: 5 }), { options: ["the cultist by the door", "the cultist at the altar"], split: 5 });
  assert.deepEqual(choiceOf({ options: ["Left door", " Left door ", "Right door"] }), { options: ["Left door", "Right door"] });
  assert.equal(choiceOf({ options: ["Only one"] }), null);
  assert.equal(choiceOf(null), null);
  assert.equal(choiceOf(["a", "b"]), null);
  assert.deepEqual(choiceOf({ options: ["a", "b"], split: 40 }), { options: ["a", "b"] }, "a split past 12 is dropped, the options stay");
  assert.equal(choiceOf({ options: ["a", "b", "c", "d", "e", "f", "g"] }).options.length, 6);
});

test("the split: each click one more to a target, never past the total; «3 · 2»; Enter sends it as the player's sentence", () => {
  let counts = {};
  for (const target of ["the cultist by the door", "the cultist by the door", "the cultist at the altar", "the cultist by the door", "the cultist at the altar", "the cultist at the altar"]) {
    counts = splitAdd(counts, target, 5);
  }
  assert.equal(splitUsed(counts), 5, "the sixth click is past the total and changes nothing");
  assert.equal(splitLine(counts), "3 · 2");
  assert.equal(splitSentence(counts, false), "I split them: 3 at the cultist by the door, 2 at the cultist at the altar.");
  assert.equal(splitSentence(counts, true), "Делю так: 3 — the cultist by the door, 2 — the cultist at the altar.");
  assert.equal(splitSentence({}, false), null);
  const choice = { options: ["the cultist by the door", "the cultist at the altar"], split: 5 };
  assert.equal(optionOfToken(choice, { name: "Cultist", initials: "CU" }), null, "both options name a cultist: neither is the figure's");
  assert.equal(targetOfToken(choice, { name: "Cultist" }), "Cultist", "then the click counts for the figure's own name");
  const named = { options: ["Cultist", "Cultist leader"] };
  assert.equal(optionOfToken(named, { name: "Cultist leader" }), "Cultist leader");
  assert.equal(optionOfToken(named, { name: "Cultist" }), "Cultist", "the option that is the figure's own name");
  const doors = { options: ["Rhylla's door", "the cellar stairs"] };
  assert.equal(optionOfToken(doors, { name: "Rhylla" }), "Rhylla's door");
});

test("the choice reaches the client: chips in the ribbon, the split on the picture, Enter only when not typing", () => {
  const chips = read("src/components/play-surface/choice-chips.tsx");
  for (const id of ["choice-chips", "choice-chip", "split-line", "split-send"]) assert.match(chips, new RegExp(`data-testid="${id}"`, "u"));
  const screen = read("src/components/live2d/engine/gl-battle-screen.tsx");
  assert.match(screen, /event\.key !== "Enter"/u);
  assert.match(screen, /tagName === "TEXTAREA"/u, "typing in the box is not the picture's Enter");
  assert.match(screen, /split-note/u);
  const map = read("src/components/live2d/engine/gl-battle-map.tsx");
  assert.match(map, /data-dart-of/u);
  const surface = read("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /useTurnChoice\(/u);
  assert.match(surface, /split=\{turnChoice\.split\}/u);
  assert.match(surface, /turnChoice\.chips/u);
  const box = read("src/components/play-surface/surface-box.tsx");
  assert.match(box, /requestSubmit/u, "the sentence goes through the box's own send (the same begin, the same operation id)");
});

// ---- amendment 12: the companion's line, the hour line ----

test("a companion's spoken line carries the companion: named in the line, or the one named just before it", () => {
  const companions = [{ id: "karlach", name: "Karlach" }, { id: "shadowheart", name: "Shadowheart" }];
  assert.equal(speakerOf("«Two ways in,» Karlach says. «The stairs, or the chute.»", "", companions)?.id, "karlach");
  assert.equal(speakerOf("— Two ways in — growls Karlach.", "", companions)?.id, "karlach");
  assert.equal(speakerOf("«The stairs, or the chute.»", "Karlach turns to you.", companions)?.id, "karlach", "named in the paragraph before");
  assert.equal(speakerOf("The cellar is quiet.", "Karlach turns to you.", companions), null, "no speech, no chip");
  assert.equal(speakerOf("«Wait,» Karlach says to Shadowheart.", "", companions), null, "two named: no guess");
  const names = read("src/components/narration-names.tsx");
  assert.match(names, /data-testid="speaker-chip"/u);
  assert.match(names, /data-testid="name-link"/u);
});

test("the hour line from the campaign clock is the ribbon head's first line", () => {
  assert.equal(worldClock(1860, "en", null, { hour: true }), "Day 2 · morning, about 7");
  assert.equal(worldClock(1860, "ru", null, { hour: true }), "День 2 · утро, около 7");
  const ribbon = read("src/components/play-surface/ribbon.tsx");
  const head = ribbon.slice(ribbon.indexOf("className={s.ribbonHead}"));
  assert.ok(head.indexOf('data-testid="ribbon-clock"') >= 0 && head.indexOf('data-testid="ribbon-clock"') < head.indexOf("{head}"), "the clock comes first in the head");
  assert.match(read("src/components/play-surface/play-surface.tsx"), /worldClock\(play\?\.worldMinutes, [^)]*\{ hour: true \}\)/u);
});

// ---- amendment 14: the names link to their records ----

test("the names in the narration link to their records: people, known places, things that matter — not every rope", () => {
  const things = [{ kind: "entity", id: "e1", name: "Rhylla" }, { kind: "location", id: "l1", name: "The Drowned Bell" }, { kind: "item", id: "i1", name: "Hellblood greataxe" }];
  const segments = linkNames("Rhylla wipes the bar of the Drowned Bell while Karlach weighs the Hellblood greataxe.", things);
  assert.deepEqual(segments.filter((row) => row.link).map((row) => `${row.link.kind}:${row.text}`), ["entity:Rhylla", "location:Drowned Bell", "item:Hellblood greataxe"]);
  const names = read("src/components/narration-names.tsx");
  assert.match(names, /row\.rarity === "magic" \|\| row\.rarity === "relic" \|\| row\.rarity === "story"/u);
  assert.match(names, /row\.status !== "rumored"/u, "a rumour is not a link");
  assert.match(names, /codexAnchor/u);
  assert.match(read("src/components/registry/turn-timeline.tsx"), /<StoryText text=\{item\.text\} \/>/u);
  assert.match(read("src/components/play-surface/play-surface.tsx"), /<NarrationNamesProvider /u);
});

test("the owner's narration setting: plain · literary, plain by default, saved in the DM options", () => {
  const settings = read("src/components/registry/settings-screen.tsx");
  assert.match(settings, /label=\{c\("Рассказ", "Narration"\)\}/u);
  assert.match(settings, /options\.narration \?\? "plain"/u);
  assert.match(settings, /options: \{ narration: value/u);
});

// ---- amendment 9 continued: the critical card ----

test("a natural 20 or 1: the frame and corners in the side's colour, the verdict in capitals, the glow fading over a second", () => {
  const cards = read("src/components/play-surface/surface-cards.tsx");
  assert.match(cards, /"CRITICAL SUCCESS"/u);
  assert.match(cards, /"CRITICAL FAILURE"/u);
  assert.match(cards, /\["tl", "tr", "bl", "br"\]/u, "four corners");
  assert.match(cards, /data-testid="damage-row"/u, "crit damage in two rows");
  const css = read("src/components/play-surface/surface-cards.module.css");
  assert.match(css, /\.card\[data-natural="crit"\] \{ --crit: var\(--crit-party/u, "a natural 20 in the party's colour");
  assert.match(css, /\.card\[data-natural="fumble"\] \{ --crit: color-mix\(in srgb, var\(--crit-foe/u, "a natural 1 in the foe's colour, dimmed");
  assert.match(css, /animation: crit-glow 1s ease-out both/u);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.card\[data-natural="crit"\], \.card\[data-natural="fumble"\] \{ animation: none; \} \}/u,
    "reduced motion keeps the colour, drops the fade");
  assert.doesNotMatch(css.match(/\.die\[data-tone="crit"\][^}]*\}/u)?.[0] ?? "", /clip-path|transform/u, "the die keeps its shape");
});

test("the pending card the player tapped flips to «✓ Rolled» once its die falls", () => {
  const dice = read("src/components/gameplay-dice.tsx");
  assert.match(dice, /data-testid="card-rolled"/u);
  assert.match(dice, /tapped && revealed/u);
  assert.match(read("src/app/gameplay.css"), /\.moment-rolled/u);
});
