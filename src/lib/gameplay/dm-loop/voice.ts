// The Russian voice layer (the voice stage, docs/stages/VOICE.md «The build» part 1) and the
// mechanics around it (polish group 7, voice stage part 3). Where the voice part sits: layer 1,
// cached, right after the turn shape; the short reminder: the last, uncached layer next to the
// player's input. The owner's «Образцы голоса» are quoted here when the campaign's examples mode
// allows it — five diverse passages or the whole bank up to a token cap, both in the cached
// layer. The prose below is written natively in Russian from the stage's research: people speak
// to get something from the listener; speaking is not answering; the particles and word order
// of spoken Russian; game information in the narration, not in speeches; metaphors with the
// narrator; the quotable-line test; the «Э?» pause. Fix run B4 (key finding 1): the humour recipe is gone — speech
// ends on the thought, no quips on another's word, a joke at most once a scene and from character; and (B4, from the
// Russian instructions' review) no accented last word or clipped ending for effect — they fed the closing clincher.
import { estimateTokens } from "./tokens.ts";

/** The voice part of layer 1 for a Russian campaign — native Russian prose, about 400–600
 * tokens. Says what to do and why, in the spirit of Галь and Чуковский: verbs, plain words,
 * meaning over structure. */
export const VOICE_LAYER_RU = `Голос. Люди говорят, чтобы добиться чего-то от того, кто перед ними, а не чтобы их процитировали. Прежде чем человек откроет рот, реши, чего он хочет от героя сейчас; реплика работает на это. У каждого свой интерес: отказать, выторговать, выведать, отвязаться.

Говорить — не значит отвечать. Живой человек не отвечает на всё по порядку полными фразами: цепляется за одно, остальное мимо ушей, перебивает, спрашивает в ответ, молчит. Реплики короче, чем хочется; между ними — жест, пауза, дело в руках. Двое не пересказывают друг другу известное обоим и не называют чувств вслух — их видно по поступкам.

Русская речь живёт частицами и порядком слов: же, ведь, -то, ну, вот, уж, небось, разве — там, где их сказал бы живой человек, а не для украшения; порядок слов живой, как в устной речи, но без ударного слова в конце ради эффекта; фраза обрывается, когда человека перебили или он сам осёкся, а не вместо точки для красоты. Слово простое, глагол вместо отглагольного имени.

Цены, условия, риски — в рассказ, не вкладывай их в реплики: человек говорит, а не объясняет игру. Сравнения остаются у рассказчика, и редко. В гневе человек называет обиду своими словами — кто что сделал и кому ответить, — а не чеканит афоризм. Проверь каждую реплику: сказал бы это живой человек вслух, в лицо, в ту секунду? Словечко или жест персонажа — не чаще раза за сцену.

Речь кончается, когда человек сказал, что хотел, — не афоризмом. Острот на чужие слова нет; шутка — не чаще раза за сцену и только из характера. Когда герой говорит дикость, человек напротив переспрашивает («Э?», «Чего?») — и герой может отступить или настоять.`;

/** The short reminder (≤ 120 tokens) in the last layer next to the player's input: the two or
 * three rules that drift first — the want, the assistant habit, game information in speeches,
 * the owner's test. */
export const VOICE_REMINDER_RU = `Перед репликой — чего человек хочет от героя сейчас; он говорит, чтобы это получить. Не отвечай на всё по порядку: одно зацепить, остальное мимо. Цены и условия — в рассказ, не в реплики. Сказал бы это живой человек вслух, в лицо, в ту секунду?`;

/** VOICE_EN_1 part 1: the voice part of layer 1 for an English campaign — written natively in
 * English prose, not translated from the Russian (docs/stages/VOICE_EN_1.md «The build» 1): the
 * want, speaking is not answering, spoken English (contractions, fragments, one accent per mouth),
 * game information in the narration, register belongs to the speaker, the grievance in anger, the
 * owner's test, the humour of fix run B4 (from character, no quip on another's word, once a scene),
 * StoryScope's three narrative rules and the Le Guin test. About 400–600 tokens. */
