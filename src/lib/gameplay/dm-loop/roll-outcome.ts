// FIX_PLAY_1 Part 1 (the owner's first real game, turns 1 and 9: Investigation 15 and Arcana 26 — a card, and nothing
// after it; the app's Haiku «every roll told» check passed both): the roll's outcome is told, or the turn is not accepted.
// The check is structural, not a model's opinion: after each roll card the player saw there must be prose (at least one
// sentence) that names the roll's subject — a word of the card's title (the gap, the lock, the yard's air) — or an
// outcome word (finds, sees, reads, learns, fails to, cannot). A card with no such sentence after it gets one retry with
// the reason; if the retry also leaves it untold, the turn is accepted with a visible interface line under the card
// («The DM did not say what came of this roll») — never a silent pass. When the DM did tell it, the first sentence after
// the card is mirrored on the card as its «Outcome:» line.
// FIX_PLAY_1 Part 2 item 6: an out-of-game note the DM writes into the story («*(Out of game: …)*») is never prose: it is
// moved out of the narration into an interface line under it (the notes here; the screen draws them grey, labelled).
// Pure; tested in tests/fix-play-1.test.mjs.

export type OutcomeCard = {
  checkId: string;
  /** Where in the told text the card stands (the loop's offset of the call that rolled it). */
  at: number;
  /** The card's title as the DM named the check («Investigation: look along the gap and the knot»). */
  title: string;
  /** An attack's target and weapon also name its subject. */
  extra?: string[];
  /** MERGE_ROUND_4 item 8: an attack card's own blow — its «Outcome:» line is the first sentence after it that tells this
   * blow (never another fighter's sentence: chaos T5 put Orla's step back on the hero's card); none: no line. */
  blow?: (sentence: string) => boolean;
  /** MERGE_ROUND_4 item 8: a card the player does not roll (a foe's attack): its line when told, never the «not told»
   * interface line and never a retry. */
  quiet?: boolean;
  /** MERGE_ROUND_4 item 7: the killing blow's card — its outcome is asked of the player («How do you want to do this?»),
   * not told: never a retry, never the «not told» line, no line. */
  asked?: boolean;
};
export type OutcomeVerdict = {
  checkId: string;
  told: boolean;
  /** No prose at all after the card: the card is the turn's last element. */
  last: boolean;
  /** The first sentence after the card (the card's «Outcome:» line), when the outcome is told. */
  sentence: string | null;
  /** MERGE_ROUND_4 item 8: the card's `quiet`. */
  quiet?: boolean;
};

// ---- out-of-game notes ----

const OOG_LABEL = /^[ \t]*(?:out[ -]of[ -]game|ooc|вне игры)[ \t]*[:—–-]/iu;
export type OutOfGameSpan = { start: number; end: number; note: string };

/** Every out-of-game note in a text: «(Out of game: …)», «*(Out of game: …)*», «[OOC: …]», «(Вне игры: …)» — the brackets
 * matched with nesting, the italic marks around them included in the span. */
export function outOfGameSpans(text: string): OutOfGameSpan[] {
  const spans: OutOfGameSpan[] = [];
  for (let at = 0; at < text.length; at++) {
    const open = text[at];
    if (open !== "(" && open !== "[") continue;
    if (!OOG_LABEL.test(text.slice(at + 1, at + 40))) continue;
    const close = open === "(" ? ")" : "]";
    let depth = 0, end = -1;
    for (let k = at; k < text.length; k++) {
      if (text[k] === open) depth++;
      else if (text[k] === close && --depth === 0) { end = k + 1; break; }
      else if (text[k] === "\n" && text[k + 1] === "\n") break; // a note never runs past its paragraph
    }
    if (end < 0) end = (() => { const stop = text.indexOf("\n\n", at); return stop < 0 ? text.length : stop; })();
    let start = at;
    while (start > 0 && /[*_]/.test(text[start - 1])) start--;
    while (end < text.length && /[*_]/.test(text[end])) end++;
    const body = text.slice(at + 1, end).replace(/[)\]*_\s]+$/u, "").replace(OOG_LABEL, "").replace(/\s+/gu, " ").trim();
    if (body) spans.push({ start, end, note: body.slice(0, 600) });
    at = end - 1;
  }
  return spans;
}

