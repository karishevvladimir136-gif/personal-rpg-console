// DM_PROMPT_DIET_1 Part C/D: the layer-1 variants in place of the lean layer (L0 is the merged lean layer itself:
// MERGE_ROUND_1's (e) adopted, PLAY_4_FIXES_2's two lines, the check-turn lines, the fight lines and the order line).
//   L1 the DIET lines — things after the roll, not before; no intensifiers or dressed tails; adjectives of matter kept;
//      each line twelve words or fewer.
//   L2 LANGUAGE_PROBE_2's (g) — the rules and nothing about style.
//   L3 LANGUAGE_PROBE_2's (k) — (e) in the competitor's shape: «1–2 paragraphs», the mechanics out of the prose, the check
//      asked in the DM's own words and the turn ending there.
// (L4, L1 with two voices rewritten in their Character Models, was not built: Part A item 7 found the fragments in every
// speaker, not in one or two profiles. (j) is not run, as the stage says.)
import type { DietLayer } from "./flags.ts";
import { ORDER_LINE_EN, ORDER_LINE_RU } from "../lean-layer.ts";

export const DIET_LINES_EN = [
  "Write plain English a reader follows the first time.",
  "Say what the hero sees, hears and does.",
  "Name things by their matter: iron bars, wet stone, a dull crack.",
  "No metaphors, no idioms, no intensifiers like «very».",
  "End a sentence on its fact; add no dressed tail.",
  "People speak in whole sentences, with a subject and a verb.",
  "Numbers go on the card, never in the prose.",
  "If the outcome is uncertain and matters, ask for the check.",
  "After you ask for a check, stop; the outcome comes next turn.",
  "Tell what a roll decides only after the roll.",
  "What is certain, just say.",
  ORDER_LINE_EN, // Part D′ fix 2's line, word for word (one source)
  "In a fight, foes play to win, each from its line.",
  "Telegraph a big move a round ahead.",
  "A death is a scene: end the turn there.",
  "Never plan the party's way out.",
  "Go where the player says; cost goes in the story, never brackets.", // FIX_FROM_FLAGS_1 Part 5 (flag 3), short
  "An empty or garbled turn: ask, do not wait.",
  "Speak to the hero as «you», throughout.",
] as const;
export const DIET_LINES_RU = [
  "Пиши простым русским, понятным с первого прочтения.",
  "Говори, что герой видит, слышит и делает.",
  "Называй вещи по веществу: железные прутья, мокрый камень, глухой треск.",
  "Без метафор, без идиом, без усилителей вроде «очень».",
  "Заканчивай предложение фактом; без нарядного хвоста.",
  "Люди говорят целыми предложениями, с подлежащим и сказуемым.",
  "Числа — на карточке, никогда в прозе.",
  "Если исход неясен и важен, попроси проверку.",
  "Попросив проверку, остановись; исход — в следующем ходу.",
  "Что решает бросок, говори только после броска.",
  "Что ясно — просто скажи.",
  ORDER_LINE_RU,
  "В бою враги играют на победу, каждый по своей строке.",
  "Большой ход объявляй за раунд вперёд.",
  "Смерть — это сцена: заканчивай ход на ней.",
  "Никогда не планируй выход для партии.",
  "Куда игрок сказал — туда; цена — в истории, без скобок.", // FIX_FROM_FLAGS_1 Part 5 (flag 3), short
  "Пустой или невнятный ход — спроси, не жди.",
  "К герою — на «ты», во втором лице, всё время.",
] as const;

export const RULES_ONLY_EN = "Rules of this table. When the outcome is uncertain and failure would matter, ask for the check (ask_check) and stop: the player rolls, and the outcome comes next turn. What is certain happens without a roll. A clear stated action is played now, never answered with a menu. Numbers go on the card, not in the prose. In a fight the foes play to win from their lines in the fight block; a death ends the turn. Before a move that takes more than a scene or breaks the hero's word, ask in one line. An empty or garbled turn: ask. The hero is «you».";
export const RULES_ONLY_RU = "Правила этого стола. Когда исход неясен и неудача что-то значит, попроси проверку (ask_check) и остановись: бросает игрок, исход — в следующем ходу. Что ясно, случается без броска. Ясно заявленное действие разыгрывается сразу, без меню. Числа — на карточке, не в прозе. В бою враги играют на победу по своим строкам в блоке боя; смерть заканчивает ход. Перед ходом дольше сцены или против слова героя спроси одной строкой. Пустой или невнятный ход — спроси. Герой — «ты».";

export const FF_SHAPE_EN = [
  "Response length: one or two paragraphs.",
  "Plain language: say what the hero sees, hears and does. No metaphors, no idioms, no flourishes.",
  "Never mention game mechanics in the prose: no numbers, no rule words.",
  "When the outcome is uncertain, narrate up to the moment, ask for the check in your own words («Give me a Stealth check.») with ask_check, and end the turn there. The outcome comes next turn.",
  "A clear stated action is played now; never answer it with a menu. In a fight, the foes play to win.",
  "Speak to the hero as «you».",
].join("\n");
export const FF_SHAPE_RU = [
  "Длина ответа: один-два абзаца.",
  "Простой язык: говори, что герой видит, слышит и делает. Без метафор, идиом и украшений.",
  "Никогда не упоминай механику в прозе: ни чисел, ни слов правил.",
  "Когда исход неясен, веди рассказ до самого момента, попроси проверку своими словами («Брось Скрытность.») через ask_check и закончи ход на этом. Исход — в следующем ходу.",
  "Ясно заявленное действие разыграй сразу, без меню. В бою враги играют на победу.",
  "К герою — на «ты».",
].join("\n");

/** The layer variant's text in place of the lean layer ("" for L0: the lean layer stands). English instructions name the
 * campaign's language where L1 says «plain English» (as the lean layer does): a Russian campaign read in English is
 * written in plain Russian. */
export function dietLayerText(layer: DietLayer, ru: boolean, language: "Russian" | "English" = ru ? "Russian" : "English"): string {
  if (layer === "L1") return ru ? DIET_LINES_RU.join("\n") : DIET_LINES_EN.map((line, index) => (index === 0 ? line.replace("plain English", `plain ${language}`) : line)).join("\n");
  if (layer === "L2") return ru ? RULES_ONLY_RU : RULES_ONLY_EN;
  if (layer === "L3") return ru ? FF_SHAPE_RU : FF_SHAPE_EN;
  return "";
}
