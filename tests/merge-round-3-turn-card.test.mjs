// MERGE_ROUND_3 Part 4: the «this turn» card — the ranking (a deadline beats the fight beats owed loot beats a thread), the
// cap of three within 120 tokens, the ageing, a turn with nothing to say (no card), and no module's hint reaching the
// context twice. Synthetic only: pure hints, pure sources, and the fight fixture's campaign on disposable PGlite with a
// scripted DM (no model is called).
import test from "node:test";
import assert from "node:assert/strict";
import { buildCard, cardHints, dateIn, deadlineHint, deadlineMinute, nextCardState, parseCardState, rankHints, turnCard, CARD_MAX_TOKENS, TURN_CARD_KEY } from "../src/lib/gameplay/dm-loop/turn-card.ts";
import { buildDmLoopContext } from "../src/lib/gameplay/dm-loop/context.ts";
import { portentHint } from "../src/lib/gameplay/dm-loop/fronts.ts";
import { quotableHint, quotableLine } from "../src/lib/gameplay/dm-loop/quotable.ts";
import { lootHints, lootPart } from "../src/lib/loot/context-part.ts";
import { fightParty } from "./fight-feel-1-fixture.mjs";

const hint = (key, tier, line, born) => ({ key, tier, line, ...(born !== undefined ? { born } : {}) });
const DEADLINE = hint("deadline:q1", 1, "Deadline: «The mooring fee» — due day 4 09:00, 18 h from now (day 3 15:00); do not let it pass unsaid.");
const FIGHT = hint("fight", 2, "Targets now (the server's default): Ghast → the wounded one — Tam (10 ft).");
const OWED = hint("loot-owed:boss", 3, "Loot owed: the boss slot at The Deep Adit holds nothing yet — when the party gets there, loot seed one thing.");
const THREAD = hint("thread:q2", 4, "A thread gone quiet: «The red-spined ledger», 3 sessions untouched — it deserves a scene (a hint, not a quota).");

test("the ranking: a deadline beats the fight's line beats owed loot beats a quiet thread; within a tier the older first", () => {
  const card = buildCard([THREAD, OWED, FIGHT, DEADLINE], null, 10);
  assert.deepEqual(card.shown.map((row) => row.key), ["deadline:q1", "fight", "loot-owed:boss"]);
  assert.deepEqual(card.waiting.map((row) => row.key), ["thread:q2"], "the thread did not fit: it waits");
  assert.match(card.text, /^This turn:\n1\. Deadline: «The mooring fee»/u);
  assert.match(card.text, /\n2\. Targets now/u);
  assert.match(card.text, /\n3\. Loot owed/u);
  assert.doesNotMatch(card.text, /thread gone quiet/u);
  // within tier 4 the older first (a portent's own first turn counts), then the spec's source order
  const ranked = rankHints([hint("variety", 4, "Variety: 4 combat scenes in a row."), hint("portent:tithe:0", 4, "A portent landed (tithe).", 3), hint("plan:plan_raid", 4, "A plan came due.")], null, 7);
  assert.deepEqual(ranked.map((row) => row.key), ["portent:tithe:0", "plan:plan_raid", "variety"]);
  assert.equal(ranked[0].age, 4);
  // the Russian header
  assert.match(buildCard([DEADLINE], null, 1, true).text, /^Этот ход:\n1\. /u);
});

test("the cap: at most three lines a turn, the card within 120 tokens; a long line gives way to the short ones", () => {
  const long = (key, tier) => hint(key, tier, `${key}: ${"a long line about what the DM should not miss this turn ".repeat(8)}`);
  const card = buildCard([long("deadline:a", 1), hint("fight", 2, "Targets now: Ghast → Tam."), long("loot-owed:b", 3), long("level-up:4", 3), long("thread:c", 4), long("plan:d", 4)], null, 5);
  assert.equal(card.shown.length, 3);
  assert.equal(card.waiting.length, 3);
  assert.equal(card.text.split("\n").length, 4, "the header and three lines");
  assert.ok(card.tokens <= CARD_MAX_TOKENS, `${card.tokens} tokens`);
  assert.match(card.text, /\n2\. Targets now: Ghast → Tam\.$/mu, "the short line whole");
  assert.match(card.text, /\n1\. deadline:a: .*…$/mu, "the long ones clipped");
  // one hint, one line: the same key twice is one line
  assert.equal(buildCard([DEADLINE, DEADLINE], null, 1).shown.length, 1);
});

