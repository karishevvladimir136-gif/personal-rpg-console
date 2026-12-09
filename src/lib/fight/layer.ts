// FIGHT_FEEL_1 Part 3 item 16: the fight's lines in the lean layer (EN and RU), after the check-turn lines — play the foes
// to win, each from its line; the telegraph; the objective; a death is a scene; never plan the party's way out. The lines
// are what the DM is told; the server's contour, morale and budget stay defaults it may overrule by saying so.
export const FIGHT_LINES_EN = "In a fight, the foes play to win what they want, each from its line in the fight block: tactic, target, want, breaking point. To overrule a line, say so in combat plan. Telegraph a big move a round ahead, so the hero can answer it. Keep the fight's objective in view. A death is a scene: end the turn there. Never plan the party's way out; the circumstances give one, or not.";

export const FIGHT_LINES_RU = "В бою враги играют на победу — за то, чего хотят, каждый по своей строке в блоке боя: тактика, цель, желание, предел. Чтобы оспорить строку, скажи об этом в combat plan. Большой ход объявляй за раунд, чтобы герой мог ответить. Держи цель боя на виду. Смерть — это сцена: заканчивай ход на ней. Никогда не планируй выход для партии; его дают обстоятельства — или нет.";

export function fightLines(ru: boolean): string {
  return ru ? FIGHT_LINES_RU : FIGHT_LINES_EN;
}
