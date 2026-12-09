// WIZARD_POLISH_1 Part 5: the synthetic records the headless wizard walk is answered from (scripts/wizard-polish-1/
// wizard-check.mjs) — a world, the hero the DM «builds» (read through the same tolerant reader as a real answer: a wizard 10
// with a rod of the furnace, brass goggles and a wand of lightning bolts, filed by the DM as accessories the way the
// owner's game filed them), the first adventure and an evening opening. Synthetic texts only; nothing here is sent anywhere.
import type { AdventureCatalog, AdventureCommand, PublicWorld, WorldCatalog } from "../../adventures/contracts.ts";
import type { CreationDraft, CreationInput, OpeningDraft, StartCommand } from "../../adventures/bootstrap-contracts.ts";
import { normalizeHeroDraft } from "../../adventures/hero-draft.ts";

const id = (n: number) => `a1a1a1a1-0000-4000-8f00-${String(n).padStart(12, "0")}`;
export const WIZARD_1_IDS = { world: id(1), worldVersion: id(2), campaign: id(10), hero: id(12), timeline: id(11), adventure: id(20), adventureVersion: id(21) };
const at = "2026-12-08T18:00:00.000Z";

export const wizard1World: PublicWorld = {
  id: WIZARD_1_IDS.world, versionId: WIZARD_1_IDS.worldVersion, version: 1, title: "Greywater",
  premise: "A canal town of coal barges, steam cranes and fog, where the Brassward's constables keep the locks and every crate is counted twice.",
  packVersionIds: [],
};
export const wizard1Worlds: WorldCatalog = { worlds: [wizard1World], packs: [] };

/** The DM's answer for the hero (the shape a real hero draft has). Sixteen prepared spells for a maximum of fifteen. */
export const wizard1HeroAnswer = {
  mode: "structured_rpg", role: "Wizard, 10th level, School of Evocation", level: 10,
  background: "A former tally clerk of the Brassward yards who left with a ledger nobody else could balance.",
  abilities: { strength: 8, dexterity: 14, constitution: 14, intelligence: 20, wisdom: 12, charisma: 10 },
  proficiencyBonus: 4, hp: 62, armorClass: 15, speed: "30 feet",
  saves: ["Intelligence save +9", "Wisdom save +5"],
  skills: ["Arcana +9", "History +9", "Investigation +9", "Perception +5"],
  attacks: ["Quarterstaff: +3 to hit, 1d6−1 bludgeoning", "Fire Bolt: +9 to hit, 2d10 fire"],
  features: ["Arcane Recovery: once a day after a short rest", "Sculpt Spells", "Potent Cantrip", "Empowered Evocation"],
  limitations: ["Short-sighted without his goggles"],
  spells: [
    { name: "Fire Bolt", level: 0, castingTime: "1 action", range: "120 feet", components: "V, S", saveOrAttack: "Ranged spell attack +11", damage: "2d10 fire", text: "A mote of fire at a creature or object." },
    { name: "Mage Hand", level: 0 }, { name: "Light", level: 0 },
    ...["Shield", "Magic Missile", "Detect Magic", "Misty Step", "Scorching Ray", "Fireball", "Counterspell", "Lightning Bolt", "Wall of Fire",
      "Ice Storm", "Cone of Cold", "Wall of Force", "Haste", "Fly", "Dispel Magic"].map((name, index) => ({ name, level: [1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 3, 3, 3][index], prepared: true })),
  ],
  preparedMax: 15,
  items: [
    { name: "Rod of the Furnace Heart", description: "A black iron rod with a brass gauge set in its grip; an arcane focus.\nOnce per day you can cast fireball from it (1/day); it recharges at dawn.", kind: "accessory" },
    { name: "Brass goggles", description: "Tinted lenses on a leather strap, worn on the brow.", kind: "accessory" },
    { name: "Wand of lightning bolts", description: "A forked copper wand. 7 charges; it regains 1d6+1 expended charges daily at dawn.", kind: "accessory" },
    { name: "Quarterstaff", kind: "weapon", slot: "hand", damage: "1d6 bludgeoning", properties: "versatile (1d8)" },
    { name: "Travelling coat", description: "A long oilcloth coat.", kind: "clothing", slot: "body" },
    { name: "Boots", kind: "clothing", slot: "boots" },
    { name: "Spellbook", description: "Bound in oilcloth, sixty pages written.", kind: "gear" },
    { name: "Potion of healing", quantity: 2, kind: "consumable", damage: "2d4+2 hit points" },
  ],
  counters: [
    { key: "spell_slots_1", label: "1st-level slots", value: 4, max: 4 }, { key: "spell_slots_2", label: "2nd-level slots", value: 3, max: 3 },
    { key: "spell_slots_3", label: "3rd-level slots", value: 3, max: 3 }, { key: "spell_slots_4", label: "4th-level slots", value: 3, max: 3 },
    { key: "spell_slots_5", label: "5th-level slots", value: 2, max: 2 }, { key: "hit_dice", label: "Hit dice", value: 10, max: 10 },
  ],
  money: [{ coin: "gp", amount: 140 }, { coin: "sp", amount: 12 }],
  questions: ["Who taught Edric his magic? (optional)"],
};

