// WIZARD_POLISH_1 Part 4 (item 13): the second check from the game — after two turns that name a new lead in prose
// («O.H.P.» chalked on a crate), the per-turn writer has it in the journal. The synthetic campaign (SALTREACH) on
// disposable PGlite, its first page written from the paid seed's record (docs/runs/wizard-polish-1/journal-seed-
// saltreach.json, replayed through «opening.journal» — no call), then:
//   1. a free scripted turn whose prose shows the chalk mark and records nothing (as in the game);
//   2. ONE turn played by the campaign's own DM model on the app's runtime (runCampaignTurn), the player's line about
//      the mark; the app's roll check runs as the app runs it.
// The check: an open journal entry (a thread or a quest) that names the mark, written in that turn. The record goes to
// <out>/lead-turn.json.
//
// Money: one DM turn (≈ $0.3) plus the roll check's Haiku call. The paying process is started with the door preload
// (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to Anthropic, the ledger, the guard) and
// ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment, read by the app's door by name, never here.
// `--dry` plays the scripted stand-in (no network, $0).
//   node --import ./scripts/engine/merge-play-2-door.mjs --experimental-transform-types \
//     scripts/wizard-polish-1/lead-turn.mjs [--out docs/runs/wizard-polish-1] [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { SALTREACH } from "../../test-fixtures/wizard-polish-1/journal.mjs";
import { runCampaignTurn, resumeCampaignTurn } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { checkRollsTold } from "../../src/lib/gameplay/dm-loop/roll-check.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/wizard-polish-1";
const dry = args.includes("--dry");
mkdirSync(out, { recursive: true });

const MARK = /O\.?,?\s?H\.?,?\s?P/u; // «O.H.P.», «OHP» or «O, H, P»
const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
const appRollCheck = (input) => checkRollsTold(anthropicApiKey(), input);
const INPUT = "I crouch by the crates, copy the chalk letters into my notebook, and check whether any of the lids has been opened.";

const started = Date.now();
const c = await loopCampaign({ example: SALTREACH });
const record = { what: "item 13: a lead named in prose («O.H.P.» chalked on a crate) is in the journal after the DM's turn", dry, input: INPUT };
try {
  // the first page, as the paid seed wrote it (no call)
  const seed = JSON.parse(readFileSync(path.join(out, "journal-seed-saltreach.json"), "utf8"));
  const before = await c.f.snapshot();
  await c.f.rpc("opening.journal", c.cid, { requestId: randomUUID(), timeline: before.timeline,
    entries: seed.outcome.entries.map((row) => ({ title: row.title, description: row.description, kind: row.kind })) });
  // turn 1 (free, scripted): the prose names the mark; nothing is recorded — the game's miss
  const laid = await c.turn("I slip behind the bar and go down to the cellar while Joren serves a fisherman.", [{
    text: "The cellar stairs creak under you. Down here it is cold and smells of tar and seawater. Against the far wall stand three crates, newer than anything else in the cellar, their pine still pale. On each lid someone has chalked the same three letters, in a quick, practised hand: «O.H.P.»",
    toolCalls: [{ name: "upsert_place", arguments: { localKey: "cellar", name: "The Drowned Bell's cellar", description: "A cold cellar under the taproom; smells of tar and seawater.", status: "visited" } }, finish()],
  }], { deps: { rollCheck: noCheck } });
  if (laid.result.status !== "committed") throw new Error(`setup did not commit: ${laid.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
  const journalBefore = (await c.f.snapshot()).quests.map((row) => ({ id: row.id, kind: row.kind, title: row.title }));
  record.journalBefore = journalBefore;
  record.markBefore = journalBefore.some((row) => MARK.test(row.title));

  // turn 2: the campaign's own DM model
  const settings = await c.settings.read();
  record.settings = { runtime: settings.runtime, dmTurn: settings.dmTurn, split: settings.split ? { writer: settings.split.writer, bookkeeper: settings.split.bookkeeper } : null,
    narration: settings.options?.narration ?? "plain", instructions: settings.options?.instructions ?? null };
  const stand = createScriptedDmModel([{ text: "You copy the letters: «O.H.P.» None of the lids has been opened.", toolCalls: [finish()] }]);
  const model = (pin) => (dry ? stand : createDmModel(pin));
  const deps = () => c.deps(stand, { model, bookkeeperModel: (selection) => (dry ? stand : createDmModel(selection)), split: settings.split ?? null, rollCheck: dry ? noCheck : appRollCheck });
  const input = await c.input(INPUT);
  let result = await runCampaignTurn(input, await deps());
  const statuses = [result.status];
  for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
    result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await deps());
    statuses.push(result.status);
  }
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId });
  const row = await c.row(input.operationId);
  const receipts = row.checkpoint?.dmLoop?.receipts ?? [];
  const after = await c.f.snapshot();
  const added = after.quests.filter((quest) => !journalBefore.some((old) => old.id === quest.id));
  const naming = after.quests.filter((quest) => quest.status === "open" && (MARK.test(quest.title) || MARK.test(quest.description ?? "")));
  Object.assign(record, {
    pin: row.checkpoint?.dmLoop?.pin ? { providerId: row.checkpoint.dmLoop.pin.providerId, modelId: row.checkpoint.dmLoop.pin.modelId, effort: row.checkpoint.dmLoop.pin.effort,
      bookkeeper: row.checkpoint.dmLoop.pin.bookkeeper ?? null } : null,
    statuses, status: shown.status, ms: Date.now() - started, narration: shown.narration ?? "",
    proseNamesTheMark: MARK.test(shown.narration ?? ""),
    checks: (shown.checks ?? []).map((check) => ({ kind: check.kind, reason: check.reason, total: check.total, dc: check.dc, success: check.success })),
    changes: (shown.changes ?? []).filter((change) => !change.voided && !change.withdrawn).map((change) => ({ tool: change.tool, summary: change.summary })),
    calls: receipts.map((receipt) => ({ name: receipt.call.name, ok: receipt.result?.ok ?? null, reason: receipt.result?.ok === false ? receipt.result.reason : undefined,
      arguments: ["quest", "finish_turn", "note", "upsert_place"].includes(receipt.call.name) ? receipt.call.arguments : undefined })),
    added: added.map((quest) => ({ kind: quest.kind, status: quest.status, title: quest.title, description: quest.description })),
    journalNamesTheMark: naming.map((quest) => ({ kind: quest.kind, title: quest.title, description: quest.description })),
    verdict: naming.length ? "in the journal" : "missed",
    failure: shown.failure ?? null,
    errors: c.errors.slice(-3),
  });
} catch (error) {
  record.error = String(error?.stack ?? error).slice(0, 1500);
} finally {
  await c.f.db.close();
}
const file = path.join(out, dry ? "lead-turn.dry.json" : "lead-turn.json");
writeFileSync(file, JSON.stringify(record, null, 1) + "\n");
console.log(JSON.stringify({ dry, status: record.status ?? null, statuses: record.statuses, proseNamesTheMark: record.proseNamesTheMark, verdict: record.verdict ?? null,
  added: record.added, error: record.error?.slice(0, 300), file }));