test("the ageing: what did not fit waits and ages; three turns waiting raise it one tier (once), and the older goes first", () => {
  const quiet = hint("thread:q2", 4, "A thread gone quiet.");
  let state = null;
  const shownAt = [];
  for (let turn = 1; turn <= 5; turn++) {
    // three fresh tier-3 lines every turn (new keys: each is born this turn)
    const fresh = [1, 2, 3].map((n) => hint(`loot-owed:t${turn}-${n}`, 3, `Owed ${turn}.${n}`));
    const card = buildCard([...fresh, quiet], state, turn);
    const row = [...card.shown, ...card.waiting].find((r) => r.key === "thread:q2");
    shownAt.push({ turn, shown: card.shown.some((r) => r.key === "thread:q2"), waited: row.waited, rank: row.rank, age: row.age });
    state = nextCardState(card);
    // the stored queue keeps only the hints of this turn, with their ages
    assert.deepEqual(Object.keys(state.queue).sort(), [...fresh.map((r) => r.key), "thread:q2"].sort());
  }
  assert.deepEqual(shownAt.map((r) => [r.turn, r.shown, r.waited, r.rank]), [[1, false, 0, 4], [2, false, 1, 4], [3, false, 2, 4], [4, true, 3, 3], [5, false, 0, 4]],
    "waits turns 1–3; on turn 4 (three turns waiting) it rises to tier 3 and, older than the fresh lines, takes the first line; shown, its wait starts over");
  // one raise only: a tier-4 hint that waited six turns is tier 3, never tier 2
  assert.equal(rankHints([quiet], { turn: 9, queue: { "thread:q2": { since: 1, waited: 6 } } }, 10)[0].rank, 3);
  // the stored fact round-trips
  assert.deepEqual(parseCardState({ fact: { [TURN_CARD_KEY]: JSON.stringify(state) } }), state);
  assert.equal(parseCardState({ fact: { [TURN_CARD_KEY]: "not json" } }), null);
});

test("a turn with nothing to say has no card", () => {
  const card = buildCard([], null, 3);
  assert.equal(card.text, "");
  assert.equal(card.tokens, 0);
  assert.deepEqual(nextCardState(card).queue, {});
  assert.equal(buildCard([hint("variety", 4, "   ")], null, 3).text, "", "a blank line is no line");
});

