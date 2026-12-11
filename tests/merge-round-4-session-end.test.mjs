// MERGE_ROUND_4 Part 3 item 9 (CHAOS_RUN_1, Reading 4 item 10): no session end mid-fight. The chaos run's player pressed
// «End the session» twice during an active fight; the route closed the session anyway and the banner came down
// mid-fight. Now the end is refused with one plain line while an encounter is active, and allowed once `combat end`
// closes it. The session-end card never shows a «pending» recap: it waits for the digest (or says it failed), and
// «Start the next session» waits with it. Disposable PGlite, a scripted DM, synthetic records only; no model is called.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fightParty } from "./fight-feel-1-fixture.mjs";
import { createScriptedDmModel } from "../src/lib/gameplay/dm-loop/scripted-model.ts";
import { endSessionOutsideFight, fightActive, MID_FIGHT_LINE, SessionEndRefused, sessionEndShows } from "../src/lib/memory/session-end.ts";
import { endSession, MemoryClientError, memoryErrorMessage } from "../src/lib/memory/client.ts";

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const finish = { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } };

/** The route's path on the harness's stores: the play projection's encounters, the campaign's language, rpg_memory «end». */
async function closeSession(c) {
  const { store, memory } = await c.deps(createScriptedDmModel([]));
  const play = await store.readPlay(c.cid);
  const sessionId = (await c.f.one("select current_session_id from public.rpg_public_state where campaign_id=$1", [c.cid])).current_session_id;
  const input = { timeline: play.timeline, requestId: randomUUID(), campaignId: c.cid, sessionId, expectedRevision: play.revision };
  const ended = endSessionOutsideFight(input, {
    encounters: async () => (await store.readPlay(c.cid)).encounters,
    language: async () => (await c.f.one("select language from public.rpg_campaigns where id=$1", [c.cid])).language,
    end: (request) => memory.end(request),
  });
  return { sessionId, memory, ended };
}

test("item 9: the chaos run's T5 fight refuses the session end in one plain line; after `combat end` the end is allowed", async () => {
  const c = await fightParty();
  try {
    // T5 as the chaos run played it: the hero, the companion and an NPC; a set-piece fight with the NPC as the foe.
    const t5 = await c.turn("I bring the greataxe down on her.", [{ text: "The axe rings on the stones; her pike scrapes your scales.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "orla", name: "Orla Venn", kind: "npc", present: true, hp: 24, maxHp: 24, description: "A veteran marine with a boarding pike (synthetic)." } },
      { name: "combat", arguments: { action: "start", summary: "On the quay at dusk Orla stands between the hero and the wounded lantern-man, pike at reach.",
        grid: { cols: 20, rows: 12 }, rules: true, ambient: "dim", fightKind: "set-piece", objective: { text: "Orla protects the wounded lantern-man" },
        placements: [{ actorRef: c.hero, x: 8, y: 6, side: "party", initiative: 13 }, { actorRef: "Orla Venn", x: 10, y: 6, side: "foe", initiative: 10 },
          { actorRef: c.tam, x: 7, y: 7, side: "party", initiative: 6 }],
        hp: [{ actorRef: "Orla Venn", current: 24, max: 24, ac: 15, kind: "veteran marine", scores: [15, 13, 14, 10, 12, 10], cr: "1", want: "guard" }],
        plan: ["Hold the line, pike at 10 ft reach", "If the hero falls back, let him go"] } },
      finish] }]);
    assert.equal(t5.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await c.state()).encounters.filter((row) => row.status === "active").length, 1, "the fight is on record");

    // «End the session» mid-fight: refused with the line; nothing is written and the session stays open.
    const refused = await closeSession(c);
    await assert.rejects(refused.ended, (error) => error instanceof SessionEndRefused && error.code === "fight_active" && error.line === MID_FIGHT_LINE.en);
    const still = await refused.memory.read(c.cid);
    assert.equal(still.currentBoundary, null, "no session boundary was written");
    assert.equal(still.sessions.some((row) => row.sessionId === refused.sessionId), false);
    assert.equal((await c.f.one("select current_session_id from public.rpg_public_state where campaign_id=$1", [c.cid])).current_session_id, refused.sessionId);
    assert.equal((await c.f.one("select status from public.rpg_sessions where id=$1", [refused.sessionId])).status, "open");

    // The fight ends (the hero leaves it); the end is allowed now.
    const left = await c.turn("I back off down the quay and leave her be.", [{ text: "You back away; she lets you go.", toolCalls: [
      { name: "combat", arguments: { action: "end", outcome: "escape", summary: "The hero backs off down the quay." } }, finish] }]);
    assert.equal(left.result.status, "committed", JSON.stringify(c.errors));
    assert.equal((await c.state()).encounters.filter((row) => row.status === "active").length, 0);
    const allowed = await closeSession(c);
    const snapshot = await allowed.ended;
    assert.equal(allowed.sessionId, refused.sessionId);
    assert.equal(snapshot.currentBoundary?.sessionId, allowed.sessionId, "the session ended");
    assert.equal(snapshot.currentBoundary?.state, "ended");
  } finally { await c.f.db.close(); }
});

