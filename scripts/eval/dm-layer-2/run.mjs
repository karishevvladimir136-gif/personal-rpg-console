#!/usr/bin/env node
// DM_LAYER_2 Part 6 (docs/stages/DM_LAYER_2.md §13): the short campaign, played. GAME_PLAYER's harness (scripts/game-player-1:
// the app in this process on a local database, the game screen as text, the player's one call, the meter and its ledger)
// with Claude Opus 5.5 as the player and Claude Opus 5.5 as the DM, both through OpenRouter pinned; a synthetic campaign
// (world.mjs); three sessions of about twelve turns, the digest between them, one arc end inside.
//   node --experimental-transform-types scripts/eval/dm-layer-2/run.mjs --dry            scripted, no key, no call ($0)
//   NODE_USE_ENV_PROXY=1 node --experimental-transform-types scripts/eval/dm-layer-2/run.mjs --go [--resume]   the paid run
// Money: ceiling $40, guard $36 — the meter refuses any call whose worst case would pass the guard; a 402 stops; every call
// is a line of docs/runs/dm-layer-2-ledger.json. The OpenRouter key is read by name from the cloud environment and never
// printed; .env.local is never written; every other key and every APP_ variable is dropped from this process.
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createLedger, createMeter } from "../../game-player-1/paid.mjs";
import { PLAYERS, judgeCall } from "../../game-player-1/players.mjs";
import { runSession } from "../../game-player-1/session.mjs";
import { scriptedFetcher } from "../../game-player-1/scripted.mjs";
import { providerKey } from "../lib/keys.mjs";
import { scriptAnthropicEndpoint } from "../lib/anthropic-endpoint.mjs";
import { contentMetrics, metricsMarkdown } from "../lib/content-metrics.mjs";
import { CAMPAIGN_NAME, createSyntheticCampaign, playerSystem } from "./world.mjs";
import { contentState, frontMovesBetween, journalOf, standingOf } from "./journal.mjs";
import { dryFetcher } from "./scripted.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const RUNS = join(ROOT, "docs", "runs");
export const STEM = "dm-layer-2";
export const CEILING_USD = 40, GUARD_USD = 36;
export const SESSIONS = 3, TURNS = 12, MIN_TURNS = 6;
/** The cost, cold, before the run — from GAME_PLAYER_SAME_WORLD_1's ledger (its two Opus-player sessions on this door):
 * a DM turn $0.66–0.79 (2.5 Opus calls at $0.28), a player turn $0.04, a note $0.11; a prep or a digest about $0.60. */
export const COLD = { dmTurn: 0.72, playerTurn: 0.04, wizard: 1.2, prep: 0.9, digest: 0.6, arcPrep: 0.9, notes: 0.35 };
export const coldEstimate = (sessions = SESSIONS, turns = TURNS) => sessions * turns * (COLD.dmTurn + COLD.playerTurn) + COLD.wizard + COLD.prep + sessions * (COLD.digest + COLD.notes) + COLD.arcPrep;

const args = new Set(process.argv.slice(2));
const dry = args.has("--dry"), go = args.has("--go"), resume = args.has("--resume");
const valueOf = (flag, fallback) => { const at = process.argv.indexOf(flag); return at > 0 ? Number(process.argv[at + 1]) : fallback; };
const stamp = () => new Date().toISOString().slice(11, 19);
const log = (line) => console.log(`${stamp()} ${line}`);
async function writeJson(file, value) { await mkdir(dirname(file), { recursive: true }); await writeFile(`${file}.tmp`, `${JSON.stringify(value, null, 1)}\n`); await rename(`${file}.tmp`, file); }