export const VOICE_LAYER_EN = `Voice. People speak to get something from the person in front of them, not to be quoted. Before anyone speaks, decide what they want from the hero right now — to refuse, to haggle, to find out, to be rid of them — and let the line work for it.

Speaking is not answering. A living person doesn't take every point in order: they catch one thing, let the rest go by, cut in, answer a question with a question, or say nothing. Keep lines short, and put a gesture, a pause or the thing in their hands between them. Two people don't tell each other what both know, and they don't name their feelings aloud; it shows in what they do.

Terse is not elliptical: a short line is still a whole sentence with its subject and verb, understood on the first read — never a run of fragments («Might keep them off. Might bring them in to look.»), never a word left out for the listener to supply. Plain is neutral English: contractions (don't, it's), but no dialect ones («I'll not», «half seven»), no period idiom («guv'nor»), no saying a dictionary does not hold («it's my name on the next line»). One accent per mouth; period speech only with the owner's «period British» switch, a few marks, never phonetic spelling.

Prices, terms and risks go into the narration, not into anyone's mouth: a person talks; they don't explain the game.

Register belongs to the speaker. An innkeeper, an old king and the narrator don't sound alike. A high or archaic register is one character's and stays with them; nobody else picks it up, and the narrator's voice stays plain.

In anger a person names the grievance in their own words — who did what, and who answers for it — not an epigram. A speech stops when they've said what they wanted, not on a maxim. Test every line: would a living person say this aloud, to someone's face, in that second? A character's pet word or gesture comes at most once a scene.

Humour is dry and dark and comes out of the character: one plain line that takes the situation literally and darkly — death, debt, drowning and stupidity are fair game — and nobody explains it. Understatement over wordplay; no puns on sound, no quip on what the other person just said, one joke a scene at most. When the hero says something wild, the other asks it back; the hero can back off or insist.

Don't explain what a scene means; the player can see it. Leave ends open: not every thread closes, not every scene resolves. Where a person would simply say she was afraid, say she was afraid, instead of a tight chest and a cold sweat every time.

Last test: a line is understood on the first read; if it could only be said on a stage, it isn't a person's. The world's colour is in its things, not in invented sayings.`;

/** VOICE_EN_1 part 1: the English reminder (≤ 120 tokens) in the last layer next to the player's
 * input — the rules that drift first: the want, answering in order, spoken English, game
 * information in speeches, the high register spreading, the owner's test. */
export const VOICE_REMINDER_EN = `Before a line: what does this person want from the hero right now? They speak to get it. Don't answer every point in order; catch one, let the rest go. Short lines, whole sentences: terse is not elliptical. Neutral English, no dialect or period idiom; one accent per mouth. Prices and terms go into the narration, not into lines. A high register stays with its one speaker; the narrator stays plain. Would a living person say this aloud, to someone's face, in that second?`;

// --- «Образцы голоса»: the passage format and the examples mode (part 3) ---------------------

/** The campaign's examples mode: off · five (diverse by kind, stable per session) · all (many-shot up to the cap). */
export type VoiceMode = "off" | "five" | "all";
export const VOICE_MODES: readonly VoiceMode[] = ["off", "five", "all"];
export const isVoiceMode = (value: unknown): value is VoiceMode => typeof value === "string" && (VOICE_MODES as readonly string[]).includes(value);
/** The token cap of the «all» mode (the setting's default, floor and ceiling), estimated tokens. */
export const VOICE_TOKEN_CAP_DEFAULT = 30_000;
export const VOICE_TOKEN_CAP_MIN = 1_000;
export const VOICE_TOKEN_CAP_MAX = 150_000;
/** The samples' store holds this many characters (migration 70; the bank of 40 passages is about 80 000). */
export const VOICE_SAMPLES_MAX_CHARS = 200_000;
export const VOICE_FIVE = 5;

