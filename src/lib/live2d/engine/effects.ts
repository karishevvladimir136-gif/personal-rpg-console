// EFFECTS_1 Part 1: one effect record, two views. A spell or a blow is drawn because the rules resolved it and the
// turn recorded it; nothing drawn changes a record. `effectsOf` is the one table from a resolved action — what the
// rules module (src/lib/live2d/battle/rules.ts, through the combat tool) already returns: an attack with its weapon,
// a spell with its school, range, area and damage type, a heal, a condition applied, a fall — to the records every
// view draws the same way (the battle map from above, the room at eye level). `turnActions` reads those actions back
// from the turn's committed records (the fight's log lines, each combatant's conditions, hit points and cell), so the
// effects enter the battle state through the same bridge as everything else. Pure, client-safe, no randomness.
import type { Field } from "../battle/contracts.ts";
import type { Fighter } from "../battle/battlefield.ts";
import { gridPath, WALK_MS } from "./walk.ts";

export type EffectKind = "projectile" | "burst" | "area" | "lunge" | "glow" | "mark" | "fall" | "move";
export const EFFECT_KINDS: EffectKind[] = ["projectile", "burst", "area", "lunge", "glow", "mark", "fall", "move"];
export type EffectElement = "fire" | "cold" | "lightning" | "acid" | "force" | "radiant" | "necrotic" | "poison" | "thunder" | "steel" | "none";
export const EFFECT_ELEMENTS: EffectElement[] = ["fire", "cold", "lightning", "acid", "force", "radiant", "necrotic", "poison", "thunder", "steel", "none"];
export type EffectResult = "hit" | "miss" | "save" | "half" | "down";
export type EffectCell = [number, number];
/** An end of an effect: a person (an entity id — or the fight's participant id when the person has no record) or a cell. */
export type EffectEnd = { entity: string } | { cell: EffectCell };
export type AreaShape = "cone" | "line" | "circle" | "square";
/** An area template as the SRD names it: its shape and size in feet; `origin` self (it starts at the caster, toward
 * `to`) or point (it is centred on `to`). */
export type EffectArea = { shape: AreaShape; feet: number; origin: "self" | "point" };
/** The five condition marks drawn beside a figure (procedural glyphs). */
export type MarkGlyph = "prone" | "burning" | "blinded" | "poisoned" | "grappled";
export const MARK_GLYPHS: MarkGlyph[] = ["prone", "burning", "blinded", "poisoned", "grappled"];

/** One drawn effect. `strength` 1–3 (a light blow, a solid one, a crit or a big spell); `duration` in seconds (null: a
 * mark, drawn while its condition is on record); `delay` in seconds after the turn's effects start (a sequence: the
 * dart flies, then it bursts, then the target falls); `mark`: which glyph, for a mark. */
export type EffectRecord = {
  kind: EffectKind; from: EffectEnd | null; to: EffectEnd; area: EffectArea | null; element: EffectElement;
  strength: 1 | 2 | 3; duration: number | null; result: EffectResult | null; delay: number; mark?: MarkGlyph;
  /** MERGE_PLAY_2B: a move's cells, from its first to its last (TWO_HANDS_1's walk), when the record has them. */
  path?: EffectCell[];
};

// --- the resolved actions: what the rules module and the combat tool already return -------------------------------
/** A person: an entity id, or the fight's participant id. */
export type Ref = string;
export type AttackHit = { hit: boolean; crit: boolean; damage: number };
export type ResolvedAction =
  /** `combat attack` / an attack roll with its weapon: one row per attack made (count), melee or ranged. */
  | { type: "attack"; actor: Ref; target: Ref; weapon: string | null; ranged: boolean; damageType: string | null; hits: AttackHit[] }
  /** A spell: its name (the school, range, area and element come from the table), the point aimed at (area spells), and
   * how each creature fared — hit (an attack spell hit, or a failed save), miss, save (no effect), half (saved for half). */
  | { type: "spell"; actor: Ref; spell: string; at?: EffectCell | null; damageType?: string | null; heals?: boolean;
      targets: { ref: Ref; result: "hit" | "miss" | "save" | "half"; damage?: number }[] }
  | { type: "heal"; actor: Ref | null; target: Ref; amount: number; spell?: string | null }
  | { type: "condition"; target: Ref; add: string[]; remove: string[] }
  | { type: "down"; target: Ref; dead: boolean }
  | { type: "move"; actor: Ref; from: EffectCell; to: EffectCell; path?: EffectCell[] };

// --- the table ------------------------------------------------------------------------------------------------------
/** How a spell reaches: a missile from the caster; a touch (the caster's lunge); on the target where it stands; an area
 * at a point (with a bead flown there first for the fireball kind); an area from the caster; a healing or a blessing. */
export type Delivery = "projectile" | "touch" | "target" | "area-point" | "area-self" | "heal" | "buff";
export type SpellRow = { key: string; names: RegExp; level: number; school: string; delivery: Delivery; element: EffectElement;
  area?: EffectArea; darts?: number; bead?: boolean; mark?: MarkGlyph };
const S = (key: string, names: RegExp, level: number, school: string, delivery: Delivery, element: EffectElement, more: Partial<SpellRow> = {}): SpellRow =>
  ({ key, names, level, school, delivery, element, ...more });
const circle = (feet: number, origin: "self" | "point" = "point"): EffectArea => ({ shape: "circle", feet, origin });
const cone = (feet: number): EffectArea => ({ shape: "cone", feet, origin: "self" });
const line = (feet: number): EffectArea => ({ shape: "line", feet, origin: "self" });
const square = (feet: number, origin: "self" | "point" = "point"): EffectArea => ({ shape: "square", feet, origin });

/** The SRD spells that are drawn, by their English and Russian names (whole phrase, any case). The order matters only
 * where one name contains another (the more specific first). */
