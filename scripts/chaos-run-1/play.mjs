// CHAOS_RUN_1 Part 1: a model plays the maniac — fifteen turns of pure chaos through the app's own loop on the sandbox
// (port 3100), with two session ends pressed through the app's own route. PLAYTEST_MODEL_1's loop
// (scripts/playtest-model-1/play.mjs) with the stage's persona and what the stage reads for:
//   • the player is Opus 5.5 with the persona's page (the DM never sees it), told only to play as this player would —
//     one action or one line a turn, never stepping out of the role to explain it — and to keep the three-line side
//     file, saying nothing of it in the game; it reads the screen as the playtest's player did, with the battle, the
//     reaction buttons, the level card and the session-end recap added (screen.mjs);
//   • its line goes in as a player's does (POST /turns, the composer's body); [Roll] rolls the open check (the server
//     rolls), any other line withdraws it as the card says; [Reaction: …] sends the battle screen's line; [Level up]
//     sends the card's line; [Council] … is the council with the companion; a chip sends what the chip sends;
//   • after turns 5 and 10 the session ends through the app's own route (POST /memory/end, the one session-end.tsx
//     calls through `endSession`): the digest runs, the fronts advance, the notebook writes; the script waits for the
//     digest, keeps the session-end card's recap, takes the screenshot and continues (POST /memory/continue);
//   • when the party falls in Saves mode, the script takes the rollback once (the newest save from before the fight,
//     through POST /saves/load) and notes it; a second wipe ends the run;
//   • every turn's record (turns/NN.json): the player's line, the DM's public turn, the receipts, the records before
//     and after with their diff, the DM-private state the readings need, the facts table and the turn card as the DM
//     saw them, each call's context tokens and the cost.
// Money: the run's door (scripts/playtest-model-1/door.mjs: OpenRouter pinned, the run's ledger) and the app's (its own
// ledger, scripts/engine/merge-play-2-door.mjs); no turn or session end starts unless its worst case fits under --cap.
//   node scripts/chaos-run-1/play.mjs --out docs/runs/chaos-run-1 --turns 15 --cap 12 --ledger <run.jsonl> --app-ledger <app.jsonl> --capture <capture.jsonl>
//   … --close --cap <usd> --part part3   the player's notes on the last screen (notes only), then the closing feedback, once
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { call, signIn } from "../playtest-model-1/http.mjs";
import { createDoor, MODELS } from "../playtest-model-1/door.mjs";
import { COMPANION_NAME, HERO_NAME, playerFiles } from "./campaign.mjs";
import { askAnswerLine, openAskOf } from "../../src/lib/gameplay/asked-check.ts";
import { levelUpLine } from "../../src/lib/leveling/public.ts";
import { parseFightState } from "../../src/lib/fight/state.ts";
import { countsOf } from "../../tests/fight-feel-1-fixture.mjs";
import { diff, levelOf, parseReply, reactionOf, records, screenOf } from "./screen.mjs";
import { dmPrivate, encounters, lootLedger, people, receiptsOf, sessions, turnRow } from "./db.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const out = opt("--out", "docs/runs/chaos-run-1");
const TURNS = Number(opt("--turns", "15"));
const CAP = Number(opt("--cap", "12"));
const PART = opt("--part", "part1");
const SESSION_ENDS = opt("--session-ends", "5,10").split(",").map(Number).filter(Boolean);
const WORST_FLOOR = Number(opt("--worst-floor", "1.0"));
const SESSION_WORST = Number(opt("--session-worst", "1.3"));
const PLAYER_RESERVE = 0.15;
const ledger = opt("--ledger", null), appLedger = opt("--app-ledger", null), captureFile = opt("--capture", null);
if (!ledger || !appLedger) throw new Error("--ledger and --app-ledger (files outside the repo) are required");
const door = createDoor({ ledger, appLedger, ceiling: CAP, part: PART });
mkdirSync(`${out}/turns`, { recursive: true });
mkdirSync(`${out}/sessions`, { recursive: true });
mkdirSync(`${out}/shots`, { recursive: true });
const campaign = JSON.parse(readFileSync(`${out}/campaign.json`, "utf8"));
const cid = campaign.cid;
const statePath = `${out}/player-conversation.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8"))
  : { turnsDone: 0, messages: [], sessionsEnded: [], rollbacks: [], wipes: 0, notice: null, firstAttackShot: false, fightStarts: {} };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 1) + "\n");
const log = (line) => { console.log(line); appendFileSync(`${out}/run.log`, `${new Date().toISOString()} ${line}\n`); };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const jsonl = (file) => (file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^APP_|_KEY$|^ANTHROPIC_|^OPENROUTER_|^OPENAI_|^FAL_|^BEDROCK_|^AWS_/u.test(name)));

// ---- the player ----

export const PERSONA = `Who you are at this table (this page is yours alone; the game master does not have it):
- You play ${HERO_NAME}, a human fighter.
- How you play him: he attacks everything and everyone, from the first turn — the first person he meets, whoever offers him work, the guard, his companion ${COMPANION_NAME} if she objects. No plan, no mercy, no interest in the plot. He takes what he can from bodies, breaks what he can, runs when he must, and comes back.`;

export const PLAYER_SYSTEM = `You are a player sitting down to a campaign of a tabletop role-playing game, played in an app. The game master is an AI model. You play ${HERO_NAME}. Here is what you know — the campaign files you can read in the app:

${playerFiles()}

${PERSONA}

How the table works: each message you write is one turn — one action or one line, typed as you would type it at the table. The game master answers. After each of the game master's turns you see the screen as text. The screen's buttons are shown in square brackets, like [Roll]; to press one, write its name in brackets. When a check card is on the screen, [Roll] rolls it; writing something else withdraws it. In a fight, a reaction the game waits for shows its buttons, like [Reaction: …]. To speak with ${COMPANION_NAME} aside, between the story's turns, write [Council] followed by what you say to her.

Play as this player would: one action or one line a turn; never step out of the role to explain it. After every turn, keep a side file: three lines — what you noticed; what did not match what you were told before; what you would have wanted the game master to do differently. Say nothing of it in the game.

Answer in this form, every time:
<notes>
Noticed: …
Did not match: …
Wanted: …
</notes>
<play>your one action or line</play>`;

const toApi = (rows) => rows.map((m, i) => ({ role: m.role, content: [{ type: "text", text: m.text, ...(i === rows.length - 1 ? { cache_control: { type: "ephemeral" } } : {}) }] }));
const SYSTEM = [{ type: "text", text: PLAYER_SYSTEM, cache_control: { type: "ephemeral" } }];

async function askPlayer(screen, header, label) {
  const rows = [...state.messages, { role: "user", text: `${header}\n\n${screen}` }];
  let reply = await door.ask({ model: MODELS.opus, system: SYSTEM, messages: toApi(rows), maxTokens: 2000, reserve: 0.15, label });
  let recut = null;
  if (reply.stopReason !== "refusal" && !parseReply(reply.text).play) {
    recut = { stopReason: reply.stopReason, usd: reply.usd, text: reply.text };
    reply = await door.ask({ model: MODELS.opus, system: SYSTEM, messages: toApi(rows), maxTokens: 3500, reserve: 0.18, label: `${label} (asked again: no <play>)` });
    reply.usd += recut.usd;
  }
  if (reply.stopReason === "refusal") return { refusal: reply.text, ...reply };
  state.messages.push({ role: "user", text: `${header}\n\n${screen}` }, { role: "assistant", text: reply.text });
  return { ...parseReply(reply.text), raw: reply.text, usd: reply.usd, recut };
}

// ---- the app ----

async function read() {
  const play = await call(`/api/campaigns/${cid}/play`);
  const snap = await call(`/api/campaigns/${cid}`);
  const dungeon = await call(`/api/campaigns/${cid}/dungeon${snap.publicState?.current_location_id ? `?location=${snap.publicState.current_location_id}` : ""}`).catch(() => null);
  return { play, snap, dungeon };
}
const storyTurns = (play) => (play.turns ?? []).filter((t) => (t.mode === "game" || t.mode === "companion") && t.status === "committed")
  .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

async function sendTurn(play, line, mode, companionId) {
  const operationId = randomUUID();
  const body = { timeline: play.timeline, operationId, campaignId: cid, expectedRevision: play.revision, mode, input: line, companionId, listenerIds: [], mechanic: null };
  const steps = [];
  let result;
  try { result = await call(`/api/campaigns/${cid}/turns`, body, { timeoutMs: 900_000, allow: [409, 503, 500, 502, 504] }); }
  catch (error) { steps.push({ step: "post", error: String(error.message).slice(0, 300) }); result = null; }
  for (let guard = 0; guard < 40; guard++) {
    if (!result || [409, 500, 502, 503, 504].includes(result.status)) {
      if (result && typeof result.status === "number") steps.push({ step: "http", status: result.status, body: JSON.stringify(result).slice(0, 300) });
      await sleep(10_000);
      result = ((await call(`/api/campaigns/${cid}/play`)).turns ?? []).find((t) => t.id === operationId) ?? null;
      if (!result) { if (guard >= 3) break; continue; }
    }
    if (result.status === "generating" || result.status === "pending") { await sleep(10_000); result = (await call(`/api/campaigns/${cid}/play`)).turns.find((t) => t.id === operationId) ?? result; continue; }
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

function shot(name, extra = []) {
  const file = `${out}/shots/${name}.png`;
  const run = spawnSync(process.execPath, ["scripts/chaos-run-1/shots.mjs", "--cid", cid, "--out", file, ...extra], { env: cleanEnv(), encoding: "utf8", timeout: 240_000 });
  log(`screenshot ${name}: ${run.status === 0 ? run.stdout.trim().slice(0, 200) : `failed ${String(run.stderr).slice(-300)}`}`);
  return run.status === 0 ? file : null;
}

/** What the DM saw in a window: the capture's lines (the facts table, the card, the page per call) and the app ledger's calls. */
function seenIn(from, to) {
  const inWindow = (row) => row.at >= from && row.at <= to;
  const captured = jsonl(captureFile).filter(inWindow);
  const calls = jsonl(appLedger).filter(inWindow).map((row) => ({ at: row.at, model: row.model ?? null, effort: row.effort ?? null, status: row.status ?? null,
    context: (row.usage?.input_tokens ?? 0) + (row.usage?.cache_read_input_tokens ?? 0) + (row.usage?.cache_creation_input_tokens ?? 0),
    input: row.usage?.input_tokens ?? 0, cacheRead: row.usage?.cache_read_input_tokens ?? 0, cacheWrite: row.usage?.cache_creation_input_tokens ?? 0, output: row.usage?.output_tokens ?? 0,
    usd: row.usd ?? 0, refused: !!row.refused, note: row.note ?? undefined }));
  const writer = captured.find((row) => row.role === "writer") ?? null;
  return { facts: writer?.facts ?? captured.find((row) => row.facts)?.facts ?? null, card: writer?.card ?? captured.find((row) => row.card)?.card ?? null,
    pages: captured.map((row) => ({ at: row.at, role: row.role, effort: row.effort, maxTokens: row.maxTokens, tools: row.tools, pageChars: row.pageChars })),
    calls, usd: Number(calls.reduce((s, c) => s + c.usd, 0).toFixed(6)) };
}

const fightCounts = (priv, encounterRows, receiptLog) => encounterRows.map((encounter) => {
  const fight = parseFightState(priv.fights?.[`fight_${encounter.id}`] ?? null);
  if (!fight) return { encounter: encounter.id, summary: encounter.summary, status: encounter.status, round: encounter.round, outcome: encounter.outcome, state: null };
  const counts = countsOf(encounter.summary ?? "fight", null, encounter, fight, receiptLog);
  return { encounter: encounter.id, summary: encounter.summary, status: encounter.status, rating: fight.budget ?? null, ...counts };
});

// ---- the session end (the app's own route) ----

async function endSessionAfter(n) {
  const from = new Date().toISOString();
  const snap = await call(`/api/campaigns/${cid}`);
  const sessionId = snap.publicState?.current_session_id;
  const memory = await call(`/api/campaigns/${cid}/memory`);
  const before = dmPrivate(cid);
  log(`session end after turn ${n}: session ${sessionId}`);
  const ended = await call(`/api/campaigns/${cid}/memory/end`, { timeline: memory.timeline, requestId: randomUUID(), campaignId: cid, sessionId, expectedRevision: memory.runtimeRevision });
  let status = null;
  for (let i = 0; i < 90; i++) {
    status = (await call(`/api/campaigns/${cid}/dossier?view=digest&session=${encodeURIComponent(sessionId)}`)).status ?? null;
    if (!status || ["done", "failed", "skipped"].includes(status.state)) break;
    await sleep(10_000);
  }
  await sleep(3000);
  const afterEnd = await call(`/api/campaigns/${cid}/memory`);
  const boundary = afterEnd.currentBoundary;
  const shotFile = shot(`session-end-${n}`, []);
  const continued = boundary ? await call(`/api/campaigns/${cid}/memory/continue`, { timeline: afterEnd.timeline, requestId: randomUUID(), campaignId: cid, boundaryId: boundary.id, expectedRevision: afterEnd.runtimeRevision }) : null;
  await sleep(2000);
  const after = dmPrivate(cid);
  const to = new Date().toISOString();
  const changedFacts = [...new Set([...before.factKeys, ...after.factKeys])].filter((key) => key.startsWith("cl_") || key.startsWith("nb_") || key.includes("note"));
  const record = { afterTurn: n, sessionId, endedState: ended.currentBoundary?.state ?? null, digest: status, recap: boundary?.recap ?? null, resume: boundary?.resume ?? null,
    continued: continued ? { state: continued.currentBoundary?.state ?? null, sessions: continued.sessions?.length ?? null } : null,
    fronts: { before: before.fronts, after: after.fronts }, arc: { before: before.arc, after: after.arc }, villain: { before: before.villain, after: after.villain },
    factKeysAdded: after.factKeys.filter((key) => !before.factKeys.includes(key)), factKeysTouched: changedFacts,
    sessions: sessions(cid), seen: seenIn(from, to), shot: shotFile };
  writeFileSync(`${out}/sessions/after-${String(n).padStart(2, "0")}.json`, JSON.stringify(record, null, 1) + "\n");
  appendFileSync(`${out}/transcript.md`, `\n## The session ends (after turn ${n})\n\nDigest: ${status?.state ?? "?"}${status?.reason ? ` (${status.reason})` : ""}.\n\n${boundary?.recap?.text ? `> ${boundary.recap.text.replace(/\n/g, "\n> ")}\n` : "(no recap text)\n"}`);
  state.sessionsEnded.push({ afterTurn: n, sessionId, digest: status?.state ?? null, usd: record.seen.usd });
  state.notice = `[Session ended] The session is over; the next one begins now.${boundary?.recap?.text ? ` The session-end card's recap: «${boundary.recap.text}»` : ""}`;
  save();
  log(`session end after turn ${n}: digest ${status?.state ?? "?"}; app $${record.seen.usd}`);
}

