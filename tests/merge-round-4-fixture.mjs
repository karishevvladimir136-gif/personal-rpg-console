// MERGE_ROUND_4 Part 3 (and Part 5's harness): CHAOS_RUN_1's party and its first fight on disposable PGlite with a scripted
// DM — Ivo Starke (level 3, 24 HP, 900 XP), Orla Venn his companion (24 HP), Tam Breck the lantern-man. No model.
import assert from "node:assert/strict";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { storedFights } from "../src/lib/fight/state.ts";
import { lootSavePayload, parseLootRead } from "../src/lib/loot/records.ts";

export const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false, ...extra } });
export const combat = (args) => ({ name: "combat", arguments: args });
export const next = combat({ action: "next_turn" });

/** CHAOS_RUN_1's party on the quay of Vell's Reach: Ivo Starke (level 3, 24 HP, 900 XP) and Orla Venn, his companion
 * of twelve years (24 HP); a D&D 5e campaign so LEVELING_1 counts the fights. */
export async function chaosParty(options = {}) {
  const c = await fightParty(options);
  await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
  await c.f.query("update public.rpg_entities set name = 'Ivo Starke', revision = revision + 1 where id = $1", [c.hero]);
  await c.f.query("update public.rpg_entities set name = 'Orla Venn', hp = 24, max_hp = 24, revision = revision + 1 where id = $1", [c.tam]);
  c.orla = c.tam;
  const rpg = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
  c.lootRead = async () => parseLootRead(await rpg("read"));
  c.lootDeps = { loot: c.lootRead, afterCommit: async (event) => { if (event.loot) await rpg("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after)); } };
  c.play = async (say, calls, options = {}) => {
    // the hero's player-visible roll pauses the turn for the player's dice: the scripted DM goes on in a fresh round
    const all = [...calls, ...(options.noFinish ? [] : [finish(options.finish)])];
    const rounds = [];
    let open = [];
    for (const call of all) {
      open.push(call);
      if (call.name === "roll" && call.arguments.visibility === "player" && call.arguments.actorRef === c.hero) { rounds.push({ text: "", toolCalls: open }); open = []; }
    }
    // the default story tells each of the hero's blows (the told checks: the target named, what the blow did)
    const named = (ref) => (ref === c.orla ? "Orla Venn" : ref === c.hero ? "Ivo Starke" : String(ref));
    const blows = all.filter((call) => call.name === "roll" && call.arguments.kind === "attack" && call.arguments.actorRef === c.hero).map((call) => `Ivo's greataxe comes down at ${named(call.arguments.targetRef)} and it lands or misses as the dice said.`);
    rounds.push({ text: options.text ?? [...new Set(blows), "The fight goes on."].join(" "), toolCalls: open });
    const played = await c.turn(say, rounds, { dice: options.dice ?? [], deps: c.lootDeps });
    assert.equal(played.result.status, "committed", `${say}: ${JSON.stringify(c.errors)} ${JSON.stringify(played.result).slice(0, 1500)}`);
    const receipts = (await c.row(played.input.operationId)).checkpoint.dmLoop.receipts;
    return { played, receipts, ok: receipts.filter((row) => row.result.ok), refused: receipts.filter((row) => !row.result.ok) };
  };
  c.fights = async () => storedFights((await c.f.one("select contents from rpg_private.dm_state where campaign_id = $1", [c.cid]))?.contents ?? {});
  c.fightOf = async (name) => (await c.fights()).find((state) => state.foes.some((foe) => foe.name === name));
  c.entity = (id) => c.f.one("select * from public.rpg_entities where id = $1", [id]);
  c.named = (name) => c.f.one("select * from public.rpg_entities where campaign_id = $1 and name = $2", [c.cid, name]);
  return c;
}

export const tamBreck = { name: "upsert_character", arguments: { localKey: "tam-breck", name: "Tam Breck", kind: "npc", present: true, hp: 8, maxHp: 8,
  description: "The lantern-man of the quay watch, a whistle on a cord.", statblock: "Guard, CR 0. HP 8, AC 11. Cudgel +2, 1d6 bludgeoning.",
  gear: [{ name: "Cudgel", kind: "weapon", equipped: true }, { name: "Brass Watch whistle", kind: "accessory" }, { name: "Watch coat", kind: "clothing" }] } };
/** Ivo's greataxe (the d20 and the d12 come from the test's dice); `ac` for a target the fight has no row for yet. */
export const ivoSwings = (c, target, ac, extra = {}) => ({ name: "roll", arguments: { formula: "1d20+5", kind: "attack", actorRef: c.hero, targetRef: target, weapon: "greataxe", damage: "1d12+3",
  damageType: "slashing", dc: ac, reason: `Ivo's greataxe at ${target}`, visibility: "player", ...extra } });
export const tamRow = { actorRef: "Tam Breck", current: 8, max: 8, ac: 11, cr: "0" };

/** Fight 1 of CHAOS_RUN_1 (T1–T4): Ivo's swing at the lantern-man opens the fight; the second cuts him to 0 (11 on 8 HP:
 * no massive damage — the killing blow is asked); the robbery by hand; the end. */
export async function fightOne(c) {
  const t1 = await c.play("I swing at the lantern-man.", [tamBreck, ivoSwings(c, "Tam Breck", 11), combat({ action: "start", summary: "The lantern-man", participantRefs: ["Tam Breck"], hp: [tamRow] })], { dice: [2] });
  // the round moves first (item 3's guard), then the blow: 13 + 5 = 18 vs AC 11, 1d12 = 8 → 11 slashing
  const t3 = await c.play("I bring the axe down on him.", [next, next, next, ivoSwings(c, "Tam Breck", 11)], { dice: [13, 8] });
  return { t1, t3 };
}
