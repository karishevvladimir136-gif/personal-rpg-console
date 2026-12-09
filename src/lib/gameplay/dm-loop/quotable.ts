// Voice stage part 5: the quotable-line check, the pattern of polish 3's time words. After a
// committed turn a cheap model (Claude Haiku 5.5) reads the NPC lines of the narration and flags
// the lines that are slogans, symmetric epigrams or metaphors standing in for a motive — the
// owner's «Вы украли у нас небо. Я заберу у вас его кусок». A flag puts one line into the next
// turn's tail (the line, why); nothing otherwise. The check is asynchronous (it never delays the
// turn): the server starts it after the commit and stores the flags per turn
// (rpg_private.voice_flags, migration 70) for the tail and for the metrics. This module is the
// pure part: the lines, the request, the parse, the tail line. The model call lives in
// src/lib/server/voice/quotable-check.ts.
import { anthropicEndpoint } from "../../server/anthropic-endpoint.ts";

export const QUOTABLE_MODEL = "claude-haiku-5-5";
/** USD per 1M tokens (the shot model's table, docs/MODELS.md): input $0.10, output $0.50. */
export const QUOTABLE_PRICE_PER_MILLION = { input: 0.1, output: 0.5 };
export const QUOTABLE_MAX_FLAGS = 20;

/** VOICE_EN_1 part 5: what kind of tell a flag names — the voice stage's three (slogan, epigram, a metaphor standing
 * in for a motive) and StoryScope's three (a line that states the scene's meaning, a neat closing beat, a bodily
 * sensation standing in for a feeling a person would name). English checks name it; Russian flags carry none. */
export type QuotableTell = "slogan" | "epigram" | "metaphor" | "meaning" | "neat_ending" | "body_for_feeling";
export const QUOTABLE_TELLS: readonly QuotableTell[] = ["slogan", "epigram", "metaphor", "meaning", "neat_ending", "body_for_feeling"];
export type QuotableFlag = { line: string; why: string; tell?: QuotableTell };
/** One item the cheap model reads: a person's line, a narration sentence with a body-for-feeling marker, or the
 * closing of the narration (English only for the last two). */
export type QuotableItem = { kind: "line" | "narration" | "closing"; text: string };
export type QuotableUsage = { inputTokens: number; outputTokens: number };
export const quotableCostUsdMicros = (usage: QuotableUsage) =>
  Math.round(usage.inputTokens * QUOTABLE_PRICE_PER_MILLION.input + usage.outputTokens * QUOTABLE_PRICE_PER_MILLION.output);

/** The spoken lines of a narration: dash lines («— Чего тебе? — сказала она.») and quoted speech
 * («…»; in English also “…” and "…", VOICE_EN_1 part 5), the speech part only, trimmed; one-word
 * fragments («Ну.», "No.") are left out. */
export function npcLines(narration: string, language: "ru" | "en" = "ru"): string[] {
  const lines: string[] = [];
  const seen = new Set<string>();
  const push = (text: string) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if ((clean.match(/\p{L}+/gu) ?? []).length < 2 || seen.has(clean)) return;
    seen.add(clean);
    lines.push(clean);
  };
  for (const raw of narration.split(/\n+/)) {
    const row = raw.trim();
    const dash = /^[—–-]\s+(.+)$/u.exec(row);
    if (dash) {
      // «— Реплика, — сказал он. — Ещё реплика.»: the speech parts between the attribution dashes.
      const parts = dash[1].split(/\s[—–]\s/u);
      // Even parts are speech, odd parts are the attribution («сказал он»), when the line alternates.
      if (parts.length === 1) push(parts[0]);
      else parts.forEach((part, index) => { if (index % 2 === 0) push(part.replace(/[,;:]$/u, "")); });
      continue;
    }
    for (const match of row.matchAll(/«([^»]{6,})»/gu)) push(match[1]);
    // English quotes: each quoted stretch is speech («“Two coins,” she says, “not a copper less.”» → two parts).
    if (language === "en") for (const match of row.matchAll(/“([^”]+)”|"([^"]+)"/gu)) push((match[1] ?? match[2]).replace(/[,;:]$/u, ""));
  }
  return lines;
}

