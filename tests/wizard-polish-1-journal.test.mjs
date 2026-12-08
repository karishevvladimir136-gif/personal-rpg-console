// WIZARD_POLISH_1 Part 4 (item 12): the journal's first page at the opening — one small call over the hero's sheet, the
// adventure's premise and the opening; one open quest and the leads, written and pinned in one transaction (migration
// 202612090202, rpg_bootstrap «opening.journal»), once per campaign, on the timeline it was read from. The paid proof on
// the synthetic openings: scripts/wizard-polish-1/journal-seed-proof.mjs. Here: $0 — the call is a stand-in.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { journalSeedInputOf, journalSeedRequest, openingTextOf, parseJournalSeed, seedOpeningJournal } from "../src/lib/adventures/journal-seed.ts";
import { journalOf, questsOf } from "../src/lib/ui/campaign-view.ts";
import { loopCampaign } from "./dm-loop-fixture.mjs";

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
/** A synthetic opening shaped like the owner's first game (a clerk, a ledger, a knot) — nothing from the owner's records. */
export const YARD = {
  world: { title: "Greywater", premise: "A canal town of coal barges, steam cranes and fog, where the Combine's constables keep the locks and every crate is counted twice." },
  name: "Edric Vane",
  description: "Edric Vane, a wizard of the tenth level and a former tally clerk of the Combine yards. A letter from my sister in Saltmarsh sits unanswered in my coat. I owe forty crowns to Mother Gale, the pawnbroker on Lock Street. I am looking for Ambrose Kell, the foreman who signed my dismissal. I am frail in a brawl. I carry brass goggles.",
  caps: ["a wizard of the tenth level", "a former tally clerk of the Combine yards"], limits: ["frail in a brawl"], item: "brass goggles",
  adventure: "The Combine pays Edric to find where three crates of the yard's coal went, before the constables do. Open choices; no fixed explanation.",
  location: "The Combine coal yard",
  situation: "A cinder yard on the canal, crates stacked in rows, a steam crane idle over the water.",
  npc: "Abel Thorne",
  narration: "Fog lifts off the canal as the lamps come on along the quay. Abel Thorne, the yard clerk, holds the ledger out to you with both hands. «Three crates short, Mr Vane. Three. I've counted it twice.» The rope on the last stack is not tied the way a railwayman ties it. Behind you the notice bell rings for the change of shift. What do you do?",
};
const ANSWER = {
  quest: { title: "Three crates of coal", text: "The Combine pays you to find where three crates of the yard's coal went, before the constables do." },
  leads: [
    { title: "The ledger is three short", text: "Abel Thorne counted the morning's tally twice and it still comes up three crates short.", from: "opening" },
    { title: "Not a railwayman's knot", text: "The rope on the last stack is tied in a way no railwayman ties it.", from: "opening" },
    { title: "A letter from Saltmarsh", text: "Your sister's letter is still unanswered in your coat.", from: "sheet" },
    { title: "Forty crowns to Mother Gale", text: "You owe the pawnbroker on Lock Street forty crowns.", from: "sheet" },
    { title: "Ambrose Kell", text: "The foreman who signed your dismissal; you are looking for him.", from: "sheet" },
  ],
};
const stand = (answer = ANSWER, calls = []) => async (request) => { calls.push(request); return { text: `Here it is:\n${JSON.stringify(answer)}`, usage: { inputTokens: 900, outputTokens: 260 }, costUsdMicros: 220, error: null }; };

test("the request: the three texts the hero knows, in the campaign's language, JSON only, never an answer the texts do not state", () => {
  const request = journalSeedRequest({ language: "ru", hero: { name: "Edric Vane", sheet: YARD.description }, premise: { title: "Coal and Fog", text: YARD.adventure }, opening: YARD.narration });
  assert.match(request.system, /ONE open quest/u);
  assert.match(request.system, /a letter, a debt, a name/u);
  assert.match(request.system, /never what it means, who did it, or any answer, culprit, secret or motive the texts do not state/u);
  assert.match(request.system, /in Russian\./u);
  assert.match(request.system, /Answer with one JSON object only/u);
  assert.match(request.user, /THE HERO'S SHEET \(the player's words\):\nEdric Vane, a wizard/u);
  assert.match(request.user, /THE ADVENTURE'S PREMISE \(«Coal and Fog»\)/u);
  assert.match(request.user, /THE OPENING SCENE:\nFog lifts/u);
  assert.ok(request.maxTokens <= 1000);
});

test("the answer: the quest first, the sheet's hooks before the opening's, at most six leads, no duplicates, no empty rows", () => {
  const rows = parseJournalSeed({ ...ANSWER, leads: [...ANSWER.leads, { title: "the ledger is three short!", text: "again", from: "opening" }, { title: "", text: "no title" },
    { title: "A stranger at the gate", text: "" }, { title: "The notice bell", text: "It rang early.", from: "opening" }, { title: "Lamps", text: "Lit early.", from: "opening" }] });
  assert.deepEqual(rows.map((row) => `${row.kind}:${row.from}:${row.title}`), [
    "quest:premise:Three crates of coal", "thread:sheet:A letter from Saltmarsh", "thread:sheet:Forty crowns to Mother Gale", "thread:sheet:Ambrose Kell",
    "thread:opening:The ledger is three short", "thread:opening:Not a railwayman's knot", "thread:opening:The notice bell"]);
  assert.deepEqual(parseJournalSeed(ANSWER, [{ title: "Three crates of coal", status: "open" }]).map((row) => row.title)[0], "A letter from Saltmarsh", "an open entry on record is not written twice");
  assert.deepEqual(parseJournalSeed(null), []);
  assert.deepEqual(parseJournalSeed({ quest: null, leads: "none" }), []);
});