export const SPELLS: SpellRow[] = [
  // cantrips
  S("fire-bolt", /fire\s*bolt|огненн\p{L}*\s+(?:луч|снаряд|стрел)/iu, 0, "evocation", "projectile", "fire"),
  S("ray-of-frost", /ray\s+of\s+frost|луч\p{L}*\s+(?:холода|мороза)/iu, 0, "evocation", "projectile", "cold"),
  S("eldritch-blast", /eldritch\s+blast|мистическ\p{L}*\s+заряд|потусторонн\p{L}*\s+(?:взрыв|заряд)/iu, 0, "evocation", "projectile", "force"),
  S("chill-touch", /chill\s+touch|леденящ\p{L}*\s+(?:касани|прикосновени)/iu, 0, "necromancy", "projectile", "necrotic"),
  S("produce-flame", /produce\s+flame|сотворени\p{L}*\s+пламени|созда\p{L}*\s+пламени/iu, 0, "conjuration", "projectile", "fire"),
  S("shocking-grasp", /shocking\s+grasp|электрошок|шокирующ\p{L}*\s+хватк/iu, 0, "evocation", "touch", "lightning"),
  S("sacred-flame", /sacred\s+flame|священн\p{L}*\s+пламя/iu, 0, "evocation", "target", "radiant"),
  S("toll-the-dead", /toll\s+the\s+dead|похоронн\p{L}*\s+звон/iu, 0, "necromancy", "target", "necrotic"),
  S("acid-splash", /acid\s+splash|брызги\s+кислоты|кислотн\p{L}*\s+брызг/iu, 0, "conjuration", "target", "acid"),
  S("poison-spray", /poison\s+spray|ядовит\p{L}*\s+брызг/iu, 0, "conjuration", "target", "poison"),
  S("vicious-mockery", /vicious\s+mockery|злая\s+насмешка|язвительн\p{L}*\s+насмешк/iu, 0, "enchantment", "target", "none"),
  S("thorn-whip", /thorn\s+whip|терновый\s+кнут|шипаст\p{L}*\s+плет/iu, 0, "transmutation", "projectile", "steel"),
  // level 1
  S("magic-missile", /magic\s+missile|волшебн\p{L}*\s+стрел|магическ\p{L}*\s+стрел/iu, 1, "evocation", "projectile", "force", { darts: 3 }),
  S("burning-hands", /burning\s+hands|огненн\p{L}*\s+ладон|горящ\p{L}*\s+рук/iu, 1, "evocation", "area-self", "fire", { area: cone(15) }),
  S("thunderwave", /thunder\s*wave|волна\s+грома|громов\p{L}*\s+волн/iu, 1, "evocation", "area-self", "thunder", { area: square(15, "self") }),
  S("guiding-bolt", /guiding\s+bolt|направленн\p{L}*\s+снаряд|путеводн\p{L}*\s+(?:снаряд|стрел)/iu, 1, "evocation", "projectile", "radiant"),
  S("chromatic-orb", /chromatic\s+orb|цветн\p{L}*\s+шар|хроматическ\p{L}*\s+сфер/iu, 1, "evocation", "projectile", "none"),
  S("witch-bolt", /witch\s+bolt|ведьмин\p{L}*\s+(?:снаряд|стрел|молни)/iu, 1, "evocation", "projectile", "lightning"),
  S("ice-knife", /ice\s+knife|ледян\p{L}*\s+(?:нож|кинжал)/iu, 1, "conjuration", "projectile", "cold", { area: circle(5) }),
  S("inflict-wounds", /inflict\s+wounds|нанесени\p{L}*\s+ран|причинени\p{L}*\s+ран/iu, 1, "necromancy", "touch", "necrotic"),
  S("hellish-rebuke", /hellish\s+rebuke|адск\p{L}*\s+возмезди/iu, 1, "evocation", "target", "fire"),
  S("cure-wounds", /cure\s+wounds|лечени\p{L}*\s+ран|исцелени\p{L}*\s+ран/iu, 1, "evocation", "heal", "radiant"),
  S("healing-word", /healing\s+word|лечащ\p{L}*\s+слов|исцеляющ\p{L}*\s+слов/iu, 1, "evocation", "heal", "radiant"),
  S("sleep", /^(?:sleep|усыплени\p{L}*|сон)$/iu, 1, "enchantment", "area-point", "none", { area: circle(20) }),
  S("entangle", /entangle|опутывани|опутать/iu, 1, "conjuration", "area-point", "none", { area: square(20), mark: "grappled" }),
  S("faerie-fire", /faerie\s+fire|огонь\s+фей|волшебн\p{L}*\s+огон/iu, 1, "evocation", "area-point", "radiant", { area: square(20) }),
  S("bless", /^(?:bless|благословени\p{L}*)$/iu, 1, "enchantment", "buff", "radiant"),
  S("shield", /^(?:shield|щит)$/iu, 1, "abjuration", "buff", "force"),
  S("mage-armor", /mage\s+armou?r|доспех\p{L}*\s+маг/iu, 1, "abjuration", "buff", "force"),
  // level 2
  S("scorching-ray", /scorching\s+ray|палящ\p{L}*\s+луч/iu, 2, "evocation", "projectile", "fire", { darts: 3 }),
  S("acid-arrow", /acid\s+arrow|кислотн\p{L}*\s+стрел/iu, 2, "evocation", "projectile", "acid"),
  S("shatter", /^(?:shatter|дребезги|раскалывани\p{L}*)$/iu, 2, "evocation", "area-point", "thunder", { area: circle(10) }),
  S("moonbeam", /moonbeam|лунн\p{L}*\s+луч/iu, 2, "evocation", "area-point", "radiant", { area: circle(5) }),
  S("flaming-sphere", /flaming\s+sphere|пылающ\p{L}*\s+шар|огненн\p{L}*\s+сфер/iu, 2, "conjuration", "area-point", "fire", { area: circle(5) }),
  S("web", /^(?:web|паутина)$/iu, 2, "conjuration", "area-point", "none", { area: square(20), mark: "grappled" }),
  S("gust-of-wind", /gust\s+of\s+wind|порыв\p{L}*\s+ветра/iu, 2, "evocation", "area-self", "none", { area: line(60) }),
  S("spiritual-weapon", /spiritual\s+weapon|духовн\p{L}*\s+оружи/iu, 2, "evocation", "touch", "force"),
  S("blindness", /blindness|слепот/iu, 2, "necromancy", "target", "necrotic", { mark: "blinded" }),
  S("ray-of-sickness", /ray\s+of\s+sickness|луч\p{L}*\s+болезни/iu, 1, "necromancy", "projectile", "poison", { mark: "poisoned" }),
  S("prayer-of-healing", /prayer\s+of\s+healing|молитв\p{L}*\s+(?:лечения|исцеления)/iu, 2, "evocation", "heal", "radiant"),
  // level 3
  S("fireball", /fire\s*ball|огненн\p{L}*\s+шар/iu, 3, "evocation", "area-point", "fire", { area: circle(20), bead: true }),
  S("lightning-bolt", /lightning\s+bolt|^молни\p{L}*$|удар\p{L}*\s+молни/iu, 3, "evocation", "area-self", "lightning", { area: line(100) }),
  S("call-lightning", /call\s+lightning|призыв\p{L}*\s+молни/iu, 3, "conjuration", "area-point", "lightning", { area: circle(5) }),
  S("spirit-guardians", /spirit\s+guardians|духовн\p{L}*\s+страж/iu, 3, "conjuration", "area-self", "radiant", { area: circle(15, "self") }),
  S("vampiric-touch", /vampiric\s+touch|вампирск\p{L}*\s+(?:касани|прикосновени)/iu, 3, "necromancy", "touch", "necrotic"),
  S("stinking-cloud", /stinking\s+cloud|зловонн\p{L}*\s+облак/iu, 3, "conjuration", "area-point", "poison", { area: circle(20), mark: "poisoned" }),
  S("mass-healing-word", /mass\s+healing\s+word|массов\p{L}*\s+лечащ\p{L}*\s+слов/iu, 3, "evocation", "heal", "radiant"),
  S("revivify", /revivify|оживлени/iu, 3, "necromancy", "heal", "radiant"),
  // level 4+
  S("ice-storm", /ice\s+storm|^град$|ледян\p{L}*\s+бур/iu, 4, "evocation", "area-point", "cold", { area: circle(20) }),
  S("blight", /^(?:blight|увядани\p{L}*|усыхани\p{L}*)$/iu, 4, "necromancy", "target", "necrotic"),
  S("cone-of-cold", /cone\s+of\s+cold|конус\p{L}*\s+холода/iu, 5, "evocation", "area-self", "cold", { area: cone(60) }),
  S("flame-strike", /flame\s+strike|небесн\p{L}*\s+огон|удар\p{L}*\s+пламени/iu, 5, "evocation", "area-point", "radiant", { area: circle(10) }),
  S("cloudkill", /cloudkill|смертельн\p{L}*\s+облак|облак\p{L}*\s+смерти/iu, 5, "conjuration", "area-point", "poison", { area: circle(20), mark: "poisoned" }),
  S("mass-cure-wounds", /mass\s+cure\s+wounds|массов\p{L}*\s+лечени\p{L}*\s+ран/iu, 5, "evocation", "heal", "radiant"),
  S("disintegrate", /disintegrat|распад|дезинтеграц/iu, 6, "transmutation", "projectile", "force"),
  S("chain-lightning", /chain\s+lightning|цепн\p{L}*\s+молни/iu, 6, "evocation", "projectile", "lightning"),
  S("harm", /^(?:harm|вред|причинени\p{L}*\s+вреда)$/iu, 6, "necromancy", "target", "necrotic"),
  S("heal", /^(?:heal|исцелени\p{L}*|полное\s+исцеление)$/iu, 6, "evocation", "heal", "radiant"),
  S("finger-of-death", /finger\s+of\s+death|перст\p{L}*\s+смерти|палец\s+смерти/iu, 7, "necromancy", "target", "necrotic"),
  S("delayed-blast-fireball", /delayed\s+blast\s+fireball|отсроченн\p{L}*\s+огненн\p{L}*\s+шар/iu, 7, "evocation", "area-point", "fire", { area: circle(20), bead: true }),
  S("sunburst", /sunburst|солнечн\p{L}*\s+вспышк/iu, 8, "evocation", "area-point", "radiant", { area: circle(60), mark: "blinded" }),
  S("meteor-swarm", /meteor\s+swarm|метеоритн\p{L}*\s+дожд|рой\s+метеор/iu, 9, "evocation", "area-point", "fire", { area: circle(40), bead: true }),
];
// The delayed fireball and the mass heals are written before the plain ones, so the more specific name wins.
const SPELL_ORDER = [...SPELLS].sort((a, b) => Number(/mass|delayed|prayer/.test(b.key)) - Number(/mass|delayed|prayer/.test(a.key)));

