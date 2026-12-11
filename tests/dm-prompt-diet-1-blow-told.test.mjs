// DM_PROMPT_DIET_1 Part D′ fix 4 (MERGE_ROUND_3 «Needs the owner»: the Foreman's turn 3). The receipt said «Rowan →
// Garrick Vane: 16 vs AC 15 · hit, 8 damage»; the story said «cut at him with the longsword» and went on to the foes' blows
// — the player never read that the cut landed. Now a party member's blow must be told (the target named, a hit, a wound or
// a miss said); if not, the DM is told once — a refused finish_turn and a note on the single loop, a note to the writer on
// the split — and the turn is never refused whole. The live turn 3 replayed: without the hit → the note; with it → silent.
import test from "node:test";
import assert from "node:assert/strict";
import { TURN_3, finish, foremanCampaign, foremanStart } from "./dm-prompt-diet-1-fixture.mjs";
import { isUntoldBlowsAsk, partyBlows, untoldBlows, untoldBlowsAsk, untoldBlowsRefusal } from "../src/lib/fight/told.ts";
import { runTwoPassTurn } from "../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";

const TOLD = TURN_3.replace("cut at him with the longsword.", "cut at him with the longsword. The blade bites into Vane's side above the apron.");
const PEOPLE = [{ id: "rowan", name: "Rowan" }, { id: "tam", name: "Tam" }, { id: "vane", name: "Garrick Vane" }, { id: "coll", name: "Pit Hand Coll" }, { id: "brann", name: "Pit Hand Brann" }];
const PARTY = new Set(["rowan", "tam"]);
// the live turn 3's first receipt, as boss.json keeps it
const LIVE = { call: { id: "c1", name: "roll", arguments: { kind: "attack", actorRef: "rowan", targetRef: "vane", formula: "1d20+5", damage: "1d8+3", weapon: "Longsword" } },
  result: { ok: true, value: { actor: "Rowan", damage: { hit: true, total: 8, target: "Garrick Vane", applied: { target: "Garrick Vane", before: 65, after: 57, max: 65 } } }, check: null,
    summary: "Rowan attacks Garrick Vane: 16 vs AC 15 — hit, 8 slashing damage; Garrick Vane HP 65 → 57/65 (lightly wounded). Narrate it.", player: "Rowan → Garrick Vane: 16 vs AC 15 · hit, 8 damage" } };
const blows = (narration, receipts = [LIVE]) => untoldBlows({ receipts, narration, party: PARTY, people: PEOPLE });

