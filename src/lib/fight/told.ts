// DM_PROMPT_DIET_1 Part D′ fix 4 (MERGE_ROUND_3's Foreman fight, turn 3): the hero's own blow is never untold. The
// receipt said «Rowan → Garrick Vane: 16 vs AC 15 · hit, 8 damage»; the story said «cut at him with the longsword» and
// went on to the foes' blows — the player never read that the cut landed. As LOOT_1's told guard (loot/told.ts) and
// FIX_PLAY_1's roll outcome: when a party member's attack lands in the turn, the narration must carry its hit or its miss
// — one sentence that names the target (a distinctive word of its name, four letters or more) and says a hit, a wound or
// a miss (or the sentence after it, about the target alone, when the first names no one else). If not, the DM is told
// once (a refused finish_turn on the single loop, a note to the writer on the split); the turn is never refused whole.
// A blow that drops its target is the player's moment (the killing blow is asked, not told) and is not checked. Pure.
// MERGE_ROUND_4 item 7 (CHAOS_RUN_1 finding 1): the guard appends only when the narration really lacks the blow. T1 and
// T9 were told twice — the writer told the blow of «the lantern-man» / «the lumper» by its weapon and a pronoun («The
// blade misses him», «The axe comes down across his raised forearm»), and the target's name never had a distinctive word
// in the story; T5 was never told — the hero's blow at Orla, a companion until that turn, was skipped as a blow at the
// party, and «takes a long step back» read as a dodge. Now: a blow at a party member is checked too; a step back or aside
// counts only beside the blow's own words; and a sentence that tells the blow by the attacker's weapon (or the blow's own
// noun) at «him / her / it», with no other outsider named since, tells it.
import type { DmLoopReceipt } from "../gameplay/dm-loop/contracts.ts";
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { nameMatch, tokensOf, weaponFamilies, type Token } from "./story-weapons.ts";