test("item 9: the refusal is worded by the campaign's language and never writes; no fight, no refusal", async () => {
  const calls = [];
  const deps = (encounters, language) => ({ encounters: async () => encounters, language: async () => language,
    end: async (input) => { calls.push(input); return { campaignId: input.campaignId }; } });
  const input = { requestId: "r", campaignId: "c", sessionId: "s", expectedRevision: 1 };
  await assert.rejects(endSessionOutsideFight(input, deps([{ status: "ended" }, { status: "active" }], "ru")),
    (error) => error instanceof SessionEndRefused && error.line === "Сначала закончи бой или выйди из него: сессия не заканчивается посреди боя.");
  await assert.rejects(endSessionOutsideFight(input, deps([{ status: "active" }], "en")),
    (error) => error.line === "End the fight or leave it first: a session cannot end mid-fight.");
  await assert.rejects(endSessionOutsideFight(input, deps([{ status: "active" }], null)), (error) => error.line === MID_FIGHT_LINE.en);
  assert.equal(calls.length, 0, "a refused end never reaches rpg_memory");
  assert.deepEqual(await endSessionOutsideFight(input, deps([{ status: "ended" }, { status: "prepared" }], "ru")), { campaignId: "c" });
  assert.equal(calls.length, 1);
  assert.equal(fightActive([]), false);
  assert.equal(fightActive([{ status: "prepared" }]), false);
});

test("item 9: the route answers 409 with the line; the card shows the server's line, and no other error body", async () => {
  const route = src("src/app/api/campaigns/[campaignId]/memory/[action]/route.ts");
  assert.match(route, /if \(cause instanceof SessionEndRefused\)\s*return publicJson\(\{ error: \{ code: cause\.code, message: cause\.line \} \}, 409\);/);
  const service = src("src/lib/server/memory/service.ts");
  assert.match(service, /await endSessionOutsideFight\(validateMemoryRequest\(value, campaignId, "end"\), \{/);
  assert.match(service, /encounters: async \(\) => \(await createTurnStore\(user\.id, undefined, timeline\)\.readPlay\(campaignId\)\)\.encounters/);
  assert.ok(service.indexOf("endSessionOutsideFight(") < service.indexOf("scheduleDigest("), "a refused end schedules no digest");
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ error: { code: "fight_active", message: MID_FIGHT_LINE.ru } }, { status: 409 });
    const input = { requestId: "r", campaignId: "campaign-a", sessionId: "s", expectedRevision: 1 };
    const error = await endSession(input).catch((cause) => cause);
    assert.ok(error instanceof MemoryClientError);
    assert.equal(error.code, "fight_active");
    assert.equal(memoryErrorMessage(error), MID_FIGHT_LINE.ru);
    // Any other refusal keeps its fixed wording: a server message is never shown for it.
    globalThis.fetch = async () => Response.json({ error: { code: "conflict", message: "SYNTHETIC_PRIVATE_DETAIL" } }, { status: 409 });
    const other = await endSession(input).catch((cause) => cause);
    assert.equal(other.code, "conflict");
    assert.doesNotMatch(memoryErrorMessage(other), /SYNTHETIC/);
    assert.equal(memoryErrorMessage(new MemoryClientError("fight_active")), MID_FIGHT_LINE.en);
  } finally { globalThis.fetch = previous; }
});

test("item 9: the session-end card never shows a «pending» recap — it waits for the digest, or says it failed", () => {
  // open: the end button
  assert.equal(sessionEndShows(false, "", undefined), "end");
  // ended, not asked yet / running / done before the records refreshed: waiting
  assert.equal(sessionEndShows(true, "", undefined), "waiting");
  assert.equal(sessionEndShows(true, "  ", { state: "running" }), "waiting");
  assert.equal(sessionEndShows(true, null, { state: "done" }), "waiting");
  // failed, skipped, or none on record (a restart lost it): said plainly, with «Try again»
  assert.equal(sessionEndShows(true, "", { state: "failed" }), "failed");
  assert.equal(sessionEndShows(true, "", { state: "skipped" }), "failed");
  assert.equal(sessionEndShows(true, "", null), "failed");
  // the recap once the records carry it (a rewrite in progress keeps the old one shown)
  assert.equal(sessionEndShows(true, "Ivo left the quay.", { state: "done" }), "recap");
  assert.equal(sessionEndShows(true, "Ivo left the quay.", { state: "running" }), "recap");
  const card = src("src/components/registry/session-end.tsx");
  assert.match(card, /const shows = sessionEndShows\(closed, session\?\.recap, status\);/);
  assert.match(card, /\{shows === "waiting" && \(\s*<p role="status" className=\{g\.sessionWait\}>/);
  assert.match(card, /\{shows === "failed" && \(/);
  assert.match(card, /className=\{r\.btnMain\} disabled=\{busy \|\| shows === "waiting"\}/, "«Start the next session» waits for the digest");
  assert.match(card, /if \(result\.status === null \|\| result\.status\.state === "failed" \|\| result\.status\.state === "skipped"\) settled\.current = true;/);
});
