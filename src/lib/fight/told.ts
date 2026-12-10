// DM_PROMPT_DIET_1 Part D′ fix 4 (MERGE_ROUND_3's Foreman fight, turn 3): the hero's own blow is never untold. The
// receipt said «Rowan → Garrick Vane: 16 vs AC 15 · hit, 8 damage»; the story said «cut at him with the longsword» and
// went on to the foes' blows — the player never read that the cut landed. As LOOT_1's told guard (loot/told.ts) and
// FIX_PLAY_1's roll outcome: when a party member's attack lands in the turn, the narration must carry its hit or its miss
// — one sentence that names the target (a distinctive word of its name, four letters or more) and says a hit, a wound or
// a miss (or the sentence after it, about the target alone, when the first names no one else). If not, the DM is told
// once (a refused finish_turn on the single loop, a note to the writer on the split); the turn is never refused whole.
// A blow that drops its target is the player's moment (the killing blow is asked, not told) and is not checked. Pure.
import type { DmLoopReceipt } from "../gameplay/dm-loop/contracts.ts";
import type { ShadowState } from "../gameplay/dm-loop/shadow.ts";
import { nameMatch, tokensOf, type Token } from "./story-weapons.ts";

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
  "sidesteps?", "sidestepped", "twists? (?:aside|away)", "steps? (?:back|aside|out of reach)", "jerks? (?:back|away)", "leans? away", "slips? (?:aside|past)",
  "шата\\p{L}*", "пошатну\\p{L}*", "оседа\\p{L}*", "осел", "осела", "вскрикива\\p{L}*", "вскрикну\\p{L}*", "охает", "охнул\\p{L}*", "хрипит", "морщит\\p{L}*",
  "уклоня\\p{L}*", "уклони\\p{L}*", "увернул\\p{L}*", "уворачива\\p{L}*", "отбива\\p{L}*", "отбил\\p{L}*", "отбит\\p{L}*", "парир\\p{L}*", "блокир\\p{L}*",
  "пригиба\\p{L}*", "пригнул\\p{L}*", "отшатыва\\p{L}*", "отшатну\\p{L}*", "отпрыгива\\p{L}*", "отпрыгну\\p{L}*", "невредим\\p{L}*", "принима\\p{L}* на щит", "принял\\p{L}* на щит",
].join("|"));
const AT_HERO = /^(?:you|your|yours|yourself|ты|тебя|тебе|тобой|тво\p{L}*|вас|вам|ваш\p{L}*)$/u;
const PRONOUN = /^(?:he|him|his|she|her|it|its|they|them|their|он|его|ему|него|нему|ним|нём|она|её|ее|ей|неё|нее|ней|они|их|им|них)$/u;

/** Whether a sentence says what a blow did: a target's word, or an attacker's word not aimed at the hero. */
function saysBlow(sentence: string): boolean {
  BY_TARGET.lastIndex = 0;
  if (BY_TARGET.test(sentence)) return true;
  for (const match of sentence.matchAll(BY_ATTACKER)) {
    const after = tokensOf(sentence.slice((match.index ?? 0) + match[0].length)).slice(0, 5);
    if (!after.some((token) => AT_HERO.test(token.low))) return true;
  }
  return false;
}

/** A person's distinctive name words (four letters or more, no other person's); capitalised in the record, capitalised in
 * the story. */
function wordsOf(person: Person, people: readonly Person[]): { word: string; capital: boolean }[] {
  const mine = tokensOf(person.name).map((t) => t.raw).filter((raw) => raw.length >= 4);
  const others = new Set(people.filter((p) => p.id !== person.id).flatMap((p) => tokensOf(p.name).map((t) => t.low)));
  return [...new Set(mine)].filter((raw) => !others.has(raw.toLocaleLowerCase())).map((raw) => ({ word: raw.toLocaleLowerCase(), capital: /^\p{Lu}/u.test(raw) }));
}
const names = (tokens: readonly Token[], words: readonly { word: string; capital: boolean }[]) => tokens.some((token) => words.some((word) => nameMatch(token, word)));

/** The party's blows of this turn: each ok attack (`roll` kind attack, `combat` attack) by a party member at someone
 * outside the party, with its target's name and its card line; a blow that dropped its target is left out. */
export function partyBlows(receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], party: ReadonlySet<string>, people: readonly Person[]): UntoldBlow[] {
  const byRef = (ref: unknown) => (typeof ref === "string" ? people.find((p) => p.id === ref) ?? people.find((p) => p.name.toLocaleLowerCase() === ref.trim().toLocaleLowerCase()) ?? null : null);
  const out: UntoldBlow[] = [];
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
    if (!targetName || (target && party.has(target.id))) continue;
    // the killing blow: the player's moment — narrated up to the blow, then asked
    const applied = isRecord(damage?.applied) ? damage!.applied as Record<string, unknown> : null;
    if (typeof value.playerMoment === "string" || applied?.after === 0 || /→ 0\/\d|coup de grâce|добит/u.test(row.result.summary)) continue;
    const line = (row.result.player ?? row.result.summary).split("\n")[0]!.slice(0, 160);
    if (!out.some((blow) => blow.target === targetName)) out.push({ target: targetName, line });
  }
  return out;
}

/** The party's blows the narration does not tell. */
export function untoldBlows(input: { receipts: readonly Pick<DmLoopReceipt, "call" | "result">[]; narration: string; party: ReadonlySet<string>; people: readonly Person[] }): UntoldBlow[] {
  const blows = partyBlows(input.receipts, input.party, input.people);
  if (!blows.length) return [];
  const paragraphs = input.narration.split(/\n\s*\n/u).map((paragraph) => paragraph.split(/(?<=[.!?…])\s+|\n+/u).filter((s) => s.trim())
    .map((text) => ({ text, tokens: tokensOf(text) })));
  const outsiders = input.people.filter((p) => !input.party.has(p.id));
  return blows.filter((blow) => {
    const target = input.people.find((p) => p.name === blow.target) ?? { id: `target:${blow.target}`, name: blow.target };
    const mine = wordsOf(target, input.people);
    if (!mine.length) return false; // a target with no distinctive word cannot be checked: never a refusal
    const others = outsiders.filter((p) => p.id !== target.id).map((p) => wordsOf(p, input.people)).filter((w) => w.length);
    const told = paragraphs.some((sentences) => sentences.some((sentence, i) => {
      if (!names(sentence.tokens, mine)) return false;
      if (saysBlow(sentence.text)) return true;
      // «You swing at Vane. The blade bites into his shoulder.»: the sentence after, about the target alone
      const next = sentences[i + 1];
      return !!next && !others.some((w) => names(sentence.tokens, w) || names(next.tokens, w)) && next.tokens.some((t) => PRONOUN.test(t.low)) && saysBlow(next.text);
    }));
    return !told;
  });
}

/** The same, read from the shadow: the party is the controlled characters and the hero; the people every record. */
export function untoldBlowsOf(shadow: ShadowState, receipts: readonly Pick<DmLoopReceipt, "call" | "result">[], narration: string): UntoldBlow[] {
  const party = new Set([...(shadow.runtime.configuration?.controlledEntityIds ?? []), ...shadow.partyIds()]);
  try { party.add(shadow.hero().id); } catch { /* no hero record: the controlled ones */ }
  const people = shadow.snapshot.entities.filter((row) => row.campaign_id === shadow.campaignId && row.kind !== "faction").map((row) => ({ id: row.id, name: row.name }));
  return untoldBlows({ receipts, narration, party, people });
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
