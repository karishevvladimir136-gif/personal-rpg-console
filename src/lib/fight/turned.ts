// MERGE_ROUND_4 item 5 (CHAOS_RUN_1, Reading 4 item 3): a companion who turns hostile. On T5 Ivo swung his greataxe at Orla
// while she knelt over the lantern-man; the DM took her out of the party (party: false, relation foe) and the fight had her
// as a foe — but every screen kept her a «companion» (the Codex, the Party, the Council offered to talk to her aside),
// because those read the record's kind. Now the turn is marked on her public profile (`turned`): she leaves the party,
// her relation is foe unless the DM's own relation call this turn said otherwise (the DM's word wins), she stands on the
// foes' side of an active fight (the fight hook then counts her among its foes), and the screens read the mark (partyOf,
// the Codex's group). Two ways in: the hero attacks a companion in the party (the server turns her), or the DM takes a
// companion out of the party with relation foe (the server marks it). Pure over the shadow.
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import type { JsonObject } from "../gameplay/contracts.ts";
import type { PublicProfile } from "../persistence/contracts.ts";
import { combatantJson, parseCombatant } from "../live2d/battle/contracts.ts";

type Receipt = { call: { name: string; arguments: unknown }; result: { ok: boolean } };
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const profileOf = (value: unknown): PublicProfile => (isRecord(value) ? structuredClone(value) as PublicProfile : {});

/** The DM's own relation call on this person earlier in the turn (upsert_character with relation). */
function dmRelationThisTurn(shadow: ShadowState, id: string, receipts: readonly Receipt[]): boolean {
  return receipts.some((row) => {
    if (!row.result.ok || row.call.name !== "upsert_character" || !isRecord(row.call.arguments) || row.call.arguments.relation === undefined) return false;
    try { return shadow.resolve(row.call.arguments.ref, ["entities"], "ref").id === id; } catch { return false; }
  });
}

/** Turns a companion: out of the party, relation foe (unless the DM set one this turn), marked, on the foes' side of an
 * active fight. Returns the DM's line, or null when there is nothing to turn (not a companion, or turned already). */
export function turnCompanion(shadow: ShadowState, id: string, ctx: { operationId: string; receipts: readonly Receipt[]; language: string }): string | null {
  const entity = shadow.entity(id);
  if (!entity || entity.kind !== "companion" || id === shadow.hero().id) return null;
  const profile = profileOf(entity.public_profile);
  if (profile.turned) return null;
  const ru = ctx.language === "ru";
  const config = shadow.configuration();
  if (config.controlledEntityIds.includes(id)) {
    config.controlledEntityIds = config.controlledEntityIds.filter((row) => row !== id);
    shadow.setConfiguration(config);
  }
  const kept = dmRelationThisTurn(shadow, id, ctx.receipts) && profile.relation;
  const next: PublicProfile = { ...profile, turned: { from: "companion", op: ctx.operationId },
    ...(kept ? {} : { relation: { group: "foe", note: profile.relation?.note || (ru ? "Обернулась против героя." : "Turned against the hero.") } }) };
  shadow.apply({ family: "entities", id, expectedRevision: entity.revision, values: { public_profile: next as unknown as JsonObject } });
  // the fight: her side is the foes' (the hooks read the side; the battlefield shows her token as a foe)
  const active = shadow.runtime.encounters.find((row) => row.status === "active");
  const row = active ? shadow.runtime.participants.find((p) => p.encounter_id === active.id && p.entity_id === id) : undefined;
  if (row) {
    const combatant = parseCombatant(row.public_resources, { side: "party" });
    if (combatant.side !== "foe") {
      combatant.side = "foe";
      if (!combatant.hp && entity.max_hp) combatant.hp = { current: entity.hp ?? entity.max_hp, max: entity.max_hp };
      shadow.apply({ family: "encounter_participants", id: row.id, expectedRevision: null, values: { public_resources: combatantJson(combatant) } });
    }
  }
  return ru
    ? `${entity.name} обернулась против героя: она больше не в отряде${kept ? "" : ", отношение — враг"}, в бою — на стороне врагов. Если это не так, скажи это через upsert_character (relation, party).`
    : `${entity.name} has turned: out of the party${kept ? "" : ", relation foe"}, on the foes' side of the fight. If that is wrong, say so with upsert_character (relation, party).`;
}

/** The hero's attack on a companion of the party turns her (null when the call is not that). */
export function turnedByAttack(shadow: ShadowState, call: { name: string }, args: Record<string, unknown>, ctx: { operationId: string; receipts: readonly Receipt[]; language: string }): string | null {
  const attack = (call.name === "roll" && args.kind === "attack") || (call.name === "combat" && args.action === "attack");
  if (!attack) return null;
  const ref = (value: unknown) => { try { return shadow.resolve(value, ["entities"], "ref").id; } catch { return null; } };
  const actor = ref(args.actorRef), target = ref(args.targetRef);
  if (!actor || !target || actor !== shadow.hero().id || !shadow.partyIds().includes(target)) return null;
  return turnCompanion(shadow, target, ctx);
}
