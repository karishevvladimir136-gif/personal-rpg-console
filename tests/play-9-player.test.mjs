import test from "node:test";
import assert from "node:assert/strict";
import { example, checkpoints, nextLine } from "../scripts/eval/play-9-player.mjs";
import { handoffMemory } from "../src/lib/gameplay/dm-loop/handoff-memory.ts";

test("the public player policy has 150 core decisions and 30 optional ones", () => {
  const lines = Array.from({ length: 180 }, (_, i) => nextLine(i + 1));
  assert.equal(new Set(lines).size, 180);
  assert.ok(lines.every(s => typeof s === "string" && s.length > 0 && s.length < 400));
  assert.ok(checkpoints.every(({ n, label }) => label && lines[n - 1]));
  for (const n of [0, 1.2, 181]) assert.throws(() => nextLine(n), RangeError);
  const answer = /пряжк|полынь/iu;
  assert.doesNotMatch(JSON.stringify(example), answer);
  assert.deepEqual(lines.map((s, i) => answer.test(s) && i + 1).filter(Boolean), [4]);
  assert.match(lines[99], /весовую/iu);
  assert.match(lines[101], /Ника.*вишня/iu);
});

test("the player hears public dialogue only and adapts without reading hidden records", () => {
  const story = text => [{ text, get privateState() { throw Error("private"); } }];
  assert.doesNotMatch(nextLine(4, story("Подслушивают.")), /пряжки/iu);
  assert.match(nextLine(24, story("Не дам!")), /Понимаю/u);
  assert.match(nextLine(40, story("Денег нет.")), /пустыми руками/u);
  assert.match(nextLine(54, story("Скользкая доска.")), /дамбе/u);
  assert.match(nextLine(102, story("Ники нет.")), /искать сестру/u);
  assert.match(nextLine(130, story("Доска под ногами трещит, теряешь опору!")), /помощь/u);
  assert.equal(nextLine(24, [{ text: "", privateState: "Не дам!" }]), nextLine(24));
});

test("the intended private utterance fits the accepted witnessed handoff grammar", () => {
  const hero = { id: "h", name: example.name, kind: "player", conditions: [], hp: 5 };
  const npc = { id: "s", name: example.npc, kind: "npc", conditions: [], hp: 5 };
  const shadow = { entity: id => id === hero.id ? hero : npc, snapshot: { entities: [hero, npc] },
    isPresent: () => true, isPlayerCharacter: id => id === hero.id };
  const record = handoffMemory(shadow, { input: nextLine(4), mode: "game" },
    { owner_entity_id: hero.id, name: example.item }, { owner_entity_id: npc.id, name: example.item }, "transfer", true);
  assert.equal(record.episodes[0].via, "heard");
  assert.match(record.episodes[0].meaning, /пряжки/iu);
});