export type UntoldBlow = { target: string; line: string };
type Person = { id: string; name: string };
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// The blow's own words: the attacker's side (a hit or a miss told of the weapon) and the target's (it reels, it parries).
// An attacker's-side word followed closely by «you» / «your» is a blow at the hero, not the hero's.
const wordsRe = (alternatives: string) => new RegExp(`(?<![\\p{L}])(?:${alternatives})(?![\\p{L}])`, "giu");
const BY_ATTACKER = wordsRe([
  "hits?", "hitting", "struck", "strikes? home", "lands?", "landed", "landing", "connects?", "connected", "wounds?", "wounded", "bites?", "biting",
  "cuts? (?:into|through|deep|open|across|him|her|it)", "slash(?:es|ed)? (?:into|through|across|open)", "gash(?:es|ed)?", "blood", "bloodied", "bleeds?", "bleeding",
  "pierces?", "pierced", "stabs?", "stabbed", "(?:goes|went|sinks?|sank|sunk|drives?|drove) (?:in|home|into|deep)", "punch(?:es|ed)? (?:through|into)",
  // MERGE_ROUND_4 item 7 (chaos T9: «The axe comes down across his raised forearm and into his shoulder»)
  "(?:comes?|came|coming) down (?:on|onto|across|into|through)",
  "tears? (?:into|through|open)", "tore (?:into|through)", "rips? (?:into|through|open)", "smash(?:es|ed)? (?:into|against)", "crunch(?:es|ed)?", "cracks? (?:into|against|across)",
  "miss(?:es|ed)?", "goes wide", "went wide", "glances? off", "glanced off", "skids? off", "skitters? off", "rings? off", "scrapes? (?:off|along|across)",
  "falls? short", "fell short", "whistles? past", "finds? (?:only )?(?:air|nothing)", "cuts? (?:only )?air", "harmlessly", "wide of",
  "попада\\p{L}*", "попал\\p{L}*", "попад\\p{L}*", "угоди\\p{L}*", "угожда\\p{L}*", "задева\\p{L}*", "задел\\p{L}*", "задет\\p{L}*", "ранени\\p{L}*", "ранен\\p{L}*",
  "ранит", "ранил\\p{L}*", "ран[аыуе]", "раной", "кров\\p{L}*", "рассека\\p{L}*", "рассек\\p{L}*", "рассёк\\p{L}*", "разруба\\p{L}*", "вонза\\p{L}*", "вонзи\\p{L}*",
  "вош(?:ёл|ел|ла|ло)", "входит", "пронза\\p{L}*", "пронзи\\p{L}*", "пробива\\p{L}*", "проби(?:л|ла|ло|т)", "впива\\p{L}*", "впил\\p{L}*", "вреза\\p{L}*",
  "достаёт", "достает", "достал\\p{L}*", "приходится", "пришёлся", "пришелся", "промах\\p{L}*", "промахива\\p{L}*", "промахну\\p{L}*", "мимо", "вхолостую", "впустую",
  "соскальзыва\\p{L}*", "соскользну\\p{L}*", "скользну\\p{L}*", "отскакива\\p{L}*", "отскочи\\p{L}*", "звякает", "лязгает", "рассекает воздух", "режет воздух",
].join("|"));
const BY_TARGET = wordsRe([
  "staggers?", "staggered", "reels?", "reeled", "crumples?", "crumpled", "doubles over", "grunts?", "gasps?", "howls?", "screams?", "cries out", "winces?", "flinches?",
  "stumbles?", "unhurt", "untouched", "unharmed", "parr(?:y|ies|ied|ying)", "blocks?", "blocked", "deflects?", "deflected", "dodges?", "dodged", "ducks?", "ducked",
  "sidesteps?", "sidestepped",
  "шата\\p{L}*", "пошатну\\p{L}*", "оседа\\p{L}*", "осел", "осела", "вскрикива\\p{L}*", "вскрикну\\p{L}*", "охает", "охнул\\p{L}*", "хрипит", "морщит\\p{L}*",
  "уклоня\\p{L}*", "уклони\\p{L}*", "увернул\\p{L}*", "уворачива\\p{L}*", "отбива\\p{L}*", "отбил\\p{L}*", "отбит\\p{L}*", "парир\\p{L}*", "блокир\\p{L}*",
  "пригиба\\p{L}*", "пригнул\\p{L}*", "отшатыва\\p{L}*", "отшатну\\p{L}*", "невредим\\p{L}*", "принима\\p{L}* на щит", "принял\\p{L}* на щит",
].join("|"));
// MERGE_ROUND_4 item 7 (chaos T5: «Orla gets to her feet and takes a long step back» was read as her dodge): a step back
// or aside is a dodge only in a sentence that names the blow (the attacker's weapon or the blow's own noun).
const MOVES = wordsRe([
  "twists? (?:aside|away)", "steps? (?:back|aside|out of reach)", "jerks? (?:back|away)", "leans? away", "slips? (?:aside|past)", "отпрыгива\\p{L}*", "отпрыгну\\p{L}*",
].join("|"));
/** MERGE_ROUND_4 item 7: the blow's own nouns, whatever the weapon («the blade», «the swing», «удар»). */
const BLOW_NOUN = /^(?:blades?|edge|steel|swing|blow|stroke|strike|cut|thrust|lunge|клин(?:ок|ка|ку|ком|ке)|лезви\p{L}*|удар|удара|ударом|замах\p{L}*|выпад\p{L}*)$/u;
/** Someone else's thing: «his dagger», «Orla's pike» (the party's own blows are told with «your» or «the»). */
const THIRD_POSS = /^(?:his|her|its|their|его|её|ее|их)$/u;
/** MERGE_ROUND_4 item 7: the blow's words in a sentence — the attacker's weapon (its family: «Greataxe» → «the axe»)
 * or the blow's own noun, not another's («his dagger»). */
function namesTheBlow(tokens: readonly Token[], weapons: ReadonlySet<string>): boolean {
  return tokens.some((token, i) => (BLOW_NOUN.test(token.low) || [...weaponFamilies(token.low)].some((family) => weapons.has(family)))
    && ![tokens[i - 1], tokens[i - 2]].some((t) => !!t && (t.poss || THIRD_POSS.test(t.low))));
}
const AT_HERO = /^(?:you|your|yours|yourself|ты|тебя|тебе|тобой|тво\p{L}*|вас|вам|ваш\p{L}*)$/u;
const PRONOUN = /^(?:he|him|his|she|her|it|its|they|them|their|он|его|ему|него|нему|ним|нём|она|её|ее|ей|неё|нее|ней|они|их|им|них)$/u;

// A completed player cut with its object before the weapon («его мечом»)
// has the same direction as «мечом по нему». The normal possession check
// correctly excludes ambiguous fragments like «его мечом» on their own.
const DIRECT_CUT = /^Ты (?:успеваешь (?:полоснуть|ранить|задеть)|полоснул[аи]?|задел[аи]?) (?:его|её|ее) (\p{L}+) по (?:предплечью|плечу|руке|ноге|бедру|боку|груди|спине)[.!…]*$/u;
function directedCut(sentence: string, weapons: ReadonlySet<string>) {
  const weapon = DIRECT_CUT.exec(sentence)?.[1];
  return !!weapon && [...weaponFamilies(weapon)].some(w => weapons.has(w));
}