/** The table's row for a spell named in a record, or null (an unknown spell: the fallback). */
export function spellOf(name: string | null | undefined): SpellRow | null {
  const text = (name ?? "").trim().replace(/\s+/g, " ");
  if (!text) return null;
  return SPELL_ORDER.find((row) => row.names.test(text)) ?? null;
}

/** The damage types, read from a record's word in English or Russian (the rules module's own reading, rules.ts). */
const DAMAGE: [EffectElement, RegExp][] = [
  ["fire", /^(fire|огон|огн|пламен)/iu], ["cold", /^(cold|холод|мороз|лед|лёд|ледян)/iu], ["lightning", /^(lightning|молни|электр)/iu],
  ["thunder", /^(thunder|гром|звук)/iu], ["acid", /^(acid|кисл)/iu], ["poison", /^(poison|яд|отрав)/iu], ["necrotic", /^(necrot|некрот)/iu],
  ["radiant", /^(radiant|излуч|свят|светом)/iu], ["force", /^(force|сил(ов|ой|а\b))/iu], ["none", /^(psychic|психи)/iu],
  ["steel", /^(slash|рубящ|руб|pierc|колющ|кол|bludgeon|дробящ|дроб)/iu],
];
/** The element of a damage type word (slashing, piercing, bludgeoning: steel; psychic or unknown: none). */
export function elementOf(damageType: string | null | undefined): EffectElement | null {
  const word = (damageType ?? "").trim();
  if (!word) return null;
  return DAMAGE.find(([, pattern]) => pattern.test(word))?.[0] ?? null;
}

/** The marks a fight's condition words name (English and Russian; restrained draws as grappled). */
const MARK_WORDS: [MarkGlyph, RegExp][] = [
  ["prone", /prone|лежит|ничком|сбит\p{L}*\s+с\s+ног|поверж|повален/iu],
  ["burning", /burning|on fire|горит|в огне|подожж|охвачен\p{L}*\s+огн/iu],
  ["blinded", /blind|слеп/iu],
  ["poisoned", /poison|отравл/iu],
  ["grappled", /grappl|restrain|схвачен|захвачен|скован|опутан/iu],
];
export function markOf(condition: string): MarkGlyph | null {
  return MARK_WORDS.find(([, pattern]) => pattern.test(condition))?.[0] ?? null;
}
export function marksOf(conditions: readonly string[]): MarkGlyph[] {
  return MARK_GLYPHS.filter((glyph) => conditions.some((word) => markOf(word) === glyph));
}