export const wizard1HeroWords = {
  name: "edric vane",
  description: "Edric Vane, wizard 10 (evocation), INT 20. A former tally clerk of the Brassward yards.\nCarries the Rod of the Furnace Heart (1/day fireball), brass goggles on the brow, a wand of lightning bolts (7 charges).",
  title: "Coal and Fog",
};

/** The hero draft for a propose request (its draft id is the request's id, as the server's is). */
export function wizard1HeroDraft(input: CreationInput): CreationDraft {
  return { kind: "creation", draftId: input.requestId, input, proposal: normalizeHeroDraft(wizard1HeroAnswer, input),
    usage: { model: "claude-opus-5-5", inputTokens: 0, outputTokens: 0, latencyMs: 0 } };
}

/** The campaign's adventures: none before the wizard's adventure step, the prepared one after it. */
export function wizard1Catalog(prepared: { title: string; premise: string; pacing: AdventureCatalog["adventures"][number]["pacing"] } | null, revision = 1): AdventureCatalog {
  const I = WIZARD_1_IDS;
  const adventures: AdventureCatalog["adventures"] = prepared ? [{ id: I.adventure, versionId: I.adventureVersion, previousVersionId: null, version: 1, campaignId: I.campaign,
    timelineId: I.timeline, worldId: I.world, worldVersion: 1, title: prepared.title, premise: prepared.premise, pacing: prepared.pacing, mode: "canon", status: "prepared",
    start: null, completion: null, summary: null, review: null, createdAt: at }] : [];
  return {
    campaignId: I.campaign, timeline: { timelineId: I.timeline, epoch: 1 }, revision, runtimeRevision: revision, expectedHeadId: null,
    worldBinding: { worldId: I.world, worldVersion: 1, title: wizard1World.title }, activeAdventureId: null,
    adventures, history: adventures.map((row) => ({ ...row })), canChange: true, detachedPlayable: false, requiresOpening: true,
  };
}
export const wizard1PreparedFrom = (command: AdventureCommand) => {
  const input = command.input as unknown as { title?: string; premise?: string; pacing?: AdventureCatalog["adventures"][number]["pacing"] };
  return { title: input.title ?? "", premise: input.premise ?? "", pacing: input.pacing ?? { kind: "evening", custom: null } };
};

/** The opening the DM «proposes»: an evening at the yard; the word table reads its hour. */
export function wizard1OpeningDraft(start: StartCommand): OpeningDraft {
  return {
    kind: "opening", draftId: start.input.requestId, command: start, usage: { model: "claude-opus-5-5", inputTokens: 0, outputTokens: 0, latencyMs: 0 },
    proposal: {
      schemaVersion: 1,
      location: { name: "The Brassward coal yard", description: "A cinder yard on the canal, crates stacked in rows, a steam crane idle over the water." },
      situation: "The yard clerk has counted the morning's tally twice and it still comes up three crates short.",
      narration: "Fog lifts off the canal as the lamps come on along the quay. Abel Thorne, the yard clerk, holds the ledger out to you with both hands. «Three crates short, Mr Vane. Three. And the rope on the last stack is not tied the way a railwayman ties it.» Behind you the notice bell rings for the change of shift. What do you do?",
      actors: [
        { name: "Abel Thorne", description: "The yard clerk, thin and careful, afraid for his place.", capabilities: ["Knows every crate on the yard"], limitations: [] },
      ],
      questions: [],
    },
  };
}