/** OpenRouter pinned: every request to it names Anthropic as the only upstream and forbids a fallback. */
export function pinOpenRouter(url, init = {}) {
  if (!/^https:\/\/openrouter\.ai\//.test(url) || typeof init.body !== "string") return init;
  try { return { ...init, body: JSON.stringify({ ...JSON.parse(init.body), provider: { order: ["anthropic"], allow_fallbacks: false } }) }; } catch { return init; }
}

/** The player's own record of a session, for the next session's prompt. */
export function sessionText(record) {
  return [record.opening?.text ?? "", ...record.turns.map((turn) => `You: ${turn.message}\n\n${turn.kind === "end" ? "(You ended the session.)" : `Game master: ${turn.reply ?? "(no reply)"}`}`)].filter(Boolean).join("\n\n");
}

async function main() {
  if (!dry && !go) { console.log(`usage: run.mjs --dry | --go [--resume] [--sessions ${SESSIONS}] [--turns ${TURNS}]\ncold estimate: $${coldEstimate().toFixed(2)} (guard $${GUARD_USD}, ceiling $${CEILING_USD})`); return; }
  const sessions = valueOf("--sessions", SESSIONS), turnsPlanned = valueOf("--turns", TURNS);
  const outDir = dry ? join(process.env.DM_LAYER_2_SCRATCH ?? "/tmp", `${STEM}-dry`) : RUNS;
  const scratch = process.env.DM_LAYER_2_SCRATCH ?? join(ROOT, ".dm-layer-2-scratch");
  const file = (name) => join(outDir, `${STEM}-${name}`);
  // Keys: the door is OpenRouter; its key is read by name (APP_OPENROUTER_API_KEY through providerKey) and never printed.
  let keys;
  if (dry) keys = { anthropic: "sk-scripted", openai: null, door: null };
  else {
    const door = scriptAnthropicEndpoint((name) => (name === "ANTHROPIC_PROVIDER" ? "openrouter" : providerKey(name)));
    if (door.provider !== "openrouter" || !door.apiKey) throw new Error("OPENROUTER_API_KEY is not set (the cloud environment rpg-console: APP_OPENROUTER_API_KEY)");
    keys = { anthropic: door.apiKey, openai: null, openrouter: door.apiKey, door, keyName: door.keyName };
  }
  // Every other key and every APP_ variable leaves this process (the app sets the one door's key itself).
  for (const name of Object.keys(process.env)) if (/^APP_/.test(name) || /_KEY$/.test(name)) delete process.env[name];
  const doorName = dry ? "anthropic" : "openrouter";
  const ledgerFile = file("ledger.json");
  const previous = !dry && existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, "utf8")) : { calls: [] };
  const spentBefore = previous.calls.reduce((sum, call) => sum + (call.costUsd ?? 0), 0);
  const ledger = createLedger(doorName, dry ? 1000 : GUARD_USD, spentBefore);
  const base = dry ? dryFetcher(scriptedFetcher()) : globalThis.fetch.bind(globalThis);
  const meter = createMeter({ ledgers: { [doorName]: ledger }, fetcher: base, log: (line) => log(line), blocked: ["openai"], ...(dry ? {} : { rewrite: pinOpenRouter }) });
  const uninstall = meter.install();
  const saveLedger = () => writeJson(ledgerFile, { stage: "DM_LAYER_2", door: doorName, pinned: dry ? null : { order: ["anthropic"], allow_fallbacks: false }, ceilingUsd: CEILING_USD, guardUsd: GUARD_USD,
    spentUsd: Number(ledger.spentUsd.toFixed(4)), stopped: meter.stopped, calls: [...previous.calls, ...ledger.calls] });
  const spent = () => `$${ledger.spentUsd.toFixed(2)}`;
  log(`${dry ? "DRY (scripted, $0)" : `PAID through OpenRouter pinned to Anthropic; guard $${GUARD_USD}, ceiling $${CEILING_USD}; spent before $${spentBefore.toFixed(2)}`} — cold estimate $${coldEstimate(sessions, turnsPlanned).toFixed(2)}`);

  // The door, checked once before anything else is paid for: one pinned Claude Haiku 5.5 call (a fraction of a cent).
  if (!dry) {
    const check = await meter.within({ session: "setup", purpose: "door check" }, () => judgeCall({ model: "claude-haiku-5-5", system: "You answer in one word.", user: "Reply with the single word: ok", maxTokens: 20, effort: "low", keys, fetcher: meter.fetch }));
    await meter.drain();
    await saveLedger();
    if (check.error || !String(check.text ?? "").trim()) throw new Error(`the door check failed: ${String(check.error ?? "no text").slice(0, 200)}`);
    log(`door check: ok (served ${check.servedModel ?? "—"}) · ${spent()}`);
  }
  const { openApp, settleBackground } = await import("../../game-player-1/app.mjs");
  const table = await import("../../game-player-1/table.mjs");
  const stateFile = join(scratch, "state.json"), dumpFile = join(scratch, "db.tar.gz");
  const saved = resume && existsSync(stateFile) ? JSON.parse(await readFile(stateFile, "utf8")) : null;
  const database = saved ? async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite({ loadDataDir: new Blob([readFileSync(dumpFile)]) });
    const query = async (sql, params = []) => (await db.query(sql, params)).rows;
    const one = async (sql, params = []) => (await query(sql, params))[0];
    await one("select set_config('request.jwt.claim.sub',$1,false)", [saved.owner]);
    const saves = async (cid, action, payload = {}, user = saved.owner) => (await one("select public.rpg_saves($1,$2,$3,$4::jsonb) result", [user, cid, action, JSON.stringify(payload)])).result;
    return { db, owner: saved.owner, other: null, query, one, saves, fence: (cid) => saves(cid, "fence") };
  } : null;
  const app = await openApp({ keys, fake: false, ...(database ? { database } : {}) });
  app.server.memory = await import(pathToFileURL(join(ROOT, "src", "lib", "server", "memory", "service.ts")).href);
  const run = saved?.run ?? { stage: "DM_LAYER_2", dry, startedAt: new Date().toISOString(), campaign: CAMPAIGN_NAME, plannedSessions: sessions, plannedTurns: turnsPlanned, coldEstimateUsd: Number(coldEstimate(sessions, turnsPlanned).toFixed(2)),
    player: PLAYERS.opus.model, dm: "claude-opus-5-5 writes, claude-opus-5-5 records", door: doorName, setup: null, prep: null, sessions: [], standing: {}, frontMoves: {}, arcs: [], stopped: null };
  const checkpoint = async () => {
    run.spentUsd = Number(ledger.spentUsd.toFixed(4)); run.stopped = meter.stopped;
    await saveLedger();
    await writeJson(file("run.json"), run);
    await mkdir(scratch, { recursive: true });
    await writeFile(dumpFile, Buffer.from(await (await app.f.db.dumpDataDir("gzip")).arrayBuffer()));
    await writeJson(stateFile, { owner: app.owner, run });
  };
  try {
    // The campaign and the DM's prep (the hidden layer; the seed table drawn by the server; the fronts, the villain, the arc).
    if (!run.setup) {
      const made = await meter.within({ session: "setup", purpose: "wizard" }, () => createSyntheticCampaign(app, { log, closed: () => Boolean(meter.stopped) }));
      const prep = await meter.within({ session: "setup", purpose: "prep" }, () => table.prepare(app, made.cid));
      await meter.drain();
      run.setup = { cid: made.cid, heroId: made.heroId, steps: made.steps };
      run.prep = { ...prep, content: await contentState(app, made.cid) };
      log(`prep: layer ${prep.chars} chars; seeds ${run.prep.content.seeds.length} (${["empty", "small", "thread", "big"].map((kind) => `${kind} ${run.prep.content.seeds.filter((row) => row.kind === kind).length}`).join(", ")}); fronts ${run.prep.content.fronts.length}; villain ${run.prep.content.villain ? "on record" : "none"}; act plan ${run.prep.content.actPlan ? `${run.prep.content.actPlan.turns} turns` : "none"} · ${spent()}`);
      await writeJson(file("prep.json"), run.prep.content);
      await checkpoint();
      if (!prep.hasLayer || !run.prep.content.seeds.length) throw new Error("the prep wrote no hidden layer or no seed table — the run stops before the first turn");
    }
    const cid = run.setup.cid;
    for (let s = run.sessions.length + 1; s <= sessions && !meter.stopped; s++) {
      // The session's turns: as planned, fewer when the pace so far says the guard would be passed (never fewer than six).
      const played = run.sessions.reduce((sum, row) => sum + row.turns.length, 0);
      const perTurn = played ? run.sessions.reduce((sum, row) => sum + row.costUsd, 0) / played : COLD.dmTurn + COLD.playerTurn;
      const between = COLD.digest + COLD.notes + (run.arcs.length ? 0 : COLD.arcPrep);
      const room = GUARD_USD - 1.5 - ledger.spentUsd - (sessions - s) * (MIN_TURNS * perTurn + between) - between;
      const turns = Math.max(0, Math.min(turnsPlanned, Math.floor(room / perTurn)));
      if (turns < MIN_TURNS) { run.stopped = `session ${s} not started: about $${perTurn.toFixed(2)} a turn leaves room for ${turns} turns under the guard`; log(`STOP: ${run.stopped}`); break; }
      if (turns < turnsPlanned) log(`session ${s}: ${turns} turns instead of ${turnsPlanned} (pace $${perTurn.toFixed(2)} a turn; guard $${GUARD_USD})`);
      const before = ledger.spentUsd;
      const key = `s${s}`;
      const dm = table.bindTable(app, cid, () => settleBackground(600_000));
      // From the second session on the screen opens with «Previously…» and «Meanwhile…», as the owner's does.
      if (s > 1) {
        const readView = dm.readView;
        let first = true;
        dm.readView = async () => {
          const view = await readView();
          if (!first) return view;
          first = false;
          // The session that just closed (the snapshot's own order is not the order of play: the paid run's third session
          // opened with the first one's recap).
          const closedId = run.sessions.at(-1)?.sessionId;
          const last = view.snapshot.sessions.find((row) => row.id === closedId && row.recap?.trim()) ?? null;
          // The scene the screen opens on (screen.mjs openingText: the current scene, else the last one).
          const ordered = [...view.snapshot.scenes].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
          const shown = ordered.find((row) => row.id === view.snapshot.publicState?.current_scene_id) ?? ordered.at(-1);
          const scenes = view.snapshot.scenes.map((row) => (row === shown && last
            ? { ...row, body: [`Previously: ${last.recap.trim()}`, last.stinger?.trim() ? `Meanwhile… ${last.stinger.trim()}` : "", "Where you left off:", row.body].filter(Boolean).join("\n\n") } : row));
          return { ...view, snapshot: { ...view.snapshot, scenes } };
        };
      }
      log(`session ${s}: ${turns} turns · ${spent()}`);
      const record = await meter.within({ session: key, purpose: "screen" }, () => runSession({ key, table: "A", player: PLAYERS.opus, dm, meter, keys, turns, log: (line) => log(`  ${line}`), system: playerSystem(run.sessions.map(sessionText)),
        onProgress: async (partial) => {
          const turn = partial.turns.at(-1);
          if (turn?.operationId && !run.standing[turn.operationId]) run.standing[turn.operationId] = await standingOf(app, cid).catch(() => ({ place: null, present: [] }));
          if (turn) log(`  ${key} t${turn.k} ${turn.kind ?? ""} ${turn.status ?? ""} · ${spent()}`);
          // Every call is in the ledger file after every turn (a killed process loses none of them).
          await saveLedger().catch(() => {});
        } }));
      await settleBackground(600_000);
      await meter.drain();
      // The session ends («Закончить сессию»): the digest runs — the fronts move, the dispositions are kept, an ended arc is
      // written again — and the next session is opened («Продолжить»).
      const beforeState = await contentState(app, cid);
      const play = await table.readPlay(app, cid);
      const snapshot = await app.server.publicCampaign.readPublicCampaign(cid);
      const sessionId = snapshot.publicState.current_session_id;
      let digest = null;
      if (!meter.stopped) {
        const ended = await meter.within({ session: key, purpose: "digest" }, async () => {
          const result = await app.server.memory.mutateMemory(cid, "end", { requestId: randomUUID(), campaignId: cid, sessionId, expectedRevision: play.revision, timeline: play.timeline });
          await result.run();
          await settleBackground(900_000);
          return result.snapshot;
        });
        await meter.drain();
        const afterState = await contentState(app, cid);
        run.frontMoves[sessionId] = frontMovesBetween(beforeState.fronts, afterState.fronts);
        const closed = (await app.server.publicCampaign.readPublicCampaign(cid)).sessions.find((row) => row.id === sessionId);
        digest = { recap: closed?.recap ?? "", title: closed?.title ?? "", stinger: closed?.stinger ?? "", frontMoves: run.frontMoves[sessionId], arcBefore: beforeState.arc?.n ?? null, arcAfter: afterState.arc?.n ?? null, dispositions: afterState.dispositions };
        if ((afterState.arc?.n ?? 0) > (beforeState.arc?.n ?? 0)) {
          run.arcs.push({ afterSession: s, ended: afterState.arc.history.at(-1), arc: afterState.arc, actPlan: afterState.actPlan, seeds: afterState.seeds, villain: afterState.villain });
          log(`  arc ${beforeState.arc.n} ended (${afterState.arc.history.at(-1)?.how}); arc ${afterState.arc.n} written — for «${afterState.arc.forHook}»`);
        }
        log(`  digest: fronts ${run.frontMoves[sessionId].map((move) => `${move.key} +${move.step} (${move.filled}/${move.segments})${move.landed.length ? " portent" : ""}`).join(", ") || "none"} · ${spent()}`);
        if (s < sessions && !meter.stopped) {
          const boundary = ended.currentBoundary ?? (await app.server.memory.readMemory(cid)).currentBoundary;
          const again = await table.readPlay(app, cid);
          await app.server.memory.mutateMemory(cid, "continue", { requestId: randomUUID(), campaignId: cid, boundaryId: boundary.id, expectedRevision: again.revision, timeline: again.timeline });
        }
      }
      run.sessions.push({ key, sessionId, plannedTurns: turns, turns: record.turns.map((turn) => ({ k: turn.k, kind: turn.kind, status: turn.status, operationId: turn.operationId ?? null, message: turn.message, reply: turn.reply, rolls: turn.rolls, changes: turn.changes, clock: turn.clock ?? null, presses: turn.presses?.length ?? 0 })),
        opening: record.opening, ended: record.ended, note: record.note, after: record.after, errors: record.errors, welfare: record.welfare.filter((row) => row.verdict?.distress).length, digest, costUsd: Number((ledger.spentUsd - before).toFixed(4)) });
      await checkpoint();
      log(`session ${s} done: ${record.turns.length} turns, ended by ${record.ended?.reason ?? "its turns"} · session $${(ledger.spentUsd - before).toFixed(2)} · total ${spent()}`);
      if (record.ended && ["refusal", "welfare", "stopped", "error", "no-check"].includes(record.ended.reason)) { run.stopped = `session ${s} ended by ${record.ended.reason}: ${record.ended.detail ?? ""}`; break; }
    }
    // The journal, the metrics, the layer as it ended.
    const journal = await journalOf(app, cid, { standing: run.standing, frontMoves: run.frontMoves, title: CAMPAIGN_NAME });
    const metrics = contentMetrics(journal);
    await writeJson(file("journal.json"), journal);
    await writeJson(file("metrics.json"), metrics);
    await writeFile(file("metrics.md"), `${metricsMarkdown(metrics)}\n`);
    await writeJson(file("final-layer.json"), await contentState(app, cid));
    run.finishedAt = new Date().toISOString();
    await checkpoint();
    log(`done: ${run.sessions.length} session(s), ${journal.sessions.reduce((sum, row) => sum + row.turns.length, 0)} game turns, ${run.arcs.length} arc end(s) · ${spent()}${meter.stopped ? ` · STOPPED: ${meter.stopped}` : ""}`);
  } catch (error) {
    run.crashed = String(error?.stack ?? error).slice(0, 800);
    log(`FAILED: ${run.crashed}`);
    await saveLedger().catch(() => {});
    await writeJson(file("run.json"), { ...run, spentUsd: Number(ledger.spentUsd.toFixed(4)), stopped: meter.stopped }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await app.close().catch(() => {});
    uninstall();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