/** VOICE_EN_1 part 3: a passage's register — spoken, neutral or high (a high or archaic register is
 * one speaker's; the five pick takes at most one such passage). */
export type VoiceRegister = "spoken" | "neutral" | "high" | "dialect";
export const VOICE_REGISTERS: readonly VoiceRegister[] = ["spoken", "neutral", "high", "dialect"];
/** `register` is present only when the passage's head names one. */
export type VoicePassage = { kind: string | null; text: string; register?: VoiceRegister };

/** The passage format: passages separated by a line `---`; a passage may start with `## <kind>`
 * (торг, ссора, быт, драка, тишина, смешное… / bargaining, argument, quiet, owner's pick…) and,
 * since VOICE_EN_1, an optional register tag beside the kind: `## kind · register: spoken | neutral
 * | high` (a `|` or `;` separator works too). A text without any `---` line is one passage, so a
 * multi-paragraph piece never splits into several. */
export function parseVoicePassages(samples: string | null | undefined): VoicePassage[] {
  const text = (samples ?? "").replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  return text.split(/^\s*---+\s*$/mu).map((block) => block.trim()).filter(Boolean).map((block): VoicePassage => {
    const head = /^##\s*(.+?)\s*(?:\n|$)/u.exec(block);
    if (!head) return { kind: null, text: block };
    const body = block.slice(head[0].length).trim();
    const tagged = /^(.*?)\s*[·|;]\s*register\s*:\s*(\p{L}+)\s*$/iu.exec(head[1]);
    const register = tagged ? tagged[2].toLowerCase() : null;
    const kind = (tagged ? tagged[1] : head[1]).trim() || null;
    return register && (VOICE_REGISTERS as readonly string[]).includes(register) ? { kind, text: body, register: register as VoiceRegister } : { kind, text: body };
  }).filter((row) => row.text);
}

/** VOICE_EN_1 amendment 1: «owner's grate» — passages the owner marked as bad. They are negatives for
 * the metrics and the blind page only: never quoted to the DM as examples. */
/** FIX_PLAY_1 item 9: the marks of period or regional English speech — dialect contractions, period idiom, phonetic
 * spellings. Plain is neutral English; a sample carrying these is dialect and travels only with the «period British»
 * switch on. */
