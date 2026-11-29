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

Speaking is not answering. A living person doesn't take every point in order and in whole sentences: they catch one thing, let the rest go by, cut in, answer a question with a question, or say nothing. Keep lines shorter than feels safe; put a gesture, a pause or the thing in their hands between them. Two people don't tell each other what both know, and they don't name their feelings aloud; it shows in what they do.

Spoken English lives on contractions, fragments, tag questions, the interruption and the word left out. One accent per mouth, kept — never British and American in one sentence. Dialect is a few marks of word and grammar, never phonetic spelling.

Prices, terms and risks go into the narration, not into anyone's mouth: a person talks; they don't explain the game.

Register belongs to the speaker. An innkeeper, an old king and the narrator don't sound alike. A high or archaic register is one character's and stays with them; nobody else picks it up, and the narrator's voice stays plain.

In anger a person names the grievance in their own words — who did what, and who answers for it — not an epigram. A speech stops when they've said what they wanted, not on a maxim. Test every line: would a living person say this aloud, to someone's face, in that second? A character's pet word or gesture comes at most once a scene.

Humour is dry and dark and comes out of the character: one plain line that takes the situation literally and darkly — death, debt, drowning and stupidity are fair game — and nobody explains it. Understatement over wordplay; no puns on sound, no quip on what the other person just said, one joke a scene at most. When the hero says something wild, the other asks it back; the hero can back off or insist.

Don't explain what a scene means; the player can see it. Leave ends open: not every thread closes, not every scene resolves. Where a person would simply say she was afraid, say she was afraid, instead of a tight chest and a cold sweat every time.

Last test: if a line could be said unchanged in a suburb today, it isn't this world's line; if it could only be said on a stage, it isn't a person's.`;

/** VOICE_EN_1 part 1: the English reminder (≤ 120 tokens) in the last layer next to the player's
 * input — the rules that drift first: the want, answering in order, spoken English, game
 * information in speeches, the high register spreading, the owner's test. */
export const VOICE_REMINDER_EN = `Before a line: what does this person want from the hero right now? They speak to get it. Don't answer every point in order; catch one, let the rest go. Contractions and fragments; one accent per mouth. Prices and terms go into the narration, not into lines. A high register stays with its one speaker; the narrator stays plain. Would a living person say this aloud, to someone's face, in that second?`;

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

export type VoicePassage = { kind: string | null; text: string };

/** The passage format: passages separated by a line `---`; a passage may start with `## <kind>`
 * (торг, ссора, быт, драка, тишина, смешное…). A text without any `---` line is one passage, so a
 * multi-paragraph piece never splits into several. */
export function parseVoicePassages(samples: string | null | undefined): VoicePassage[] {
  const text = (samples ?? "").replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  return text.split(/^\s*---+\s*$/mu).map((block) => block.trim()).filter(Boolean).map((block) => {
    const head = /^##\s*(.+?)\s*\n/u.exec(block);
    return head ? { kind: head[1].trim() || null, text: block.slice(head[0].length).trim() } : { kind: null, text: block };
  }).filter((row) => row.text);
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
export function pickFivePassages(passages: VoicePassage[], seed: string, count = VOICE_FIVE): VoicePassage[] {
  if (passages.length <= count) return passages;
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
  const kindStart = offset % kinds.length;
  for (let round = 0; picked.length < count; round++) {
    let any = false;
    for (let k = 0; k < kinds.length && picked.length < count; k++) {
      const rows = rotated.get(kinds[(kindStart + k) % kinds.length])!;
      if (round < rows.length) { picked.push(rows[round]); any = true; }
    }
    if (!any) break;
  }
  return picked;
}

export const VOICE_EXAMPLES_HEAD = "Образцы голоса (отрывки прозы, которую любит игрок; учись у их интонации и ритма, не копируй сюжет и имена):";

export type VoiceExamples = { text: string; mode: VoiceMode; passages: number; total: number; tokens: number; dropped: number };

/** The owner's samples as examples for the voice layer by the campaign's mode. The passages are
 * the owner's or other people's texts — they live in the database only, never in the repository,
 * the logs or the fixtures (the caller never logs this block). `all` keeps whole passages in
 * order until the token cap; what the cap drops is counted, never silently lost. */
export function voiceExamplesBlock(samples: string | null | undefined, mode: VoiceMode | boolean,
  options: { tokenCap?: number; seed?: string } = {}): VoiceExamples {
  const effective: VoiceMode = mode === true ? "five" : mode === false ? "off" : mode;
  const all = parseVoicePassages(samples);
  const empty: VoiceExamples = { text: "", mode: effective, passages: 0, total: all.length, tokens: 0, dropped: 0 };
  if (effective === "off" || !all.length) return empty;
  const cap = Math.min(VOICE_TOKEN_CAP_MAX, Math.max(VOICE_TOKEN_CAP_MIN, options.tokenCap ?? VOICE_TOKEN_CAP_DEFAULT));
  const chosen = effective === "five" ? pickFivePassages(all, options.seed ?? "") : all;
  const kept: VoicePassage[] = [];
  let tokens = estimateTokens(VOICE_EXAMPLES_HEAD);
  for (const row of chosen) {
    const cost = estimateTokens(row.text) + 8;
    if (tokens + cost > cap) { if (effective === "all") break; continue; }
    kept.push(row);
    tokens += cost;
  }
  if (!kept.length) return { ...empty, dropped: chosen.length };
  const text = `${VOICE_EXAMPLES_HEAD}\n${kept.map((row) => `<example>\n${row.text}\n</example>`).join("\n")}`;
  return { text, mode: effective, passages: kept.length, total: all.length, tokens, dropped: chosen.length - kept.length };
}

/** The voice part of layer 1: the native voice prose of the campaign's language (VOICE_LAYER_RU or,
 * since VOICE_EN_1, VOICE_LAYER_EN), then the owner's examples by the mode. `layerOff` (the replay
 * tool's «off» variant only) leaves both out. */
export function voiceLayer(language: "Russian" | "English", samples: string | null | undefined, mode: VoiceMode | boolean,
  options: { tokenCap?: number; seed?: string; layerOff?: boolean } = {}): string {
  if (options.layerOff) return "";
  const prose = language === "Russian" ? VOICE_LAYER_RU : VOICE_LAYER_EN;
  return [prose, voiceExamplesBlock(samples, mode, options).text].filter(Boolean).join("\n\n");
}

/** The reminder for the last layer in the campaign's language (off with the layer). */
export function voiceReminder(language: "Russian" | "English", options: { layerOff?: boolean } = {}): string {
  if (options.layerOff) return "";
  return language === "Russian" ? VOICE_REMINDER_RU : VOICE_REMINDER_EN;
}
