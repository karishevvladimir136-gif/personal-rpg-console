// FIGHT_FEEL_1 Part 2 items 2, 3, 5, 7: the contour — how a foe fights, read from its stat block on the server (Ammann,
// «why these tactics»: STR + CON brutes, DEX + CON skirmishers, DEX with low CON snipers; INT 7 or less is instinct;
// WIS 12 or more picks targets and knows when to go; a trait's name sets the tactic; the simple are simple). One line
// to the DM at combat start, kept in the fight's private state. A default the DM may overrule by saying so (the hp
// row's `tactic`): the design is the DM's. Pure.
import { hasTrait, type FoeBlock, type Role, type Want } from "./stat-block.ts";

export type ContourKind = "mindless" | "brute" | "skirmisher" | "sniper" | "caster" | "plain";
export type Lang = "en" | "ru";
export type Contour = {
  kind: ContourKind;
  /** INT: instinct (≤ 7), a plan (8–9), a plan and a backup (10–13), adapts when the plan fails (14+). */
  plan: "instinct" | "plan" | "backup" | "adapts" | "unknown";
  /** WIS: fights past sense (≤ 7), goes when badly hurt, picks with care and goes when the fight turns (12+). */
  sense: "reckless" | "hurt" | "careful" | "unknown";
  /** INT average or better: the caster, the wounded, the light-bearer, the one who hurt it; else the nearest. */
  smartTargets: boolean;
  role: Role;
  want: Want;
  wantFrom: "dm" | "model" | "contour";
  never: "mindless" | "fanatic" | null;
  disciplined: boolean;
  leader: boolean;
  scavenger: boolean;
  /** Keeps 40 ft, never closer, never past 80 (a sniper with a ranged attack). */
  range: { near: number; far: number } | null;
  tactics: string[];
  overruled: string | null;
};

const MINDLESS_KIND = /zombie|skeleton|ooze|golem|construct|animated|зомби|скелет|слизь|голем|конструкт|оживлённ/iu;
const FANATIC_KIND = /cultist|fanatic|zealot|berserker|культист|фанатик|зелот|берсерк/iu;
const DISCIPLINED_KIND = /soldier|guard|knight|veteran|hobgoblin|legion|sergeant|captain|солдат|страж|стражник|рыцар|ветеран|хобгоблин|легион|сержант|капитан/iu;
const SCAVENGER_KIND = /goblin|scaveng|bandit|thief|kobold|looter|гоблин|мародёр|мародер|разбойник|бандит|вор|кобольд/iu;
const LEADER_KIND = /boss|chief|captain|leader|sergeant|warlord|вожак|главар|атаман|капитан|предводител|сержант|вождь/iu;

const mod = (score: number) => Math.floor((score - 10) / 2);

/** The want from the Character Model's words (identity.wants, current.goal), when there is one. */
export function wantFromWords(words: readonly string[]): Want | null {
  const text = words.join(" ").toLowerCase();
  if (!text.trim()) return null;
  if (/alive|ransom|captive|question|prisoner|capture|take (?:him|her|them)|живым|живой|живыми|выкуп|допрос|пленн|в плен|схватить/iu.test(text)) return "capture";
  if (/purse|coin|gold|silver|loot|rob|money|valuable|кошел|монет|золот|серебр|добыч|огра[бп]|деньг|ценн/iu.test(text)) return "purse";
  if (/\bkill|dead|death|murder|revenge|avenge|destroy|slay|убить|смерт|мёртв|мертв|прикончить|отомст|месть|уничтож/iu.test(text)) return "kill";
  if (/guard|protect|hold|defend|keep (?:them )?out|сторож|охран|защит|удерж|не пускать/iu.test(text)) return "guard";
  if (/drive (?:them )?(?:off|out|away)|scare|прогнать|выгнать|отпугн/iu.test(text)) return "drive-off";
  if (/hunger|hungry|eat|feed|prey|голод|сожрать|съесть|добыча/iu.test(text)) return "feed";
  return null;
}