/** The ranged words of a weapon or a log line (a shot, an arrow, a bow, a crossbow, a sling, a thrown thing). */
export const RANGED_WORDS = /выстрел|стрел[ауыо]?(?![\p{L}])|стрелой|shot|shoot|arrow|bow\b|лук|арбалет|crossbow|sling|праща|дротик|javelin|dart|bolt\b|болт|метательн|thrown|бросок|бросает/iu;
/** Natural attacks: a lunge with no steel (a bite, a claw). */
const NATURAL = /bite|claw|slam|gore|tail|talon|fist|кус|укус|когт|клык|бодн|хвост|лап|кулак/iu;

// --- durations (seconds) ----------------------------------------------------------------------------------------------
/** How long a burst of each element is drawn: fire 2 s (flame, light, smoke that decays), cold lingers 3 s, lightning a
 * 0.2 s flash, force a 0.6 s ring, … */
export const BURST_SECONDS: Record<EffectElement, number> = { fire: 2, cold: 3, lightning: 0.2, force: 0.6, acid: 1.5, radiant: 1, necrotic: 1.2, poison: 2, thunder: 0.5, steel: 0.25, none: 0.4 };
export const PROJECTILE_SECONDS = 0.3, LUNGE_SECONDS = 0.25, GLOW_SECONDS = 1, FALL_SECONDS = 0.4, TEMPLATE_SECONDS = 0.5;
/** A walk: 0.12 s a cell, 0.3 s at least, 1.5 s at most (a straight tween until TWO_HANDS_1's walk lands). */
export const moveSeconds = (from: EffectCell, to: EffectCell) => Math.min(1.5, Math.max(0.3, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.12));
/** MERGE_PLAY_2B: a walk along its path — TWO_HANDS_1's quarter second a cell (walk.ts), 0.3 s at least. */
export const walkSeconds = (path: readonly EffectCell[]) => Math.max(0.3, ((path.length - 1) * WALK_MS.cell) / 1000);
/** Where a move has its walker at k (0..1 through the effect), eased: along the path's cells when the record has one
 * (TWO_HANDS_1's walk), else the straight tween from cell to cell. In cells (a cell's corner, as the record's x, y). */
export function moveAt(effect: Pick<EffectRecord, "from" | "to" | "path">, k: number): [number, number] {
  const c = Math.max(0, Math.min(1, k)), e = c * c * (3 - 2 * c);
  const from = effect.from && "cell" in effect.from ? effect.from.cell : null, to = "cell" in effect.to ? effect.to.cell : null;
  if (!from || !to) return to ?? [0, 0];
  const path = effect.path && effect.path.length > 1 ? effect.path : [from, to];
  const s = e * (path.length - 1), i = Math.min(path.length - 2, Math.floor(s)), f = s - i;
  return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
}
const strengthOf = (damage: number | null | undefined, crit = false, level = 0): 1 | 2 | 3 =>
  crit || (damage ?? 0) >= 15 || level >= 3 ? 3 : (damage ?? 0) >= 7 || level >= 1 ? 2 : 1;
const who = (ref: Ref): EffectEnd => ({ entity: ref });
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The table: one resolved action → the records drawn for it, each with its delay from the action's start. */
export function effectsOf(action: ResolvedAction): EffectRecord[] {
  const out: EffectRecord[] = [];
  const add = (record: Omit<EffectRecord, "delay"> & { delay?: number }) => out.push({ ...record, delay: round3(record.delay ?? 0) });
  switch (action.type) {
    case "move":
      add({ kind: "move", from: { cell: action.from }, to: { cell: action.to }, area: null, element: "none", strength: 1,
        duration: action.path && action.path.length > 2 ? walkSeconds(action.path) : moveSeconds(action.from, action.to), result: null,
        ...(action.path && action.path.length > 2 ? { path: action.path.map(([x, y]) => [x, y] as EffectCell) } : {}) });
      break;
    case "down":
      add({ kind: "fall", from: null, to: who(action.target), area: null, element: "none", strength: action.dead ? 3 : 2, duration: FALL_SECONDS, result: "down" });
      break;
    case "heal": {
      const row = spellOf(action.spell);
      add({ kind: "glow", from: action.actor ? who(action.actor) : null, to: who(action.target), area: null, element: row?.element === "radiant" || !row ? "radiant" : row.element,
        strength: strengthOf(action.amount), duration: GLOW_SECONDS, result: "hit" });
      break;
    }
    case "condition":
      for (const word of action.add) {
        const glyph = markOf(word);
        if (glyph && !out.some((row) => row.mark === glyph)) add({ kind: "mark", from: null, to: who(action.target), area: null, element: "none", strength: 1, duration: null, result: null, mark: glyph });
      }
      break;
    case "attack": {
      const typed = elementOf(action.damageType);
      const element: EffectElement = typed && typed !== "none" ? typed : "steel";
      const ranged = action.ranged;
      const natural = NATURAL.test(action.weapon ?? "");
      const hits = action.hits.length ? action.hits : [{ hit: false, crit: false, damage: 0 }];
      hits.forEach((row, i) => {
        const start = i * (ranged ? 0.2 : LUNGE_SECONDS + 0.05);
        const result: EffectResult = row.hit ? "hit" : "miss";
        const strength = strengthOf(row.damage, row.crit);
        if (ranged) add({ kind: "projectile", from: who(action.actor), to: who(action.target), area: null, element, strength, duration: PROJECTILE_SECONDS, result, delay: start });
        else add({ kind: "lunge", from: who(action.actor), to: who(action.target), area: null, element: natural ? "none" : element, strength, duration: LUNGE_SECONDS, result, delay: start });
        if (row.hit) add({ kind: "burst", from: who(action.actor), to: who(action.target), area: null, element, strength, duration: BURST_SECONDS[element], result,
          delay: start + (ranged ? PROJECTILE_SECONDS : LUNGE_SECONDS / 2) });
      });
      break;
    }
    case "spell":
      out.push(...spellEffects(action));
      break;
  }
  return out;
}