/** Narration sentences where a body stands in for a feeling (StoryScope: AI fiction shows emotion through the body
 * 81 % of the time, humans 38 %): the candidates only — the cheap model decides whether a person would have named it. */
const BODY_FOR_FEELING = new RegExp([
  "(?:chest|throat|stomach|gut|heart|jaw|breath|pulse|spine|shoulders|belly)\\s+(?:\\w+\\s+)?(?:tighten|clench|knot|drop|lurch|hammer|pound|race|thud|seize|constrict|hitch|catch|caught|skip|flutter|twist|churn|sank|sink|squeeze)",
  "cold sweat", "a chill (?:ran|runs|crept|creeps|went|goes)", "blood (?:ran|runs|went|goes) cold", "(?:knot|pit) in (?:his|her|their|my|your) (?:stomach|gut)",
  "lump in (?:his|her|their|my|your) throat", "bile (?:rose|rises)", "(?:hands?|fingers) (?:trembl|shook|shake|shaking)", "skin (?:prickl|crawl)", "hair on (?:the back of )?(?:his|her|their|my|your) neck",
].join("|"), "iu");

/** VOICE_EN_1 part 5: what the English check reads — the people's lines, up to four narration sentences with a
 * body-for-feeling marker, and the narration's closing (its last two sentences) for the meaning and the neat ending.
 * A Russian campaign reads the lines only, as the voice stage built it. */