export function contourOf(block: FoeBlock, modelWords: readonly string[] = []): Contour {
  const s = block.scores;
  const kindText = `${block.kind ?? ""} ${block.name}`;
  const mindless = hasTrait(block, "Mindless") || MINDLESS_KIND.test(kindText) || (!!s && s.int <= 3 && s.wis <= 6);
  const fanatic = !mindless && (hasTrait(block, "Fanatic") || FANATIC_KIND.test(kindText));
  const caster = hasTrait(block, "Spellcasting") && (!s || Math.max(s.int, s.wis, s.cha) >= Math.max(s.str, s.dex));
  let kind: ContourKind;
  if (mindless) kind = "mindless";
  else if (caster) kind = "caster";
  // seam 3: a block with no scores whose weapon shoots (a crossbowman) keeps its range — it fights with what it carries
  else if (!s) kind = block.ranged === true ? "sniper" : "plain";
  else if (s.dex > s.str) kind = s.con >= 12 ? "skirmisher" : "sniper";
  else kind = s.str >= 12 ? "brute" : "plain";
  const plan: Contour["plan"] = !s ? (mindless ? "instinct" : "unknown") : s.int <= 7 ? "instinct" : s.int <= 9 ? "plan" : s.int <= 13 ? "backup" : "adapts";
  const sense: Contour["sense"] = !s ? "unknown" : s.wis <= 7 ? "reckless" : s.wis >= 12 ? "careful" : "hurt";
  const leader = hasTrait(block, "Leader") || hasTrait(block, "Leadership") || block.boss || LEADER_KIND.test(kindText);
  const modelWant = wantFromWords(modelWords);
  const scavenger = hasTrait(block, "Scavenger") || SCAVENGER_KIND.test(kindText) || (block.want ?? modelWant) === "purse";
  const contourWant: Want = mindless ? "kill" : scavenger ? "purse" : s && s.int <= 3 ? "feed" : "kill";
  const want = block.want ?? modelWant ?? contourWant;
  const wantFrom: Contour["wantFrom"] = block.want ? "dm" : modelWant ? "model" : "contour";
  const role: Role = block.role ?? (block.boss ? "solo" : leader ? "leader" : kind === "caster" ? "controller" : kind === "sniper" ? "artillery"
    : kind === "skirmisher" ? "skirmisher" : kind === "brute" ? "brute" : (block.hpMax ?? 99) <= 10 ? "minion" : "brute");
  const range = kind === "sniper" && block.ranged === true ? { near: 40, far: 80 } : null;
  return {
    kind, plan, sense, smartTargets: !!s && s.int >= 10, role, want, wantFrom,
    never: mindless ? "mindless" : fanatic ? "fanatic" : null,
    disciplined: hasTrait(block, "Disciplined") || DISCIPLINED_KIND.test(kindText),
    leader, scavenger, range,
    tactics: tacticsOf(block, kind, s ? s.con : null, block.ranged),
    overruled: block.tactic,
  };
}