/** A spell: by the table's row; an unknown spell falls back to a burst of its element at each target (a glow if it heals). */
function spellEffects(action: Extract<ResolvedAction, { type: "spell" }>): EffectRecord[] {
  const out: EffectRecord[] = [];
  const add = (record: Omit<EffectRecord, "delay"> & { delay?: number }) => out.push({ ...record, delay: round3(record.delay ?? 0) });
  const row = spellOf(action.spell);
  const typed = elementOf(action.damageType);
  // a row whose element is «none» takes the record's damage type when it names one (chromatic orb); a missile with
  // none named is force; an unknown spell is its damage type's, else force
  const element: EffectElement = !row ? typed ?? "force" : row.element !== "none" ? row.element : typed ?? (row.delivery === "projectile" ? "force" : "none");
  const targets = action.targets.length ? action.targets : [];
  const strengthFor = (damage?: number) => strengthOf(damage, false, row?.level ?? 1);
  const markFor = (ref: Ref, result: string, delay: number) => {
    if (row?.mark && (result === "hit")) add({ kind: "mark", from: null, to: who(ref), area: null, element: "none", strength: 1, duration: null, result: null, mark: row.mark, delay });
  };
  // the fallbacks (no row): a heal glows; a spell with an element bursts on each target; else a glow on each target
  if (!row) {
    const heals = action.heals === true;
    for (const target of targets) {
      if (heals) add({ kind: "glow", from: who(action.actor), to: who(target.ref), area: null, element: "radiant", strength: strengthFor(target.damage), duration: GLOW_SECONDS, result: "hit" });
      else if (target.result !== "miss" && target.result !== "save") add({ kind: "burst", from: who(action.actor), to: who(target.ref), area: null, element: typed ?? "force", strength: strengthFor(target.damage),
        duration: BURST_SECONDS[typed ?? "force"], result: target.result });
    }
    if (!heals && !targets.length && action.at) add({ kind: "burst", from: who(action.actor), to: { cell: action.at }, area: null, element: typed ?? "force", strength: 2, duration: BURST_SECONDS[typed ?? "force"], result: "hit" });
    return out;
  }
  switch (row.delivery) {
    case "projectile": {
      const darts = row.darts ?? 1;
      // the darts are split over the targets in turn (magic missile's three darts at one or three creatures)
      const shots = targets.length ? Array.from({ length: Math.max(darts, targets.length) }, (_, i) => targets[i % targets.length]) : [];
      shots.forEach((target, i) => {
        const start = i * 0.1;
        const result = target.result === "half" ? "half" : target.result;
        const landed = result === "hit" || result === "half";
        add({ kind: "projectile", from: who(action.actor), to: who(target.ref), area: null, element, strength: strengthFor(target.damage), duration: PROJECTILE_SECONDS, result, delay: start });
        if (landed) add({ kind: "burst", from: who(action.actor), to: who(target.ref), area: null, element, strength: darts > 1 ? 1 : strengthFor(target.damage),
          duration: Math.min(BURST_SECONDS[element], darts > 1 ? 0.6 : 9), result, delay: start + PROJECTILE_SECONDS });
        if (landed && i === shots.length - 1) markFor(target.ref, "hit", start + PROJECTILE_SECONDS);
      });
      // ice knife: the shard bursts in a 5-ft circle round the target, hit or miss
      if (row.area && targets[0]) add({ kind: "area", from: who(targets[0].ref), to: who(targets[0].ref), area: row.area, element, strength: 2,
        duration: TEMPLATE_SECONDS + BURST_SECONDS[element], result: "hit", delay: PROJECTILE_SECONDS });
      break;
    }
    case "touch":
      for (const target of targets) {
        const landed = target.result === "hit" || target.result === "half";
        add({ kind: "lunge", from: who(action.actor), to: who(target.ref), area: null, element, strength: strengthFor(target.damage), duration: LUNGE_SECONDS, result: target.result });
        if (landed) add({ kind: "burst", from: who(action.actor), to: who(target.ref), area: null, element, strength: strengthFor(target.damage), duration: BURST_SECONDS[element], result: target.result, delay: LUNGE_SECONDS / 2 });
      }
      break;
    case "target":
      targets.forEach((target, i) => {
        if (target.result === "miss" || target.result === "save") return;
        add({ kind: "burst", from: who(action.actor), to: who(target.ref), area: null, element, strength: strengthFor(target.damage), duration: BURST_SECONDS[element], result: target.result, delay: i * 0.1 });
        markFor(target.ref, target.result, i * 0.1);
      });
      break;
    case "area-point":
    case "area-self": {
      const at: EffectEnd | null = row.delivery === "area-self" ? (action.at ? { cell: action.at } : targets[0] ? who(targets[0].ref) : null)
        : action.at ? { cell: action.at } : targets[0] ? who(targets[0].ref) : null;
      if (!at) break;
      let start = 0;
      if (row.bead) { add({ kind: "projectile", from: who(action.actor), to: at, area: null, element, strength: 2, duration: PROJECTILE_SECONDS, result: "hit" }); start = PROJECTILE_SECONDS; }
      add({ kind: "area", from: who(action.actor), to: at, area: row.area!, element, strength: row.level >= 3 ? 3 : 2, duration: TEMPLATE_SECONDS + BURST_SECONDS[element], result: "hit", delay: start });
      for (const target of targets) markFor(target.ref, target.result, start + TEMPLATE_SECONDS);
      break;
    }
    case "heal":
    case "buff":
      for (const target of targets.length ? targets : [{ ref: action.actor, result: "hit" as const }]) {
        add({ kind: "glow", from: who(action.actor), to: who(target.ref), area: null, element: row.element, strength: strengthFor(target.damage), duration: GLOW_SECONDS, result: "hit" });
      }
      break;
  }
  return out;
}

/** The fallbacks for what the table does not name, in the order they are tried — the report lists them. */
export const FALLBACKS = [
  "an unknown spell that heals: a glow on each target",
  "an unknown spell with a damage type: a burst of that element on each target it touched (none on a miss or a save)",
  "an unknown spell with no damage type: a force burst on each target",
  "an unknown spell aimed at a cell with no target: a burst of its element there",
  "a weapon with no damage type: steel; a damage type the table does not know (psychic): none",
  "a natural attack (bite, claw): a lunge with no steel",
  "a condition word with no mark: nothing drawn (it stays a word in the ribbon)",
  "an attack line with no target named: the nearest person on the other side",
  "an attack line with no hit or miss word: a miss",
  "an area spell's point, which the records do not keep: the cell nearest the middle of the creatures it caught",
] as const;

// --- a turn's actions as a sequence --------------------------------------------------------------------------------
/** The records of a turn's actions in order: each action starts when the one before it has landed (its last record's
 * start, plus a beat), so a dart, a burst and a fall read one after another. */
