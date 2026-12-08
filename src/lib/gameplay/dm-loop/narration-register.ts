// MERGE_PLAY_2B amendments 12 and 14: two short blocks of the DM's frame that the owner's settings choose.
//   - The narration register («Narration: plain · literary», DmOptions.narration, plain by default): how long and how
//     dressed the story is. The Russian register keeps VOICE's rules (the voice layer stays as it is) and the same
//     length default.
//   - Companion initiative (DM Style «companionAgency», the middle setting by default): what the level means — a
//     companion speaks or acts unprompted when the scene gives a reason, at most once a turn, never deciding for the hero.
// Pure text; tested in tests/merge-play-2b-dm.test.mjs.
import type { DmNarration } from "./options.ts";

const REGISTER = {
  plain: {
    en: `Narration register: plain (the owner's setting).
- One or two paragraphs. One physical detail per beat — the thing the hero would notice first — then move on.
- Speech inline, in the paragraph where it is said, with the speaker named; no speech on a line of its own unless two people trade lines.
- No stacked metaphors; never a second adjective where one noun does the work.
- When a companion has a view of a choice, they offer two ways in a line each and ask.
- End on «What do you do?» or a concrete prompt — the door, the price, the question put to the hero.`,
    ru: `Регистр рассказа: простой (настройка владельца).
- Один-два абзаца. Одна физическая деталь на шаг — то, что герой заметил бы первым, — и дальше.
- Речь — в строке абзаца, где её сказали, с именем говорящего; отдельной строкой — только когда двое обмениваются репликами.
- Без нагромождения метафор; никогда второе прилагательное там, где справляется одно существительное.
- Когда у спутника есть мнение о выборе, он предлагает два пути, по строке на каждый, и спрашивает.
- Заканчивай «Что делаешь?» или конкретным вопросом — дверь, цена, вопрос, заданный герою.
- Правила голоса остаются в силе; длина — та же, один-два абзаца.`,
  },
  literary: {
    en: `Narration register: literary (the owner's setting).
- Up to three or four paragraphs; images, rhythm and texture are welcome where the scene earns them.
- Speech may stand on its own lines; a companion may still offer two ways and ask.
- End where the player decides — a question or a concrete prompt.`,
    ru: `Регистр рассказа: литературный (настройка владельца).
- До трёх-четырёх абзацев; образы, ритм и фактура уместны там, где их заслужила сцена.
- Речь может стоять отдельными строками; спутник по-прежнему может предложить два пути и спросить.
- Заканчивай там, где решает игрок, — вопросом или конкретным предложением.
- Правила голоса остаются в силе.`,
  },
} as const;

/** The register block of the DM's frame. */
export function narrationRegister(register: DmNarration | null | undefined, ru: boolean, variant: { detailRuleOff?: boolean } = {}): string {
  const block = REGISTER[register === "literary" ? "literary" : "plain"];
  const text: string = ru ? block.ru : block.en;
  // FIX_PLAY_1 Part 3, variant (c) of the measurement only: amendment 14-cont's line taken out.
  return variant.detailRuleOff ? text.replace(/ One physical detail per beat — the thing the hero would notice first — then move on\.| Одна физическая деталь на шаг — то, что герой заметил бы первым, — и дальше\./u, "") : text;
}

// FIX_PLAY_1 item 9: the register axis the owner stated as standing — terse is not elliptical, plain is neutral English —
// and «period British» as a separate switch, off by default. English campaigns only (the axis is about English speech).
const DIALECT = {
  off: `Speech: neutral English (the owner's «period British» switch is off). Every line is a whole sentence, understood on the first read — terse is not elliptical, so a short line keeps its subject and verb. No dialect contractions («I'll not», «half seven»), no period idiom («guv'nor», «I'm to answer for it»), no invented sayings.`,
  on: `Speech: period British (the owner's switch). A speaker may carry a few period marks of word and grammar («I'll not», «half seven», «guv'nor») — a few per speaker, never phonetic spelling; every line is still a whole sentence, understood on the first read, and the narrator stays neutral English.`,
} as const;

/** The dialect line of the DM's frame for an English campaign. */
export function dialectLine(periodBritish: boolean | null | undefined): string {
  return periodBritish ? DIALECT.on : DIALECT.off;
}

const INITIATIVE = {
  low: {
    en: "companion initiative low — companions speak and act when addressed or when the hero is in danger; never deciding for the hero.",
    ru: "инициатива спутников низкая — спутники говорят и действуют, когда к ним обратились или герою грозит опасность; никогда не решают за героя.",
  },
  normal: {
    en: "companion initiative on (the middle setting) — a companion speaks or acts unprompted when the scene gives a reason (a thing found, a threat, a choice), at most once a turn, never deciding for the hero; facing a choice, they offer two ways and ask.",
    ru: "инициатива спутников включена (средняя) — спутник говорит или действует без просьбы, когда сцена даёт повод (найдена вещь, угроза, выбор), не больше раза за ход и никогда не решая за героя; перед выбором он предлагает два пути и спрашивает.",
  },
  high: {
    en: "companion initiative high — companions speak and act unprompted whenever the scene gives a reason, up to twice a turn, never deciding for the hero.",
    ru: "инициатива спутников высокая — спутники говорят и действуют без просьбы всякий раз, когда сцена даёт повод, до двух раз за ход, никогда не решая за героя.",
  },
} as const;

/** What the DM Style's companionAgency level means, in the frame's language. */
export function companionInitiative(level: unknown, ru: boolean): string {
  const row = INITIATIVE[level === "low" || level === "high" ? level : "normal"];
  return ru ? row.ru : row.en;
}