/** The contour's phrases and the traits' (by name), in English; `contourLine` gives them in the campaign's language. */
function tacticsOf(block: FoeBlock, kind: ContourKind, con: number | null, ranged: boolean | null): string[] {
  const out: string[] = [KIND_TACTIC[kind](con, ranged)];
  for (const [trait, phrase] of TRAIT_TACTICS) if (hasTrait(block, trait)) out.push(phrase);
  return out;
}
const KIND_TACTIC: Record<ContourKind, (con: number | null, ranged: boolean | null) => string> = {
  mindless: () => "simple: goes for the nearest and smashes; no tactics, no retreat",
  brute: (con) => con !== null && con < 12 ? "wants melee: hits first and hard, but cannot take a beating" : "wants melee: charges the front and stays in it",
  skirmisher: () => "the front line, in and out: strikes and steps away, never stands still",
  sniper: (_con, ranged) => ranged === false ? "ambusher: strikes from hiding, falls back, hides again; melee only in the dark, in numbers or flanking"
    : ranged === true ? "keeps 40 ft, never closer, never past 80; shoots from hiding, moves, hides again; no shot into three-quarters cover — moves instead; prefers the dark"
    : "hit and run: strikes from hiding — from 40 ft if it has a bow, never closer, never past 80 — moves, hides again; never trades blows in the open; prefers the dark",
  caster: () => "keeps behind its line at range; the best spell first; keeps a way out",
  plain: () => "fights head-on, with no edge of its own",
};
const TRAIT_TACTICS: [string, string][] = [
  ["Nimble Escape", "Nimble Escape: attack, move, Hide or Disengage as a bonus action"],
  ["Pack Tactics", "Pack Tactics: never alone — attacks the one an ally stands beside"],
  ["Spellcasting", "Spellcasting: opens with its best spell, keeps one to get away"],
  ["Aggressive", "Aggressive: dashes in as a bonus action"],
  ["Sunlight Sensitivity", "keeps out of bright light"],
  ["Martial Advantage", "Martial Advantage: fights in formation, beside an ally"],
  ["Undead Fortitude", "Undead Fortitude: gets up again"],
  ["Charge", "Charge: runs straight in before the blow"],
  ["Pounce", "Pounce: leaps to knock prone, then bites"],
  ["Ambusher", "Ambusher: strikes first from hiding"],
  ["Surprise Attack", "Surprise Attack: strikes first from hiding"],
  ["Cunning Action", "Cunning Action: hides or disengages as a bonus action"],
  ["Sneak Attack", "Sneak Attack: picks the one an ally stands beside"],
  ["Reckless", "Reckless: trades its guard for hits"],
  ["Rampage", "Rampage: after a kill, on to the next"],
  ["Flyby", "Flyby: strikes and flies off"],
  ["Parry", "Parry: turns the first blow"],
  ["Leadership", "Leadership: keeps the band together"],
  ["Legendary Actions", "acts between the others' turns"],
];

const TACTIC_RU: Record<string, string> = {
  "simple: goes for the nearest and smashes; no tactics, no retreat": "прост: идёт на ближайшего и бьёт; без тактики, без отхода",
  "wants melee: hits first and hard, but cannot take a beating": "хочет ближнего боя: бьёт первым и сильно, но держать удар не может",
  "wants melee: charges the front and stays in it": "хочет ближнего боя: врезается в первый ряд и стоит",
  "the front line, in and out: strikes and steps away, never stands still": "первый ряд, туда-обратно: ударил и отошёл, на месте не стоит",
  "hit and run: strikes from hiding — from 40 ft if it has a bow, never closer, never past 80 — moves, hides again; never trades blows in the open; prefers the dark":
    "бей и беги: бьёт из укрытия — с 40 футов, если есть лук, не ближе и не дальше 80, — уходит, снова прячется; в открытую не рубится; любит темноту",
  "ambusher: strikes from hiding, falls back, hides again; melee only in the dark, in numbers or flanking": "засадник: бьёт из укрытия, отходит, снова прячется; в ближний бой — только в темноте, толпой или с фланга",
  "keeps 40 ft, never closer, never past 80; shoots from hiding, moves, hides again; no shot into three-quarters cover — moves instead; prefers the dark":
    "держит 40 фт, ближе не подходит, дальше 80 не уходит; стреляет из укрытия, перебегает, снова прячется; в укрытие на три четверти не стреляет — меняет позицию; любит темноту",
  "keeps behind its line at range; the best spell first; keeps a way out": "держится за своими на расстоянии; лучшее заклинание — первым; оставляет путь отхода",
  "fights head-on, with no edge of its own": "бьётся в лоб, без своих хитростей",
  "Nimble Escape: attack, move, Hide or Disengage as a bonus action": "Ловкий уход: атака, перебежка, Засада или Отход бонусным действием",
  "Pack Tactics: never alone — attacks the one an ally stands beside": "Тактика стаи: не в одиночку — бьёт того, рядом с кем стоит свой",
  "Spellcasting: opens with its best spell, keeps one to get away": "Заклинания: начинает с лучшего, одно бережёт, чтобы уйти",
  "Aggressive: dashes in as a bonus action": "Агрессивный: рывок бонусным действием",
  "keeps out of bright light": "держится вне яркого света",
  "Martial Advantage: fights in formation, beside an ally": "Воинское преимущество: строем, рядом со своими",
  "Undead Fortitude: gets up again": "Стойкость нежити: встаёт снова",
  "Charge: runs straight in before the blow": "Натиск: разбег по прямой перед ударом",
  "Pounce: leaps to knock prone, then bites": "Наскок: сбивает с ног прыжком, потом кусает",
  "Ambusher: strikes first from hiding": "Засадник: первый удар из укрытия",
  "Surprise Attack: strikes first from hiding": "Внезапная атака: первый удар из укрытия",
  "Cunning Action: hides or disengages as a bonus action": "Хитрое действие: прячется или отходит бонусным действием",
  "Sneak Attack: picks the one an ally stands beside": "Скрытая атака: выбирает того, рядом с кем свой",
  "Reckless: trades its guard for hits": "Безрассудный: меняет защиту на удары",
  "Rampage: after a kill, on to the next": "Буйство: после убийства — к следующему",
  "Flyby: strikes and flies off": "Облёт: ударил и улетел",
  "Parry: turns the first blow": "Парирование: отводит первый удар",
  "Leadership: keeps the band together": "Лидерство: держит отряд вместе",
  "acts between the others' turns": "действует между ходами других",
};