export function effectsOfTurn(actions: readonly ResolvedAction[]): EffectRecord[] {
  const out: EffectRecord[] = [];
  let cursor = 0;
  const marked = new Set<string>();
  // the turn's moves start together (the walks), then each blow and spell in the order the log has them
  const moves = actions.filter((row) => row.type === "move");
  for (const action of moves) out.push(...effectsOf(action));
  if (moves.length) cursor = round3(Math.max(...out.map((row) => row.delay + (row.duration ?? 0))) + 0.15);
  for (const action of actions) {
    if (action.type === "move") continue;
    // a mark is drawn once a turn per person and glyph (a spell's mark and the condition the bookkeeper recorded for it)
    const rows = effectsOf(action).filter((row) => {
      if (row.kind !== "mark") return true;
      const key = `${JSON.stringify(row.to)}:${row.mark}`;
      if (marked.has(key)) return false;
      marked.add(key);
      return true;
    });
    if (!rows.length) continue;
    for (const row of rows) out.push({ ...row, delay: round3(row.delay + cursor) });
    const landed = Math.max(...rows.map((row) => row.delay + (row.kind === "move" ? row.duration ?? 0 : row.kind === "projectile" ? PROJECTILE_SECONDS : row.kind === "lunge" ? LUNGE_SECONDS : 0.1)));
    cursor = round3(cursor + landed + 0.15);
  }
  return out;
}

// --- the bridge: the turn's committed records → its resolved actions ----------------------------------------------------
/** A fight as the records hold it after a commit: the field (with its log) and every fighter. `hp`: a fighter's hit points
 * where the records keep them (the party's live on their entity), as engineBattleState reads them. */
export type FightRecords = { field: Field; fighters: readonly Fighter[]; hp?: (fighter: Fighter) => { current: number; max: number } | null };
const refOf = (fighter: Fighter): Ref => fighter.entityId ?? fighter.participantId;
const cellOf = (fighter: Fighter | undefined): EffectCell | null => (fighter && fighter.placement.x !== null && fighter.placement.y !== null ? [fighter.placement.x, fighter.placement.y] : null);
const DOWN_WORDS = /dead|unconscious|dying|мертв|без сознания|при смерти/iu;
const MISS = /промах|miss/iu, HIT = /попал|hit|урон|damage|крит|crit|добит|finished/iu, CRIT = /крит|crit/iu;

/** The new log lines of a commit: the lines after the longest run the two logs share (the log keeps its last 40). */
export function newLogLines(before: Field["log"], after: Field["log"]): Field["log"] {
  const same = (a: Field["log"][number], b: Field["log"][number]) => a.round === b.round && a.actor === b.actor && a.what === b.what && a.result === b.result;
  for (let m = Math.min(before.length, after.length); m > 0; m--) {
    const tail = before.slice(before.length - m);
    if (tail.every((row, i) => same(row, after[i]))) return after.slice(m);
  }
  return after.slice();
}

/** A person named in a log line: the fighter whose name is the words (or starts them, as declension leaves the stem). */
function fighterNamed(fighters: readonly Fighter[], words: string): Fighter | null {
  const text = words.trim().toLocaleLowerCase();
  if (!text) return null;
  const exact = fighters.find((row) => row.name.toLocaleLowerCase() === text);
  if (exact) return exact;
  const stem = (word: string) => word.slice(0, Math.max(3, word.length - 2));
  return fighters.find((row) => { const name = row.name.toLocaleLowerCase(); return text.startsWith(stem(name)) || name.startsWith(stem(text)); }) ?? null;
}

/** The actions a commit resolved, read from the records: the moves (a fighter's cell changed), each new log line (an
 * attack or a spell — by the table when its words name a spell), the falls (a fighter newly dead, unconscious or
 * dying), the conditions added, and the heals (hit points up with no blow on the line). */
export function turnActions(before: FightRecords, after: FightRecords): ResolvedAction[] {
  const actions: ResolvedAction[] = [];
  const prior = new Map(before.fighters.map((row) => [row.participantId, row]));
  /** How near two people came this turn, in cells: the least of their distances before and after the commit. */
  const apart = (a: Fighter, b: Fighter) => {
    const as = [cellOf(a), cellOf(prior.get(a.participantId))].filter((cell): cell is EffectCell => !!cell);
    const bs = [cellOf(b), cellOf(prior.get(b.participantId))].filter((cell): cell is EffectCell => !!cell);
    return Math.min(Infinity, ...as.flatMap((x) => bs.map((y) => dist(x, y))));
  };
  // moves first: a fighter moves on their turn before they strike
  for (const fighter of after.fighters) {
    const was = cellOf(prior.get(fighter.participantId)), now = cellOf(fighter);
    if (was && now && (was[0] !== now[0] || was[1] !== now[1])) actions.push({ type: "move", actor: refOf(fighter), from: was, to: now });
  }
  // the log's new lines: who did what to whom
  for (const row of newLogLines(before.field.log, after.field.log)) {
    const actor = fighterNamed(after.fighters, row.actor);
    if (!actor) continue;
    const named = /→\s*(.+)$/u.exec(row.result)?.[1] ?? "";
    let target = fighterNamed(after.fighters, named);
    if (!target) {
      // no target named (a miss line): the nearest person on the other side, where either stood before or after
      const others = after.fighters.filter((f) => f.combatant.side !== actor.combatant.side && cellOf(f));
      target = others.sort((a, b) => apart(actor, a) - apart(actor, b))[0] ?? null;
    }
    if (!target) continue;
    const hit = HIT.test(row.result) && !MISS.test(row.result);
    const damage = Number(/(\d+)\s*(?:урона|damage)/iu.exec(row.result)?.[1] ?? 0);
    const spell = spellOf(row.what);
    if (spell) {
      const one = { ref: refOf(target), result: (hit ? "hit" : spell.delivery === "projectile" ? "miss" : "save") as "hit" | "miss" | "save", damage };
      // an area spell's lines (one per creature it caught) are one cast: the records do not keep the point aimed at, so
      // the area is centred where its creatures stood (the cell nearest their middle)
      const last = actions[actions.length - 1];
      if ((spell.delivery === "area-point" || spell.delivery === "area-self") && last?.type === "spell" && last.actor === refOf(actor) && spellOf(last.spell)?.key === spell.key) {
        last.targets.push(one);
        if (spell.delivery === "area-point") last.at = middleCell(last.targets.map((row) => cellOf(after.fighters.find((f) => refOf(f) === row.ref)!)).filter((cell): cell is EffectCell => !!cell));
        continue;
      }
      actions.push({ type: "spell", actor: refOf(actor), spell: row.what, targets: [one], ...(spell.delivery === "area-point" ? { at: cellOf(target) } : {}) });
      continue;
    }
    // a blow within reach at some moment of the turn (either before or after its moves) is a melee one; a natural
    // weapon (a bite, a claw) always is; a shot, an arrow, a thrown thing never is
    const far = apart(actor, target) > 2;
    actions.push({ type: "attack", actor: refOf(actor), target: refOf(target), weapon: row.what || null, ranged: RANGED_WORDS.test(row.what) || (far && !NATURAL.test(row.what)), damageType: null,
      hits: [{ hit, crit: hit && CRIT.test(row.result), damage }] });
  }
  // conditions added; the newly fallen; heals
  for (const fighter of after.fighters) {
    const was = prior.get(fighter.participantId);
    const old = new Set(was?.combatant.conditions ?? []);
    const added = fighter.combatant.conditions.filter((word) => !old.has(word));
    const removed = [...old].filter((word) => !fighter.combatant.conditions.includes(word));
    const fell = added.some((word) => DOWN_WORDS.test(word)) && !(was?.combatant.conditions ?? []).some((word) => DOWN_WORDS.test(word));
    if (fell) actions.push({ type: "down", target: refOf(fighter), dead: added.some((word) => /dead|мертв/iu.test(word)) });
    if (added.some((word) => markOf(word)) || removed.length) actions.push({ type: "condition", target: refOf(fighter), add: added, remove: removed });
    const hpBefore = was ? (before.hp?.(was) ?? was.combatant.hp) : null, hpAfter = after.hp?.(fighter) ?? fighter.combatant.hp;
    if (hpBefore && hpAfter && hpAfter.current > hpBefore.current) actions.push({ type: "heal", actor: null, target: refOf(fighter), amount: hpAfter.current - hpBefore.current });
  }
  return actions;
}
const dist = (a: EffectCell, b: EffectCell) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
/** The cell nearest the middle of some cells. */
const middleCell = (cells: readonly EffectCell[]): EffectCell | null => cells.length
  ? [Math.round(cells.reduce((sum, [x]) => sum + x, 0) / cells.length - 1e-9), Math.round(cells.reduce((sum, [, y]) => sum + y, 0) / cells.length - 1e-9)] : null;