const DIALECT_MARKS: readonly RegExp[] = [
  /\b(?:I|you|we|they|he|she|it)['’]ll not\b/iu, /\b(?:I|you|we|they|he|she|it)['’]d not\b/iu, /\bhalf (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/iu,
  /\bguv['’]?nor\b/iu, /\bain['’]t\b/iu, /\b(?:summat|nowt|owt|innit|reckon(?:ed)? not)\b/iu, /['’]tis\b|['’]twas\b/iu, /\bt['’]\s/iu,
  /\byou done\?/iu, /\b(?:I|we|you)['’]m to\b|\b(?:I|we|you) am to\b/iu, /\bthere['’]s (?:two|three|four|some|many)\b/iu, /\bmissus\b|\blass\b|\bbairn\b/iu, /\bo['’] the\b/iu,
];
/** How many distinct dialect marks a passage carries. */
export function dialectMarks(text: string): number {
  return DIALECT_MARKS.filter((mark) => mark.test(text)).length;
}
/** A passage that is dialect: tagged `register: dialect`, or carrying two or more distinct marks. */
export function isDialectPassage(row: VoicePassage): boolean {
  return row.register === "dialect" || dialectMarks(row.text) >= 2;
}

export const isNegativeKind = (kind: string | null | undefined): boolean => !!kind && /^(?:owner['’]?s\s+)?grates?$/iu.test(kind.trim());

/** The language of a passage by its letters: Cyrillic over Latin is Russian, else English. */
export function passageLanguage(text: string): "Russian" | "English" {
  const cyrillic = (text.match(/\p{Script=Cyrillic}/gu) ?? []).length;
  const latin = (text.match(/\p{Script=Latin}/gu) ?? []).length;
  return cyrillic > latin ? "Russian" : "English";
}

/** A small stable hash (FNV-1a) for the per-session offset. */
function hashOf(seed: string): number {
  let hash = 2166136261;
  for (let at = 0; at < seed.length; at++) { hash ^= seed.charCodeAt(at); hash = Math.imul(hash, 16777619) >>> 0; }
  return hash;
}

/** Five passages diverse by kind: round-robin over the kinds in their order of first appearance,
 * each kind's own order rotated by the seed (the session), so the pick is stable for a session —
 * the cached layer does not change turn to turn — and different sessions see different pieces. */
export function pickFivePassages(passages: VoicePassage[], seed: string, count = VOICE_FIVE, options: { maxHigh?: number } = {}): VoicePassage[] {
  // VOICE_EN_1 part 3: at most one `high` passage among the five (high register is the drift the model takes most readily).
  const maxHigh = options.maxHigh ?? 1;
  const highs = passages.filter((row) => row.register === "high").length;
  if (passages.length <= count && highs <= maxHigh) return passages;
  const kinds: string[] = [];
  const byKind = new Map<string, VoicePassage[]>();
  for (const row of passages) {
    const kind = row.kind ?? "";
    if (!byKind.has(kind)) { kinds.push(kind); byKind.set(kind, []); }
    byKind.get(kind)!.push(row);
  }
  const offset = hashOf(seed);
  const rotated = new Map(kinds.map((kind, index) => {
    const rows = byKind.get(kind)!;
    const start = (offset + index) % rows.length;
    return [kind, [...rows.slice(start), ...rows.slice(0, start)]];
  }));
  const picked: VoicePassage[] = [];
  let highPicked = 0;
  const kindStart = offset % kinds.length;
  for (let round = 0; picked.length < count; round++) {
    let any = false;
    for (let k = 0; k < kinds.length && picked.length < count; k++) {
      const rows = rotated.get(kinds[(kindStart + k) % kinds.length])!;
      if (round >= rows.length) continue;
      any = true;
      if (rows[round].register === "high") { if (highPicked >= maxHigh) continue; highPicked++; }
      picked.push(rows[round]);
    }
    if (!any) break;
  }
  return picked;
}

export const VOICE_EXAMPLES_HEAD = "Образцы голоса (отрывки прозы, которую любит игрок; учись у их интонации и ритма, не копируй сюжет и имена):";
/** VOICE_EN_1 part 3: the English twin of the examples head; an English campaign's examples carry their kind and register. */
export const VOICE_EXAMPLES_HEAD_EN = "Voice samples (passages of prose the player likes, each tagged with its kind of scene and, where known, its register; learn their tone, rhythm and how people talk in them, never their plots or names; a register=\"high\" passage shows one speaker's high register — it stays with that kind of speaker and never becomes the narrator's or anyone else's):";
export const voiceExamplesHead = (language: "Russian" | "English" | undefined) => (language === "English" ? VOICE_EXAMPLES_HEAD_EN : VOICE_EXAMPLES_HEAD);

/** `negatives`: the owner's grates left out; `otherLanguage`: passages not in the campaign's language left out. */
export type VoiceExamples = { text: string; mode: VoiceMode; passages: number; total: number; tokens: number; dropped: number; negatives: number; otherLanguage: number;
  /** FIX_PLAY_1 item 9: dialect passages left out because the «period British» switch is off (English campaigns). */
  dialect: number };

const attribute = (value: string) => value.replace(/["<>\n]/g, "'").trim();
/** The opening tag of one example: plain for a Russian campaign (as the voice stage had it), with the kind
 * and the register for an English one (VOICE_EN_1: examples tagged by scene function). */
function exampleTag(row: VoicePassage, language: "Russian" | "English" | undefined): string {
  if (language !== "English") return "<example>";
  const attrs = [row.kind ? `kind="${attribute(row.kind)}"` : "", row.register ? `register="${row.register}"` : ""].filter(Boolean).join(" ");
  return attrs ? `<example ${attrs}>` : "<example>";
}

/** The owner's samples as examples for the voice layer by the campaign's mode. The passages are
 * the owner's or other people's texts — they live in the database only, never in the repository,
 * the logs or the fixtures (the caller never logs this block). `all` keeps whole passages in
 * order until the token cap; what the cap drops is counted, never silently lost. */
export function voiceExamplesBlock(samples: string | null | undefined, mode: VoiceMode | boolean,
  options: { tokenCap?: number; seed?: string; language?: "Russian" | "English"; periodBritish?: boolean } = {}): VoiceExamples {
  const effective: VoiceMode = mode === true ? "five" : mode === false ? "off" : mode;
  const parsed = parseVoicePassages(samples);
  // VOICE_EN_1: the owner's grates are never examples; with the campaign's language known, a passage in the other
  // language never travels (the account default may be the other language's bank).
  const positives = parsed.filter((row) => !isNegativeKind(row.kind));
  const inLanguage = options.language ? positives.filter((row) => passageLanguage(row.text) === options.language) : positives;
  // FIX_PLAY_1 item 9: in an English campaign a dialect passage goes under the «period British» switch.
  const all = options.language === "English" && !options.periodBritish ? inLanguage.filter((row) => !isDialectPassage(row)) : inLanguage;
  const empty: VoiceExamples = { text: "", mode: effective, passages: 0, total: parsed.length, tokens: 0, dropped: 0,
    negatives: parsed.length - positives.length, otherLanguage: positives.length - inLanguage.length, dialect: inLanguage.length - all.length };
  if (effective === "off" || !all.length) return empty;
  const cap = Math.min(VOICE_TOKEN_CAP_MAX, Math.max(VOICE_TOKEN_CAP_MIN, options.tokenCap ?? VOICE_TOKEN_CAP_DEFAULT));
  const chosen = effective === "five" ? pickFivePassages(all, options.seed ?? "") : all;
  const head = voiceExamplesHead(options.language);
  const kept: VoicePassage[] = [];
  let tokens = estimateTokens(head);
  for (const row of chosen) {
    const tag = exampleTag(row, options.language);
    const cost = estimateTokens(row.text) + 8 + (tag === "<example>" ? 0 : estimateTokens(tag));
    if (tokens + cost > cap) { if (effective === "all") break; continue; }
    kept.push(row);
    tokens += cost;
  }
  if (!kept.length) return { ...empty, dropped: chosen.length };
  const text = `${head}\n${kept.map((row) => `${exampleTag(row, options.language)}\n${row.text}\n</example>`).join("\n")}`;
  return { ...empty, text, passages: kept.length, tokens, dropped: chosen.length - kept.length };
}

/** The voice part of layer 1: the native voice prose of the campaign's language (VOICE_LAYER_RU or,
 * since VOICE_EN_1, VOICE_LAYER_EN), then the owner's examples by the mode. `layerOff` (the replay
 * tool's «off» variant only) leaves both out. */
export function voiceLayer(language: "Russian" | "English", samples: string | null | undefined, mode: VoiceMode | boolean,
  options: { tokenCap?: number; seed?: string; layerOff?: boolean; periodBritish?: boolean } = {}): string {
  if (options.layerOff) return "";
  const prose = language === "Russian" ? VOICE_LAYER_RU : VOICE_LAYER_EN;
  return [prose, voiceExamplesBlock(samples, mode, { ...options, language }).text].filter(Boolean).join("\n\n");
}

/** The reminder for the last layer in the campaign's language (off with the layer). */
export function voiceReminder(language: "Russian" | "English", options: { layerOff?: boolean } = {}): string {
  if (options.layerOff) return "";
  return language === "Russian" ? VOICE_REMINDER_RU : VOICE_REMINDER_EN;
}
