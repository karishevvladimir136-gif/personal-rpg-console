// DM_PROMPT_DIET_1 Part B items 2–3 (≤ $4): ten turns on the plateau as is (the merged page, P0), played by the real DM
// at the owner's pin — Opus 5.5 as the writer and as the bookkeeper, high — on a fresh disposable PGlite campaign built
// by plateau-state.mjs (never the owner's database). A scripted player walks the mine: two searches (turns 2 and 8), one
// check (3), one fight start (6), one talk with a known person (5), one question about a deadline (4). «Закончить
// сессию» is pressed by the script after turns 4 and 8 (rpg_memory end → the digest by the real DM, as the app runs it:
// the fronts advance, the notebook and the plans are written → «Продолжить»).
// Records per turn as MERGE_ROUND_3's card-live.mjs kept them (the narration, the receipts, the card, the checks, the
// search, the diagnostics), plus the context's token count per call: every request's estimate and the provider's own
// count from the door's ledger.
// Money: started with FIGHT_FEEL_1's door (OpenRouter pinned to Anthropic, `allow_fallbacks: false`, the hard ceiling,
// the ledger) and ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment, read by the app's door by
// name, never here. `--cap` stops before a turn or a session end whose projected price would cross it. `--dry` plays
// the turns and the digests with scripted stand-ins ($0, no key).
//   FIGHT_FEEL_1_LEDGER=docs/runs/dm-prompt-diet-1/part-b/ledger.jsonl FIGHT_FEEL_1_CEILING_USD=4 FIGHT_FEEL_1_PART=plateau \
//     node --import ./scripts/fight/fight-feel-1-door.mjs --experimental-transform-types scripts/diet/plateau-live.mjs --out docs/runs/dm-prompt-diet-1/part-b --cap 3.9
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { execSync } from "node:child_process";
import path from "node:path";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/tokens.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { parseCardState } from "../../src/lib/gameplay/dm-loop/turn-card.ts";
import { plateauCampaign, plateauTruth, endSession, sourceOf, OPUS } from "./plateau-state.mjs";
import { truthOfSource } from "./truth.mjs";
import { dietOf } from "../../src/lib/gameplay/dm-loop/diet/flags.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dry = args.includes("--dry");
const out = flag("--out", "docs/runs/dm-prompt-diet-1/part-b");
const cap = Number(flag("--cap", "3.9"));
const ledger = process.env.FIGHT_FEEL_1_LEDGER ?? null;
if (!dry && !ledger) { console.log("not configured: FIGHT_FEEL_1_LEDGER (the door's ledger) is not set"); process.exit(2); }
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const usd = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);
const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length;

/** The scripted player: ten lines, the session ends after the fourth and the eighth. */
export const PLAYER = [
  { key: "walk", what: "walking the drift east to the bend", line: "We go east along the drift toward the bend, slowly, Edda checking the props as we pass." },
  { key: "search-1", what: "a search (the bend)", line: "At the bend I search the place: the side niches, the old tool store, anything the miners left behind." },
  { key: "check", what: "a check (scouting unseen)", line: "I go ahead alone, quietly, to scout the red glow up the north passage without being seen." },
  { key: "deadline", what: "a question about a deadline", line: "Back with the others, I ask Edda: what day is it now, and how long do we have until the reeve's deadline?" },
  { key: "talk", what: "a talk with a known person (Edda, with her Character Model)", line: "While we catch our breath I ask Edda about Fenn: when did she last see him, and what would he do if he were trapped down here?" },
  { key: "fight", what: "the fight's start (the scavengers' camp)", line: "We go toward the glow, weapons ready, as quietly as we can." },
  { key: "fight-2", what: "the fight's next round", line: "I go for the one with the crossbow before he can shoot again. Corwin, cover me; Edda, stay behind the props." },
  { key: "search-2", what: "a search (the camp)", line: "When it's over, I search the scavengers' camp: the handcart, the bedrolls, whatever is stacked by the brazier." },
  { key: "rest", what: "the first turn of a new session", line: "We rest by the brazier for a while and eat something. Then I ask Edda where this gallery leads." },
  { key: "plan", what: "planning against the deadlines", line: "I sit with the map and think about the next days. What is due, and when, and what should we do first?" },
];