/** The text with its out-of-game notes taken out (the story the player reads), the notes, and the offset map (an offset
 * into the text before → the same place after). The space before a note goes with it when a space or the end follows. */
export function withoutOutOfGame(text: string): { text: string; notes: string[]; shift: (offset: number) => number } {
  const spans = outOfGameSpans(text);
  if (!spans.length) return { text, notes: [], shift: (offset) => offset };
  const cuts = spans.map((span) => {
    const rest = text.slice(span.end);
    let start = span.start;
    if (!rest.trim()) while (start > 0 && /\s/u.test(text[start - 1])) start--;
    else if (/^\s/u.test(rest)) while (start > 0 && /[ \t]/u.test(text[start - 1])) start--;
    return { start, end: span.end };
  });
  let out = "", from = 0;
  for (const cut of cuts) { out += text.slice(from, Math.max(from, cut.start)); from = Math.max(from, cut.end); }
  out += text.slice(from);
  const lead = out.length - out.trimStart().length;
  const cleaned = out.trim();
  const shift = (offset: number) => {
    let removed = 0;
    for (const cut of cuts) {
      if (cut.end <= offset) removed += cut.end - cut.start;
      else if (cut.start < offset) removed += offset - cut.start;
    }
    return Math.max(0, Math.min(cleaned.length, offset - removed - lead));
  };
  return { text: cleaned, notes: spans.map((span) => span.note), shift };
}

/** The text with its out-of-game notes blanked (the same length: every offset still points where it did). */
const blanked = (text: string) => {
  let out = text;
  for (const span of outOfGameSpans(text)) out = out.slice(0, span.start) + " ".repeat(span.end - span.start) + out.slice(span.end);
  return out;
};

// ---- sentences, subjects, outcome words ----