// --- the queue in the battle state ------------------------------------------------------------------------------------
/** An effect in the battle state: the record, its id, and `at` — when its turn was committed (ms since the epoch). */
export type EngineEffect = EffectRecord & { id: string; at: number };
/** The queue is short: the newest records only (a turn rarely draws more than a dozen). */
export const EFFECT_QUEUE_MAX = 24;
/** MERGE_PLAY_2B: the queue as the encounter's public field keeps it (JSON from the database): each row checked for
 * the fields a renderer reads, the newest EFFECT_QUEUE_MAX kept; anything malformed is dropped, never drawn. */
export function parseEffectQueue(raw: unknown): EngineEffect[] {
  if (!Array.isArray(raw)) return [];
  const isCell = (v: unknown): v is EffectCell => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 0 && n < 100);
  const isEnd = (v: unknown): v is EffectEnd => !!v && typeof v === "object" && (typeof (v as { entity?: unknown }).entity === "string" || isCell((v as { cell?: unknown }).cell));
  const out: EngineEffect[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.at !== "number" || !EFFECT_KINDS.includes(r.kind as EffectKind) || !EFFECT_ELEMENTS.includes(r.element as EffectElement)) continue;
    if (!isEnd(r.to) || (r.from !== null && !isEnd(r.from)) || typeof r.delay !== "number" || (r.duration !== null && typeof r.duration !== "number")) continue;
    const area = r.area && typeof r.area === "object" ? r.area as EffectArea : null;
    if (area && (!["cone", "line", "circle", "square"].includes(area.shape) || typeof area.feet !== "number" || !["self", "point"].includes(area.origin))) continue;
    const strength = r.strength === 1 || r.strength === 2 || r.strength === 3 ? r.strength : 1;
    const result = ["hit", "miss", "save", "half", "down"].includes(r.result as string) ? r.result as EffectResult : null;
    out.push({ id: r.id, at: r.at, kind: r.kind as EffectKind, from: (r.from as EffectEnd | null) ?? null, to: r.to, area, element: r.element as EffectElement, strength,
      duration: r.duration as number | null, result, delay: r.delay,
      ...(MARK_GLYPHS.includes(r.mark as MarkGlyph) ? { mark: r.mark as MarkGlyph } : {}),
      ...(Array.isArray(r.path) && r.path.every(isCell) && r.path.length > 1 ? { path: (r.path as EffectCell[]).map(([x, y]) => [x, y] as EffectCell) } : {}) });
  }
  return out.slice(-EFFECT_QUEUE_MAX);
}
/** The queue with a turn's records added (stamped with the commit's time), oldest first, the newest EFFECT_QUEUE_MAX kept. */
export function pushEffects(queue: readonly EngineEffect[], records: readonly EffectRecord[], at: number): EngineEffect[] {
  const stamp = Math.round(at);
  const taken = new Set(queue.map((row) => row.id));
  const added = records.map((row, i) => {
    let id = `${stamp.toString(36)}-${i}`;
    for (let n = 1; taken.has(id); n++) id = `${stamp.toString(36)}-${i}-${n}`;
    taken.add(id);
    return { ...row, id, at: stamp };
  });
  return [...queue, ...added].sort((a, b) => a.at - b.at || a.delay - b.delay).slice(-EFFECT_QUEUE_MAX);
}

/** The bridge in one call: the queue after a commit — the turn's actions read from its committed records (turnActions),
 * drawn by the table in sequence (effectsOfTurn), stamped with the commit's time and pushed onto the queue. */
export function turnEffectQueue(queue: readonly EngineEffect[], before: FightRecords, after: FightRecords, at: number): EngineEffect[] {
  return pushEffects(queue, effectsOfTurn(withWalkPaths(turnActions(before, after), before)), at);
}
/** MERGE_PLAY_2B: each move's path, laid as TWO_HANDS_1's walk lays the hero's (walk.ts `gridPath`: eight ways, never
 * through a wall or another fighter standing where they stood before the turn); a move with no such path keeps the
 * straight tween. The path is drawn, not ruled: the record still holds only the two cells. */
