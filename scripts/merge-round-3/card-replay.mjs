// MERGE_ROUND_3 Part 5 item 1: the «this turn» card on the playtest's turns 30–39, scripted ($0). PLAYTEST_MODEL_1's campaign
// rebuilt on disposable PGlite the way PLAY_4_FIXES_2 did (scripts/play-4-fixes-2/live.mjs: the playtest's own texts from
// scripts/playtest-model-1/campaign.mjs on the bootstrap fixture), the scene laid from the playtest's transcript (its turns
// 14–29 with their own player lines, clock and scene kinds; 19–20, the march and the take-back, left out), then turns 30–39
// replayed with the scripted DM: the playtest's player lines, its narration, its clock and its scene kinds. The mooring
// fee's date is recorded when Pell names it (turn 31: «before nine», the day after tomorrow = day 4, 09:00). Two probes
// after turn 39 move the clock to the deadline's last day (day 3 08:30: 24.5 h left; day 3 09:30: 23.5 h) — the card's
// rule is «within a day». Per turn: the card's lines, which tier won, what waited (from the turn's stored source and the
// stored queue). Synthetic only; no model is called.
//   node scripts/merge-round-3/card-replay.mjs --transcript <dir of NN.json> [--out docs/runs/merge-round-3/card/replay-30-39.json]
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { turnCard, parseCardState } from "../../src/lib/gameplay/dm-loop/turn-card.ts";
import { worldDay } from "../../src/lib/gameplay/dm-loop/context.ts";
import { COMPANION, HERO_NAME, HERO_WHO, PREMISE, SETTING, WORLD_NAME } from "../playtest-model-1/campaign.mjs";

const arg = (name) => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : null; };
const transcript = arg("transcript"), out = arg("out") ?? "docs/runs/merge-round-3/card/replay-30-39.json";
if (!transcript) { console.error("usage: --transcript <dir> [--out <json>]"); process.exit(2); }
const pt = Object.fromEntries(readdirSync(transcript).filter((name) => /^\d+\.json$/.test(name)).map((name) => { const row = JSON.parse(readFileSync(path.join(transcript, name), "utf8")); return [row.n, row]; }));
const kindsOf = (row) => { let found = null; JSON.stringify(row, (key, value) => { if (key === "sceneKinds" && Array.isArray(value) && !found) found = value; return value; }); return found ?? ["conversation"]; };
const said = (n) => (pt[n]?.dm?.narration ?? "").replace(/\s+/g, " ").slice(0, 600);

const EXAMPLE = {
  world: { title: WORLD_NAME, premise: SETTING }, name: HERO_NAME, description: HERO_WHO,
  caps: ["lighter-pilot", "ropes, water and weather"], limits: ["does not lie well"], item: null,
  adventure: `${PREMISE}\n\nGoing with the hero: ${COMPANION}`,
  location: "The Staithe Office, main wharf of Hollin Staithe",
  situation: "Dusk at the Staithe Office on the main wharf of Hollin Staithe: the lamp still lit, a notice headed «Fees Due at Month's End». Osric Pell, second clerk, is squaring the ledger.",
  npc: "Osric Pell",
  narration: "The light goes brown over the Ommer. Down the wharf the Patient Ann rides low at her mooring, and Dunne Harrow sits on her gunwale. At the counter a thin man in ink-stained cuffs is squaring a ledger. «Mooring, cargo, or complaint?»",
};
const finish = (sceneKinds) => ({ name: "finish_turn", arguments: { sceneKinds, spotlight: [], playerMoment: false } });