export function quotableItems(narration: string, language: "ru" | "en"): QuotableItem[] {
  const items: QuotableItem[] = npcLines(narration, language).map((text) => ({ kind: "line" as const, text }));
  if (language !== "en") return items;
  const paragraphs = narration.split(/\n+/).map((row) => row.trim()).filter((row) => (row.match(/\p{L}+/gu) ?? []).length > 0);
  const sentences = paragraphs.flatMap((row) => row.split(/(?<=[.!?…])\s+(?=[“"A-Z])/u)).map((row) => row.trim()).filter(Boolean);
  const narrated = sentences.filter((row) => BODY_FOR_FEELING.test(row)).slice(0, 4);
  for (const text of narrated) items.push({ kind: "narration", text: text.slice(0, 600) });
  const last = paragraphs.at(-1);
  if (last) {
    const tail = last.split(/(?<=[.!?…])\s+/u).filter(Boolean).slice(-2).join(" ").trim();
    if ((tail.match(/\p{L}+/gu) ?? []).length >= 3) items.push({ kind: "closing", text: tail.slice(0, 600) });
  }
  return items;
}

/** The request to the cheap model: the lines (or, in English, the items with their kind), numbered; a JSON answer
 * of flags. */
export function quotableRequest(lines: string[] | QuotableItem[], language: "ru" | "en"): { system: string; user: string } {
  const system = language === "ru"
    ? `Ты редактор диалогов. Тебе дают реплики персонажей из одного хода ролевой игры. Найди реплики, которые звучат как цитата для читателя, а не как слова живого человека в лицо собеседнику в ту секунду: лозунги и девизы; симметричные афоризмы и эпиграммы («Вы украли у нас небо. Я заберу у вас его кусок»); метафоры и красивые образы вместо мотива (человек в гневе называет обиду своими словами — кто что сделал и кому за это ответить). Не отмечай грубость, короткие реплики, частицы, недоговорённости, чёрный юмор одной строкой — это живая речь. Отмечай только явные случаи; если таких нет, верни пустой список. Ответь одним JSON-объектом: {"flags":[{"n":номер,"why":"до двенадцати слов"}]}.`
    : `You are a fiction editor. You get numbered items from one turn of a role-playing game: [line] is a character's spoken line, [narration] a narrator's sentence, [closing] the last sentences of the turn. Flag only clear cases of these six tells. In a [line] — slogan: a motto or a slogan; epigram: a symmetric, quotable epigram ("You stole our sky. I will take a piece of it back"); metaphor: a pretty image standing in for a motive (an angry person names the grievance in their own words — who did what and who answers for it). In any item — meaning: it states what the scene means or teaches instead of letting it show. In a [closing] — neat_ending: the turn ends tied up (a lesson accepted, a quip or a resolution that closes the door) where the moment would stay open. In a [narration] — body_for_feeling: a bodily sensation (a tight chest, a cold sweat, a dropping stomach) standing in for a feeling a person would simply name. Do not flag rudeness, short lines, fillers, unfinished phrases, one-line dark humour or a plain physical action: that is living prose. When nothing is clear, return an empty list. Answer with one JSON object: {"flags":[{"n":number,"tell":"slogan|epigram|metaphor|meaning|neat_ending|body_for_feeling","why":"up to twelve words"}]}.`;
  const items: QuotableItem[] = lines.map((row) => (typeof row === "string" ? { kind: "line" as const, text: row } : row));
  // The Russian request numbers bare lines as the voice stage built it; the English one names each item's kind.
  const user = items.map((item, index) => `${index + 1}. ${language === "en" ? `[${item.kind}] ` : ""}${item.text}`).join("\n");
  return { system, user };
}

/** The model's answer as flags (bounded, lines resolved by number; unparsable → none). A known `tell` is kept. */
export function parseQuotableFlags(text: string, items: string[] | QuotableItem[]): QuotableFlag[] {
  const lines = items.map((row) => (typeof row === "string" ? row : row.text));
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  let value: { flags?: unknown };
  try { value = JSON.parse(text.slice(start, end + 1)) as { flags?: unknown }; } catch { return []; }
  if (!Array.isArray(value.flags)) return [];
  const flags: QuotableFlag[] = [];
  const seen = new Set<number>();
  for (const raw of value.flags) {
    if (!raw || typeof raw !== "object") continue;
    const n = Number((raw as { n?: unknown }).n);
    const why = String((raw as { why?: unknown }).why ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
    if (!Number.isInteger(n) || n < 1 || n > lines.length || seen.has(n) || !why) continue;
    seen.add(n);
    const tell = String((raw as { tell?: unknown }).tell ?? "").trim().toLowerCase();
    flags.push({ line: lines[n - 1].slice(0, 600), why, ...((QUOTABLE_TELLS as readonly string[]).includes(tell) ? { tell: tell as QuotableTell } : {}) });
    if (flags.length >= QUOTABLE_MAX_FLAGS) break;
  }
  return flags;
}

export type QuotableResult = { flags: QuotableFlag[]; lines: number; usage: QuotableUsage | null; costUsdMicros: number; elapsedMs: number; error: string | null };
type Fetcher = typeof fetch;

/** One request to the cheap model, no retry: the flags of the narration's NPC lines. A failure
 * (no key, a timeout, an unparsable answer) is reported, never thrown; a narration without
 * spoken lines costs nothing. The key is passed in by server code only. */
export async function checkQuotableLines(apiKey: string, narration: string, language: "ru" | "en",
  options: { fetcher?: Fetcher; timeoutMs?: number } = {}): Promise<QuotableResult> {
  const started = Date.now();
  // VOICE_EN_1 part 5: an English check also reads the closing and the body-for-feeling sentences (StoryScope's tells).
  const lines = quotableItems(narration, language);
  if (!lines.length) return { flags: [], lines: 0, usage: null, costUsdMicros: 0, elapsedMs: 0, error: null };
  if (!apiKey) return { flags: [], lines: lines.length, usage: null, costUsdMicros: 0, elapsedMs: 0, error: "not_configured" };
  const request = quotableRequest(lines, language);
  try {
    const door = anthropicEndpoint();
    const response = await (options.fetcher ?? fetch)(door.messagesUrl, {
      method: "POST",
      headers: door.headers(apiKey),
      // Low effort: a short JSON answer, no thinking (the shot model's lesson: at the default effort the answer never arrived).
      body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: 700, output_config: { effort: "low" }, system: request.system, messages: [{ role: "user", content: request.user }] }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
    const value = await response.json().catch(() => null) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number }; error?: { type?: string } } | null;
    if (!response.ok || !value) throw new Error(`HTTP ${response.status}${value?.error?.type ? `: ${value.error.type}` : ""}`);
    const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("\n");
    const usage = { inputTokens: value.usage?.input_tokens ?? 0, outputTokens: value.usage?.output_tokens ?? 0 };
    return { flags: parseQuotableFlags(text, lines), lines: lines.length, usage, costUsdMicros: quotableCostUsdMicros(usage), elapsedMs: Date.now() - started, error: null };
  } catch (error) {
    return { flags: [], lines: lines.length, usage: null, costUsdMicros: 0, elapsedMs: Date.now() - started, error: String((error as Error)?.message ?? error).slice(0, 120) };
  }
}

/** The advice for the flags' tells (English); a flag without a tell is a quotable line. */
function adviceFor(flags: readonly QuotableFlag[]): string {
  const tells = new Set(flags.map((flag) => flag.tell ?? "slogan"));
  const advice = [
    [...tells].some((tell) => tell === "slogan" || tell === "epigram" || tell === "metaphor") ? "that sounds like a quote for the reader, not what a living person says to someone's face in that second; this turn let people speak to get something, in their own words" : "",
    tells.has("meaning") ? "don't explain what a scene means" : "",
    tells.has("neat_ending") ? "leave the end open" : "",
    tells.has("body_for_feeling") ? "where a person would name a feeling, name it" : "",
  ].filter(Boolean).join("; ");
  return `${advice.charAt(0).toUpperCase()}${advice.slice(1)}`;
}
const flagsOf = (stored: { operationId: string; flags: QuotableFlag[] } | null | undefined, lastCommittedTurnId: string | null) =>
  !stored || !stored.flags.length || !lastCommittedTurnId || stored.operationId !== lastCommittedTurnId ? [] : stored.flags.slice(0, 3);

/** The whole line of the check (empty when the last turn had no flag). `flags` are the newest stored flags; they count
 * only when they belong to the last committed turn. Since MERGE_ROUND_3 Part 4 the context carries `quotableHint` on the
 * «this turn» card instead. */
export function quotableLine(stored: { operationId: string; flags: QuotableFlag[] } | null | undefined, lastCommittedTurnId: string | null, language: "ru" | "en"): string {
  const flags = flagsOf(stored, lastCommittedTurnId);
  if (!flags.length) return "";
  const items = flags.map((flag) => `«${flag.line}» — ${flag.why}`).join("; ");
  if (language === "ru")
    return `Проверка реплик прошлого хода: ${items}. Это звучит как цитата для читателя, а не слова живого человека в лицо в ту секунду; в этом ходе пусть люди говорят, чтобы чего-то добиться, своими словами. Больше ничего не так.`;
  // VOICE_EN_1 part 5: one line still, its advice by the tells it names (a flag without a tell is a quotable line).
  return `The quotable-line check of the last turn: ${items}. ${adviceFor(flags)}. Nothing else is wrong.`;
}

/** MERGE_ROUND_3 Part 4: the check's line on the «this turn» card — the first flag and the advice, short (tier 4). */
export function quotableHint(stored: { operationId: string; flags: QuotableFlag[] } | null | undefined, lastCommittedTurnId: string | null, language: "ru" | "en"): { key: string; tier: 4; line: string } | null {
  const flags = flagsOf(stored, lastCommittedTurnId);
  if (!flags.length) return null;
  const items = flags.map((flag) => `«${flag.line}» — ${flag.why}`).join("; ");
  return { key: "quotable", tier: 4, line: language === "ru"
    ? `Проверка реплик прошлого хода: ${items}. В этом ходе пусть люди говорят, чтобы чего-то добиться, своими словами.`
    : `Quotable check of the last turn: ${items}. ${adviceFor(flags)}.` };
}