export function withWalkPaths(actions: readonly ResolvedAction[], before: FightRecords): ResolvedAction[] {
  const walls = new Set(before.field.features.filter((row) => row.kind === "wall").flatMap((row) => row.cells.map(([x, y]) => `${x},${y}`)));
  return actions.map((action) => {
    if (action.type !== "move") return action;
    const others = new Set(before.fighters.filter((row) => refOf(row) !== action.actor && !DOWN_WORDS.test(row.combatant.conditions.join(" "))).flatMap((row) => { const cell = cellOf(row); return cell ? [`${cell[0]},${cell[1]}`] : []; }));
    const path = gridPath(before.field.grid, (x, y) => walls.has(`${x},${y}`) || others.has(`${x},${y}`), { x: action.from[0], y: action.from[1] }, { x: action.to[0], y: action.to[1] });
    return path && path.length > 2 ? { ...action, path: path.map((row): EffectCell => [row.x, row.y]) } : action;
  });
}

// --- timing: when a renderer draws what --------------------------------------------------------------------------------
export type EffectPhase = { state: "waiting" | "playing" | "done"; /** 0..1 through the effect */ progress: number; /** seconds since it started */ t: number; /** reduced motion: the final frame, held */ still: boolean };
/** Where an effect is at `nowMs`, given when its batch started playing on this screen. Reduced motion: every effect is
 * its final frame — a projectile has arrived (it is not drawn), a lunge is back, a fall lies, a walk stands at its end,
 * and a burst, an area, a glow are held still for their duration. A mark (no duration) plays on for as long as it is in
 * the queue; what keeps it on screen is its condition on record (the token's marks). */
export function effectPhase(effect: Pick<EffectRecord, "delay" | "duration">, startedMs: number, nowMs: number, reduced = false): EffectPhase {
  const t = (nowMs - startedMs) / 1000 - effect.delay;
  if (t < 0) return { state: "waiting", progress: 0, t, still: reduced };
  if (effect.duration === null) return { state: "playing", progress: 1, t, still: reduced };
  if (t >= effect.duration) return { state: "done", progress: 1, t, still: reduced };
  return reduced ? { state: "playing", progress: 1, t: effect.duration, still: true } : { state: "playing", progress: t / effect.duration, t, still: false };
}
/** How many of the queue's effects have begun on this screen in the last ten minutes (a turn played; it stays counted). */
export const effectsBegun = (seen: ReadonlyMap<string, number>, nowMs: number) => [...seen.values()].filter((start) => start <= nowMs && nowMs - start < 600_000).length;
/** Before a state is on screen: its turn's effects that have not begun are all waiting (a walker at its start, a faller
 * standing, a mark held back), and none is counted as begun — the clock starts when the state's frame is shown, so a
 * slow first frame does not eat the turn's effects. */
export function pendingEffects(queue: readonly EngineEffect[], seen: ReadonlyMap<string, number>): { effect: EngineEffect; phase: EffectPhase }[] {
  const newest = queue.length ? Math.max(...queue.map((row) => row.at)) : 0;
  return queue.filter((row) => !seen.has(row.id) && (seen.size > 0 || row.at === newest)).map((effect) => ({ effect, phase: { state: "waiting" as const, progress: 0, t: -effect.delay, still: false } }));
}
/** The renderer's schedule: an effect id first seen starts now; ids gone from the queue are forgotten. Returns the
 * effects playing now with their phase. A screen opened after a turn plays that turn's effects once. */
export function scheduleEffects(queue: readonly EngineEffect[], seen: Map<string, number>, nowMs: number, reduced = false, include: "playing" | "pending" = "playing"): { effect: EngineEffect; phase: EffectPhase }[] {
  const ids = new Set(queue.map((row) => row.id));
  for (const id of [...seen.keys()]) if (!ids.has(id)) seen.delete(id);
  // a screen's first state plays only its newest turn: the turns before it were played (or missed) before it opened
  const newest = queue.length ? Math.max(...queue.map((row) => row.at)) : 0;
  const first = seen.size === 0;
  // one batch (one commit time) starts together, so its delays keep their order
  const batchStart = new Map<number, number>();
  for (const row of queue) if (seen.has(row.id)) batchStart.set(row.at, Math.min(batchStart.get(row.at) ?? Infinity, seen.get(row.id)!));
  for (const row of queue) if (!seen.has(row.id)) {
    const start = batchStart.get(row.at) ?? (first && row.at !== newest ? nowMs - 3_600_000 : nowMs);
    seen.set(row.id, start); batchStart.set(row.at, start);
  }
  return queue.map((effect) => ({ effect, phase: effectPhase(effect, seen.get(effect.id)!, nowMs, reduced) }))
    .filter((row) => row.phase.state === "playing" || (include === "pending" && row.phase.state === "waiting"));
}

// --- area templates on the grid ----------------------------------------------------------------------------------------
/** The cells an area template covers on a grid (a cell is in when its centre is): a circle round its point; a cone from
 * the caster's cell toward `to`, as wide as it is far (5e); a line 5 ft wide from the caster; a square centred on its
 * point, or with one face at the caster (thunderwave). */
export function areaCells(area: EffectArea, from: EffectCell | null, to: EffectCell, grid: { cols: number; rows: number; feetPerCell: number }): EffectCell[] {
  const size = area.feet / grid.feetPerCell;
  const out: EffectCell[] = [];
  const origin = from ?? to;
  const dx = to[0] - origin[0], dy = to[1] - origin[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  for (let y = 0; y < grid.rows; y++) for (let x = 0; x < grid.cols; x++) {
    let inside = false;
    if (area.shape === "circle") {
      const c = area.origin === "self" ? origin : to;
      inside = Math.hypot(x - c[0], y - c[1]) <= size + 0.01 && !(area.origin === "self" && x === c[0] && y === c[1]);
    } else {
      const px = x - origin[0], py = y - origin[1];
      const along = px * ux + py * uy, across = Math.abs(-px * uy + py * ux);
      if (area.shape === "cone") inside = along > 0.01 && along <= size + 0.01 && across <= along / 2 + 0.01;
      else if (area.shape === "line") inside = along > 0.01 && along <= size + 0.01 && across <= 0.5;
      else if (area.origin === "self") inside = along > 0.01 && along <= size + 0.01 && across <= size / 2;
      else inside = x - to[0] >= -size / 2 && x - to[0] < size / 2 && y - to[1] >= -size / 2 && y - to[1] < size / 2;
    }
    if (inside) out.push([x, y]);
  }
  return out;
}