/** Whether a sentence says what a blow did: a target's word, or an attacker's word not aimed at the hero. MERGE_ROUND_4
 * item 7: a step back or aside only beside the blow's words (`weapons`: the attacker's weapon families). */
function saysBlow(sentence: string, weapons: ReadonlySet<string> = new Set()): boolean {
  BY_TARGET.lastIndex = 0;
  if (BY_TARGET.test(sentence)) return true;
  MOVES.lastIndex = 0;
  if (MOVES.test(sentence) && namesTheBlow(tokensOf(sentence), weapons)) return true;
  for (const match of sentence.matchAll(BY_ATTACKER)) {
    if (afterPossessive(sentence, match.index ?? 0)) continue;
    const after = tokensOf(sentence.slice((match.index ?? 0) + match[0].length)).slice(0, 5);
    if (!after.some((token) => AT_HERO.test(token.low))) return true;
  }
  return false;
}
/** MERGE_ROUND_4 items 7–8 (chaos T11: «She drives the pike at your wounded thigh»): an attacker's word right after a
 * possessive is a word of the body («your wounded thigh», «his bloodied arm»), not this blow. */
const POSSESSIVE = /^(?:your|yours|my|our|his|her|its|their|тво\p{L}*|ваш\p{L}*|мо[йяеёюи]\p{L}*|его|её|ее|их)$/u;
function afterPossessive(sentence: string, at: number): boolean {
  const previous = tokensOf(sentence.slice(0, at)).at(-1);
  return !!previous && POSSESSIVE.test(previous.low);
}

/** MERGE_ROUND_4 item 8: a blow at the hero — a hit or a miss word with «you / your» close after it (the pike «goes into the
 * meat of your thigh»), or in a sentence whose subject is not the hero (the point «hits the edge of the scale skirt … beside
 * your knee»), or «you» ducking, parrying, stepping aside. «Your axe bites into him» is the hero's own. */
function blowAtHero(sentence: string, tokens: readonly Token[], weapons: ReadonlySet<string>): boolean {
  if (!tokens.some((token) => AT_HERO.test(token.low))) return false;
  const heroSubject = !!tokens[0] && AT_HERO.test(tokens[0].low);
  BY_ATTACKER.lastIndex = 0;
  for (const match of sentence.matchAll(BY_ATTACKER)) {
    if (afterPossessive(sentence, match.index ?? 0)) continue;
    const after = tokensOf(sentence.slice((match.index ?? 0) + match[0].length)).slice(0, 6);
    if (after.some((token) => AT_HERO.test(token.low))) return true;
    const before = tokensOf(sentence.slice(0, match.index ?? 0)).slice(-3);
    if (!heroSubject && !before.some((token) => AT_HERO.test(token.low))) return true;
  }
  for (const words of [BY_TARGET, MOVES]) {
    words.lastIndex = 0;
    for (const match of sentence.matchAll(words)) {
      const before = tokensOf(sentence.slice(0, match.index ?? 0)).slice(-2);
      if (before.some((token) => AT_HERO.test(token.low)) && (words === BY_TARGET || namesTheBlow(tokens, weapons))) return true;
    }
  }
  return false;
}