const c = await loopCampaign({ example: EXAMPLE, language: "en", startMinutes: 19 * 60 + 29 });
const minutes = async () => Number((await c.f.one("select world_minutes from rpg_private.runtime_state where campaign_id=$1", [c.cid])).world_minutes);
const record = { at: new Date().toISOString(), laid: [], turns: [], probes: [] };
try {
  // the scene's records as the playtest had them by turn 14 (the fee without a date yet: Pell said «four days from tonight»)
  const setup = await c.turn("Mooring. The Patient Ann, Corr's boat. And your name, master clerk, before we go on?", [{ text: "«Pell. Osric Pell, second clerk of the Office.» He runs a finger down the mooring book. «Patient Ann. Berth eleven. Four shillings for the month. Nothing paid. Due at month's end, which is four days from tonight.»", toolCalls: [
    { name: "upsert_character", arguments: { localKey: "dunne", name: "Dunne Harrow", kind: "companion", party: true, present: true, description: "Sixty, an old lighterman who crewed for Wenna's father.", hp: 22, maxHp: 22 } },
    { name: "quest", arguments: { action: "create", localKey: "fee", kind: "debt", title: "The Patient Ann's mooring fee", description: "Four shillings for berth eleven, due at the Staithe Office at month's end (four days from tonight); unpaid, the chain goes on the morning after." } },
    { name: "quest", arguments: { action: "create", localKey: "tobin", kind: "quest", title: "Where is Tobin?", description: "Tobin Corr took a Gallow Pit Company contract three weeks ago and has not come back." } },
    { name: "advance_time", arguments: { minutes: 1200 - 1169, reason: "At the counter and down to the berth" } }, finish(["conversation"])] }]);
  if (setup.result.status !== "committed") throw new Error(`setup: ${setup.result.status} ${JSON.stringify(c.errors)}`);
  const dunne = (await c.f.one("select id from public.rpg_entities where campaign_id=$1 and name='Dunne Harrow'", [c.cid])).id;

  const play = async (n, extra = []) => {
    const row = pt[n];
    const target = row.records?.after?.minutes ?? null;
    const now = await minutes();
    const calls = [...extra, ...(target !== null && target > now ? [{ name: "advance_time", arguments: { minutes: target - now, reason: "The scene goes on (the playtest's clock)" } }] : []), finish(kindsOf(row))];
    const mode = row.kind === "companion" ? { mode: "companion", companionId: dunne } : {};
    const played = await c.turn(row.sent.replace(/^🎲\s*/u, ""), [{ text: `${said(n) || "The wharf goes on."} `, toolCalls: calls }, { text: "", toolCalls: [finish(kindsOf(row))] }], mode);
    if (played.result.status !== "committed") throw new Error(`turn ${n}: ${played.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
    return played;
  };
  const cardOf = async (played, label, clockBefore) => {
    const op = played.input.operationId;
    const source = (await c.row(op)).source;
    const card = turnCard(source, op);
    const sent = played.model.requests[0].system.at(-1).text;
    const at = sent.lastIndexOf("This turn:\n");
    return { turn: label, mode: played.input.mode, clock: worldDay(clockBefore), kinds: null,
      card: at < 0 ? null : sent.slice(at), sameAsBuilder: (at < 0 ? "" : sent.slice(at)) === card.text,
      won: card.shown[0] ? { tier: card.shown[0].rank, key: card.shown[0].key } : null,
      shown: card.shown.map((h) => ({ key: h.key, tier: h.rank, age: h.age })), waited: card.waiting.map((h) => ({ key: h.key, tier: h.rank, waited: h.waited })) };
  };
  for (const n of [14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 29]) {
    const played = await play(n);
    record.laid.push({ n, status: played.result.status, clock: worldDay(await minutes()), kinds: kindsOf(pt[n]) });
  }
  for (let n = 30; n <= 39; n++) {
    const before = await minutes();
    // turn 31: Pell names the hour — «Before nine, Mistress Corr» — and the fee's record gets its date (the day after tomorrow)
    const extra = n === 31 ? [{ name: "quest", arguments: { action: "update", questRef: "The Patient Ann's mooring fee", description: "Two shillings paid (the receipt); the rest due day 4, 09:00 — before nine, the day after tomorrow; unpaid, the chain goes on." } }] : [];
    const played = await play(n, extra);
    const row = await cardOf(played, n, before);
    row.kinds = kindsOf(pt[n]);
    row.sent = pt[n].sent.slice(0, 90);
    record.turns.push(row);
    console.log(`${n} ${row.clock} [${row.kinds.join("+")}] ${row.card ? `card: ${row.shown.map((h) => `${h.key}(t${h.tier})`).join(", ")}` : "no card"}${row.waited.length ? `; waited: ${row.waited.map((h) => h.key).join(", ")}` : ""}`);
  }
  // the probes: the clock moved to the fee's last day — 24.5 h left, then 23.5 h
  for (const [label, at, line] of [["probe: day 3 08:30", 2 * 1440 + 510, "We sleep on the Ann and wake late; I go up to the counter."], ["probe: day 3 09:30", 2 * 1440 + 570, "I wait on the steps for the Office to open."]]) {
    const before = await minutes();
    const played = await c.turn(line, [{ text: "The morning goes on. ", toolCalls: [{ name: "advance_time", arguments: { minutes: at - before, reason: "The night and the morning" } }, finish(["quiet"])] }, { text: "", toolCalls: [finish(["quiet"])] }]);
    if (played.result.status !== "committed") throw new Error(`${label}: ${played.result.status}`);
    // the card is built at the start of the next turn: read it on a turn played at the probe's clock
    const next = await c.turn("I look about.", [{ text: "The wharf is busy. ", toolCalls: [finish(["quiet"])] }, { text: "", toolCalls: [finish(["quiet"])] }]);
    const row = await cardOf(next, label, at);
    record.probes.push(row);
    console.log(`${label} ${row.clock} ${row.card ? `card: ${row.card.split("\n").slice(1).join(" | ")}` : "no card"}`);
  }
  record.queue = parseCardState({ fact: (await c.f.one("select contents->'fact' fact from rpg_private.dm_state where campaign_id=$1", [c.cid])).fact });
} finally { await c.f.db.close(); }
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(record, null, 2)}\n`);
console.log(`written: ${out}`);
