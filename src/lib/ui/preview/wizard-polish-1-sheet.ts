// WIZARD_POLISH_1 Part 5 (items 6–10; the journal's first page of items 12–13 is added by Part 4): a synthetic campaign
// for the sheet and inventory checks — the noir sample's records with its hero made a 10th-level wizard (a rod of the
// furnace heart in the main hand, brass goggles on the head, a wand of lightning bolts filed as an accessory in the bag,
// 15 of 15 spells prepared and one more in the book) and a 7th-level fighter companion whose record keeps a
// «perception 4» stat. Every name and number is made up; nothing comes from a real campaign.
import type { CampaignSnapshot, Entity, Item, PinnedFact, Quest } from "../../persistence/contracts.ts";
import type { PlaySnapshot } from "../../gameplay/contracts.ts";
import type { SpellRecord } from "../../inventory/model.ts";
import { universalSlots } from "../../inventory/model.ts";
import { noirSample } from "./stage5-noir.ts";

const ID = (n: number) => `7a7a7a7a-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const POLISH_SHEET_IDS = {
  hero: ID(10), companion: ID(13), heroBag: ID(40), companionBag: ID(43),
  rod: ID(80), goggles: ID(81), wand: ID(82), dagger: ID(83), halberd: ID(84), mail: ID(85),
} as const;

const spell = (name: string, level: number, prepared: boolean, extra: Partial<SpellRecord> = {}): SpellRecord =>
  ({ name, level, known: true, ...(level > 0 ? { prepared } : {}), ...extra });
/** Five cantrips, 15 levelled spells prepared (the class's maximum) and Counterspell in the book, not prepared. */
export const POLISH_SPELLS: SpellRecord[] = [
  spell("Fire Bolt", 0, false, { school: "Evocation", castingTime: "1 action", range: "120 feet", components: "V, S", duration: "Instantaneous",
    saveOrAttack: "Ranged spell attack +11", damage: "2d10 fire", text: "A mote of fire streaks toward a creature or object within range." }),
  spell("Mage Hand", 0, false), spell("Light", 0, false), spell("Prestidigitation", 0, false), spell("Ray of Frost", 0, false),
  spell("Magic Missile", 1, true), spell("Shield", 1, true), spell("Detect Magic", 1, true, { ritual: true }), spell("Mage Armor", 1, true),
  spell("Misty Step", 2, true), spell("Scorching Ray", 2, true), spell("Hold Person", 2, true, { concentration: true }),
  spell("Fireball", 3, true, { castingTime: "1 action", range: "150 feet", components: "V, S, M (a tiny ball of bat guano and sulfur)", duration: "Instantaneous",
    saveOrAttack: "Dexterity save DC 19", damage: "8d6 fire" }),
  spell("Lightning Bolt", 3, true), spell("Dispel Magic", 3, true), spell("Fly", 3, true), spell("Counterspell", 3, false),
  spell("Greater Invisibility", 4, true, { concentration: true }), spell("Wall of Fire", 4, true, { concentration: true }),
  spell("Cone of Cold", 5, true), spell("Wall of Force", 5, true, { concentration: true }),
];

const sheet = (value: Record<string, unknown>) => ({
  schemaVersion: 2, mode: "structured_rpg", background: "", tier: null, skills: [], abilities: [], limitations: [], saves: [], attacks: [],
  speed: "30 feet", armorClass: null, spells: [], preparedMax: null, ...value,
}) as unknown as Entity["character_sheet"];

/** The journal's first page as the paid seed wrote it for the owner-shaped opening (items 12–13; docs/runs/wizard-polish-1/
 * journal-seed-yard.json, Haiku 5.5's answer, run 2) — one open quest and five leads, each pinned. */
export const POLISH_FIRST_PAGE: { kind: "quest" | "thread"; title: string; description: string }[] = [
  { kind: "quest", title: "Find the Missing Coal", description: "The Brassward pays you to find where three crates of the yard's coal went, before the constables do. The choice of how to go about it is yours." },
  { kind: "thread", title: "Unanswered Letter from Saltmarsh", description: "A letter from your sister in Saltmarsh sits unanswered in your coat." },
  { kind: "thread", title: "Forty Crowns to Mother Gale", description: "You owe forty crowns to Mother Gale, the pawnbroker on Lock Street." },
  { kind: "thread", title: "Ambrose Kell, the Dismissing Foreman", description: "You are looking for Ambrose Kell, the foreman who signed your dismissal." },
  { kind: "thread", title: "Three Crates Short", description: "Abel Thorne counts three crates short in the ledger and has counted it twice." },
  { kind: "thread", title: "The Untied Rope", description: "The rope on the last stack is not tied the way a railwayman ties it." },
];

export function polishSheetSnapshot(): CampaignSnapshot {
  const base = noirSample.snapshot();
  const hero = base.entities.find((row) => row.id === POLISH_SHEET_IDS.hero)!;
  const made: Entity = {
    ...hero, name: "Edric Vane", hp: 62, max_hp: 62, conditions: [],
    details: "A lean man of forty in a soot-grey coat, brass goggles pushed up on his brow, a burn scar across the back of his right hand. Former tally clerk of the Brassward yards.",
    stats: {},
    resources: { spell_slots_1: 4, spell_slots_1_max: 4, spell_slots_2: 3, spell_slots_2_max: 3, spell_slots_3: 3, spell_slots_3_max: 3, spell_slots_4: 3, spell_slots_4_max: 3,
      spell_slots_5: 2, spell_slots_5_max: 2, furnace_heart_fireball: 1, furnace_heart_fireball_max: 1, currency_gp: 180 },
    public_profile: { ...(hero.public_profile ?? {}), counterLabels: { furnace_heart_fireball: "Furnace Heart fireball (daily)" } } as Entity["public_profile"],
    equipment_slots: universalSlots("en"),
    character_sheet: sheet({ role: "Wizard, 10th level, School of Evocation", level: 10,
      attributes: { strength: 8, dexterity: 14, constitution: 14, intelligence: 20, wisdom: 12, charisma: 10 },
      skills: ["Arcana +10", "History +10", "Investigation +10", "Perception +5"], saves: ["Intelligence +9", "Wisdom +5"],
      attacks: ["Dagger +6, 1d4+2 piercing"], abilities: ["Arcane Recovery", "Sculpt Spells", "Potent Cantrip", "Empowered Evocation"],
      spells: POLISH_SPELLS, preparedMax: 15 }),
  };
  const companion: Entity = {
    ...hero, id: POLISH_SHEET_IDS.companion, kind: "companion", name: "Brenna Holt", hp: 58, max_hp: 58, conditions: [],
    details: "A broad-shouldered woman with a cropped grey braid and a halberd she calls the Gate. A veteran fighter of the yard watch; owes the hero a debt she will not name.",
    // The record keeps the skill bonus as a stat (the companion's stat block) — the plate shows passive perception from it.
    stats: { perception: 4 }, resources: { second_wind: 1, second_wind_max: 1, action_surge: 1, action_surge_max: 1 },
    public_profile: undefined, equipment_slots: universalSlots("en"),
    character_sheet: sheet({ role: null, level: 7, armorClass: 18,
      attributes: { strength: 18, dexterity: 12, constitution: 16, intelligence: 10, wisdom: 13, charisma: 11 },
      skills: ["Athletics +7", "Perception +4", "Intimidation +3"], saves: ["Strength +7", "Constitution +6"],
      attacks: ["Halberd +7, 1d10+4 slashing, reach"], abilities: ["Second Wind", "Action Surge", "Polearm Master"] }),
  };
  const item = (id: string, value: Partial<Item> & Pick<Item, "name" | "category" | "storage_id">): Item => ({
    id, campaign_id: base.campaign.id, revision: 1, updated_at: base.campaign.updated_at, quantity: 1, description: "", mechanics: "",
    owner_entity_id: null, equipped_entity_id: null, equipped_slot: null, detail: {}, ...value,
  });
  const things: Item[] = [
    item(POLISH_SHEET_IDS.rod, { name: "Rod of the Furnace Heart", category: "focus", storage_id: POLISH_SHEET_IDS.heroBag, owner_entity_id: hero.id,
      equipped_entity_id: hero.id, equipped_slot: "hand", rarity: "magic",
      description: "A black iron rod with a brass pressure gauge set in its grip; an arcane focus. Once per day you can cast fireball from it (1/day).",
      detail: { charges: { value: 1, max: 1 } } as Item["detail"] }),
    item(POLISH_SHEET_IDS.goggles, { name: "Brass goggles", category: "accessory", storage_id: POLISH_SHEET_IDS.heroBag, owner_entity_id: hero.id,
      equipped_entity_id: hero.id, equipped_slot: "head", description: "Smoked lenses in brass cups, a strap of oiled leather." }),
    // Filed as an accessory the way the owner's game filed it; its words name seven charges the record does not keep.
    item(POLISH_SHEET_IDS.wand, { name: "Wand of lightning bolts", category: "accessory", storage_id: POLISH_SHEET_IDS.heroBag, owner_entity_id: hero.id,
      description: "A forked copper wand that smells of storms.", mechanics: "7 charges; regains 1d6+1 expended charges daily at dawn." }),
    item(POLISH_SHEET_IDS.dagger, { name: "Dagger", category: "weapon", storage_id: POLISH_SHEET_IDS.heroBag, owner_entity_id: hero.id, mechanics: "1d4 piercing, finesse, light, thrown" }),
    item(POLISH_SHEET_IDS.halberd, { name: "Halberd", category: "weapon", storage_id: POLISH_SHEET_IDS.companionBag, owner_entity_id: companion.id,
      equipped_entity_id: companion.id, equipped_slot: "hand", mechanics: "1d10 slashing, heavy, reach, two-handed", detail: { hands: 2 } as Item["detail"] }),
    item(POLISH_SHEET_IDS.mail, { name: "Splint mail", category: "armor", storage_id: POLISH_SHEET_IDS.companionBag, owner_entity_id: companion.id,
      equipped_entity_id: companion.id, equipped_slot: "body", mechanics: "AC 17" }),
  ];
  const session = base.publicState.current_session_id ?? null;
  const firstPage: Quest[] = POLISH_FIRST_PAGE.map((row, n) => ({ id: ID(90 + n), campaign_id: base.campaign.id, revision: 1, updated_at: base.campaign.updated_at,
    title: row.title, description: row.description, status: "open", kind: row.kind, detail: { seed: "opening", ...(session ? { sinceSessionId: session } : {}) } }));
  const pins: PinnedFact[] = firstPage.map((row, n) => ({ id: ID(190 + n), text: `${row.title}: ${row.description}`.slice(0, 300),
    source: { kind: "quest", id: row.id }, at: base.campaign.updated_at }));
  return {
    ...base,
    // the yard's names on the noir sample's frame (the screens read the campaign, the current place and session)
    campaign: { ...base.campaign, title: "Greywater", subtitle: "Coal and Fog", pinned_facts: pins },
    locations: base.locations.map((row) => (row.id === base.publicState.current_location_id
      ? { ...row, name: "The Brassward coal yard", description: "A cinder yard on the canal, crates stacked in rows, a steam crane idle over the water." } : row)),
    sessions: base.sessions.map((row) => (row.id === session ? { ...row, title: "Three crates short" } : row)),
    quests: firstPage,
    entities: [made, companion, ...base.entities.filter((row) => row.id !== hero.id && row.kind !== "companion")],
    storages: [...base.storages.map((row) => (row.id === POLISH_SHEET_IDS.heroBag ? { ...row, name: "Edric's satchel" } : row)),
      { id: POLISH_SHEET_IDS.companionBag, campaign_id: base.campaign.id, revision: 1, updated_at: base.campaign.updated_at, name: "Brenna's pack", kind: "companion", entity_id: companion.id }],
    items: [...base.items.filter((row) => row.owner_entity_id !== hero.id), ...things],
  };
}

export function polishSheetPlay(): PlaySnapshot {
  const play = noirSample.play();
  return { ...play, configuration: play.configuration ? { ...play.configuration, presentEntityIds: [POLISH_SHEET_IDS.hero, POLISH_SHEET_IDS.companion] } : play.configuration };
}