const KIND_WORD: Record<Lang, Record<ContourKind, string>> = {
  en: { mindless: "mindless", brute: "brute", skirmisher: "skirmisher", sniper: "sniper / ambusher", caster: "caster", plain: "plain" },
  ru: { mindless: "безмозглый", brute: "громила", skirmisher: "застрельщик", sniper: "стрелок / засадник", caster: "заклинатель", plain: "простой" },
};
const PLAN_WORD: Record<Lang, Record<Contour["plan"], string>> = {
  en: { instinct: "instinct, no plan", plan: "a plan, no backup", backup: "a plan and a backup", adapts: "adapts when the plan fails", unknown: "" },
  ru: { instinct: "инстинкт, без плана", plan: "план без запасного", backup: "план и запасной", adapts: "меняет план, когда тот рушится", unknown: "" },
};
const SENSE_WORD: Record<Lang, Record<Contour["sense"], string>> = {
  en: { reckless: "fights past sense", hurt: "goes when badly hurt", careful: "picks with care, goes when the fight turns", unknown: "" },
  ru: { reckless: "бьётся без оглядки", hurt: "уходит, когда сильно ранен", careful: "выбирает с умом, уходит, когда бой поворачивается", unknown: "" },
};
export const WANT_LINE: Record<Lang, Record<Want, string>> = {
  en: { kill: "wants them dead — pursues it without reservation, finishes the fallen", purse: "wants the purse — takes it and goes",
    capture: "wants them alive — knocks out at 0 HP and binds, never kills", guard: "holds its ground — no chase past it",
    "drive-off": "wants them gone — lets them run", feed: "hungry — drags the fallen off to eat" },
  ru: { kill: "хочет их смерти — добивается без оглядки, добивает упавших", purse: "хочет кошелёк — берёт и уходит",
    capture: "хочет взять живыми — на 0 хитов оглушает и связывает, не убивает", guard: "держит место — дальше него не гонится",
    "drive-off": "хочет прогнать — даёт уйти", feed: "голоден — утаскивает упавших, чтобы съесть" },
};
export const TARGET_RULE: Record<Lang, { smart: string; simple: string }> = {
  en: { smart: "the caster, the wounded, the light-bearer, the one who hurt it", simple: "the nearest, or the last to strike it" },
  ru: { smart: "заклинатель, раненый, тот, кто несёт свет, тот, кто его ранил", simple: "ближайший или последний, кто его ударил" },
};

