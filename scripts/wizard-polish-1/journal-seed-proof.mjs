// WIZARD_POLISH_1 Part 4 (item 12): the journal's first page at the opening, proven with the real call. Each fixture is a
// fresh synthetic campaign on disposable PGlite (tests/dm-loop-fixture.mjs: World → character → opening); the app's own
// seed (src/lib/adventures/journal-seed.ts seedOpeningJournal, the same function the server runs after the opening's
// commit) asks Haiku 5.5 once through the app's door (src/lib/server/haiku-call.ts haikuJson) and writes the page through
// the SQL action «opening.journal». The record (the input the call read, the answer, the rows written, the pins, the
// usage) goes to <out>/journal-seed-<fixture>.json.
//
// Money: one call per fixture (two in all, ≈ $0.02). The paying process is started with the door preload
// (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to Anthropic, the ledger, the guard) and
// ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment, read by the app's door by name, never here.
// `--dry` answers with a stand-in (no network, $0).
//   node --import ./scripts/engine/merge-play-2-door.mjs --experimental-transform-types \
//     scripts/wizard-polish-1/journal-seed-proof.mjs [--out docs/runs/wizard-polish-1] [--only saltreach,yard] [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { SALTREACH, YARD } from "../../test-fixtures/wizard-polish-1/journal.mjs";
import { journalSeedInputOf, journalSeedRequest, seedOpeningJournal } from "../../src/lib/adventures/journal-seed.ts";
import { journalOf, questsOf } from "../../src/lib/ui/campaign-view.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { haikuJson } = await import("../../src/lib/server/haiku-call.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/wizard-polish-1";
const only = flag("--only")?.split(",") ?? null;
const dry = args.includes("--dry");
mkdirSync(out, { recursive: true });

const FIXTURES = [
  { id: "saltreach", what: "the synthetic campaign's opening (a wizard at a dockside inn; a letter, a debt, a name on the sheet)", example: SALTREACH },
  { id: "yard", what: "the owner-shaped fixture (a clerk, a ledger, a knot)", example: YARD },
];
const standIn = async () => ({ text: JSON.stringify({ quest: { title: "The crates", text: "Find who drags the crates in at night." }, leads: [{ title: "A stand-in lead", text: "Dry run.", from: "opening" }] }),
  usage: { inputTokens: 0, outputTokens: 0 }, costUsdMicros: 0, error: null, elapsedMs: 0 });

const results = [];
for (const fixture of FIXTURES.filter((row) => !only || only.includes(row.id))) {
  const c = await loopCampaign({ example: fixture.example });
  const record = { id: fixture.id, what: fixture.what, dry };
  try {
    const snapshot = await c.f.snapshot();
    const catalog = await c.f.read();
    const input = journalSeedInputOf(snapshot, catalog);
    record.input = input;
    record.request = journalSeedRequest(input);
    const answers = [];
    const ask = async (request) => { const answer = dry ? await standIn(request) : await haikuJson(request); answers.push(answer); return answer; };
    const outcome = await seedOpeningJournal(snapshot, catalog, { ask, write: (payload) => c.f.rpc("opening.journal", c.cid, payload), requestId: randomUUID });
    record.answer = answers.map((answer) => ({ text: answer.text, usage: answer.usage, costUsdMicros: answer.costUsdMicros, error: answer.error, elapsedMs: answer.elapsedMs }));
    record.outcome = outcome;
    const after = await c.f.snapshot();
    const seeded = after.quests.filter((row) => row.detail?.seed === "opening");
    record.rows = seeded.map((row) => ({ id: row.id, kind: row.kind, status: row.status, title: row.title, description: row.description, sinceSessionId: row.detail?.sinceSessionId ?? null }));
    record.pins = (after.campaign.pinned_facts ?? []).map((pin) => ({ text: pin.text, source: pin.source }));
    record.page = { quests: questsOf(after).active.map((row) => row.title), leads: journalOf(after).threads.map((row) => row.quest.title) };
    record.checks = {
      oneCall: answers.length === 1,
      written: outcome.status === "written",
      oneOpenQuest: seeded.filter((row) => row.kind === "quest").length === 1,
      leadsAreThreads: seeded.filter((row) => row.kind !== "quest").every((row) => row.kind === "thread"),
      everyEntryPinned: seeded.every((row) => record.pins.some((pin) => pin.source?.kind === "quest" && pin.source.id === row.id)),
      datedToTheSession: seeded.every((row) => row.detail?.sinceSessionId === after.publicState.current_session_id),
    };
  } catch (error) {
    record.error = String(error?.stack ?? error).slice(0, 1200);
  } finally {
    await c.f.db.close();
  }
  writeFileSync(path.join(out, `journal-seed-${fixture.id}.json`), JSON.stringify(record, null, 1) + "\n");
  results.push({ id: record.id, status: record.outcome?.status ?? null, reason: record.outcome?.reason ?? null, entries: record.rows?.length ?? 0,
    kinds: record.rows?.map((row) => row.kind), usage: record.answer?.[0]?.usage ?? null, costUsdMicros: record.outcome?.costUsdMicros ?? 0,
    checks: record.checks, error: record.error?.slice(0, 200) });
  console.log(JSON.stringify(results.at(-1)));
}
console.log(JSON.stringify({ dry, fixtures: results.length }));
