// MERGE_ROUND_2 decision 1 (the owner, 12-08 13:00: «adopt (e)»). The lean layer — MERGE_ROUND_1's variant (e), about sixty
// words of our own (scripts/eval/fixtures/merge-round-1-variant-e.txt, byte for byte in English) — is layer 1's text in
// place of the register block and the voice layer: the voice prose, its reminder, the voice examples, the speech profiles
// and the dialect line all stay out. And speech is dropped from the Character Model (b′'s finding: the fragments live in
// the profile's speech text). The owner's «literary» switch still turns the register (the owner's own option, MERGE_PLAY_2B
// amendment 14): with it on, the literary register stands where the lean layer would. The layer before this decision
// stays reachable only through the language measurement's `promptVariant.legacyVoiceLayer` (never set by the database).
import type { RuntimeSource } from "../server-contracts.ts";
import { narrationRegister } from "./narration-register.ts";
import { parseDmOptions } from "./options.ts";
import { fightLines } from "../../fight/layer.ts";

export const LEAN_LAYER_EN = "Write in plain, clear English that anyone can follow on the first read. Use no metaphors, no idioms and no flourishes. Say directly what the hero sees, hears and does. Keep the sentences short. When people speak, they speak in whole sentences, with a subject and a verb. Numbers go on the card, never in the prose.";

export const LEAN_LAYER_RU = "Пиши простым, ясным русским языком, понятным любому с первого прочтения. Без метафор, без идиом и без украшений. Прямо говори, что герой видит, слышит и делает. Предложения короткие. Пусть люди говорят естественно. Короткая реплика вроде «Слышишь?» может быть законченной. Расчёты оставляй на карточке, а цены, сроки и расстояния сохраняй в речи.";

// CHECK_TURN_1 Part 1 item 4: the check that ends the turn, in the layer's own few words; and DM_PROMPT_DIET_1's line
// (PLAY_2_FIX_LIST K-add 5, the owner's 17:5x) with its third clause — things after the roll, never instead of it, and no
// intensifiers. After the measured sixty words, which stay byte for byte as MERGE_ROUND_1 measured them. Part 3 item 8:
// the table's examples (the Basic Rules' «chance of failure, uncertain outcome»): what is a check, what is just said.
// Part 4 (run 2): «both halves short» (Part 1 item 2) — run 1's turns ran two to four times longer than (e) adopted's.
// PLAYTEST_MODEL_1 Part 0 (the owner's reading of CHECK_TURN_1's report, 12-08 20:4x): «finding who tied a knot» is out
// (it pulled t1's check a turn early; the examples stay the table's plain ones), and the outcome half is one or two
// paragraphs (F&F's «Response Length»; the owner's «ходы меньше»).
export const CHECK_TURN_LINES_EN = "When the outcome is uncertain and failure would matter, ask for the check and stop: the player rolls, and you tell the outcome next turn. Keep turns short: a check cuts one into two short halves, and the outcome half is one or two paragraphs. A lie to a guard, a climb in the rain, reading a stranger's face: checks. What is certain, just say: an unlocked door, a walk across a yard. What is in view, say in things: material, size, mark; what needs a roll, say after the roll. No intensifiers, no dressed tails: a fact stands by itself.";

export const CHECK_TURN_LINES_RU = "Когда исход неясен и неудача что-то значит, попроси проверку и остановись: бросает игрок, а исход ты скажешь в следующем ходу. Ходы короткие: проверка режет ход на две короткие половины, и половина с исходом — один-два абзаца. Ложь стражнику, подъём под дождём, прочесть лицо незнакомца — проверки. Что ясно — просто скажи: незапертая дверь, пройти через двор. Что на виду, говори вещами: материал, размер, метка; что требует броска — после броска. Без усилителей и без нарядных хвостов: факт стоит сам по себе.";

// FIX_FROM_FLAGS_1 Part 5 (flag 3): «going to coal mine» was answered with constables in the way and «(Out of game: leaving
// for the pit now means walking off the watch… Do you still mean to go?)» — the DM argued with the player in a bracket.
// One line in place of PLAY_4_FIXES_2's «ask in one line» before a long move: the player who says where the hero goes is
// taken there, the cost told in the story; the DM still never moves the hero further than the player said; the only
// out-of-game line the DM writes is the rules' («that needs a check»).
export const GO_LINE_EN = "Take the hero where the player says, and no further; tell the cost in the story — what is left behind, who notices — never as a question out of game or a bracket; out of game, say only the rules: «that needs a check».";
export const GO_LINE_RU = "Веди героя туда, куда сказал игрок, и не дальше; цену скажи в истории — что остаётся позади, кто заметит, — никогда вопросом вне игры или в скобках; вне игры говори только правила: «здесь нужна проверка».";