/** The breaking point as the DM reads it: the DM's own line, never (the mindless and the fanatic), or the events and the save. */
export function breaksLine(block: FoeBlock, contour: Contour, lang: Lang): string {
  if (block.breaks) return block.breaks;
  const ru = lang === "ru";
  if (contour.never) return ru ? `не ломается (${contour.never === "mindless" ? "безмозглый" : "фанатик"})` : `never breaks (${contour.never})`;
  const dc = contour.disciplined ? 15 : 10;
  const how = contour.kind === "sniper" || contour.kind === "skirmisher"
    ? (ru ? "при 1–2 хитах бежит, при 3–4 отходит и выслеживает, пойманный сдаётся" : "at 1–2 HP flees, at 3–4 withdraws and stalks, caught surrenders")
    : (ru ? "бежит, сдаётся или зовёт своих" : "flees, surrenders or calls for help");
  return ru ? `ломается от события — вожак пал, тяжёлый удар, цель потеряна, полотряда пало: спасбросок Мдр СЛ ${dc}; ${how}`
    : `breaks on an event — the leader down, a heavy blow, the aim lost, half the band fallen: WIS save DC ${dc}; ${how}`;
}

/** The DM's one line for a foe (or a group of identical foes): contour, tactics, want, targets, breaking point. */
export function contourLine(names: readonly string[], block: FoeBlock, contour: Contour, lang: Lang, target: string | null = null): string {
  const ru = lang === "ru";
  const bases = new Set(names.map((name) => name.replace(/\s*(?:#?\d+|[IVX]+)$/u, "")));
  const head = names.length === 1 ? names[0] : bases.size === 1 ? `${[...bases][0]} ×${names.length}` : names.join(", ");
  const tags = [KIND_WORD[lang][contour.kind], PLAN_WORD[lang][contour.plan], SENSE_WORD[lang][contour.sense], contour.leader ? (ru ? "вожак" : "leads the band") : ""].filter(Boolean).join(" · ");
  const tactics = contour.overruled ? [`${ru ? "тактика ведущего" : "the DM's tactic"}: ${contour.overruled}`]
    : contour.tactics.map((phrase) => (ru ? TACTIC_RU[phrase] ?? phrase : phrase));
  const targets = target ?? (contour.smartTargets ? TARGET_RULE[lang].smart : TARGET_RULE[lang].simple);
  const scavenger = contour.scavenger && contour.want !== "kill"
    ? (ru ? "; после убийства, если больше никого не видно, — обирает тело, а не гонится" : "; after a kill with no one else in sight it loots the body instead of pursuing") : "";
  // seam 3: the weapon it fights with is the one on its body when it falls (LOOT_1's foe gear reads the same block)
  const weapon = block.weapon ? (ru ? `; оружие: ${block.weapon} (оно же на теле)` : `; fights with: ${block.weapon} (the one on its body)`) : "";
  return `${head} [${tags}]: ${tactics.join("; ")}${weapon}. ${ru ? "Хочет" : "Want"}: ${WANT_LINE[lang][contour.want]}. ${ru ? "Цели" : "Targets"}: ${targets}. ${ru ? "Слом" : "Breaks"}: ${breaksLine(block, contour, lang)}${scavenger}.`;
}

/** Part 2 item 7: the roles in one fight — three or more foes should carry at least two roles (brute + artillery,
 * controller + minions…); a boss with minions is the special case. A report, never a refusal. */
export function rolesReport(foes: readonly { name: string; role: Role; boss: boolean }[], lang: Lang): { distinct: Role[]; identical: boolean; line: string | null } {
  const distinct = [...new Set(foes.map((foe) => foe.role))];
  const identical = foes.length >= 3 && distinct.length < 2;
  const ru = lang === "ru";
  const line = !identical ? null : ru
    ? `${foes.length} одинаковых противников (все — ${distinct[0]}): одна роль на всех; смешай две (громила + стрелок, контролёр + миньоны…) или оставь так, сказав об этом (rolesKept)`
    : `${foes.length} identical foes (all ${distinct[0]}): one role for all; mix two (brute + artillery, controller + minions…) or keep it by saying so (rolesKept)`;
  return { distinct, identical, line };
}

export { mod as abilityModifier };