test("fix 4, the rule: the live turn 3 without the hit is untold; with it, or told of the target in the next sentence, it is told", () => {
  assert.deepEqual(blows(TURN_3), [{ target: "Garrick Vane", line: "Rowan → Garrick Vane: 16 vs AC 15 · hit, 8 damage" }],
    "«cut at him» says no hit; «Coll's bolt … Vane's shoulder. It hits the top rim of your shield» is Coll's bolt at the hero");
  assert.deepEqual(blows(TOLD), []);
  assert.deepEqual(blows("You step in and cut at Vane. The longsword opens a red line across his ribs, and he grunts."), [], "the sentence after, of the target alone");
  assert.deepEqual(blows("You lunge at Vane. He turns the blade aside with the haft and steps back."), [], "a miss told by the target's parry");
  const ruNamed = [{ ...LIVE, result: { ...LIVE.result, value: { ...LIVE.result.value, damage: { ...LIVE.result.value.damage, target: "Гаррик Вейн" } } } }];
  assert.deepEqual(blows("Ты рубишь Вейна, и Вейн шатается.", ruNamed).length, 1,
    "a Russian target must be a record: the English record's name is not in the Russian story");
  // MERGE_ROUND_4 item 7 (chaos T1, T9): the blow told by the weapon at «him» is told, whatever the name — «Клинок входит
  // ему в бок» says the hit, and the guard no longer tells it a second time
  assert.deepEqual(blows("Ты рубишь Вейна. Клинок входит ему в бок.", ruNamed), []);
  const ru = [{ id: "rowan", name: "Роуэн" }, { id: "vane", name: "Гаррик Вейн" }];
  const ruReceipt = { ...LIVE, result: { ...LIVE.result, value: { actor: "Роуэн", damage: { ...LIVE.result.value.damage, target: "Гаррик Вейн" } } } };
  assert.deepEqual(untoldBlows({ receipts: [ruReceipt], narration: "Ты рубишь Вейна, и клинок входит ему в бок.", party: new Set(["rowan"]), people: ru }), []);
  assert.equal(untoldBlows({ receipts: [ruReceipt], narration: "Ты рубишь Вейна сверху.", party: new Set(["rowan"]), people: ru }).length, 1);
  // only the party's blows; a killing blow is the player's moment (asked, not told)
  assert.deepEqual(partyBlows([{ ...LIVE, call: { ...LIVE.call, arguments: { ...LIVE.call.arguments, actorRef: "brann", targetRef: "rowan" } } }], PARTY, PEOPLE), []);
  assert.deepEqual(partyBlows([{ ...LIVE, result: { ...LIVE.result, value: { ...LIVE.result.value, playerMoment: "Garrick Vane drops: the player's moment." } } }], PARTY, PEOPLE), []);
  // the words: the reason, the hint and the note, in both languages
  assert.match(untoldBlowsRefusal("en", [LIVE.result.player]).reason, /^The party's own blow is not told — the player reads no hit and no miss: Rowan → Garrick Vane: 16 vs AC 15 · hit, 8 damage\.$/u);
  assert.match(untoldBlowsRefusal("ru", [LIVE.result.player]).hint, /назови цель и скажи, что сделал удар/u);
  assert.ok(isUntoldBlowsAsk(untoldBlowsAsk("en", ["x"], "dm")) && isUntoldBlowsAsk(untoldBlowsAsk("ru", ["x"], "writer")));
  assert.match(untoldBlowsAsk("en", ["x"], "writer"), /No new ledger is needed\.$/u);
});

/** The hero's turn-3 blow on the Foreman's fixture: 1d20+5 rolls 11 (16 vs AC 15, a hit), 1d8+3 rolls 5 (8 damage). */
const heroBlow = (c) => ({ name: "roll", arguments: { kind: "attack", actorRef: c.hero, targetRef: "Garrick Vane", formula: "1d20+5", damage: "1d8+3", damageType: "slashing",
  weapon: "Longsword", visibility: "player", dc: 15, reason: "Longsword: press Vane and keep him from the kegs" } });
const DICE = [11, 5];
/** The sentence a DM adds when told (the live model would); the request's last message as text. */
const HIT = "Your blade bites into Vane's side above the apron, and he grunts.";
const lastText = (request) => JSON.stringify(request.messages.at(-1));

async function startedForeman() {
  const c = await foremanCampaign();
  const start = await c.turn("I go straight for Vane.", [{ text: "Vane takes the pick-axe off his shoulder.", toolCalls: [foremanStart(c), finish] }]);
  assert.equal(start.result.status, "committed", JSON.stringify(c.errors));
  return c;
}

test("fix 4 on the single loop: the live turn 3's story is refused once with the hit's line, then the note; told, it is silent", async () => {
  for (const told of [false, true]) {
    const c = await startedForeman();
    try {
      const played = await c.turn("I keep on him — I won't let him get to the kegs.", [{ text: "", toolCalls: [heroBlow(c)] }, { text: told ? TOLD : TURN_3, toolCalls: [finish] },
        ...(told ? [] : [{ text: HIT, toolCalls: [finish] }])], { dice: DICE });
      assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
      const { receipts, diagnostics } = (await c.row(played.input.operationId)).checkpoint.dmLoop;
      const blow = receipts.find((row) => row.call.name === "roll");
      assert.match(blow.result.player, /→ Garrick Vane: 16 vs AC 15 · hit, 8 damage/u, "the receipt of the live turn");
      const refused = receipts.filter((row) => row.call.name === "finish_turn" && !row.result.ok);
      if (!told) {
        assert.equal(refused.length, 1, "refused once");
        assert.match(refused[0].result.reason, /^The party's own blow is not told — the player reads no hit and no miss: .*→ Garrick Vane: 16 vs AC 15 · hit, 8 damage\.$/u);
        assert.deepEqual(diagnostics.find((row) => row.kind === "blow_untold"), { kind: "blow_untold", blows: [blow.result.player], refused: true });
        assert.match(lastText(played.model.requests[2]), /The player has not read what came of their side's own blow: .*→ Garrick Vane: 16 vs AC 15 · hit, 8 damage\. Tell it now, as text/u,
          "the note follows the refusal, as LOOT_1's does");
        assert.ok(receipts.some((row) => row.call.name === "finish_turn" && row.result.ok), "the turn still closes — never refused whole");
        assert.match((await c.row(played.input.operationId)).narration, /Your blade bites into Vane's side above the apron/u, "the hit is told");
      } else {
        assert.equal(refused.length, 0);
        assert.equal(diagnostics.some((row) => row.kind === "blow_untold"), false);
      }
    } finally { await c.f.db.close(); }
  }
});

test("fix 4 on the owner's split: the writer gets one note for the untold hit (no new ledger); told, nothing", async () => {
  for (const told of [false, true]) {
    const c = await startedForeman();
    try {
      const writer = createScriptedDmModel([{ text: "", toolCalls: [heroBlow(c)] },
        { text: `${told ? TOLD : TURN_3}\n\n<ledger>\ntime — a few seconds\nscene — combat\n</ledger>` }, ...(told ? [] : [{ text: HIT }])], { providerId: "anthropic", modelId: "claude-opus-5-5" });
      const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [finish] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
      const base = await c.deps(writer);
      const deps = { ...base, pin: async (claim) => ({ ...(await base.pin(claim)), providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high" }),
        bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", effort: "high", model: bookkeeper } };
      const input = await c.input("I keep on him — I won't let him get to the kegs.");
      c.forceDice(DICE);
      let result = await runTwoPassTurn(input, deps);
      // a dice pause for the player's roll is continued, as the turn helper does
      for (let i = 0; result.status === "awaiting_confirmation" && i < 4; i++) {
        const { resumeTwoPassTurn } = await import("../src/lib/gameplay/dm-loop/two-pass/index.ts");
        result = await resumeTwoPassTurn({ commandId: crypto.randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, deps);
      }
      assert.equal(result.status, "committed", JSON.stringify(c.errors));
      const { diagnostics } = (await c.row(input.operationId)).checkpoint.dmLoop;
      const untold = diagnostics.find((row) => row.kind === "blow_untold");
      if (!told) {
        assert.equal(untold.blows.length, 1);
        assert.match(untold.blows[0], /→ Garrick Vane: 16 vs AC 15 · hit, 8 damage/u);
        assert.equal(untold.refused, undefined, "a note to the writer, not a refusal");
        assert.ok(writer.requests.some((request) => /The player has not read what came of their side's own blow: .*No new ledger is needed\./u.test(lastText(request))), "the writer's note");
        assert.match((await c.row(input.operationId)).narration, /Your blade bites into Vane's side above the apron/u, "the hit is told");
      } else {
        assert.equal(untold, undefined);
        assert.equal(writer.requests.length, 2, "no note");
      }
    } finally { await c.f.db.close(); }
  }
});