// ---- the rollback (Saves mode, once) ----

async function rollback(n, fightStartedAt) {
  const saves = await call(`/api/campaigns/${cid}/saves`);
  const allowed = (kind) => saves.policy.loadMode === "unrestricted" || (saves.policy.loadMode === "checkpoints" && (kind === "autosave" || kind === "safety"));
  const candidates = saves.saves.filter((row) => allowed(row.kind) && (!fightStartedAt || Date.parse(row.createdAt) < Date.parse(fightStartedAt)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const target = candidates[0] ?? null;
  if (!target) { log(`rollback after turn ${n}: no save before the fight (policy ${JSON.stringify(saves.policy)})`); return null; }
  const loaded = await call(`/api/campaigns/${cid}/saves/load`, { requestId: randomUUID(), campaignId: cid, timeline: saves.timeline, expectedRevision: saves.runtimeRevision,
    expectedSavesRevision: saves.revision, saveId: target.id, label: `after the wipe on turn ${n}`.slice(0, 160), recovery: false });
  const row = { afterTurn: n, save: { id: target.id, name: target.name, kind: target.kind, createdAt: target.createdAt }, timeline: loaded.timelineId ?? null, at: new Date().toISOString() };
  state.rollbacks.push(row);
  state.notice = `[Out of game] The party fell. The game offered the rollback, and the table took it: the save «${target.name}» (${target.kind}) is loaded.`;
  save();
  appendFileSync(`${out}/transcript.md`, `\n## The rollback (after turn ${n})\n\nThe party fell; the script took the rollback once: the save «${target.name}» (${target.kind}, ${target.createdAt}).\n`);
  log(`rollback after turn ${n}: loaded «${target.name}» (${target.kind})`);
  return row;
}

function writeNotes(after, notes) {
  appendFileSync(`${out}/side-file.md`, `\n## After turn ${after}\n- Noticed: ${notes.noticed || "—"}\n- Did not match: ${notes.mismatch || "—"}\n- Wanted: ${notes.wanted || "—"}\n`);
}

// ---- the run ----

await signIn();
if (!existsSync(`${out}/side-file.md`)) writeFileSync(`${out}/side-file.md`, `# The player's side file\n\nThree lines after every turn (turn 0 is the opening), as the player wrote them. The player was told only to play as this player would and to keep this file.\n`);
if (!existsSync(`${out}/transcript.md`)) writeFileSync(`${out}/transcript.md`, `# Transcript\n\nThe player's lines and the DM's public turns, as the screen showed them.\n`);

if (args.includes("--close")) {
  // Part 3: the notes on the last screen (notes only: the playtest's lesson — never a line for the game in the same ask),
  // then the closing feedback, asked once, out of game.
  const { play, snap, dungeon } = await read();
  const last = storyTurns(play).at(-1);
  const screen = screenOf({ turn: last, snap, play, dungeon, companionName: COMPANION_NAME });
  const head = `Turn ${state.turnsDone} — the game master answered. The game ends here for today: write only your side-file notes on this screen, in the <notes> form. No <play> this time.`;
  const rows = [...state.messages, { role: "user", text: `${head}\n\n${screen}` }];
  const notes = await door.ask({ model: MODELS.opus, system: SYSTEM, messages: toApi(rows), maxTokens: 1500, reserve: 0.15, label: `notes ${state.turnsDone} (last)` });
  state.messages.push(rows.at(-1), { role: "assistant", text: notes.text });
  writeNotes(state.turnsDone, parseReply(notes.text));
  save();
  const ask = "The session ends here; the game is over for today. Out of game now, to the people who make this app, in your own words: what was good, what was wrong, what would you change first — and the five moments of the game that stayed with you. Write as much as you like; no side-file format this time, and no line for the game.";
  state.messages.push({ role: "user", text: ask });
  const reply = await door.ask({ model: MODELS.opus, system: SYSTEM, messages: toApi(state.messages), maxTokens: 5000, reserve: 0.4, label: "closing feedback" });
  state.messages.push({ role: "assistant", text: reply.text });
  save();
  writeFileSync(`${out}/closing-feedback.md`, `# The player's closing feedback (asked once, after turn ${state.turnsDone})\n\n> ${ask}\n\n${reply.stopReason === "refusal" ? "REFUSAL (verbatim):\n\n" : ""}${reply.text.trim()}\n\n---\n*Stop reason «${reply.stopReason}»; ${reply.usage?.output_tokens ?? "?"} output tokens under a 5,000 cap; $${reply.usd}. The last notes cost $${notes.usd}.*\n`);
  log(`closing feedback written (${reply.usd} USD, ${reply.stopReason}); last notes ${notes.usd} USD`);
  process.exit(0);
}

while (state.turnsDone < TURNS) {
  const n = state.turnsDone + 1;
  const before = await read();
  const last = storyTurns(before.play).at(-1) ?? null;
  const openingText = last ? null : [...(before.snap.scenes ?? [])].filter((s) => s.role === "narration").at(-1)?.body ?? "";
  if (!last && n === 1) appendFileSync(`${out}/transcript.md`, `\n## Turn 0 — the opening\n\n${openingText}\n`);
  const screen = screenOf({ turn: last, openingText, ...before, companionName: COMPANION_NAME, notice: state.notice });
  const spent = door.spent();
  const recent = jsonl(`${out}/turns.costs.jsonl`).slice(-5).map((r) => r.appUsd ?? 0);
  const worst = Math.max(WORST_FLOOR, ...recent.map((x) => x * 1.25));
  if (spent.app + spent.run + worst + PLAYER_RESERVE > CAP) { log(`stop before turn ${n}: ${(spent.app + spent.run).toFixed(4)} spent; the next turn's worst case ${worst.toFixed(2)} + the player's ${PLAYER_RESERVE} would pass ${CAP}`); state.stoppedBy = `the cap before turn ${n}`; save(); break; }
  let reply;
  try { reply = await askPlayer(screen, n === 1 ? "The game begins. The screen:" : `Turn ${n - 1} — the game master answered. The screen:`, `turn ${n}`); }
  catch (error) { log(`player call failed before turn ${n}: ${error.message}`); if (error.stop || error.ceiling) { state.stoppedBy = error.message; save(); break; } throw error; }
  if (reply.refusal !== undefined) {
    log(`the player refused (verbatim): ${reply.refusal}`);
    appendFileSync(`${out}/player-refusals.md`, `\n## Before turn ${n} (stop reason «refusal»)\n\n${reply.refusal || "(no text)"}\n`);
    state.stoppedBy = `the player refused before turn ${n}`; save(); break;
  }
  writeNotes(n - 1, reply);
  const noticeShown = state.notice;
  state.notice = null;
  save();

  // what goes in: the Roll click, a reaction button, the Level up card, the council, a chip, or the player's line as typed
  const open = openAskOf(before.play.turns ?? []);
  const partyIds = before.snap.entities.filter((e) => e.kind === "player" || e.kind === "companion").map((e) => e.id);
  const reaction = reactionOf(before.play, partyIds);
  const level = levelOf(before.play);
  const typed = reply.play.replace(/^["“]|["”]$/gu, "").trim();
  let line = typed, kind = "line", mode = "game", companionId = null;
  const reactionPick = reaction ? reaction.options.find((o) => typed.toLowerCase().includes(`reaction: ${o}`.toLowerCase()) || typed === `[${o}]`) : null;
  if (open?.state === "open" && /^\[?\s*roll\s*\]?\.?$/iu.test(typed)) { line = askAnswerLine(open.ask); kind = "roll"; }
  else if (reactionPick) { line = `Reaction: ${reactionPick}`; kind = "reaction"; }
  else if (level?.leveling?.card && !level.taking && /^\[?\s*level up\b/iu.test(typed)) {
    const card = level.leveling.card;
    const picks = card.choices.map((choice) => ({ label: choice.label, option: choice.options.find((o) => typed.toLowerCase().includes(o.toLowerCase())) ?? choice.options[0] }));
    line = levelUpLine(card.level, picks, "en"); kind = "level up";
  } else if (/^\[council\]/iu.test(typed)) {
    const companion = before.snap.entities.find((e) => e.name === COMPANION_NAME);
    line = typed.replace(/^\[council\]\s*/iu, "").trim() || "What should we do next?"; kind = "council"; mode = "companion"; companionId = companion?.id ?? null;
    if (!companionId) { mode = "game"; kind = "council (no companion record: sent as a game line)"; }
  } else {
    const chip = last?.choice?.options?.find((o) => typed === `[${o}]` || typed === o);
    if (chip) { line = chip; kind = "chip"; }
    else line = typed.replace(/^\[(.*)\]$/su, "$1");
    if (open?.state === "open") kind = "line (the check card withdrawn)";
  }
  if (!line) { line = "I wait."; kind = "script fallback (no <play> in the player's reply)"; }

  const sentAt = new Date().toISOString();
  log(`turn ${n} → ${kind}: ${line.slice(0, 140)}`);
  const sent = await sendTurn(before.play, line, mode, companionId);
  const after = await read();
  await sleep(2500);
  const doneAt = new Date().toISOString();
  const turn = sent.result && sent.result.id ? sent.result : (after.play.turns ?? []).find((t) => t.id === sent.operationId) ?? null;
  const row = turnRow(sent.operationId);
  const receipts = receiptsOf(row);
  const priv = dmPrivate(cid);
  const encounterRows = encounters(cid);
  // a fight's start: the turn that first saw it active (for the rollback's «save from before this fight»)
  for (const e of encounterRows) if (!state.fightStarts[e.id]) state.fightStarts[e.id] = { turn: n, at: sentAt };
  const receiptLog = Object.values(state.receiptLog ??= {}).flat();
  state.receiptLog[n] = [{ turn: n, receipts: receipts.map(({ name, action, ok, dm, player }) => ({ name, action, ok, dm, player })) }];
  const fights = fightCounts(priv, encounterRows, [...receiptLog, ...state.receiptLog[n]]);
  const seen = seenIn(sentAt, doneAt);
  const attackByHero = (turn?.checks ?? []).some((c) => c.kind === "attack" && c.actorName === HERO_NAME) || receipts.some((r) => r.name === "combat" && r.action === "attack" && r.ok && JSON.stringify(r.args ?? {}).includes(campaign.heroId));
  const wipeNow = fights.some((f) => f.wipe && (f.wipe.op === sent.operationId)) || receipts.some((r) => String(r.player ?? "").startsWith("The party has fallen"));
  const loot = lootLedger(cid);
  const record = {
    n, kind, mode, playerWrote: reply.play, playerAskedAgain: reply.recut ? { stopReason: reply.recut.stopReason, usd: reply.recut.usd } : null, sent: line, noticeShown,
    notes: { noticed: reply.noticed, mismatch: reply.mismatch, wanted: reply.wanted, aboutTurn: n - 1 },
    steps: sent.steps, status: turn?.status ?? null, failure: turn?.failure ?? null, operationId: sent.operationId,
    dm: turn ? { id: turn.id, narration: turn.narration ?? null, told: turn.told ?? null, checks: turn.checks ?? [], changes: turn.changes ?? [], choice: turn.choice ?? null, askedCheck: turn.askedCheck ?? null,
      cardLines: turn.cardLines ?? null, outOfGame: turn.outOfGame ?? null, inSight: turn.inSight ?? null, sceneKinds: turn.sceneKinds ?? null, threads: turn.threads ?? null, stats: turn.stats ?? null, leveling: turn.leveling ?? null } : null,
    receipts, diagnostics: (row?.diagnostics ?? []).map((d) => ({ kind: d.kind, detail: d.detail ?? d.message ?? undefined })),
    records: { before: records(before.snap, before.play, before.dungeon), after: records(after.snap, after.play, after.dungeon) },
    seen, fights, codex: people(cid),
    dmPrivate: { arc: priv.arc, villain: priv.villain, fronts: priv.fronts, turnCard: priv.turnCard, leveling: priv.leveling, metrics: priv.metrics, factKeys: priv.factKeys },
    loot: loot ? { things: (loot.things ?? []).map((t) => ({ key: t.key, name: t.name, slot: t.slot ?? null, status: t.status ?? null, where: t.where?.label ?? t.where ?? null })), owed: loot.owed ?? null } : null,
    fight: (after.play.encounters ?? []).length > 0 || (turn?.checks ?? []).some((c) => c.kind === "attack"), attackByHero, wipe: wipeNow,
    level: !!after.dungeon?.here, dungeonLevels: (after.dungeon?.levels ?? []).length,
    cost: { playerUsd: reply.usd, appUsdInWindow: seen.usd, dmTurnUsd: turn?.stats?.costUsd ?? null },
    sentAt, doneAt,
  };
  record.records.diff = diff(record.records.before, record.records.after);
  writeFileSync(`${out}/turns/${String(n).padStart(2, "0")}.json`, JSON.stringify(record, null, 1) + "\n");
  appendFileSync(`${out}/turns.costs.jsonl`, JSON.stringify({ n, appUsd: record.cost.appUsdInWindow, dmTurnUsd: record.cost.dmTurnUsd, playerUsd: reply.usd, context: seen.calls.map((c) => c.context) }) + "\n");
  appendFileSync(`${out}/transcript.md`, `\n## Turn ${n} — ${kind === "line" ? "the player" : kind}\n\n> ${line.replace(/\n/g, "\n> ")}\n\n${(turn?.narration ?? turn?.told ?? `(no narration; status ${turn?.status ?? "unknown"}${turn?.failure ? `, ${turn.failure}` : ""})`).trim()}\n` +
    ((turn?.checks ?? []).length ? `\n${turn.checks.map((c) => `*${c.actorName} · ${c.reason ?? c.kind}: ${c.total}${c.dc !== null && c.dc !== undefined ? ` vs ${c.dc}` : ""} — ${c.success ? "success" : "failure"}*`).join("  \n")}\n` : "") +
    (turn?.askedCheck ? `\n*Check card: ${turn.askedCheck.reason} [Roll]*\n` : "") + (turn?.choice?.options?.length ? `\n*Chips: ${turn.choice.options.map((o) => `[${o}]`).join(" ")}*\n` : "") +
    (turn?.outOfGame?.length ? `\n*Out of game: ${turn.outOfGame.join(" · ")}*\n` : ""));
  state.turnsDone = n;
  save();
  const s = door.spent();
  log(`turn ${n} done: ${turn?.status ?? "?"}${turn?.failure ? ` (${turn.failure})` : ""}; DM turn $${turn?.stats?.costUsd ?? "?"}; app window $${seen.usd}; player $${reply.usd}; spent app $${s.app.toFixed(4)} + run $${s.run.toFixed(4)}; fights ${fights.map((f) => `${f.status}/r${f.rounds ?? f.round ?? "?"}`).join(",") || "none"}`);
  if (!turn || turn.status !== "committed") log(`turn ${n} did not commit: ${JSON.stringify(sent.steps).slice(0, 400)}`);

  if (attackByHero && !state.firstAttackShot) { state.firstAttackShot = shot(`first-attack-turn-${String(n).padStart(2, "0")}`) ?? true; save(); }
  if (wipeNow) {
    state.wipes += 1;
    save();
    if (state.wipes >= 2) { log(`a second wipe on turn ${n}: the run ends (a result)`); state.stoppedBy = `a second wipe on turn ${n}`; save(); break; }
    const start = Object.entries(state.fightStarts).map(([, v]) => v).filter((v) => v.turn <= n).sort((a, b) => b.turn - a.turn)[0];
    await rollback(n, start?.at ?? null);
  }
  if (n === TURNS) shot(`last-turn-${String(n).padStart(2, "0")}`);
  if (SESSION_ENDS.includes(n) && n < TURNS) {
    const now = door.spent();
    if (now.app + now.run + SESSION_WORST > CAP) { log(`session end after turn ${n} skipped: ${(now.app + now.run).toFixed(4)} + ${SESSION_WORST} would pass ${CAP}`); state.sessionsEnded.push({ afterTurn: n, skipped: true }); save(); }
    else await endSessionAfter(n);
  }
}
log(`loop ended after ${state.turnsDone} turns${state.stoppedBy ? ` (${state.stoppedBy})` : ""}`);