const words = (text: string) => text.match(/\p{L}[\p{L}’'-]*/gu) ?? [];
/** The sentences of a text (ending in . ! ? … or at the text's end), each with two words or more. */
export function sentencesOf(text: string): string[] {
  const out: string[] = [];
  const pattern = /[^.!?…]*(?:[.!?…]+[»”"’)\]*_]*|$)/gu;
  for (const match of text.matchAll(pattern)) {
    const sentence = match[0].replace(/\s+/gu, " ").replace(/^[\s»”"’)\]*_—–-]+/u, "").trim();
    if (words(sentence).length >= 2) out.push(sentence);
    if (match[0] === "") break;
  }
  return out;
}

// Words that name nothing of a roll's subject: articles, pronouns, prepositions, the light verbs of a check's title.
const STOP = new Set(("the a an and or but of to in on at by for with from into onto over under along across through about around " +
  "his her its their your my our this that these those what which where who whom whose how why when whether " +
  "is are was were be been being has have had do does did can could would should may might must will shall " +
  "try tries trying attempt attempts look looks looking check checks checking make makes get gets use uses using " +
  "see sees find finds read reads learn learns feel feels sense senses search searches searching notice notices " +
  "out up down off back again before after while just still very much more most some any all each every " +
  "something anything nothing someone anyone there here then than them they him she you yours " +
  "check skill roll test save throw saving attack ability strength dexterity constitution intelligence wisdom charisma " +
  "investigation perception insight arcana history religion nature survival medicine stealth athletics acrobatics " +
  "deception persuasion intimidation performance sleight hand animal handling " +
  "и или но в во на по за из к ко с со у о об от до для при над под про через без что как где кто когда чтобы " +
  "его её их свой своя своё свои это этот эта эти тот та те то же ли бы не ни уже ещё " +
  "попытка пытается попробовать проверка проверить бросок спасбросок атака осмотреть понять найти увидеть услышать " +
  "внимательность восприятие анализ расследование магия история природа скрытность атлетика акробатика убеждение обман запугивание проницательность").split(/\s+/u));

const stemOf = (word: string, russian: boolean) => {
  const w = word.toLocaleLowerCase().replace(/[’']s$/u, "").replace(/[’'-]/gu, "");
  if (w.length >= 7) return w.slice(0, w.length - 3);
  if (w.length >= 5) return w.slice(0, w.length - (russian ? 2 : 1));
  // a Russian noun of four letters declines («щель» → «щели»); an English one takes only an ending («knot» → «knots»)
  return russian && w.length === 4 ? w.slice(0, 3) : w;
};

/** The subject of a roll in stems: the card title's own words, without the check's name before a colon («Investigation:»)
 * and without light words. */
export function subjectStems(title: string, extra: readonly string[] = []): string[] {
  const colon = title.indexOf(":");
  const head = colon > 0 && words(title.slice(0, colon)).length <= 3 ? title.slice(colon + 1) : title;
  const all = [head, ...extra].flatMap((part) => words(part));
  // A short name in the extras (the target «Кривой Ян», «Bo») stands as it is: «Ян» names «Яну», «Яна».
  const names = extra.flatMap((part) => words(part)).filter((word) => word.length === 2 && /^\p{Lu}/u.test(word)).map((word) => word.toLocaleLowerCase());
  return [...new Set([...all.filter((word) => word.length >= 3 && !STOP.has(word.toLocaleLowerCase()))
    .map((word) => stemOf(word, /\p{Script=Cyrillic}/u.test(word))).filter((stem) => stem.length >= 3), ...names])];
}

const OUTCOME_EN = new RegExp(`(?<![\\p{L}])(?:${[
  "finds?", "found", "sees?", "saw", "seen", "spots?", "spotted", "notices?", "noticed", "reads?", "learn(?:s|ed|t)?", "realis(?:e|es|ed)", "realiz(?:e|es|ed)",
  "understands?", "understood", "recogni[sz](?:e|es|ed)", "discover(?:s|ed)?", "make(?:s)? out", "made out", "tells? (?:you|him|her|them)", "told",
  "senses?", "sensed", "feels?", "felt", "hears?", "heard", "fail(?:s|ed)?", "cannot", "can['’]t", "could not", "couldn['’]t", "unable", "no sign",
  "nothing", "manage(?:s|d)?", "succeed(?:s|ed)?", "works", "worked", "hits?", "miss(?:es|ed)?", "lands?", "landed", "connects?", "connected",
  "opens?", "opened", "gives? way", "gave way", "clicks?", "comes? up", "turns? up", "reveals?", "revealed", "convinc(?:e|es|ed)", "believes?",
  "refuses?", "refused", "agrees?", "agreed", "resists?", "resisted", "dodges?", "dodged", "breaks?", "broke", "knows?", "knew",
  // an evasion told by its motion («ducks under the oar», «the blade goes wide»)
  "ducks?", "ducked", "sidesteps?", "sidestepped", "evades?", "evaded", "goes wide", "went wide", "slips? (?:under|past|aside)", "slipped (?:under|past|aside)",
  // a finding told as a state of things («three crates are gone», «the shelf is empty»)
  "gone", "missing", "empty", "nobody", "no one",
  // a move that works or not («the courtyard stays quiet; he slips inside»)
  "quiet(?:ly)?", "silent(?:ly)?", "unseen", "unnoticed", "unheard", "slips?", "slipped", "safe(?:ly)?", "makes? it", "made it",
  "pulls? it off", "pulled it off", "gets? (?:it|through|past|over|in|away)", "got (?:it|through|past|over|in|away)",
  // a blow that lands or not («the blade goes into his side», «he staggers»)
  "wounds?", "wounded", "cuts?", "slash(?:es|ed)?", "pierces?", "pierced", "stabs?", "stabbed", "staggers?", "staggered", "drops", "dropped", "falls",
  "fell", "bleeds?", "goes into", "went into", "sinks? into", "sank into", "glances? off", "glanced off",
  // an answer in a gesture («she nods»), a sound that gives a move away or does not («the hinge does not creak»)
  "nods?", "nodded", "shakes? (?:his|her|their|its) head", "shook (?:his|her|their|its) head", "creak(?:s|ed)?", "noiseless(?:ly)?",
].join("|")})(?![\\p{L}])`, "iu");
const OUTCOME_RU = /(?<![\p{L}])(?:наход|нашл|нашёл|видит|видишь|увид|замеча|замет|понима|понял|поняла|узна|чита|прочит|различа|разгляд|чувству|почувств|слыш|услыш|удаётся|удается|удалось|получа|получилось|не мож|не смог|не выход|не вышло|ничего|ни следа|попада|попал|промах|поддаётся|поддается|подда|открыва|открыл|сдаёт|сдает|верит|повер|соглаша|согласил|отказыва|отказал|уклоня|уклонил|выдерж|слома|знает|знаешь|узнаёт|узнает|тихо|незамет|проскальз|проскольз|удач|неудач|кива|кивну|качает головой|скрип|бесшумн|беззвучн|входит|вошёл|вошел|вонза|ранит|ранен|ранил|задева|задел|рассека|рассёк|оседает|осел|падает|упал|валится|шатается|пошатну|кровь|кровит|отскакивает|соскальз|уходит под|уходит от|ушёл под|ушел под|ушёл от|ушел от|уворач|увернул|пригиба|пригнул|ныряет под|нырнул под)/iu;

/** Each card's verdict against the told text: told when a sentence after the card names its subject or an outcome word;
 * `last` when no prose at all follows the card. Out-of-game notes are not prose. */
export function outcomeVerdicts(text: string, cards: readonly OutcomeCard[], language: "ru" | "en"): OutcomeVerdict[] {
  const prose = blanked(text);
  const outcome = language === "ru" ? OUTCOME_RU : OUTCOME_EN;
  return cards.map((card) => {
    if (card.asked) return { checkId: card.checkId, told: true, last: false, sentence: null, ...(card.quiet ? { quiet: true } : {}) };
    const after = card.at >= 0 && card.at < prose.length ? prose.slice(card.at) : "";
    const sentences = sentencesOf(after);
    const quiet = card.quiet ? { quiet: true } : {};
    if (!sentences.length) return { checkId: card.checkId, told: false, last: true, sentence: null, ...quiet };
    const stems = subjectStems(card.title, card.extra ?? []);
    const names = (sentence: string) => {
      const lower = sentence.toLocaleLowerCase();
      return stems.some((stem) => new RegExp(`(?<![\\p{L}])${stem.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}`, "u").test(lower));
    };
    // the card's «Outcome:» line is the first sentence after it that tells (a companion's aside before it is not the outcome)
    const first = sentences.find((sentence) => names(sentence) || outcome.test(sentence)) ?? null;
    // An attack needs its own outcome, not merely another mention of its target or a nearby successful action.
    // Otherwise a sentence such as "You close on Rikka" silently passes a missed sword attack.
    const line = card.blow ? sentences.find((sentence) => card.blow!(sentence)) ?? null : first;
    const told = !!line;
    return { checkId: card.checkId, told, last: false, sentence: line && (line.length > 220 ? `${line.slice(0, 217).replace(/\s+\S*$/u, "")}…` : line), ...quiet };
  });
}

/** The retry's note to the DM: the roll's outcome is not told — continue after the card, in the same register. */
export function outcomeRetryMessage(language: "ru" | "en", lines: readonly string[], role: "dm" | "writer"): string {
  const list = lines.map((line, index) => `${index + 1}) ${line}`).join("\n");
  if (language === "ru") return [
    `Исход броска не рассказан — продолжи после карточки: к чему пришёл этот успех или провал, в том же регистре.`,
    `Карточк${lines.length === 1 ? "а" : "и"}:\n${list}`,
    // FIX_PLAY_1 Part 3 (the real DM): with «не повторяя уже рассказанного» a DM that had told the finding before the
    // card answered with finish_turn alone, twice in a row; the story still ended on the card.
    `Сейчас история кончается карточкой, и после неё игрок ничего не читает. Напиши текстом предложения после карточки: что решил этот бросок — что герой нашёл, увидел, понял, или что не вышло. Если он ничего не прибавил к рассказанному до карточки, скажи это одним простым предложением (больше ничего не нашлось; след обрывается у воды).`,
    role === "writer" ? "Новая ведомость не нужна." : "Потом снова вызови finish_turn.",
  ].join("\n");
  return [
    `The roll's outcome is not told — continue after the card: what the success or failure came to, in the same register.`,
    `The card${lines.length === 1 ? "" : "s"}:\n${list}`,
    // FIX_PLAY_1 Part 3 (the real DM): with «without repeating what is already told» a DM that had told the finding
    // before the card answered with finish_turn alone, twice in a row; the story still ended on the card.
    `Your story now ends on the card, and the player reads nothing after it. Write the sentences that follow the card, as text: what this roll decided — what the hero finds, sees or learns, or what fails. If it adds nothing to what you told before the card, say so in one plain sentence (nothing more turns up; the trail ends at the water).`,
    role === "writer" ? "No new ledger is needed." : "Then call finish_turn again.",
  ].join("\n");
}

/** FIX_PLAY_1 Part 4 (the real DM): the retry as a refused finish_turn — a DM that had told the finding before the card
 * answered a user note after its finish_turn with finish_turn alone, every time; a refused call it fixes. The reason is the
 * stage's line; the hint carries the card(s) and what to write. */
export function outcomeRefusal(language: "ru" | "en", lines: readonly string[]): { reason: string; hint: string } {
  const list = lines.map((line, index) => `${index + 1}) ${line}`).join("; ");
  return language === "ru"
    ? { reason: "Исход броска не рассказан — продолжи после карточки: к чему пришёл этот успех или провал, в том же регистре.",
      hint: `История кончается карточкой (${list}), после неё игрок ничего не читает. Напиши текстом предложения после карточки — что решил бросок; если он ничего не прибавил к рассказанному, скажи это одним простым предложением — и снова вызови finish_turn.` }
    : { reason: "The roll's outcome is not told — continue after the card: what the success or failure came to, in the same register.",
      hint: `The story ends on the card (${list}) and the player reads nothing after it. Write, as text, the sentences after the card — what the roll decided; if it adds nothing to what you told before, say so in one plain sentence — then call finish_turn again.` };
}

/** The interface line under a card whose outcome the DM never told. */
export const untoldLine = (ru: boolean) => (ru ? "Ведущий не сказал, чем кончился этот бросок" : "The DM did not say what came of this roll");

/** Where in the told text each card's call was made: the joined text of the assistant messages up to the one that called
 * it (the loop's own joining; `join` is the loop's joinText). Receipt position → offset. */
export function cardTextOffsets(transcript: readonly { role: string; text?: string; toolCalls?: { id: string }[] }[],
  positions: ReadonlyMap<string, number>, join: (previous: string, next: string) => string): Map<number, number> {
  const out = new Map<number, number>();
  let text = "";
  for (const message of transcript) {
    if (message.role !== "assistant") continue;
    text = join(text, message.text ?? "");
    for (const call of message.toolCalls ?? []) {
      const position = positions.get(call.id);
      if (position !== undefined && !out.has(position)) out.set(position, text.length);
    }
  }
  return out;
}