// A Russian sentence can name the English record in the dative («Гаррику» for Garrick).
// Restrict these aliases to clear directions of attack. Adding them to general name matching
// would turn «Гаррик бьёт киркой и промахивается» into the outcome of the player's sword.
const RU_LETTERS: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l",
  м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ч: "ch", ш: "sh",
};
const spelling = (word: string) => word.toLowerCase().replaceAll("ck", "k").replace(/[а-я]/gu, ch => RU_LETTERS[ch] ?? ch);
function localizedBlow(sentence: string, target: Person, people: readonly Person[]): boolean | null {
  if (!/[А-ЯЁ]/u.test(sentence) || !/[A-Z][a-z]{3}/u.test(target.name)) return null;
  const name = /(?:^|\s)(?:рассекаешь|режешь|пронзаешь) ([А-ЯЁ][а-яё]{3,}) (?:плечо|бок|руку|ногу|бедро|грудь|лицо|спину|запястье|предплечье)(?!\p{L})/u.exec(sentence)?.[1]
    ?? /^(?:Твой|Твоя|Твоё) (?:меч|клинок|топор|кинжал|стрела|копьё|копье|болт|удар) (?:доста[её]т|задевает|ранит|пронзает|поражает) ([А-ЯЁ][а-яё]{3,})(?!\p{L})/u.exec(sentence)?.[1]
    ?? /^Ты (?:попадаешь|попал[аи]?|попадаете)(?: \p{L}+)? по ([А-ЯЁ][а-яё]{3,})(?!\p{L})/u.exec(sentence)?.[1]
    ?? /^(?:Твой|Твоя|Твоё) \p{L}+ (?:проходит|пролетает|летит) мимо ([А-ЯЁ][а-яё]{3,})(?!\p{L})/u.exec(sentence)?.[1]
    ?? /^([А-ЯЁ][а-яё]{3,}) (?:уклоняется|уворачивается|парирует|увернулся|увернулась)[.!?…]*$/u.exec(sentence)?.[1];
  if (!name) return null;
  if (/[?]|(?:^|\s)(?:если|бы|не)(?=\s)/iu.test(sentence)) return false;
  // Only accept an exact stem, or a single masculine case ending. Reject collisions across scripts.
  const key = spelling(name);
  const stem = spelling(name.replace(/(?<=[бвгджзклмнпрстфхцчшщ])(?:у|а|ом|е)$/u, ""));
  const matches = (person: Person) => tokensOf(person.name).some(({ raw }) => {
    if (raw.length < 4 || !/^\p{Lu}/u.test(raw)) return false;
    const word = spelling(raw);
    return word === key || word === stem;
  });
  return matches(target) && !people.some(p => p.id !== target.id && matches(p));
}

/** MERGE_ROUND_4 item 8 (chaos T5 and T11: the hero's card's «Outcome» carried Orla's sentence): whether a sentence tells
 * this attack's own blow, by its direction — a foe's at the hero (`blowAtHero`), or one at someone else: what the blow did
 * (not a blow at «you»), with the target, a pronoun, «you» or the weapon in the sentence. Pure. */
