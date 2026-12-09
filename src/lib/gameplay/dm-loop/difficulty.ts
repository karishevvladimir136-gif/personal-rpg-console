// MERGE_PLAY_2 a5 (the player: «Both checks were DC 10, and both felt a bit free… the Stealth across the floor had a real
// person underneath it»): the difficulty ladder as ONE table — the words the roll tool takes, their numbers, the word
// below the ladder (very easy: no roll) — read by the server's roll (execute.ts), the tool's schema (tools.ts) and the
// DM's instructions in both languages (roles.ts, roles-ru.ts), so the words and the numbers cannot drift apart. Pure.

/** The rungs: the word the roll tool takes and the number the total must reach. */
export const DIFFICULTY_LADDER = { easy: 8, normal: 10, hard: 13, very_hard: 16, nearly_impossible: 19 } as const;
export type DifficultyWord = keyof typeof DIFFICULTY_LADDER;
export const DIFFICULTY_WORDS = Object.keys(DIFFICULTY_LADDER) as DifficultyWord[];

/** PLAYTEST_MODEL_1 Part 0 (iii): the rung a bare number reads as — the nearest (a tie takes the lower), so a card that
 * may not show the number still names the difficulty in words. */
export function difficultyWordOf(dc: number): DifficultyWord {
  let best: DifficultyWord = DIFFICULTY_WORDS[0];
  for (const word of DIFFICULTY_WORDS) if (Math.abs(DIFFICULTY_LADDER[word] - dc) < Math.abs(DIFFICULTY_LADDER[best] - dc)) best = word;
  return best;
}

/** «easy 8, normal 10, hard 13, very_hard 16, nearly_impossible 19» — the rungs as the instructions name them. */
export const LADDER_TEXT = DIFFICULTY_WORDS.map((word) => `${word} ${DIFFICULTY_LADDER[word]}`).join(", ");
/** «8 / 10 / 13 / 16 / 19» — the numbers alone, in the rungs' order. */
export const LADDER_NUMBERS = DIFFICULTY_WORDS.map((word) => DIFFICULTY_LADDER[word]).join(" / ");

/** The rule the ladder is read by: very easy needs no roll; a person who can notice or answer the attempt puts it at
 * hard at least; normal is for an unwatched task that is merely uncertain. */
export const DIFFICULTY_RULE = {
  en: `Difficulty is who stands against it. The ladder: very easy — no roll at all; ${LADDER_TEXT}. A check with a person who can notice or answer the attempt — the man under the floor, a guard at the door, a buyer watching the scales — is hard at least; normal is for an unwatched task that is merely uncertain. A session of checks all marked normal is a sign the ladder was not read.`,
  ru: `Сложность — это тот, кто против. Лестница: очень легко — без броска вовсе; ${LADDER_TEXT}. Проверка, которую может заметить или встретить человек, — тот, кто сидит под полом, стражник у двери, покупатель, что следит за весами, — не ниже hard; normal — для задачи, за которой никто не следит и исход которой просто не ясен. Если за сессию все проверки normal — лестницу не читали.`,
} as const;