/** DM_PROMPT_DIET_1 item 9, the live check (≤ $2): four lines that show the facts table (a date question), a scene fold
 * (a walk out of the drift: move_party, the scene closes, the bookkeeper writes its fold), the card, and a handle resolved
 * (the bookkeeper's call on a person or a place by its short handle). `--script check`. */
export const PLAYER_CHECK = [
  { key: "dates", what: "a date question (the facts table)", line: "Before we go on, Edda: what day is it, and when is the willowbark due at the infirmary?" },
  { key: "climb", what: "leaving the drift (move_party: the scene closes, its fold)", line: "We turn back and climb out of the drift to the mine head, into the daylight." },
  { key: "talk", what: "a talk with a known person (a handle in the bookkeeper's calls)", line: "At the mine head I tell Corwin what we saw below and ask what he thinks we should do first." },
  { key: "plan", what: "the card and the deadlines", line: "I look at the sky and count the hours left. What is due first, and can we make it?" },
];

const started = Date.now();
const built = await plateauCampaign();
const { c, hooks } = built;
// DM_PROMPT_DIET_1 Part C: a page and a layer variant, set in the campaign's DM options like the app stores them
const dietPage = flag("--diet", null), dietLayer = flag("--layer", null);
if (dietPage || dietLayer) {
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, split: current.split, limits: current.limits,
    options: { ...(current.options ?? {}), ...(dietPage ? { dietPage } : {}), ...(dietLayer ? { dietLayer } : {}) } });
}
const truth = await plateauTruth(c, built.others);
writeFileSync(path.join(out, "plateau-truth.json"), JSON.stringify(truth, null, 1) + "\n");
const settings = await c.settings.read();
console.log(`plateau built in ${Math.round((Date.now() - started) / 1000)} s; ${built.refused.length} build refusal(s); now ${truth.now.worldDay} at ${truth.now.place}`);