test("on PGlite: the first page written and pinned once, dated to the session, on the timeline it was read from", async () => {
  const c = await loopCampaign({ example: YARD });
  try {
    const snapshot = await c.f.snapshot();
    const catalog = await c.f.read();
    const input = journalSeedInputOf(snapshot, catalog);
    assert.equal(input.hero.name, "Edric Vane");
    assert.match(input.hero.sheet, /Mother Gale/u);
    assert.equal(input.premise.text, YARD.adventure);
    assert.equal(openingTextOf(snapshot), YARD.narration, "the opening the player read");
    const calls = [];
    const write = (payload) => c.f.rpc("opening.journal", c.cid, payload);
    const outcome = await seedOpeningJournal(snapshot, catalog, { ask: stand(ANSWER, calls), write, requestId: randomUUID });
    assert.equal(outcome.status, "written", outcome.reason);
    assert.equal(calls.length, 1, "one call");
    assert.equal(outcome.questIds.length, 6);
    assert.equal(outcome.costUsdMicros, 220);
    const after = await c.f.snapshot();
    const seeded = after.quests.filter((row) => row.detail?.seed === "opening");
    assert.deepEqual(seeded.map((row) => row.kind).sort(), ["quest", "thread", "thread", "thread", "thread", "thread"]);
    assert.ok(seeded.every((row) => row.status === "open" && row.detail.sinceSessionId === after.publicState.current_session_id));
    // the Journal page: the quest under «Quests», the leads under «Leads»; each pinned, so each shows «Unpin»
    assert.deepEqual(questsOf(after).active.map((row) => row.title), ["Three crates of coal"]);
    assert.equal(journalOf(after).threads.length, 5);
    const pins = after.campaign.pinned_facts;
    assert.equal(pins.length, 6);
    assert.deepEqual(new Set(pins.map((pin) => pin.source.id)), new Set(seeded.map((row) => row.id)));
    assert.ok(pins.every((pin) => pin.source.kind === "quest" && pin.text.length <= 300));
    // the owner unpins one: the dossier's own unpin
    await c.dossier("unpin", { id: pins[0].id });
    assert.equal((await c.f.snapshot()).campaign.pinned_facts.length, 5);
    // once per campaign: the records say so (no call), and the SQL refuses a second page
    const again = await seedOpeningJournal(await c.f.snapshot(), catalog, { ask: stand(ANSWER, calls), write, requestId: randomUUID });
    assert.equal(again.status, "skipped");
    assert.equal(calls.length, 1, "no second call");
    const second = await write({ requestId: randomUUID(), timeline: after.timeline, entries: [{ title: "Another", description: "x", kind: "thread" }] });
    assert.equal(second.skipped, true);
    assert.equal((await c.f.snapshot()).quests.filter((row) => row.detail?.seed === "opening").length, 6);
  } finally { await c.f.db.close(); }
});

test("on PGlite: a stale timeline, a bad kind, too many entries are refused; a failed call writes nothing", async () => {
  const c = await loopCampaign({ example: YARD });
  try {
    const snapshot = await c.f.snapshot();
    const write = (payload) => c.f.rpc("opening.journal", c.cid, payload);
    const entry = { title: "A lead", description: "Seen.", kind: "thread" };
    await assert.rejects(write({ requestId: randomUUID(), timeline: { ...snapshot.timeline, epoch: snapshot.timeline.epoch + 1 }, entries: [entry] }), /rpg_conflict/u);
    await assert.rejects(write({ requestId: randomUUID(), timeline: snapshot.timeline, entries: [{ ...entry, kind: "debt" }] }));
    await assert.rejects(write({ requestId: randomUUID(), timeline: snapshot.timeline, entries: Array.from({ length: 9 }, () => entry) }));
    await assert.rejects(write({ requestId: randomUUID(), timeline: snapshot.timeline, entries: [{ ...entry, secret: "x" }] }));
    const failed = await seedOpeningJournal(snapshot, await c.f.read(), { ask: async () => ({ text: "", usage: null, costUsdMicros: 0, error: "HTTP 529" }), write, requestId: randomUUID });
    assert.equal(failed.status, "failed");
    const empty = await seedOpeningJournal(snapshot, await c.f.read(), { ask: stand({ quest: null, leads: [] }), write, requestId: randomUUID });
    assert.equal(empty.status, "nothing");
    assert.equal((await c.f.snapshot()).quests.filter((row) => row.detail?.seed === "opening").length, 0);
  } finally { await c.f.db.close(); }
});

test("wired: after the opening's commit, with the catalog; the call after the response, never in the «Play» click's way", () => {
  const service = source("src/lib/adventures/bootstrap-service.ts");
  assert.match(service, /const catalog = parseAdventureCatalog\(r\.snapshot, campaignId!\);\s*if \(afterOpening\) await afterOpening\(\{ campaignId: campaignId!, catalog \}\)\.catch\(\(\) => undefined\);/u);
  const server = source("src/lib/server/adventure-bootstrap.ts");
  assert.match(server, /scheduleOpeningJournal\(cid, snapshot, catalog, \(payload\) => rpc\("opening\.journal", cid, payload\)\);/u);
  const seed = source("src/lib/server/journal-seed.ts");
  assert.match(seed, /try \{ after\(safe\); \} catch \{ void safe\(\); \}/u);
  assert.match(seed, /ask: \(request\) => haikuJson\(request\)/u);
  assert.doesNotMatch(seed, /outcome\.entries\.map\(\(row\) => row\.title/u, "the log carries counts and cost, never the texts");
});
