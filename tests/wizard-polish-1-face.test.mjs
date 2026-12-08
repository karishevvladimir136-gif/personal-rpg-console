// WIZARD_POLISH_1 Part 3 (item 11): the speaker's face chip before each line of speech in the prose — any person on
// record (not only a companion), the record's portrait or the initials disc, the names still linked, in every layout
// (2D, hybrid and story through the play surface's ribbon, classic through the classic screen), the opening too.
// The headless proof in the four layouts: scripts/wizard-polish-1/face-chip-check.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { speakerOf } from "../src/components/play-surface/ribbon-model.ts";

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const people = [{ id: "edric", name: "Edric Vane" }, { id: "tamsin", name: "Tamsin Hale" }, { id: "ilsa", name: "Landlady Ilsa" },
  { id: "corwin", name: "Corwin Hale" }, { id: "doyle", name: "Sergeant Doyle" }, { id: "thorne", name: "Mr. Thorne" }, { id: "marta", name: "Марта Кожевник" }, { id: "tamsin-ru", name: "Тамсин Хейл" }];
const who = (paragraph, previous = "") => speakerOf(paragraph, previous, people)?.id ?? null;

test("any person on record speaks: a companion, an NPC by first name, by surname, by the word past the title", () => {
  assert.equal(who("Tamsin rests a hand on the halberd. «We go down quiet, or not at all.»"), "tamsin");
  assert.equal(who("Ilsa slides a cup across. «Barges are late,» she says."), "ilsa", "«Landlady Ilsa» is named «Ilsa»");
  assert.equal(who("Doyle taps the crate. «Not a railwayman's knot.»"), "doyle", "«Sergeant Doyle» is named «Doyle»");
  assert.equal(who("Thorne looks up from the ledger. «It does not add up.»"), "thorne");
  assert.equal(who("— Не сходится, — говорит Марта."), "marta");
  assert.equal(who("Марту передёргивает. «Не сходится, барин.»"), "marta", "Russian names decline");
  assert.equal(who("Edric says: «Let's go now.»", "Tamsin turns to you."), "edric", "the hero is named too — never put on the one named before");
});

test("the name the sentence acts on is not the speaker; a line led by «she» is the one named before; no guess otherwise", () => {
  assert.equal(who("She glances at Corwin's table, then at the door. «Ask the Counting House.»"), null, "VIEWS_1's turn: Ilsa speaks, Corwin is looked at");
  assert.equal(who("She glances at Corwin's table. «Ask the Counting House.»", "Ilsa wipes the counter."), "ilsa");
  assert.equal(who("Ilsa snorts at Corwin. «Paper buys rum, love.»"), "ilsa");
  assert.equal(who("«Wait for it,» Tamsin says to Doyle."), "tamsin");
  assert.equal(who("Тамсин поворачивается к Марте. «Пойдём, пока светло.»"), "tamsin-ru");
  assert.equal(who("Tamsin and Doyle exchange a look. «Now, then.»"), null, "two who act: no guess");
  assert.equal(who("«North, by the canal.»", "«Where to?» Tamsin asks."), null, "a reply after another line of speech: no guess");
  assert.equal(who("«The stairs, or the chute.»", "Tamsin turns to you."), "tamsin", "named in the paragraph before");
  assert.equal(who("The cellar is quiet.", "Tamsin turns to you."), null, "no speech, no chip");
  assert.equal(who("«Not a railwayman's knot,» the sergeant says."), null, "a title alone does not tell two people apart");
});

test("the chip: every person (the hero, the companions, everyone on record), the portrait or the initials, first in the line", () => {
  const names = source("src/components/narration-names.tsx");
  assert.match(names, /speakers: \[\.\.\.data\.entities\.filter\(\(row\) => row\.id === heroId\), \.\.\.people\.filter\(\(row\) => companionIds\.includes\(row\.id\)\),\s*\.\.\.people\.filter\(\(row\) => !companionIds\.includes\(row\.id\)\)\]/u);
  assert.match(names, /storyPieces\(text, names\.speakers\)/u);
  assert.match(names, /\{speaker && <SpeakerChip id=\{speaker\.id\} name=\{speaker\.name\} \/>\}\s*\{linkNames\(piece, names\.things\)/u, "the chip comes first, then the linked text");
  assert.match(names, /image\.url \? <img src=\{image\.url\} alt="" \/> : initials/u);
});

test("in every layout: the surface's ribbon (2D, hybrid, story) and the classic screen read the names; the opening too", () => {
  const surface = source("src/components/play-surface/play-surface.tsx");
  assert.match(surface, /<NarrationNamesProvider data=\{data\} heroId=\{hero\?\.id \?\? null\}/u);
  assert.match(surface, /opening=\{openingText \? <StoryText text=\{openingText\} \/> : null\}/u);
  const classic = source("src/components/registry/game-screen.tsx");
  assert.match(classic, /<NarrationNamesProvider data=\{data\} heroId=\{hero\?\.id \?\? null\} companionIds=\{play\?\.configuration\?\.controlledEntityIds \?\? \[\]\}>\s*<div className=\{g\.game\}>/u);
  assert.match(classic, /\{view\.story \? <StoryText text=\{view\.story\} \/>/u);
  assert.match(source("src/components/registry/turn-timeline.tsx"), /<StoryText text=\{item\.text\} \/>/u, "each turn's prose goes through the story text");
});
