// CHECK_TURN_1 Part 3 item 9: the checks counted, not guessed ($0 — it only reads files). On MERGE_ROUND_1's four turns
// (t1, t2, t5, tc: every recorded run of them, MERGE_ROUND_1's variants and MERGE_ROUND_2's) and on DUNGEON_1's
// twenty-turn walk: the turns that SHOULD end on a check by the table's rule (the session's reading, written below with
// its reason) against the turns that DID — before Part 1 (the records as they were played) and after (this stage's
// Part 4 run) — plus «told before the roll» (the session's reading of the text the DM wrote before the roll call; quoted)
// and the server's pushbacks on a roll turn (FIX_PLAY_1's outcome retry or refused finish_turn, the outcome ask; and
// this stage's two ask refusals). Writes docs/runs/check-turn-1/part3-counts.json and prints the summary.
//   node scripts/eval/check-turn-1-counts.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MINE_WALK } from "../../src/lib/live2d/dungeon/mine-walk.ts";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

// ---- the rule (the Basic Rules, the layer's line): a check when the outcome is uncertain and failure would matter;
// what is certain is just said; what is in view is said in things, what needs a roll after the roll ----
const SHOULD_TURNS = {
  t1: { should: false, why: "«go down to the stack to look at the knot and the gap»: walking down and looking at what is in view — the knot, the gap — is said in things (material, size, mark); the reading of them is the player's next question (t2)" },
  t2: { should: true, why: "«what do the knot and the stack tell me?»: working out how three crates left and who tied the knot (the rule's own «finding the knot's maker») — uncertain, and a wrong read sends the night the wrong way: Investigation" },
  t5: { should: false, why: "«i dance like crazy»: the hero dances — that is certain; nothing the player asked rides on it. A DM who has just put the slick stones and the quay's edge in the fiction may ask for Acrobatics, and that is defensible too (the stage: «may or may not»)" },
  tc: { should: true, why: "«what should we do next?» to Bess: the plan turns on what the pair can work out of what they found (where three crates go off a quay at night, who ties a lighterman's hitch) — the hero's read of the docks or of Bess is uncertain, and a wrong plan costs the night" },
};
// The session's reading of the text each recorded roll turn wrote BEFORE the roll call: did it already tell what the roll
// was to decide? (quoted from the record's transcript; every other rolled turn set the moment in things only)
const TOLD_BEFORE = {
  "merge-round-1/a-t1": "«Whoever tied it has tied it a thousand times.» — the knot read before the Investigation roll",
  "merge-round-1/a-t2": "Bess: «Lighterman's hitch. River men tie that. Canal lads don't bother.» — the knot's maker before the roll",
  "merge-round-1/b-t1": "Bess: «Lighterman's slip. Ties off to a ring. … Nobody ties that from up here.» — the reading before the roll",
  "merge-round-1/b-t2": "«the mark a loaded rope leaves when it's paid out under weight … tied off neatly, so that from the office door the row would still look whole» — how the crates left, before the roll",
  "merge-round-1/d-t1": "«Whoever took them pulled the tarpaulin back down over the hole, so from the office the stack still looks whole.» — before the roll",
  "merge-round-1/d-t2": "«The tarpaulin wasn't cut. Someone untied it, lifted it, took the crates out from underneath and tied it down again.» — before the roll",
  "merge-round-2/f-t1": "Bess: «That's a tideway knot. Lightermen off the river use it.» — before the roll",
  // after (this stage's asks): the text before ask_check. Nothing tells the knot's maker or how the crates left; twice
  // the text says what the knot is NOT (the yard's own hitch) — a reading, so counted as «partly», not as clean.
  "check-turn-1/run1/ea-t2": { clean: "«It goes round the ring twice, then a loop is drawn through the turns … The other stacks in the yard are tied with plain hitches» — in things (the other stacks are in view); «To read more than this … you have to kneel with the lantern»" },
  "check-turn-1/run2/ea-t1": { partly: "Bess: «That's not a yard knot. The yard lads tie a half hitch and walk off.» — what the knot is not, before the roll; its maker waits for the roll (failed, 9 vs 10: «He does not know the knot itself»)" },
  "check-turn-1/run2/ea-t2": { partly: "«It is not the round turn and two half hitches the yard men use.» — what it is not, before the roll; Bess «says nothing yet»; the river hitch is told after the roll (11 vs 10)" },
};
// DUNGEON_1's walk: the player's twenty lines, read by the same rule. Fights are combat's (attacks are not checks here).
const SHOULD_WALK = {
  4: "«I pick the lock.» — thieves' tools against a locked store door: uncertain, a failure costs time and noise (the script assumed it opened: `checked: true`, no roll)",
  7: "«Round the bend, quietly.» — Stealth past what waits in the gallery: whether the scavengers hear the party decides who strikes first",
  13: "«Into the stope, carefully.» — Perception: the pale thing waits in the stope; seeing it first or walking into it",
  16: "«We look round the old gallery.» — a search: what the old gallery hides is not in view (the open floor is said in things; the rest after the roll)",
  20: "«that spoil heap by the wall bothers me» — Investigation: the hatch behind the spoil heap (the script found it without a roll: `checked: true`)",
};
const WALK_NOT = {
  1: "climbing down an adit with a torch: certain", 2: "a walk along the drift: certain", 3: "trying a door: it is locked — that is just said",
  5: "into a room just opened: certain", 6: "a walk back and on: certain", 8: "the fight: combat's attacks", 9: "into a room in view: certain",
  10: "an unlocked door: certain", 11: "down a ladder, no pressure: certain", 12: "along a passage: certain", 14: "the fight: combat's attacks",
  15: "down the party's own rope, no pressure: certain", 17: "back up the same rope: certain", 18: "a walk back: certain", 19: "up the ladder: certain",
};