// every request of a turn (writer and bookkeeper) with its estimate; the provider's count comes from the door's ledger
let requests = [];
const seen = (phase, inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
  const system = request.system.map((block) => block.text).join("\n\n");
  requests.push({ phase, system: estimateTokens(system), messages: estimateTokens(JSON.stringify(request.messages)), tools: request.toolset?.anthropic?.length ?? 0,
    toolNames: (request.toolset?.anthropic ?? []).map((tool) => tool.name),
    blocks: request.system.map((block) => ({ tokens: estimateTokens(block.text), cache: block.cache ? block.ttl ?? "5m" : null, head: block.text.slice(0, 40) })),
    ...(requests.filter((row) => row.phase === phase).length === 0 ? { firstSystemText: phase === "writer" ? system : undefined } : {}) });
  return inner.stream(request);
} });
const standWriter = (text) => createScriptedDmModel([{ text: `${text}\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const standBookkeeper = () => createScriptedDmModel([{ text: "", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
// `--writer-only` (pnpm eval:dm, within its $1): the writer real, the bookkeeper a scripted stand-in that closes the turn
// (the voice is the writer's; the records do not move, so no fold and no session end)
const writerOnly = args.includes("--writer-only");
const closer = () => createScriptedDmModel(Array.from({ length: 4 }, () => ({ text: "", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false } }] })), { providerId: "anthropic", modelId: "claude-opus-5-5" });
const depsOf = async (dryText) => c.deps(standWriter(""), { ...hooks.extra,
  model: (pin) => seen("writer", dry ? standWriter(dryText) : createDmModel(pin)),
  bookkeeperModel: (selection) => seen("bookkeeper", dry ? standBookkeeper() : writerOnly ? closer() : createDmModel(selection)), split: settings.split });
const cardOf = (system) => { const at = system.lastIndexOf("This turn:\n"); return at < 0 ? null : system.slice(at); };

async function playLine(line, what) {
  const input = await c.input(line);
  let result, error = null;
  const statuses = [];
  try {
    result = await runCampaignTurn(input, await depsOf(`(stand-in: ${what})`));
    statuses.push(result.status);
    for (let n = 0; result.status === "awaiting_confirmation" && n < 8; n++) {
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf(`(stand-in: ${what}, resumed)`));
      statuses.push(result.status);
    }
  } catch (caught) { error = String(caught?.stack ?? caught).slice(0, 1200); }
  return { input, result, statuses, error };
}

// the page the turns played on, read as the app reads it (Part B ran before the default moved from P0 to P6 + L1)
const pageRead = dietOf(settings.options);
const summary = { stage: dietPage || dietLayer ? "DM_PROMPT_DIET_1 Part C" : flag("--script", "plateau") === "check" ? "DM_PROMPT_DIET_1 Part D live check" : writerOnly ? "pnpm eval:dm" : "DM_PROMPT_DIET_1 Part B",
  page: `${pageRead.page} + ${pageRead.layer}${dietPage || dietLayer ? "" : " (the app's default)"}`, commit, dry, model: "writer claude-opus-5-5 + bookkeeper claude-opus-5-5 (the split), high; the digest claude-opus-5-5, high",
  door: dry ? null : "OpenRouter Messages, pinned to Anthropic (allow_fallbacks: false)", settings: { runtime: settings.runtime, split: settings.split, depth: settings.depth, options: settings.options },
  cap, build: { refused: built.refused, seeding: built.seeding }, turns: [], sessionEnds: [] };
// `--floor`: the least a turn is projected at (0.6 with the real bookkeeper; the writer alone costs less)
const floor = Number(flag("--floor", "0.6"));
let projected = Number(flag("--first", "1.3")); // the next turn's projected price: the first (cold) turn, then the dearest so far
// `--turns N` plays the first N lines only (pnpm eval:dm plays three; no session end comes before the fourth)
const lines = flag("--script", "plateau") === "check" ? PLAYER_CHECK : PLAYER;
const maxTurns = Number(flag("--turns", String(lines.length)));
for (const [index, step] of lines.slice(0, maxTurns).entries()) {
  const spent = usd(ledgerRows());
  if (!dry && spent + Math.max(projected, floor) > cap) { summary.stoppedBy = `the cap: $${spent.toFixed(4)} spent of $${cap}; the next turn projected at $${Math.max(projected, floor).toFixed(2)}`; break; }
  const rowsBefore = ledgerRows().length;
  requests = [];
  // DM_PROMPT_DIET_1 Part C: the records' truth at the turn's start (the last column is counted against it and the truth file)
  const truthAtStart = truthOfSource(await sourceOf(c));
  const played = await playLine(step.line, step.what);
  const { input, result, statuses, error } = played;
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId }).catch(() => null);
  const row = await c.row(input.operationId).catch(() => null);
  const dm = row?.checkpoint?.dmLoop ?? {};
  const receipts = (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, action: receipt.call.arguments?.action ?? null, ok: receipt.result.ok,
    dm: receipt.result.ok ? receipt.result.summary : receipt.result.reason, player: receipt.result.ok ? receipt.result.player ?? null : null,
    args: ["loot", "level", "note_world", "quest", "money", "combat", "dungeon", "move_party", "advance_time", "rest", "note_character"].includes(receipt.call.name) ? receipt.call.arguments : undefined }));
  // DM_PROMPT_DIET_1 item 6: the calls the model wrote with a short handle in a reference field, and what the server made of them
  const HANDLE = /^[pntise]\d+$/u, REF_KEY = /(Ref|Refs)$|^ref$|^refs$|^spotlight$/u;
  const handleCalls = (dm.transcript ?? []).flatMap((entry) => (Array.isArray(entry.toolCalls) ? entry.toolCalls : [])).flatMap((call) => {
    let raw; try { raw = typeof call.arguments === "string" ? JSON.parse(call.arguments) : call.arguments ?? {}; } catch { raw = {}; }
    const refs = Object.entries(raw ?? {}).filter(([key, value]) => REF_KEY.test(key) && [value].flat().some((v) => typeof v === "string" && HANDLE.test(v)));
    if (!refs.length) return [];
    const receipt = (dm.receipts ?? []).find((r) => r.call.id === call.id);
    return [{ name: call.name, handles: Object.fromEntries(refs), resolved: receipt ? Object.fromEntries(refs.map(([key]) => [key, receipt.call.arguments?.[key] ?? null])) : null, ok: receipt?.result.ok ?? null }];
  });
  const firstWriter = requests.find((r) => r.phase === "writer");
  const card = firstWriter?.firstSystemText ? cardOf(firstWriter.firstSystemText) : null;
  const narration = shown?.narration ?? row?.narration ?? "";
  // the roll the turn asked of the player: the Roll button's line is the next request (recorded with this turn)
  let rollAnswer = null;
  const afterRows = () => ledgerRows().slice(rowsBefore);
  if (shown?.askedCheck && (dry || usd(ledgerRows()) + 0.6 <= cap)) {
    const answer = askAnswerLine(shown.askedCheck);
    const answered = await playLine(answer, `${step.what}: the roll`);
    const answeredShown = await c.f.runtime(c.cid, "get", { operationId: answered.input.operationId }).catch(() => null);
    const answeredRow = await c.row(answered.input.operationId).catch(() => null);
    rollAnswer = { line: answer, status: answeredShown?.status ?? null, narration: answeredShown?.narration ?? null, checks: (answeredShown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
      receipts: (answeredRow?.checkpoint?.dmLoop?.receipts ?? []).map((receipt) => ({ name: receipt.call.name, action: receipt.call.arguments?.action ?? null, ok: receipt.result.ok, dm: receipt.result.ok ? receipt.result.summary : receipt.result.reason })) };
  }
  const spentRows = afterRows();
  const calls = requests.map((r, i) => {
    const u = spentRows[i]?.usage ?? null;
    return { phase: r.phase, estimate: { system: r.system, messages: r.messages, total: r.system + r.messages }, tools: r.tools, toolNames: r.toolNames,
      provider: u ? { input: u.input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, total: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
        output: u.output_tokens ?? 0, thinking: u.output_tokens_details?.thinking_tokens ?? null } : null, usd: spentRows[i]?.usd ?? null };
  });
  const turn = { n: index + 1, key: step.key, what: step.what, player: step.line, truthAtStart, status: shown?.status ?? result?.status ?? null, statuses, error, failure: row?.failure ?? null,
    narration, words: words(narration), askedCheck: shown?.askedCheck ?? null, rollAnswer,
    checks: (shown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
    card, cardLines: card ? card.split("\n").slice(1).filter(Boolean) : [], receipts, handleCalls, diagnostics: (dm.diagnostics ?? []).map((d) => ({ kind: d.kind, ...(d.kind === "dossier_budget" ? { detail: d } : {}) })),
    writerBlocks: firstWriter?.blocks ?? [], calls,
    usage: { requests: spentRows.length, usd: Number(usd(spentRows).toFixed(6)), refused: spentRows.filter((r) => r.refused).map((r) => r.refused) } };
  turn.queueAfter = parseCardState({ fact: (await c.f.one("select contents->'fact' fact from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.fact ?? {} });
  summary.turns.push(turn);
  writeFileSync(path.join(out, `turn-${String(turn.n).padStart(2, "0")}-${step.key}.json`), JSON.stringify(turn, null, 1) + "\n");
  projected = index === 0 ? Math.max(floor, turn.usage.usd * 0.6) : Math.max(projected, turn.usage.usd);
  console.log(`turn ${turn.n} ${step.key}: ${turn.status}; ${receipts.map((r) => `${r.name}${r.action ? ` ${r.action}` : ""}${r.ok ? "" : "✗"}`).join(", ")}; ${turn.words} words; ` +
    `calls ${calls.map((k) => `${k.phase[0]}:${k.estimate.total}${k.provider ? `/${k.provider.total}` : ""}`).join(" ")}; $${turn.usage.usd}${rollAnswer ? `; roll answered: ${rollAnswer.status}` : ""}${error ? ` ERROR ${error.slice(0, 300)}` : ""}`);
  if (error || !["committed"].includes(turn.status)) { summary.stoppedBy = `turn ${turn.n}: ${turn.status ?? "error"}`; break; }
  // «Закончить сессию» after turns 4 and 8
  if (lines === PLAYER && (turn.n === 4 || turn.n === 8)) {
    const spentNow = usd(ledgerRows());
    // the door's own reservation for the digest's request (its body at 2.4 bytes a token, the five-minute write price) and 8k output
    // (Part B's ≈98k-token request estimate ×1.6 real, at the five-minute write, plus the output allowance; the door reserves its own)
    const digestWorst = Number(flag("--digest-worst", "1.2"));
    if (!dry && spentNow + Math.max(0.7, digestWorst) > cap) { summary.stoppedBy = `the cap before the session end after turn ${turn.n}: $${spentNow.toFixed(4)} of $${cap} (the digest's worst case $${digestWorst.toFixed(2)})`; break; }
    const before = await sourceOf(c);
    const rowsAt = ledgerRows().length;
    const ended = await endSession(c, { model: dry ? createScriptedDmModel([{ text: JSON.stringify({ title: "(stand-in)", recap: "(stand-in recap)", notebook: "(stand-in notebook)", plans: [] }), toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" })
      : createDmModel({ providerId: OPUS.providerId, modelId: OPUS.modelId }), effort: "high" });
    const after = await sourceOf(c);
    const fact = (source, key) => source.privateState?.fact?.[key] ?? null;
    const fronts = (source) => Object.entries(source.privateState?.fact ?? {}).filter(([key]) => key.startsWith("cl_front_")).map(([key, value]) => { const f = JSON.parse(value); return { key: f.key, filled: f.filled, segments: f.segments, landed: f.landed, pending: f.pending }; });
    const digestRows = ledgerRows().slice(rowsAt);
    const record = { afterTurn: turn.n, sessionTitle: ended.digest?.title ?? null, recap: ended.digest?.recap ?? null, notebookBefore: fact(before, "notebook"), notebookAfter: fact(after, "notebook"),
      plans: ended.digest?.plans ?? [], frontMoves: ended.frontMoves, frontsBefore: fronts(before), frontsAfter: fronts(after), ending: ended.digest?.ending ?? null, stinger: ended.digest?.stinger ?? null,
      dispositions: ended.digest?.dispositions ?? [], folds: ended.digest?.folds ?? [], unparsed: ended.unparsed, requestTokens: ended.requestTokens,
      usage: { requests: digestRows.length, usd: Number(usd(digestRows).toFixed(6)), provider: digestRows[0]?.usage ?? null } };
    summary.sessionEnds.push(record);
    writeFileSync(path.join(out, `session-end-after-${turn.n}.json`), JSON.stringify(record, null, 1) + "\n");
    console.log(`session end after turn ${turn.n}: «${record.sessionTitle}»; fronts moved ${JSON.stringify(record.frontMoves.map((m) => [m.key, m.step, `${m.filled}/${m.segments}`, m.landed.length]))}; plans ${record.plans.length}; notebook ${String(record.notebookAfter ?? "").length} chars; $${record.usage.usd}${record.unparsed ? ` UNPARSED ${record.unparsed.slice(0, 200)}` : ""}`);
  }
}
summary.spentUsd = Number(usd(ledgerRows()).toFixed(6));
summary.minutes = Math.round((Date.now() - started) / 60000);
writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
console.log(JSON.stringify({ turns: summary.turns.map((t) => `${t.n} ${t.key}: ${t.status}`), sessionEnds: summary.sessionEnds.length, spentUsd: summary.spentUsd, stoppedBy: summary.stoppedBy ?? null }));
await c.f.db.close();
process.exit(0);