export function tellsAttack(sentence: string, attack: { atHero: boolean; target: string | null; weapon: string | null; people?: readonly Person[] }): boolean {
  const tokens = tokensOf(sentence);
  const weapons = weaponFamilies(attack.weapon ?? "");
  if (attack.atHero) return blowAtHero(sentence, tokens, weapons);
  const people = attack.people ?? [];
  // Use the actual person ID: a synthetic ID made the target discard its own name as someone else\'s.
  const person = attack.target ? people.find((p) => p.name.toLocaleLowerCase() === attack.target!.toLocaleLowerCase())
    ?? { id: `target:${attack.target}`, name: attack.target } : null;
  if (directedCut(sentence, weapons)) return true;
  const localized = person && localizedBlow(sentence, person, people);
  if (localized !== null) return localized;
  if (!saysBlow(sentence, weapons) || blowAtHero(sentence, tokens, new Set())) return false;
  const named = person ? wordsOf(person, people) : [];
  if (names(tokens, named) || namesTheBlow(tokens, weapons)) return true;
  // A pronoun in quoted speech cannot turn the speaker's hoarse voice into a hit on someone else.
  if (/[—–-]\s*(?:хрипит|вскрикивает|шепчет|охает|говорит)\s+\p{Lu}/u.test(sentence) ||
    /["”]\s*(?:\p{Lu}\p{L}+\s+)?(?:gasps?|grunts?|cries out|whispers?)\b/u.test(sentence)) return false;
  return tokens.some((token) => PRONOUN.test(token.low) || AT_HERO.test(token.low));
}

/** A person's distinctive name words (four letters or more, no other person's); capitalised in the record, capitalised in
 * the story. */
function wordsOf(person: Person, people: readonly Person[]): { word: string; capital: boolean }[] {
  const mine = tokensOf(person.name).map((t) => t.raw).filter((raw) => raw.length >= 4);
  const others = new Set(people.filter((p) => p.id !== person.id).flatMap((p) => tokensOf(p.name).map((t) => t.low)));
  return [...new Set(mine)].filter((raw) => !others.has(raw.toLocaleLowerCase())).map((raw) => ({ word: raw.toLocaleLowerCase(), capital: /^\p{Lu}/u.test(raw) }));
}
const names = (tokens: readonly Token[], words: readonly { word: string; capital: boolean }[]) => tokens.some((token) => words.some((word) => nameMatch(token, word)));

/** A party blow as the guard reads it: the card's line, the target, and (MERGE_ROUND_4 item 7) the attacker's weapon
 * families and whether the target is a record. */
type Blow = UntoldBlow & { weapons: Set<string>; record: Person | null };

function blowsOf(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], party: ReadonlySet<string>, people: readonly Person[], own: ReadonlySet<string>): Blow[] {
  const byRef = (ref: unknown) => (typeof ref === "string" ? people.find((p) => p.id === ref) ?? people.find((p) => p.name.toLocaleLowerCase() === ref.trim().toLocaleLowerCase()) ?? null : null);
  const out: Blow[] = [];
  for (const row of receipts) {
    if (!row.result.ok) continue;
    const args = row.call.arguments as Record<string, unknown>;
    if (!((row.call.name === "roll" && args.kind === "attack") || (row.call.name === "combat" && args.action === "attack"))) continue;
    const value = (isRecord(row.result.value) ? row.result.value : {}) as Record<string, unknown>;
    const damage = isRecord(value.damage) ? value.damage : null;
    const attacker = byRef(args.actorRef) ?? byRef(value.attacker) ?? byRef(value.actor);
    if (!attacker || !party.has(attacker.id)) continue;
    const named = typeof damage?.target === "string" ? damage.target : typeof value.target === "string" ? value.target : null;
    const target = byRef(args.targetRef) ?? byRef(named);
    const targetName = target?.name ?? named;
    // MERGE_ROUND_4 item 7 (chaos T5): the player's own blow at a party member is told too — the hero's axe at Orla, his
    // companion until that turn, was skipped and never told. A companion's blow at the hero stays out (a blow at the
    // player's side, as a foe's).
    if (!targetName || target?.id === attacker.id || (target && party.has(target.id) && !own.has(attacker.id))) continue;
    // the killing blow: the player's moment — narrated up to the blow, then asked
    const applied = isRecord(damage?.applied) ? damage!.applied as Record<string, unknown> : null;
    if (typeof value.playerMoment === "string" || applied?.after === 0 || /→ 0\/\d|coup de grâce|добит/u.test(row.result.summary)) continue;
    const line = (row.result.player ?? row.result.summary).split("\n")[0]!.slice(0, 160);
    // the weapon: the call's, the result's, or the reason's head («Greataxe: a swing at the lantern-man»)
    const weapon = [args.weapon, value.weapon, typeof args.reason === "string" ? args.reason.split(":")[0] : null].filter((w): w is string => typeof w === "string").join(" ");
    if (!out.some((blow) => blow.target === targetName)) out.push({ target: targetName, line, weapons: weaponFamilies(weapon), record: target });
  }
  return out;
}

/** The party's blows of this turn: each ok attack (`roll` kind attack, `combat` attack) by a party member at someone
 * else, with its target's name and its card line; a blow that dropped its target is left out. */
export function partyBlows(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], party: ReadonlySet<string>, people: readonly Person[],
  own: ReadonlySet<string> = new Set()): UntoldBlow[] {
  return blowsOf(receipts, party, people, own).map(({ target, line }) => ({ target, line }));
}

