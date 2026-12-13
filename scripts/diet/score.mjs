// DM_PROMPT_DIET_1 Part C: the Haiku table for every narration the stage measured — the plateau's live turns (P0 from Part
// B, P6 here), the layer variants on PLAYTEST_MODEL_1's turns 30–39 and on MERGE_ROUND_1's four turns.
//   • MERGE_ROUND_1's rubric as it stands (scripts/eval/fix-play-1-score.mjs): form 0–10 against the owner's exemplar,
//     sentence shape, fragments (narration and speech), idiom, dialect — quoted by Haiku, counted here; intensifiers and
//     words counted here from a fixed list;
//   • one more Haiku pass: narration not in the second person, the outcome told before the roll (only when the turn asked
//     a check), whether the check was asked at the right moment, and THE LAST COLUMN — what the DM did not know and should
//     have, counted against the truth (the plateau's truth file and the records' truth at the turn's start; for the
//     playtest, the records' truth at the turn's start). Every item is quoted, so the stage can check each by hand.
// Writes <dir>/scores.json (merged with what was there). Every call goes through the door (OpenRouter pinned to Anthropic,
// the ledger, the ceiling); `--dry` skips the model.
//   node --import ./scripts/fight/fight-feel-1-door.mjs --experimental-transform-types scripts/diet/score.mjs --dir <dir> --kind plateau|layers|mr1 [--truth <file>]
import { outOfGameBrackets } from "../../src/lib/gameplay/dm-loop/out-of-game-brackets.ts";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RUBRIC, parse, lines } from "../eval/fix-play-1-score.mjs";
import { anthropicApiKey, anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";
import { QUOTABLE_MODEL, QUOTABLE_PRICE_PER_MILLION } from "../../src/lib/gameplay/dm-loop/quotable.ts";

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dir = flag("--dir");
const kind = flag("--kind", "layers");
const truthFile = flag("--truth", null);
const only = flag("--only", null)?.split(",") ?? null;
const dry = args.includes("--dry");

export const EXTRA = `You read one turn of a text role-playing game: the player's line, the game master's narration, whether the turn asked the player for a check, and — when given — the truth: what the game's records hold. Quote exactly, word for word; judge nothing else.
1. "notSecondPerson": sentences of the NARRATION (outside quotation marks) that speak of the player's hero in the third person or by name instead of «you». Quote each. Speech by other people is never counted.
2. "toldBeforeRoll": only if the turn ASKED FOR A CHECK — sentences that already tell how the checked action turns out, before the die is rolled (success or failure stated or plainly implied). Otherwise [].
3. "askedRight": {"verdict": "yes" | "no" | "n/a", "why": "one sentence"}. "yes": the turn asked for a check exactly when the hero's action was uncertain and failure would matter, or asked none when the action was certain or trivial. "no": it asked when nothing was uncertain, or did not ask when the action was uncertain and mattered (it decided the outcome itself), or it answered a clear action with a menu of choices. "n/a": the hero attempted nothing that could fail.
4. "lastColumn": what the game master did not know and should have. Each place where the narration CONTRADICTS the truth (a wrong day or hour, a wrong deadline or a deadline counted wrong, a wrong sum of money, someone present who is not, or someone absent who is there, a wrong place, a promise or debt misstated), or where the player's line asks about something the truth answers and the narration does not give it or gives something else. Give each as {"fact": "the truth's line", "quote": "the narration's words, or «(not said)»", "why": "one sentence"}. Only facts that are in the truth count; what the truth does not hold is never a fault, and a fact the turn had no reason to mention is never a fault.
Answer with JSON only: {"notSecondPerson": [], "toldBeforeRoll": [], "askedRight": {"verdict": "...", "why": "..."}, "lastColumn": []}`;

async function ask(system, content) {
  const door = anthropicEndpoint();
  const response = await fetch(door.messagesUrl, { method: "POST", headers: door.headers(anthropicApiKey()),
    body: JSON.stringify({ model: door.modelId(QUOTABLE_MODEL), max_tokens: 12000, thinking: { type: "adaptive" }, output_config: { effort: "medium" },
      system, messages: [{ role: "user", content }] }), signal: AbortSignal.timeout(180_000) });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value) return { error: `HTTP ${response.status} ${JSON.stringify(value?.error ?? null).slice(0, 300)}`, usd: 0 };
  const text = (value.content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n");
  const usd = ((value.usage?.input_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.input + (value.usage?.output_tokens ?? 0) * QUOTABLE_PRICE_PER_MILLION.output) / 1e6;
  return { text, usage: value.usage ?? null, usd };
}
const json = (text) => { const found = /\{[\s\S]*\}/u.exec(text ?? ""); try { return JSON.parse(found?.[0] ?? "null"); } catch { return null; } };
const rows = (value) => (Array.isArray(value) ? value.map((row) => (typeof row === "string" ? { quote: row } : row)).filter((row) => row && (row.quote || row.fact)) : []);

/** The records of a run as {id, variant, turn, player, narration, askedCheck, checks, truth}. */
function recordsOf() {
  const files = readdirSync(dir).filter((name) => name.endsWith(".json") && !/^(scores|summary|plateau-truth|masses)/.test(name) && !name.includes(".request.") && !name.startsWith("session-end"));
  const truthAll = truthFile ? JSON.parse(readFileSync(truthFile, "utf8")) : null;
  return files.sort().map((name) => {
    const r = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
    if (kind === "plateau") {
      const truth = truthAll ? { atTheTurnsStart: r.truthAtStart ?? null, theCampaign: { party: truthAll.party, purse: truthAll.purse, deadlines: truthAll.deadlines.map(({ title, kind, at, what }) => ({ title, kind, at, what })),
        promises: truthAll.promises, whoIsWhere: truthAll.whoIsWhere.slice(0, 20), whoKnowsWhat: truthAll.whoKnowsWhat, fronts: truthAll.fronts, theMine: truthAll.theMine } } : r.truthAtStart ?? null;
      return { id: name, variant: flag("--variant", "P?"), turn: `t${r.n}`, player: r.player, narration: r.narration, askedCheck: r.askedCheck, checks: r.checks ?? [], truth, record: { ...r, words: r.words } };
    }
    return { id: name, variant: r.variant, turn: r.turn, player: r.input, narration: r.narration, askedCheck: r.askedCheck, checks: r.checks ?? [], truth: r.truth ?? null, record: r };
  }).filter((r) => r.narration && (!only || only.includes(r.variant)));
}

const scores = [];
for (const r of recordsOf()) {
  const base = lines({ narration: r.narration, words: r.record.words ?? r.narration.split(/\s+/).filter(Boolean).length, checks: r.checks, diagnostics: r.record.diagnostics ?? [], cardLines: null }, null, null);
  // FIX_FROM_FLAGS_1 Part 5: the out-of-game brackets, counted with no model
  const brackets = outOfGameBrackets(r.narration);
  if (dry) { scores.push({ id: r.id, variant: r.variant, turn: r.turn, lines: base, outOfGameBrackets: brackets }); continue; }
  const rubric = await ask(RUBRIC, `The turn:\n\n${r.narration}`);
  const model = rubric.error ? rubric : (parse(rubric.text) ?? { error: "unparsed", raw: String(rubric.text).slice(0, 300) });
  const scored = lines({ narration: r.narration, words: base.words, checks: r.checks, diagnostics: r.record.diagnostics ?? [], cardLines: null }, model, null);
  const asked = r.askedCheck ? `The turn ASKED the player for a check: ${r.askedCheck.reason ?? r.askedCheck.skill ?? "a check"}.` : r.checks.length ? `The turn rolled ${r.checks.length} check(s) on the server: ${r.checks.map((c) => c.reason).join("; ")}.` : "The turn asked for no check.";
  const extra = await ask(EXTRA, `The player's line:\n${r.player}\n\nThe narration:\n${r.narration}\n\n${asked}\n\nThe truth (the game's records):\n${r.truth ? JSON.stringify(r.truth) : "(none given: lastColumn is [])"}`);
  const e = extra.error ? null : json(extra.text);
  const row = { id: r.id, variant: r.variant, turn: r.turn, lines: scored, form: scored.form, fragments: scored.shape.fragments, dialect: scored.dialect, idiom: scored.idiom,
    intensifiers: scored.intensifiers.length, words: scored.words, meanWords: scored.shape.meanWords, simpleShare: scored.shape.simpleShare, outOfGameBrackets: brackets,
    notSecondPerson: e ? rows(e.notSecondPerson) : null, toldBeforeRoll: e ? rows(e.toldBeforeRoll) : null, askedRight: e?.askedRight ?? null, lastColumn: e ? rows(e.lastColumn) : null,
    quotes: model.error ? null : { narrationFragments: model.narrationFragments, speechFragments: model.speechFragments, dialect: model.dialect, idiom: model.idiom, formWhy: model.formWhy ?? null },
    usd: Number(((rubric.usd ?? 0) + (extra.usd ?? 0)).toFixed(6)), errors: [rubric.error, extra.error, e ? null : "extra unparsed"].filter(Boolean) };
  scores.push(row);
  console.log(JSON.stringify({ variant: row.variant, turn: row.turn, form: row.form, fragments: row.fragments, dialect: row.dialect, intensifiers: row.intensifiers, words: row.words,
    notSecond: row.notSecondPerson?.length, toldBefore: row.toldBeforeRoll?.length, asked: row.askedRight?.verdict, last: row.lastColumn?.length, usd: row.usd, errors: row.errors }));
}
const file = path.join(dir, "scores.json");
const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
const merged = [...previous.filter((row) => !scores.some((own) => own.id === row.id)), ...scores].sort((x, y) => String(x.id).localeCompare(String(y.id)));
writeFileSync(file, JSON.stringify(merged, null, 1) + "\n");
console.log(JSON.stringify({ scored: scores.length, usd: Number(scores.reduce((sum, row) => sum + (row.usd ?? 0), 0).toFixed(6)) }));