test("a deadline: a date in an open journal entry or an owner's pin, within a day of the clock — before it and a day after", () => {
  assert.deepEqual(dateIn("Four shillings, due day 4, 09:00, or the chain goes on."), { day: 4, hour: 9, minute: 0 });
  assert.deepEqual(dateIn("Pay the Office by day 5."), { day: 5, hour: null, minute: null });
  assert.equal(dateIn("On day 1 Pell said the fee was due four days from tonight."), null, "a day named without a deadline word before it");
  assert.deepEqual(dateIn("Срок: до дня 4, 09:00."), { day: 4, hour: 9, minute: 0 });
  assert.equal(deadlineMinute(4, 9, 0), 3 * 1440 + 540);
  assert.equal(deadlineMinute(4, 2, 0), 4 * 1440 + 120, "an hour before first light is the night after the day");
  assert.equal(deadlineMinute(4, null, null), 4 * 1440 + 300, "a day without an hour ends at the next first light");
  const source = (minutes, quests, pins = []) => ({ runtime: { worldMinutes: minutes, restRecords: [] },
    snapshot: { campaign: { language: "en", pinned_facts: pins }, quests } });
  const fee = { id: "q1", status: "open", title: "The Patient Ann's mooring fee", description: "Four shillings, due day 4, 09:00; unpaid, the chain goes on.", detail: {} };
  assert.equal(deadlineHint(source(2 * 1440 + 8 * 60, [fee])), null, "two days out (day 3 08:00): not yet");
  const near = deadlineHint(source(2 * 1440 + 15 * 60, [fee]));
  assert.equal(near.tier, 1);
  assert.equal(near.line, "Deadline: «The Patient Ann's mooring fee» — due day 4 09:00, 18 h from now (day 3 15:00); do not let it pass unsaid.");
  assert.match(deadlineHint(source(3 * 1440 + 10 * 60, [fee])).line, /^Deadline passed: «The Patient Ann's mooring fee» — due day 4 09:00, 1 h ago; what it promised lands now\./u);
  assert.equal(deadlineHint(source(4 * 1440 + 10 * 60, [fee])), null, "a day after: gone from the card");
  assert.equal(deadlineHint(source(2 * 1440 + 15 * 60, [{ ...fee, status: "complete" }])), null, "a closed entry has no deadline");
  const pinned = deadlineHint(source(2 * 1440 + 15 * 60, [], [{ id: "p1", text: "The ferry leaves before day 4, 06:00 — no later.", source: null, at: "" }]));
  assert.equal(pinned.key, "deadline:pin:p1");
  assert.match(pinned.line, /due day 4 06:00, 15 h from now/u);
});

test("each module's hint is its own line: the loot ledger's owed and held lines, a portent and the quotable check leave their blocks", () => {
  const ledger = { version: 1, pace: "standard", revision: 1, scopes: [{ key: "level:mine1", kind: "level", label: "The Adit", level: 1, seededAt: "", model: null, costUsd: 0, placeId: "mine1", placed: 1, closed: null, flag: null,
    owedSlots: [{ key: "boss-1", slot: "boss", node: "n3", label: "the Foreman's office" }] }],
    things: [{ key: "lamp", name: "Miner's Lamp", rarity: "common", slot: "loose", line: "a dented lamp", fragments: [], told: 0, status: "seeded", where: { levelId: "mine1", placeId: null, node: "n1", foe: null, label: "the adit" }, scene: [], change: null, coins: null, opens: null, woken: false, value: null },
      { key: "bone-flute", name: "Bone Flute", rarity: "uncommon", slot: "hidden", line: "a flute", fragments: ["one", "two"], told: 1, status: "taken", where: { levelId: "mine1", placeId: null, node: null, foe: null, label: "a niche" }, scene: [], change: null, coins: null, opens: null, woken: false, value: null }] };
  const source = { loot: { ledger }, snapshot: { publicState: { current_location_id: "mine1" }, locations: [{ id: "mine1", name: "The Adit", detail: null }], entities: [{ id: "hero", name: "Rowan", kind: "player", stats: {}, character_sheet: { level: 1 } }], quests: [],
    settings: { values: { language: "en", rulesSystem: { label: "Shadowrun" } } } }, runtime: { turns: [] }, privateState: { fact: {} } };
  const hints = lootHints(source);
  assert.deepEqual(hints.map((row) => [row.key, row.tier]), [["loot-owed:boss-1", 3], ["loot-held:bone-flute", 4]]);
  assert.match(hints[0].line, /^Loot owed: the boss slot at the Foreman's office holds nothing yet — when the party gets there, loot seed one thing/u);
  assert.match(hints[1].line, /^Held: \[bone-flute\] Bone Flute — 1 more piece\(s\) of its story: loot lore/u);
  const block = lootPart(source).text;
  assert.match(block, /\[lamp\] loose/u, "the block keeps what lies here");
  assert.match(block, /^Budget: /mu, "and the budget");
  assert.doesNotMatch(block, /OWED|holds nothing yet|HELD|Held:|more piece/u, "the owed and held lines are the card's");
  // a portent: tier 4 in its first turns (its age from the turn it landed), tier 1 on its last turn and after
  const front = { key: "tithe_war", threat: "The reeve's tithe", doom: "The ford is closed", people: [], segments: 6, filled: 2, portents: ["Riders at the ford", "A chain across the road"], landed: 1,
    pending: [{ index: 0, sinceTurn: 5, late: false }], shown: 0, late: 0, stance: null, lastSession: null, done: false };
  assert.deepEqual(portentHint([front], 6, false), { key: "portent:tithe_war:0", tier: 4, born: 5,
    line: "A portent landed (tithe_war): «Riders at the ford» — a visible sign in the world, never a retelling; turn 2 of 3; then note_world kind content, key portent, value tithe_war." });
  assert.equal(portentHint([front], 7, false).tier, 1, "its last turn: unsaid, the promise breaks");
  assert.match(portentHint([front], 9, false).line, /now \(its three turns have passed\)/u);
  assert.equal(portentHint([{ ...front, pending: [] }], 9, false), null);
  // the quotable check: one short line, only for the last committed turn
  const stored = { operationId: "op-1", flags: [{ line: "You stole our sky", why: "a slogan instead of the grievance", tell: "slogan" }] };
  assert.equal(quotableHint(stored, "op-1", "en").line, "Quotable check of the last turn: «You stole our sky» — a slogan instead of the grievance. That sounds like a quote for the reader, not what a living person says to someone's face in that second; this turn let people speak to get something, in their own words.");
  assert.equal(quotableHint(stored, "op-2", "en"), null);
  assert.match(quotableLine(stored, "op-1", "en"), /Nothing else is wrong\.$/u, "the whole line is kept for the record");
});

test("on the fight fixture: the card closes the context, last before the player's input; no module's hint reaches the context twice; the queue is stored after the turn", async () => {
  const c = await fightParty();
  try {
    const before = (await c.row((await c.f.one("select id from rpg_private.turns where campaign_id=$1 and status='committed' order by sequence desc limit 1", [c.cid])).id)).source;
    const now = before.runtime.worldMinutes;
    // a deadline six hours ahead in a debt's words
    const at = now + 360, day = at % 1440 >= 300 ? Math.floor(at / 1440) + 1 : Math.floor(at / 1440);
    const hh = String(Math.floor((at % 1440) / 60)).padStart(2, "0"), mm = String(at % 60).padStart(2, "0");
    const opened = await c.turn("A ghast in the dark.", [{ text: "It comes out of the dark.", toolCalls: [
      { name: "quest", arguments: { action: "create", localKey: "fee", kind: "debt", title: "The mooring fee", description: `Four shillings, due day ${day}, ${hh}:${mm}; unpaid, the chain goes on.` } },
      { name: "quest", arguments: { action: "create", localKey: "ledger", kind: "thread", title: "The red-spined ledger", description: "Who keeps it, and why it was hidden." } },
      { name: "upsert_character", arguments: { localKey: "ghast", name: "Ghast", kind: "npc", present: true, hp: 36, maxHp: 36, description: "A ghast (synthetic)." } },
      { name: "combat", arguments: { action: "start", summary: "The ghast", participantRefs: ["ghast"], hp: [{ actorRef: "ghast", current: 36, max: 36, ac: 13, cr: "2" }] } },
      { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(opened.result.status, "committed", JSON.stringify(c.errors));
    const thread = (await c.f.one("select id from public.rpg_quests where campaign_id=$1 and title='The red-spined ledger'", [c.cid])).id;
    // a landed portent (its first turn two turns back: its last turn now), a plan come due, a thread three sessions quiet
    const facts = {
      cl_front_tithe_war: JSON.stringify({ threat: "The reeve's tithe", doom: "The ford is closed", people: [], segments: 6, filled: 2, portents: ["Riders at the ford", "A chain across the road"], landed: 1,
        pending: [{ index: 0, sinceTurn: 1, late: false }], shown: 0, late: 0, stance: null, lastSession: null, done: false }),
      plan_raid: JSON.stringify({ actorId: null, goal: "The reeve's men raid the ford", dueWorldMinutes: 0, setAtWorldMinutes: 0, consequence: "The ford is closed", warning: "", status: "open" }),
      ledger: JSON.stringify({ session: 4, sessionId: before.snapshot.publicState.current_session_id, companions: {}, threads: { [thread]: 3 }, seenThisSession: [] }),
    };
    for (const [key, value] of Object.entries(facts))
      await c.f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact}',coalesce(contents->'fact','{}'::jsonb)||jsonb_build_object($2::text,$3::text),true) where campaign_id=$1 returning 1", [c.cid, key, value]);

    const played = await c.turn("I hold the lantern high and swing at it.", [{ text: "The ghast reels back.", toolCalls: [{ name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } }] }]);
    assert.equal(played.result.status, "committed", JSON.stringify(c.errors));
    const op = played.input.operationId;
    const source = (await c.row(op)).source;
    const card = turnCard(source, op);
    const hints = cardHints(source, op);
    assert.deepEqual(hints.map((row) => row.key.split(":")[0]).sort(), ["deadline", "fight", "plan", "portent", "thread"].sort(), "every source this campaign has");
    assert.deepEqual(card.shown.map((row) => row.key.split(":")[0]), ["portent", "deadline", "fight"], "tier 1 (the portent on its last turn — older: it landed two turns back — then the deadline), tier 2 (the fight)");
    assert.deepEqual(card.waiting.map((row) => row.key.split(":")[0]).sort(), ["plan", "thread"]);
    assert.ok(card.tokens <= 120, `${card.tokens} tokens`);

    const system = played.model.requests[0].system;
    const all = system.map((block) => block.text).join("\n\n");
    assert.ok(system.at(-1).text.endsWith(card.text), "the card ends the last system block («now»), right before the player's input");
    assert.equal(JSON.stringify(played.model.requests[0].messages).includes("This turn:"), false, "the player's message carries no card");
    const count = (text, needle) => text.split(needle).length - 1;
    assert.equal(count(all, "This turn:"), 1, "one card");
    for (const line of card.text.split("\n").slice(1)) assert.equal(count(all, line.replace(/^\d\. /u, "").replace(/…$/u, "")), 1, `once: ${line}`);
    // the hints the modules used to carry in their own blocks: only on the card, or (waiting) nowhere
    // MERGE_ROUND_4 item 7: an ordinary fight turn carries no killing-blow ask at all — the card has it only on the turn
    // whose killing blow is asked (tests/merge-round-4-fight-turns.test.mjs)
    assert.equal(count(all, "The killing blow is the player's"), 0, "the ask: not on an ordinary fight turn");
    assert.equal(count(all, "Targets now"), card.text.includes("Targets now") ? 1 : 0);
    assert.equal(count(all, "A portent landed"), 1);
    assert.equal(count(all, "A portent landed between sessions"), 0, "the old «now» line is gone");
    assert.equal(count(all, "Variety counter"), 0, "the variety counter's block is gone");
    assert.equal(count(all, "A plan came due"), 0, "waiting: not in the context");
    assert.equal(count(all, "A thread gone quiet"), 0, "waiting: not in the context");
    assert.doesNotMatch(all, /open threads, debts, promises and quests, sessions since last touched: [^\n]*red-spined ledger/u, "the ledger's block leaves out the thread it hands to the card");
    // the fight block keeps its facts (the foe's line and its own targeting rule)
    assert.match(all, /The fight \(DM-only[^\n]*\n- Ghast \[/u);
    // the context the builder makes from the same source has the same card (the request is what the builder made)
    assert.equal(buildDmLoopContext(source, played.input).parts.card, card.text);

    // after the turn: the queue is stored — what was shown waited 0, what waited 1
    const stored = parseCardState({ fact: (await c.f.one("select contents->'fact' fact from rpg_private.dm_state where campaign_id=$1", [c.cid])).fact });
    assert.equal(stored.turn, card.turn);
    for (const row of card.shown) assert.deepEqual(stored.queue[row.key], { since: row.since, waited: 0 });
    for (const row of card.waiting) assert.deepEqual(stored.queue[row.key], { since: row.since, waited: 1 });
    // the DM cannot write the server's key
    const refused = await c.turn("A note.", [{ text: "Noted.", toolCalls: [{ name: "note_world", arguments: { kind: "fact", operation: "set", key: "turn_card", value: "{}" } },
      { name: "finish_turn", arguments: { sceneKinds: ["combat"], spotlight: [], playerMoment: false } }] }]);
    const receipt = (await c.row(refused.input.operationId)).checkpoint.dmLoop.receipts.find((row) => row.call.name === "note_world");
    assert.equal(receipt.result.ok, false);
    assert.match(receipt.result.reason, /kept by the server/u);
  } finally { await c.f.close?.(); }
});