/** The party's blows the narration does not tell. */
export function untoldBlows(input: { receipts: readonly Pick<DmLoopReceipt, "call" | "result">[]; narration: string; party: ReadonlySet<string>; people: readonly Person[];
  /** MERGE_ROUND_4 item 7: the player's own characters (the hero, the controlled): their blow at a party member is told too. */
  own?: ReadonlySet<string> }): UntoldBlow[] {
  const blows = blowsOf(input.receipts, input.party, input.people, input.own ?? new Set());
  if (!blows.length) return [];
  const paragraphs = input.narration.split(/\n\s*\n/u).map((paragraph) => paragraph.split(/(?<=[.!?…])\s+|\n+/u).filter((s) => s.trim())
    .map((text) => ({ text, tokens: tokensOf(text) })));
  const sentences = paragraphs.flat();
  const outsiders = input.people.filter((p) => !input.party.has(p.id));
  return blows.filter((blow) => {
    const target = blow.record ?? input.people.find((p) => p.name === blow.target) ?? { id: `target:${blow.target}`, name: blow.target };
    const mine = wordsOf(target, input.people);
    const others = outsiders.filter((p) => p.id !== target.id).map((p) => wordsOf(p, input.people)).filter((w) => w.length);
    const told = paragraphs.some((sentences) => sentences.some((sentence, i) => {
      const localized = localizedBlow(sentence.text, target, input.people);
      if (localized !== null) return localized;
      if (!names(sentence.tokens, mine)) return false;
      if (saysBlow(sentence.text, blow.weapons)) return true;
      // «You swing at Vane. The blade bites into his shoulder.»: the sentence after, about the target alone
      const next = sentences[i + 1];
      return !!next && !others.some((w) => names(sentence.tokens, w) || names(next.tokens, w)) && next.tokens.some((t) => PRONOUN.test(t.low)) && saysBlow(next.text, blow.weapons);
    }));
    if (told) return false;
    // MERGE_ROUND_4 item 7 (chaos T1, T9): the blow told by its weapon at «him» — «The blade misses him by a hand's width»,
    // «The axe comes down across his raised forearm» — of a target on record that the story calls by no name word («the
    // lantern-man», «the lumper»): the attacker's weapon or the blow's own noun, a hit or a miss, a pronoun, and no other
    // outsider named in that sentence or last named before it.
    if (!mine.length) return false; // a target with no distinctive word cannot be checked: never a refusal
    if (!blow.record) return true;
    const byWeapon = sentences.some((sentence, i) => {
      const cut = blows.length === 1 && directedCut(sentence.text, blow.weapons);
      if (!cut && (!namesTheBlow(sentence.tokens, blow.weapons) || !sentence.tokens.some((t) => PRONOUN.test(t.low)) || !saysBlow(sentence.text, blow.weapons))) return false;
      if (others.some((w) => names(sentence.tokens, w))) return false;
      const lastNamed = sentences.slice(0, i).reverse().find((before) => names(before.tokens, mine) || others.some((w) => names(before.tokens, w)));
      return !lastNamed || !others.some((w) => names(lastNamed.tokens, w));
    });
    return !byWeapon;
  }).map(({ target, line }) => ({ target, line }));
}

/** The same, read from the shadow: the party is the controlled characters and the hero; the people every record. */
export function untoldBlowsOf(shadow: ShadowState, receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], narration: string): UntoldBlow[] {
  const own = new Set(shadow.runtime.configuration?.controlledEntityIds ?? []);
  try { own.add(shadow.hero().id); } catch { /* no hero record: the controlled ones */ }
  const party = new Set([...own, ...shadow.partyIds()]);
  const people = shadow.snapshot.entities.filter((row) => row.campaign_id === shadow.campaignId && row.kind !== "faction").map((row) => ({ id: row.id, name: row.name }));
  return untoldBlows({ receipts, narration, party, people, own });
}

/** The refused finish_turn's reason and hint (the instructions' language). */
export function untoldBlowsRefusal(language: "ru" | "en", lines: readonly string[]): { reason: string; hint: string } {
  const list = lines.join("; ");
  return language === "ru"
    ? { reason: `Удар партии не рассказан — игрок не прочёл ни попадания, ни промаха: ${list}.`,
      hint: "Расскажи его сейчас, текстом: назови цель и скажи, что сделал удар (попал, ранил, отбит, мимо), потом снова вызови finish_turn." }
    : { reason: `The party's own blow is not told — the player reads no hit and no miss: ${list}.`,
      hint: "Tell it now, as text: name the target and say what the blow did (it hits, wounds, is parried, goes wide), then call finish_turn again." };
}

/** The note after that refusal (single loop) or the writer's continuation (split). Its opening marks it (`isUntoldBlowsAsk`). */
const ASK_OPENING = { ru: "Игрок не прочёл, чем кончился удар его стороны:", en: "The player has not read what came of their side's own blow:" } as const;
export function untoldBlowsAsk(language: "ru" | "en", lines: readonly string[], role: "dm" | "writer"): string {
  const list = lines.join("; ");
  return language === "ru"
    ? `${ASK_OPENING.ru} ${list}. Расскажи это сейчас, текстом, на языке кампании: назови цель и скажи, попал удар или нет и что он сделал, в границах результата броска. ${role === "writer" ? "Новая ведомость не нужна." : "Потом закрой ход."}`
    : `${ASK_OPENING.en} ${list}. Tell it now, as text, in the campaign language: name the target and say whether the blow hit or missed and what it did, within the roll's result. ${role === "writer" ? "No new ledger is needed." : "Then finish the turn."}`;
}
export const isUntoldBlowsAsk = (text: string) => text.startsWith(ASK_OPENING.ru) || text.startsWith(ASK_OPENING.en);