// PLAY_4_FIXES_2 item 9 (PLAYTEST_MODEL_1): the player's first change — the DM sent the hero up the valley for a day, and
// the morning after a promise to wait, without a word (a turn with nothing in it was waited on as well); and the voice
// slid from «you» to «Wenna» on turn 4 and stayed in the third person. Two lines, a few words each.
export const PLAYER_LINES_EN = `${GO_LINE_EN} An empty or garbled turn: ask, do not wait. Speak to the hero as «you», in the second person, throughout.`;

export const PLAYER_LINES_RU = `${GO_LINE_RU} Пустой или невнятный ход — спроси, не жди. К герою — на «ты», во втором лице, всё время.`;

// DM_PROMPT_DIET_1 D′ fix 2 (MERGE_ROUND_3: «I go for the one with the crossbow… sword out» and the Foreman's «I attack
// Vane again, shield first» were each answered with a menu of options, the action never played): a clear order is
// played, not answered with a menu. One line, twelve words or fewer.
export const ORDER_LINE_EN = "Play a clear stated action now; never answer it with a menu.";
export const ORDER_LINE_RU = "Ясно заявленное действие разыграй сразу; не отвечай на него меню.";

/** The lean layer in the instructions' language: the Russian text for Russian instructions; otherwise the English text
 * naming the campaign's language (an English campaign reads the measured words exactly), then the check-turn lines and
 * FIGHT_FEEL_1's fight lines (`src/lib/fight/layer.ts`), the order line (DM_PROMPT_DIET_1 D′ fix 2), then the player's
 * two lines (PLAY_4_FIXES_2 item 9) last (MERGE_ROUND_3: the fight lines sit beside the player's, which keep the end). */
export function leanLayer(language: "Russian" | "English", ru: boolean): string {
  if (ru) return `${LEAN_LAYER_RU} ${CHECK_TURN_LINES_RU} ${fightLines(true)} ${ORDER_LINE_RU} ${PLAYER_LINES_RU}`;
  return `${language === "English" ? LEAN_LAYER_EN : LEAN_LAYER_EN.replace("plain, clear English", `plain, clear ${language}`)} Here “numbers” means dice and modifiers. Keep actual counts, prices, distances and deadlines in the story. ${CHECK_TURN_LINES_EN} ${fightLines(false)} ${ORDER_LINE_EN} ${PLAYER_LINES_EN}`;
}

/** The measurement's way back to the layer as it was before decision 1 (the register block, the voice layer, the speech
 * profiles, speech in the Character Models). Never set by the database. */
export function legacyVoiceLayer(source: Pick<RuntimeSource, "promptVariant">): boolean {
  return !!source.promptVariant?.legacyVoiceLayer;
}

/** Speech is out of the Character Models — always, unless the measurement asks for the older layer (or sets the switch). */
export function characterSpeechOff(source: Pick<RuntimeSource, "promptVariant">): boolean {
  return source.promptVariant?.characterSpeechOff ?? !legacyVoiceLayer(source);
}

/** What stands in layer 1 in place of the register and voice blocks: a measurement's instruction when it gives one; the
 * lean layer by default (the literary register when the owner's switch says «literary»); "" on the older layer (the
 * register and voice blocks then come as before). */
export function registerAndVoiceText(source: Pick<RuntimeSource, "promptVariant" | "dmOptions">, language: "Russian" | "English", ru: boolean): string {
  const given = source.promptVariant?.registerAndVoice?.trim();
  if (given) return given;
  if (legacyVoiceLayer(source)) return "";
  if (parseDmOptions(source.dmOptions).narration !== "literary") return leanLayer(language, ru);
  // Literary prose still uses exactly the same player checks, combat and movement boundaries.
  return [narrationRegister("literary", ru), ru ? CHECK_TURN_LINES_RU : CHECK_TURN_LINES_EN, fightLines(ru),
    ru ? ORDER_LINE_RU : ORDER_LINE_EN, ru ? PLAYER_LINES_RU : PLAYER_LINES_EN].join(" ");
}
