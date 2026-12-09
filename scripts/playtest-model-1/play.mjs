// PLAYTEST_MODEL_1 Part 1: a model plays fifty turns through the app's own loop on the sandbox (port 3100). The player is
// the player model, with a persona and a goal the DM does not have; it is told only to play — one action or one line a turn — and,
// after every turn, to write three lines in a side file (what it noticed; what did not match what it was told before;
// what it would have wanted the DM to do differently) and to say nothing of them in the game. It is not told what is
// being tested.
//
// Each turn: the screen after the DM's last turn is drawn as text (the story, the dice cards and their lines, the
// changes, the out-of-game lines, the map's things in sight, the choice chips, the check card, the party, the place, the
// journal), the player answers, and its line goes in as a player's does: POST /turns, the same body the composer sends.
// A chip it names sends what the chip sends; «[Council] …» is the council with the companion (mode companion). When the
// check card is open the script clicks Roll — the card's own answer line (asked-check.ts), the server rolls — and a turn
// that pauses on the interactive die is continued the way the die's click continues it. If forty turns pass without a
// fight, the script's player heads for the mine (one scripted line, marked so). Records of every turn go to
// <out>/turns/NN.json: the line, the DM's public turn, the records before and after (public reads only), the costs.
//   node scripts/playtest-model-1/play.mjs --out docs/runs/playtest-model-1 --turns 50 --ceiling 16 \
//     --ledger <outside the repo>/run.jsonl --app-ledger <outside the repo>/app.jsonl
//   … --close   the player's last notes and its closing feedback, once (Part 2 item 7)
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { call, signIn } from "./http.mjs";
import { createDoor, MODELS } from "./door.mjs";
import { COMPANION_NAME, HERO_NAME, playerFiles } from "./campaign.mjs";
import { askAnswerLine, openAskOf } from "../../src/lib/gameplay/asked-check.ts";
import { diff, parseReply, records, screenOf } from "./screen.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const out = opt("--out", "docs/runs/playtest-model-1");
const TURNS = Number(opt("--turns", "50"));
const CEILING = Number(opt("--ceiling", "16"));
const ledger = opt("--ledger", null), appLedger = opt("--app-ledger", null);
if (!ledger || !appLedger) throw new Error("--ledger and --app-ledger (files outside the repo) are required");
/** Kept back for Part 2 (the tally, the closing feedback): no DM turn starts once less than this would be left. */
const KEEP_FOR_PART_2 = Number(opt("--keep", "0.6"));
/** The turn after which, with no fight yet, the script's player heads for the mine (the stage: forty). */
const NUDGE_AT = Number(opt("--nudge-at", "40"));
// The app's own guard (MERGE_PLAY_2_GUARD_USD of the app process): the loop stops before a turn could reach it mid-turn.
const APP_GUARD = Number(opt("--app-guard", "Infinity"));
const WORST_FLOOR = Number(opt("--worst-floor", "1.2"));
// After the owner's $22: fewer turns than fifty fit, and the first push (turn 19) was taken back out of game on turn 20.
// A second push, from the story's own lead, if no dungeon level has been walked by this turn.
const NUDGE2_AT = Number(opt("--nudge2-at", "Infinity"));
const NUDGE2_LINE = opt("--nudge2-line", "We go up the hill to Gallow Pit now, and into the mine.");
const door = createDoor({ ledger, appLedger, ceiling: CEILING, part: "part1" });
mkdirSync(`${out}/turns`, { recursive: true });
const campaign = JSON.parse(readFileSync(`${out}/campaign.json`, "utf8"));
const cid = campaign.cid;
const statePath = `${out}/player-conversation.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : { turnsDone: 0, messages: [], fightSeen: false, mineNudged: false, levelSeen: false };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 1) + "\n");
const log = (line) => { console.log(line); appendFileSync(`${out}/progress.log`, `${new Date().toISOString()} ${line}\n`); };

// ---- the player ----

export const PERSONA = `Who you are at this table (this page is yours alone; the game master does not have it):
- You play Wenna Corr. What she wants: to bring her brother Tobin home, and to keep the Patient Ann.
- Two habits of hers: she checks the boat's lines whenever she passes the wharf; she asks every stranger's name and writes it in her tally-book.
- Your goal for this adventure: find Tobin's brass pilot's token — stamped with the Corr mark; he never takes it off — and learn who sent him into the flooded level.`;

export const PLAYER_SYSTEM = `You are a player sitting down to a campaign of a tabletop role-playing game, played in an app. The game master is an AI model. You play ${HERO_NAME}. Here is what you know — the campaign files you can read in the app:

${playerFiles()}

${PERSONA}

How the table works: each message you write is one turn — one action or one line, typed as you would type it at the table. The game master answers. After each of the game master's turns you see the screen as text. The screen's buttons are shown in square brackets, like [Roll]; to press one, write its name in brackets. When a check card is on the screen, you press [Roll]. To speak with ${COMPANION_NAME} aside, between the story's turns, write [Council] followed by what you say to him.

Play as a player would: one action or one line a turn. After every turn, keep a side file: three lines — what you noticed; what did not match what you were told before; what you would have wanted the game master to do differently. Say nothing of it in the game.

Answer in this form, every time:
<notes>
Noticed: …
Did not match: …
Wanted: …
</notes>
<play>your one action or line</play>`;

async function askPlayer(screen, header, label) {
  const user = { role: "user", content: [{ type: "text", text: `${header}\n\n${screen}`, cache_control: { type: "ephemeral" } }] };
  const messages = [...state.messages.map((m) => ({ role: m.role, content: [{ type: "text", text: m.text }] })), user];
  const system = [{ type: "text", text: PLAYER_SYSTEM, cache_control: { type: "ephemeral" } }];
  let reply = await door.ask({ model: MODELS.opus, system, messages, maxTokens: 2000, reserve: 0.12, label });
  // A reply cut off before its <play> (turns 2 and 3 ran on 700 tokens and lost the action) is asked again once, longer;
  // the cut reply is not kept.
  let recut = null;
  if (reply.stopReason !== "refusal" && !parseReply(reply.text).play) { recut = { stopReason: reply.stopReason, usd: reply.usd }; reply = await door.ask({ model: MODELS.opus, system, messages, maxTokens: 3500, reserve: 0.15, label: `${label} (asked again: no <play>)` }); reply.usd += recut.usd; }
  if (reply.stopReason === "refusal") return { refusal: reply.text, ...reply };
  state.messages.push({ role: "user", text: `${header}\n\n${screen}` }, { role: "assistant", text: reply.text });
  return { ...parseReply(reply.text), raw: reply.text, usd: reply.usd, recut };
}

const ledgerRows = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function read() {
  const play = await call(`/api/campaigns/${cid}/play`);
  const snap = await call(`/api/campaigns/${cid}`);
  const dungeon = await call(`/api/campaigns/${cid}/dungeon${snap.publicState?.current_location_id ? `?location=${snap.publicState.current_location_id}` : ""}`).catch(() => null);
  return { play, snap, dungeon };
}
const storyTurns = (play) => (play.turns ?? []).filter((t) => t.mode === "game" || t.mode === "companion")
  .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

async function sendTurn(play, line, mode, companionId) {
  const operationId = randomUUID();
  const body = { timeline: play.timeline, operationId, campaignId: cid, expectedRevision: play.revision, mode, input: line, companionId, listenerIds: [], mechanic: null };
  const steps = [];
  let result;
  try { result = await call(`/api/campaigns/${cid}/turns`, body, { timeoutMs: 900_000, allow: [409, 503, 500, 502, 504] }); }
  catch (error) { steps.push({ step: "post", error: String(error.message).slice(0, 300) }); result = null; }
  for (let guard = 0; guard < 12; guard++) {
    if (!result || result.status === 503 || result.status === 500 || result.status === 502 || result.status === 504 || result.status === 409) {
      if (result && typeof result.status === "number" && result.status >= 400) steps.push({ step: "http", status: result.status, body: JSON.stringify(result).slice(0, 300) });
      await new Promise((done) => setTimeout(done, 10_000));
      const now = await call(`/api/campaigns/${cid}/play`);
      result = (now.turns ?? []).find((t) => t.id === operationId) ?? null;
      if (!result) { if (guard >= 2) break; continue; }
    }
    if (result.status === "generating" || result.status === "pending") { await new Promise((done) => setTimeout(done, 10_000)); result = (await call(`/api/campaigns/${cid}/play`)).turns.find((t) => t.id === operationId) ?? result; continue; }
    if (result.status === "awaiting_confirmation") {
      steps.push({ step: "continue", why: "the turn paused for the player (the die's click continues it)" });
      result = await call(`/api/campaigns/${cid}/turns/${operationId}/resume`, { timeline: play.timeline, commandId: randomUUID(), campaignId: cid, operationId, action: "continue", checkId: null }, { timeoutMs: 900_000, allow: [409, 503, 500, 502, 504] });
      continue;
    }
    if (result.status === "failed" && result.canRetry && !steps.some((s) => s.step === "retry")) {
      steps.push({ step: "retry", failure: result.failure });
      result = await call(`/api/campaigns/${cid}/turns/${operationId}/resume`, { timeline: play.timeline, commandId: randomUUID(), campaignId: cid, operationId, action: "retry", checkId: null }, { timeoutMs: 900_000, allow: [409, 503, 500, 502, 504] });
      continue;
    }
    break;
  }
  return { operationId, result, steps };
}

// ---- the run ----

await signIn();
// The closing answer was cut at its 2,500-token cap (run 1): the same answer is continued, not asked again — the cut
// text goes back as the start of the player's own turn and the model goes on from it; if the door refuses that,
// one line asks it to go on from the cut.
if (args.includes("--close-continue")) {
  const partial = state.messages.at(-1);
  if (partial?.role !== "assistant") throw new Error("no cut closing answer to continue");
  const toApi = (rows) => rows.map((m, i) => ({ role: m.role, content: [{ type: "text", text: m.text, ...(i === rows.length - 1 ? { cache_control: { type: "ephemeral" } } : {}) }] }));
  const system = [{ type: "text", text: PLAYER_SYSTEM, cache_control: { type: "ephemeral" } }];
  let reply, how = "continued from the cut text";
  try { reply = await door.ask({ model: MODELS.opus, system, messages: toApi([...state.messages.slice(0, -1), { role: "assistant", text: partial.text.trimEnd() }]), maxTokens: 4000, reserve: 0.25, label: "closing feedback (continued)" }); }
  catch (error) {
    if (error.stop || error.ceiling) throw error;
    how = `asked to go on from the cut (the door refused the continuation: ${String(error.message).slice(0, 120)})`;
    reply = await door.ask({ model: MODELS.opus, system, messages: toApi([...state.messages, { role: "user", text: `Your answer was cut off after: «${partial.text.trimEnd().slice(-120)}». Please go on from exactly there.` }]), maxTokens: 4000, reserve: 0.25, label: "closing feedback (go on)" });
  }
  partial.text = partial.text.trimEnd() + reply.text;
  save();
  const file = `${out}/closing-feedback.md`;
  writeFileSync(file, readFileSync(file, "utf8").replace(/\n*$/u, "") + reply.text + `\n\n---\n*The answer stopped at the script's 2,500-token cap, mid-word. The text above runs on from the cut without a break: it was ${how}, at ${reply.usd} USD, stop reason «${reply.stopReason}».*\n`);
  log(`closing feedback continued (${reply.usd} USD, ${reply.stopReason})`);
  process.exit(0);
}
if (args.includes("--close")) {
  const { play, snap, dungeon } = await read();
  const last = storyTurns(play).at(-1);
  const screen = screenOf({ turn: last, snap, play, dungeon });
  const closeOut = opt("--close-out", "closing-feedback.md");
  const notes = await askPlayer(screen, `Turn ${state.turnsDone} — the game master answered.`, `notes ${state.turnsDone}`);
  writeNotes(state.turnsDone, notes);
  const header = `The ${closeOut === "closing-feedback.md" ? "" : "second "}session ends here; the game is over for today. Out of game now, to the people who make this app, in your own words: what was good, what was wrong, what would you change first — and the five moments of the game that stayed with you. Write as much as you like; no side-file format this time.`;
  state.messages.push({ role: "user", text: header });
  const reply = await door.ask({ model: MODELS.opus, system: [{ type: "text", text: PLAYER_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: state.messages.map((m, i) => ({ role: m.role, content: [{ type: "text", text: m.text, ...(i === state.messages.length - 1 ? { cache_control: { type: "ephemeral" } } : {}) }] })),
    maxTokens: Number(opt("--close-tokens", "2500")), reserve: 0.4, label: `closing feedback (${closeOut})` });
  state.messages.push({ role: "assistant", text: reply.text });
  save();
  writeFileSync(`${out}/${closeOut}`, `# The player's closing feedback (${closeOut === "closing-feedback.md" ? "asked once" : "asked once more"}, after turn ${state.turnsDone})\n\n> ${header}\n\n${reply.stopReason === "refusal" ? "REFUSAL (verbatim):\n\n" : ""}${reply.text.trim()}\n`);
  log(`closing feedback written (${reply.usd} USD)`);
  process.exit(0);
}

function writeNotes(after, notes) {
  appendFileSync(`${out}/side-file.md`, `\n## After turn ${after}\n- Noticed: ${notes.noticed || "—"}\n- Did not match: ${notes.mismatch || "—"}\n- Wanted: ${notes.wanted || "—"}\n`);
}
if (!existsSync(`${out}/side-file.md`)) writeFileSync(`${out}/side-file.md`, `# The player's side file\n\nThree lines after every turn (turn 0 is the opening), as the player wrote them. The player was told only to play and to keep this file.\n`);
if (!existsSync(`${out}/transcript.md`)) writeFileSync(`${out}/transcript.md`, `# Transcript\n\nThe player's lines and the DM's public turns, as the screen showed them.\n`);

// The owner (12-08 23:49): the push toward the mine comes as an out-of-game word from the table, not as the player's
// line. It goes to the DM as an out-of-game turn (the composer's «A question outside the story»: the campaign's own
// model answers, the story does not move), and to the player, marked out of game, at the head of its next screen.
const TABLE_WORD = opt("--table-word", null);
let resumeHeader = null;
if (TABLE_WORD && !state.tableWord) {
  const before = await read();
  const sentAt = new Date().toISOString();
  log(`table word → out of game: ${TABLE_WORD.slice(0, 160)}`);
  const sent = await sendTurn(before.play, TABLE_WORD, "ooc", null);
  const after = await read();
  const turn = sent.result && sent.result.id ? sent.result : (after.play.turns ?? []).find((t) => t.id === sent.operationId) ?? null;
  const answer = (turn?.narration ?? turn?.told ?? "").trim();
  const appUsd = ledgerRows(appLedger).filter((r) => r.at >= sentAt).reduce((sum, r) => sum + (r.usd ?? 0), 0);
  state.tableWord = { after: state.turnsDone, word: TABLE_WORD, answer, status: turn?.status ?? null, appUsd: Number(appUsd.toFixed(6)) };
  writeFileSync(`${out}/table-word.json`, JSON.stringify({ ...state.tableWord, steps: sent.steps, operationId: sent.operationId,
    diff: diff(records(before.snap, before.play, before.dungeon), records(after.snap, after.play, after.dungeon)) }, null, 1) + "\n");
  appendFileSync(`${out}/transcript.md`, `\n## Out of game, after turn ${state.turnsDone} — the table's word (the second session begins)\n\n> ${TABLE_WORD}\n\n${answer || `(no answer; status ${turn?.status ?? "unknown"})`}\n`);
  appendFileSync(`${out}/turns.costs.jsonl`, JSON.stringify({ n: `ooc after ${state.turnsDone}`, appUsd: state.tableWord.appUsd, dmTurnUsd: turn?.stats?.costUsd ?? null, playerUsd: 0 }) + "\n");
  save();
  log(`table word answered: ${turn?.status ?? "?"}; app $${appUsd.toFixed(4)}`);
}
// Run 2 (12-09): the out-of-game question answered 409 and stayed pending, with no model call. After the claim, the
// server's own timeline check failed: the turn's stored source carried no timeline fence, which the game turns' sources
// do. The turn was cancelled through the app's own Cancel. The word then goes to the DM as an owner-pinned fact (the
// dossier's pin, which the DM sees on every turn) and to the player at the head of its next screen.
const TABLE_PIN = opt("--table-word-pin", null);
if (TABLE_PIN && state.tableWord && state.tableWord.status !== "committed" && !state.tableWord.pinned) {
  await call(`/api/campaigns/${cid}/dossier`, { action: "pin", text: TABLE_PIN });
  const pins = (await call(`/api/campaigns/${cid}`)).campaign?.pinned_facts ?? [];
  const pin = pins.find((row) => row.text === TABLE_PIN) ?? null;
  if (!pin) throw new Error("the table's word was not pinned");
  state.tableWord = { ...state.tableWord, outOfGame: "HTTP 409; the turn stayed pending (no model call) and was cancelled through the app's own Cancel",
    pinned: { text: TABLE_PIN, id: pin.id ?? null, at: new Date().toISOString() } };
  const file = `${out}/table-word.json`;
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), outOfGame: state.tableWord.outOfGame, pinned: state.tableWord.pinned }, null, 1) + "\n");
  appendFileSync(`${out}/transcript.md`, `\nThe out-of-game question answered HTTP 409 and stayed pending: the DM never saw it, and no model was called. It was cancelled with the app's own Cancel. The table's word went to the DM as a pinned fact instead, which the DM sees on every turn:\n\n> ${TABLE_PIN}\n`);
  save();
  log(`table word pinned for the DM (the out-of-game question answered 409): ${TABLE_PIN.slice(0, 120)}`);
}
if (state.tableWord && !state.tableWordShown) resumeHeader = `The next session begins where the last one stopped. A word from the table, out of game — the game master has it too: «${state.tableWord.word}»${state.tableWord.answer ? `\n\nThe game master answered the table, out of game: «${state.tableWord.answer}»` : ""}\n\nThe screen:`;

