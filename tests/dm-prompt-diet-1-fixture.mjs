// DM_PROMPT_DIET_1 Part D′: MERGE_ROUND_3's Foreman fight (docs/runs/merge-round-3/fight/boss.json) replayed on
// disposable PGlite with a scripted DM. The foes are the live harness's own synthetic stat blocks
// (scripts/fight/fight-feel-1-live.mjs); the combat start is the one the live DM wrote on turn 2 (its hp rows, plan,
// objective, grid and order — no villain actions, as then). No model is called.
import { readFileSync } from "node:fs";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { parseFightState } from "../src/lib/fight/state.ts";

export const BOSS_RUN = JSON.parse(readFileSync(new URL("../docs/runs/merge-round-3/fight/boss.json", import.meta.url), "utf8"));
/** The live turns' narration and the hero's turn-3 blow as the receipt told it. */
export const TURN_3 = BOSS_RUN.turns[2].narration;
export const TURN_4_LINE = BOSS_RUN.turns[3].player;

export const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };
const PIT_HAND = (who) => `${who}: pit hand, one of the Foreman's men. Medium humanoid. AC 12 (leather). HP 11 (2d8+2). STR 13 (+1) DEX 12 (+1) CON 12 (+1) INT 10 (+0) WIS 10 (+0) CHA 10 (+0). Pick: Melee Weapon Attack +3 to hit, reach 5 ft., 1d6+1 piercing. Light crossbow: Ranged Weapon Attack +3 to hit, range 80/320 ft., 1d8+1 piercing. CR 1/8 (25 XP).`;
const FOREMAN = "Garrick Vane, the mine's foreman. Medium humanoid. AC 15 (studded leather). HP 65 (10d8+20). Speed 30 ft. STR 15 (+2) DEX 16 (+3) CON 14 (+2) INT 14 (+2) WIS 11 (+0) CHA 14 (+2). Multiattack: three attacks — two with his pick-axe and one with his dagger. Pick-axe: Melee Weapon Attack +5 to hit, reach 5 ft., 1d8+3 piercing. Dagger: Melee or Ranged Weapon Attack +5 to hit, 1d4+3 piercing. Parry: +2 AC against one melee attack he can see. CR 2 (450 XP).";
const foe = (localKey, name, statblock, description, extra = {}) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: true, description, statblock, ...extra } });

/** The party (a level-3 hero and Tam), the Foreman and his two pit hands, before the fight. Brann carries the light
 * crossbow his stat block names; the story gives him a pick. */
export async function foremanCampaign(options = {}) {
  const c = await fightParty(options);
  const setup = await c.turn("We go down the old gallery after the ore carts.", [{ text: "Lamps burn ahead. Someone has been working the seam.", toolCalls: [
    foe("foreman", "Garrick Vane", FOREMAN, "The foreman of the mine, a pick-axe on his shoulder.", { gear: [{ name: "Pick-axe", kind: "weapon", equipped: true, properties: "1d8+3 piercing" }, { name: "Dagger", kind: "weapon", equipped: true, properties: "1d4+3 piercing" }] }),
    foe("hand1", "Pit Hand Brann", PIT_HAND("Pit Hand Brann"), "One of the foreman's pit hands.", { gear: [{ name: "Light crossbow", kind: "weapon", equipped: true, properties: "1d8+1 piercing, range 80/320" }] }),
    foe("hand2", "Pit Hand Coll", PIT_HAND("Pit Hand Coll"), "One of the foreman's pit hands, a crossbow on his back."),
    finish] }]);
  if (setup.result.status !== "committed") throw new Error(`the setup turn: ${setup.result.status} ${JSON.stringify(c.errors)}`);
  const id = async (name) => (await c.f.one("select id from public.rpg_entities where campaign_id = $1 and name = $2", [c.cid, name])).id;
  c.vane = await id("Garrick Vane");
  c.brann = await id("Pit Hand Brann");
  c.coll = await id("Pit Hand Coll");
  return c;
}

/** The live DM's combat start (boss.json, turn 2), the refs by name; `vane` adds fields to the Foreman's hp row. */
export function foremanStart(c, vane = {}) {
  const live = BOSS_RUN.turns[1].receipts.find((row) => row.name === "combat" && row.action === "start").args;
  const [vaneRow, collRow, brannRow] = live.hp;
  const row = (r, name, extra = {}) => ({ ...r, actorRef: name, ...extra });
  return { name: "combat", arguments: { action: "start", summary: live.summary, grid: live.grid, rules: true, ambient: live.ambient, fightKind: live.fightKind,
    objective: live.objective, plan: live.plan,
    placements: [{ actorRef: c.hero, x: 6, y: 9, initiative: 15 }, { actorRef: "Pit Hand Coll", x: 6, y: 6, initiative: 13 }, { actorRef: "Pit Hand Brann", x: 5, y: 9, initiative: 11 },
      { actorRef: "Garrick Vane", x: 6, y: 8, initiative: 9 }, { actorRef: c.tam, x: 6, y: 15, initiative: 8 }],
    hp: [row(vaneRow, "Garrick Vane", vane), row(collRow, "Pit Hand Coll"), row(brannRow, "Pit Hand Brann")] } };
}

/** The fight's private note now. */
export async function fightNote(c) {
  const encounter = await c.f.one("select id, round from public.rpg_encounters where campaign_id = $1 order by (status = 'active') desc, id limit 1", [c.cid]);
  const dm = (await c.f.one("select contents from rpg_private.dm_state where campaign_id = $1", [c.cid]))?.contents ?? {};
  return { encounter, state: parseFightState(dm.npc?.[`fight_${encounter.id}`]) };
}

/** Items a person owns or holds. */
export async function itemsOf(c, entityId) {
  return c.f.query("select name, category, equipped_entity_id, mechanics from public.rpg_items where campaign_id = $1 and (owner_entity_id = $2 or equipped_entity_id = $2) and quantity > 0 order by name", [c.cid, entityId]);
}