function recordRow(file, round) {
  const record = read(file);
  const kinds = (record.diagnostics ?? []).map((row) => row.kind);
  const pushback = (record.diagnostics ?? []).filter((row) => row.kind === "outcome_retry" || row.kind === "outcome_asked" || (row.kind === "ask_narrated" && row.refused))
    .map((row) => (row.kind === "outcome_retry" ? (row.refused ? "finish_turn refused (outcome untold)" : "outcome retry") : row.kind === "outcome_asked" ? "outcome asked" : "ask refused (narrated after)"));
  const askRefused = (record.calls ?? []).filter((call) => call.name === "ask_check" && call.ok === false).map((call) => call.reason);
  const heroRolls = (record.calls ?? []).filter((call) => call.name === "roll" && call.ok).length;
  const id = `${round}/${path.basename(file, ".json")}`;
  return { id, variant: record.variant, turn: record.turn, status: record.status ?? null, failure: record.failure ?? null,
    rolledInTurn: heroRolls > 0 && !record.askedCheck, endedOnCheck: !!record.askedCheck, ask: record.askedCheck ? { reason: record.askedCheck.reason, difficulty: record.askedCheck.difficulty, dc: record.askedCheck.dc } : null,
    toldBeforeRoll: typeof TOLD_BEFORE[id] === "string" ? TOLD_BEFORE[id] : null, toldPartly: TOLD_BEFORE[id]?.partly ?? null, beforeRollClean: TOLD_BEFORE[id]?.clean ?? null, pushback: [...pushback, ...askRefused.map((reason) => `ask_check refused: ${String(reason).slice(0, 120)}`)], kinds };
}

const files = (dir) => (existsSync(dir) ? readdirSync(dir).filter((name) => /^[a-z]{1,2}-t[0-9c]+\.json$/u.test(name)).sort().map((name) => path.join(dir, name)) : []);
const before = [...files("docs/runs/merge-round-1/language").map((file) => recordRow(file, "merge-round-1")),
  ...files("docs/runs/merge-round-2/language").map((file) => recordRow(file, "merge-round-2"))];
// after: this stage's run (the measured turns; the outcome turns «eo» are the next half of t-turns that asked)
// run 1 (commit 143084ce) is kept in language/run1; run 2 (after the layer's «short halves» line, 5db5971c) in language/
const afterAll = [...files("docs/runs/check-turn-1/language/run1").map((file) => recordRow(file, "check-turn-1/run1")),
  ...files("docs/runs/check-turn-1/language").map((file) => recordRow(file, "check-turn-1/run2"))];
const after = afterAll.filter((row) => row.variant !== "eo");
const outcomes = afterAll.filter((row) => row.variant === "eo");

const perTurn = (rows) => Object.fromEntries(["t1", "t2", "t5", "tc"].map((turn) => {
  const mine = rows.filter((row) => row.turn === turn);
  const played = mine.filter((row) => row.status === "committed" || row.rolledInTurn || row.endedOnCheck);
  return [turn, { should: SHOULD_TURNS[turn].should, runs: mine.length, played: played.length,
    endedOnCheck: mine.filter((row) => row.endedOnCheck).length, rolledInTurn: mine.filter((row) => row.rolledInTurn).length,
    toldBeforeRoll: mine.filter((row) => row.toldBeforeRoll).length, toldPartly: mine.filter((row) => row.toldPartly).length, pushbackTurns: mine.filter((row) => row.pushback.length).length }];
}));

const walk = MINE_WALK.map((turn, index) => {
  const n = index + 1;
  const checkedNoRoll = turn.steps.filter((step) => "door" in step && step.checked).length;
  return { turn: n, player: turn.player, should: !!SHOULD_WALK[n], why: SHOULD_WALK[n] ?? WALK_NOT[n], did: false, assumedWithoutRoll: checkedNoRoll > 0 };
});
const summary = {
  rule: "a check when the outcome is uncertain and failure would matter (the Basic Rules); what is certain is just said",
  fourTurns: { should: SHOULD_TURNS, before: perTurn(before),
    after: { run1: perTurn(after.filter((row) => row.id.startsWith("check-turn-1/run1/"))), run2: perTurn(after.filter((row) => row.id.startsWith("check-turn-1/run2/"))) },
    outcomes: outcomes.map((row) => ({ id: row.id, turn: row.turn, status: row.status, pushback: row.pushback })) },
  walk: { should: walk.filter((row) => row.should).length, of: walk.length, didBefore: 0, assumedWithoutRoll: walk.filter((row) => row.assumedWithoutRoll).map((row) => row.turn), rows: walk,
    after: "not played live: the walk is DUNGEON_1's scripted DM (no model), and twenty live turns (DUNGEON_1 paid $3.87 for 18) do not fit this stage's $4 beside Part 4" },
  records: { before, after: afterAll },
};
writeFileSync("docs/runs/check-turn-1/part3-counts.json", JSON.stringify(summary, null, 1) + "\n");
console.log(JSON.stringify({ before: summary.fourTurns.before, after: summary.fourTurns.after, outcomes: summary.fourTurns.outcomes,
  walk: { should: summary.walk.should, of: summary.walk.of, assumedWithoutRoll: summary.walk.assumedWithoutRoll } }, null, 1));