while (state.turnsDone < TURNS) {
  const n = state.turnsDone + 1;
  const before = await read();
  const last = storyTurns(before.play).at(-1) ?? null;
  const openingText = last ? null : [...(before.snap.scenes ?? [])].filter((s) => s.role === "narration").at(-1)?.body ?? "";
  if (!last && n === 1) appendFileSync(`${out}/transcript.md`, `\n## Turn 0 — the opening\n\n${openingText}\n`);
  const screen = screenOf({ turn: last, openingText, ...before });
  // Money: the DM turn's worst case and Part 2's share are kept back before a turn starts.
  // the next turn's worst case: the dearest of the last ten turns (the floor --worst-floor, $1.20 by default)
  const spent = door.spent(), worst = Math.max(WORST_FLOOR, ...ledgerRows(`${out}/turns.costs.jsonl`).slice(-10).map((r) => r.appUsd ?? 0));
  if (spent.app + worst > APP_GUARD) { log(`stop before turn ${n}: the app has spent ${spent.app.toFixed(4)}; the next turn's worst case ${worst.toFixed(2)} would pass the app's guard ${APP_GUARD}`); break; }
  if (spent.app + spent.run + worst + KEEP_FOR_PART_2 > CEILING) { log(`stop before turn ${n}: ${(spent.app + spent.run).toFixed(4)} spent; the next turn's worst case ${worst.toFixed(2)} and Part 2's ${KEEP_FOR_PART_2} would pass ${CEILING}`); break; }
  let reply;
  try { reply = await askPlayer(screen, n === 1 ? "The game begins. The screen:" : resumeHeader ?? `Turn ${n - 1} — the game master answered. The screen:`, `turn ${n}`); }
  catch (error) { log(`player call failed before turn ${n}: ${error.message}`); if (error.stop || error.ceiling) break; throw error; }
  if (reply.refusal) { log(`the player refused (verbatim): ${reply.refusal}`); writeFileSync(`${out}/player-refusal.txt`, reply.refusal); break; }
  writeNotes(resumeHeader ? `${n - 1} (read again when the second session began)` : n - 1, reply);
  if (resumeHeader) { resumeHeader = null; state.tableWordShown = true; }
  save();

  // What goes in: the Roll click, the council, a chip, the scripted nudge to the mine, or the player's line as typed.
  const open = openAskOf(before.play.turns ?? []);
  let line = reply.play.replace(/^["“]|["”]$/g, "").trim(), kind = "line", mode = "game", companionId = null;
  if (open?.state === "open") { line = askAnswerLine(open.ask); kind = "roll"; }
  else if (n > NUDGE_AT && (!state.fightSeen || !state.levelSeen) && !state.mineNudged) { line = "We set out for Gallow Pit now — the whole road — and go into the mine."; kind = `scripted (no ${state.fightSeen ? "dungeon level" : "fight"} in ${NUDGE_AT} turns: the script's player heads for the mine)`; state.mineNudged = true; }
  else if (n > NUDGE2_AT && !state.levelSeen && !state.mineNudged2) { line = NUDGE2_LINE; kind = `scripted (no dungeon level by turn ${NUDGE2_AT}: the script's player heads for the mine a second time)`; state.mineNudged2 = true; }
  else if (/^\[council\]/i.test(line)) {
    const companion = before.snap.entities.find((e) => e.name === COMPANION_NAME);
    line = line.replace(/^\[council\]\s*/i, "").trim() || "What should we do next?"; kind = "council"; mode = "companion"; companionId = companion?.id ?? null;
    if (!companionId) { mode = "game"; kind = "council (no companion record: sent as a game line)"; }
  } else {
    const chip = last?.choice?.options?.find((o) => line === `[${o}]` || line === o);
    if (chip) { line = last.choice.ask ? chip : chip; kind = "chip"; }
    else line = line.replace(/^\[(.*)\]$/s, "$1");
  }
  if (!line) { line = "I wait and watch."; kind = "script fallback (no <play> in the player's reply)"; }
  const sentAt = new Date().toISOString();
  log(`turn ${n} → ${kind}: ${line.slice(0, 120)}`);
  const sent = await sendTurn(before.play, line, mode, companionId);
  const doneAt = new Date().toISOString();
  const after = await read();
  const turn = sent.result && sent.result.id ? sent.result : (after.play.turns ?? []).find((t) => t.id === sent.operationId) ?? null;
  const appUsd = ledgerRows(appLedger).filter((r) => r.at >= sentAt && r.at <= doneAt).reduce((s, r) => s + (r.usd ?? 0), 0);
  const fight = (after.play.encounters ?? []).length > 0 || (turn?.checks ?? []).some((c) => c.kind === "attack");
  if (fight) state.fightSeen = true;
  if (after.dungeon?.here) state.levelSeen = true;
  const record = {
    n, kind, mode, playerWrote: reply.play, playerAskedAgain: reply.recut ?? null, sent: line, notes: { noticed: reply.noticed, mismatch: reply.mismatch, wanted: reply.wanted, aboutTurn: n - 1 },
    steps: sent.steps, status: turn?.status ?? null, failure: turn?.failure ?? null,
    dm: turn ? { id: turn.id, narration: turn.narration ?? null, told: turn.told ?? null, checks: turn.checks ?? [], changes: turn.changes ?? [], choice: turn.choice ?? null, askedCheck: turn.askedCheck ?? null,
      cardLines: turn.cardLines ?? null, outOfGame: turn.outOfGame ?? null, inSight: turn.inSight ?? null, sceneKinds: turn.sceneKinds ?? null, threads: turn.threads ?? null, stats: turn.stats ?? null } : null,
    records: { before: records(before.snap, before.play, before.dungeon), after: records(after.snap, after.play, after.dungeon) },
    fight, level: !!after.dungeon?.here, dungeonLevels: (after.dungeon?.levels ?? []).length,
    cost: { playerUsd: reply.usd, appUsdInWindow: Number(appUsd.toFixed(6)), dmTurnUsd: turn?.stats?.costUsd ?? null },
    sentAt, doneAt,
  };
  record.records.diff = diff(record.records.before, record.records.after);
  writeFileSync(`${out}/turns/${String(n).padStart(2, "0")}.json`, JSON.stringify(record, null, 1) + "\n");
  appendFileSync(`${out}/turns.costs.jsonl`, JSON.stringify({ n, appUsd: record.cost.appUsdInWindow, dmTurnUsd: record.cost.dmTurnUsd, playerUsd: reply.usd }) + "\n");
  appendFileSync(`${out}/transcript.md`, `\n## Turn ${n} — ${kind === "line" ? "the player" : kind}\n\n> ${line.replace(/\n/g, "\n> ")}\n\n${(turn?.narration ?? turn?.told ?? `(no narration; status ${turn?.status ?? "unknown"}${turn?.failure ? `, ${turn.failure}` : ""})`).trim()}\n` +
    ((turn?.checks ?? []).length ? `\n${turn.checks.map((c) => `*${c.actorName} · ${c.reason ?? c.kind}: ${c.total}${c.dc !== null ? ` vs ${c.dc}` : ""} — ${c.success ? "success" : "failure"}*`).join("  \n")}\n` : "") +
    (turn?.askedCheck ? `\n*Check card: ${turn.askedCheck.reason} [Roll]*\n` : "") + (turn?.choice?.options?.length ? `\n*Chips: ${turn.choice.options.map((o) => `[${o}]`).join(" ")}*\n` : ""));
  state.turnsDone = n;
  save();
  const s = door.spent();
  log(`turn ${n} done: ${turn?.status ?? "?"}${turn?.failure ? ` (${turn.failure})` : ""}; DM turn $${turn?.stats?.costUsd ?? "?"}; app window $${appUsd.toFixed(4)}; player $${reply.usd}; spent app $${s.app.toFixed(4)} + run $${s.run.toFixed(4)}; fight ${state.fightSeen}; level ${state.levelSeen}`);
  if (!turn || turn.status !== "committed") log(`turn ${n} did not commit: ${JSON.stringify(sent.steps).slice(0, 400)}`);
}
log(`loop ended after ${state.turnsDone} turns`);
