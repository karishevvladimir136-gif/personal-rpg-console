// FIX_FROM_FLAGS_1 Part 5 (flag 3): the eval's language line «out-of-game bracket» — the places a narration steps out of the
// story in brackets: «(Out of game: … Do you still mean to go?)», «(OOC …)», «(Вне игры: …)», or a bracketed question put
// to the player. The DM's only out-of-game line is the rules' («that needs a check»): a bracket that is the rules' own
// words is not counted. Pure; counted, not judged (no model).

const RULES = /(?<!\p{L})(?:needs?|calls? for|takes?) a (?:check|roll|saving throw|save)(?!\p{L})|нужна проверка|нужен бросок|бросок спасения/iu;
const OUT_OF_GAME = /^\(\s*(?:out of game|out-of-game|ooc|o\.o\.c\.|вне игры|не в игре)(?!\p{L})/iu;
const TO_THE_PLAYER = /(?<!\p{L})(?:you|your|ты|тебе|тебя|вы|вам)(?!\p{L})/iu;

/** The out-of-game brackets in a narration, each quoted. */
export function outOfGameBrackets(narration: string): string[] {
  const found: string[] = [];
  for (const match of narration.matchAll(/\([^()]{3,600}\)/gu)) {
    const quote = match[0];
    if (RULES.test(quote) && !/\?\s*\)$/u.test(quote)) continue;
    if (OUT_OF_GAME.test(quote) || (/\?\s*\)$/u.test(quote) && TO_THE_PLAYER.test(quote))) found.push(quote);
  }
  return found;
}
