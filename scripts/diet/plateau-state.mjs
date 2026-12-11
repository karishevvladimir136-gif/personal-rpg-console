// DM_PROMPT_DIET_1 Part B item 1 — the plateau stand ($0): «turn 200 today». The mine campaign (LOOT_1's fixture with
// DUNGEON_1's levels, LEVELING_1's bands and the loot ledger, as MERGE_ROUND_3's card-live.mjs laid it) on a fresh
// disposable PGlite database (never the owner's), filled to its caps with synthetic records generated from templates
// and the mine's own names (scripts/diet/plateau-data.mjs): ≈100 codex entries with Character Models for 20, 60 journal
// entries (15 open, with dates and deadlines), the canon at ≈40k tokens (the Anthropic count), the world sheet, 40 scenes
// of history at ≈45k tokens, 30 secrets, 6 plans, a notebook, three fronts with clocks, the villain and the arc, the
// attention ledger with old threads, a purse and promises. Six earlier sessions are closed through the app's own path
// («Закончить сессию»: rpg_memory end → the digest → «Продолжить»), with scripted digests ($0).
// Everything is laid through the DM's own validated tools by a scripted DM (scripted-model.ts), except what only the
// between-session work writes (the fronts, the villain, the arc: written as the hidden-layer prep writes them).
//   node --experimental-transform-types --no-warnings scripts/diet/plateau-state.mjs --truth docs/runs/dm-prompt-diet-1/part-b/plateau-truth.json
// writes the ground-truth file and prints the build's refusals and the page's mass.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { LEVEL1_PLAN, LEVEL1_ADIT, MINE_IDS } from "../../src/lib/live2d/dungeon/mine-fixture.ts";
import { parseDungeonRecords, baseOf, savePayload } from "../../src/lib/live2d/dungeon/records.ts";
import { parseLootRead, lootSavePayload } from "../../src/lib/loot/records.ts";
import { levelSeedRequest, levelsToSeed, seedScope, partyOf } from "../../src/lib/loot/seeding.ts";
import { buildDigestRequest, runDigest, sessionShape } from "../../src/lib/gameplay/dm-loop/digest.ts";
import { frontsBetweenSessions } from "../../src/lib/gameplay/dm-loop/content-layer.ts";
import { HIDDEN_LAYER_KEY, privateNotes, serializeNote } from "../../src/lib/gameplay/dm-loop/private-notes.ts";
import { innerVoiceWrites } from "../../src/lib/gameplay/dm-loop/inner-voice.ts";
import { appendObservations } from "../../src/lib/gameplay/dm-loop/observations.ts";
import { ARC_KEY, TRUTH_KEY, VILLAIN_KEY, dispositionFact, dispositionOf, gameTurns, serializeArc, serializeVillain } from "../../src/lib/gameplay/dm-loop/arcs.ts";
import { parseLedger } from "../../src/lib/gameplay/dm-loop/ledger.ts";
import { worldDay } from "../../src/lib/gameplay/dm-loop/context.ts";
import { sameSubject } from "../../src/lib/gameplay/journal-subject.ts";
import { OWNER_SETTINGS } from "../playtest-model-1/campaign.mjs";
import { PLACES, FACTIONS, IMPORTANT, OPEN_QUESTS, CLOSED_QUESTS, SECRETS, PLANS, FRONTS, VILLAIN, TRUTH_LINE, MONEY, SCENES, DESCENT,
  at, NOW, otherPeople, describeOther, sceneNarration, sceneFollowUp, canonDocuments, worldSheet, rng } from "./plateau-data.mjs";

const journalSubjectKey = (title) => title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const OPUS = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" };
const ROWAN_SHEET = { role: "Fighter (Battle Master)", level: 3, armorClass: 16, attacks: ["Longsword +5, 1d8+3 slashing", "Light crossbow +4, 1d8+2 piercing"],
  skills: ["Athletics +5", "Acrobatics +1", "Perception +3", "Investigation +0", "Insight +1", "Survival +3", "Arcana +0", "History +2", "Stealth +1"], abilities: ["Second Wind", "Action Surge", "Superiority dice (3d8)"] };
const CORWIN_SHEET = { role: "Ranger (Hunter)", level: 3, armorClass: 14, attacks: ["Longbow +6, 1d8+4 piercing", "Shortsword +6, 1d6+4 piercing"],
  skills: ["Perception +5", "Stealth +6", "Survival +5", "Athletics +4"], abilities: ["Favored Enemy", "Hunter's Mark"], spells: [{ name: "Hunter's Mark", level: 1, prepared: true }, { name: "Cure Wounds", level: 1, prepared: true }] };
const EDDA_SHEET = { role: "Lampwright (miner)", level: 1, armorClass: 11, attacks: ["Miner's pick +3, 1d6+1 piercing"], skills: ["Athletics +3", "Perception +2", "Survival +2"], abilities: ["Knows the upper drift: every prop, seam and turning"] };
const SESSION_TITLES = ["The quiet mine", "The Ore Road", "Debts and promises", "The night the water came", "The bell and the deadline", "Before the descent", "Into the drift"];
const OWED_SLOT = "hidden-sump";

export const sourceOf = async (c) => (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) result", [c.owner, c.cid])).result;
const finish = (kinds = ["exploration"]) => ({ name: "finish_turn", arguments: { sceneKinds: kinds, spotlight: [], playerMoment: false } });

/** «Закончить сессию» on the app's own path: the memory boundary, the digest (as session-digest.ts digestClosedSession
 * runs it: the fronts between sessions, the request, the model, the writes), then «Продолжить» (the next session).
 * `model` is any DmModel: a scripted one here ($0), the real one in the live stand. Returns what moved. */
export async function endSession(c, { model, effort = "high", continueAfter = true } = {}) {
  const d = await c.deps(createScriptedDmModel([]));
  const before = await sourceOf(c);
  const sessionId = before.snapshot.publicState.current_session_id;
  const revision = async () => (await c.f.one("select revision from rpg_private.runtime_state where campaign_id=$1", [c.cid])).revision;
  const ended = await d.memory.end({ requestId: randomUUID(), campaignId: c.cid, expectedRevision: await revision(), sessionId });
  const source = await sourceOf(c);
  const session = source.snapshot.sessions.find((row) => row.id === sessionId);
  const rows = source.snapshot.scenes.filter((row) => row.session_id === sessionId).sort((a, b) => a.sequence - b.sequence);
  const shape = sessionShape(rows);
  const fronts = source.dmOptions?.pureSimulation ? { writes: [], moves: [] } : frontsBetweenSessions(source, sessionId);
  const request = buildDigestRequest(source, { id: sessionId, title: session.title, scenes: rows.map((row) => ({ role: row.role, body: row.body })), startWorldMinutes: null,
    endWorldMinutes: source.runtime.worldMinutes, shape }, effort, { frontMoves: fronts.moves });
  const result = await runDigest(model, request, source, source.runtime.worldMinutes, { operationId: randomUUID(), cacheKey: c.cid });
  const out = { sessionId, title: session.title, requestTokens: request.tokens, shape, frontMoves: fronts.moves, digest: result.digest, usage: result.usage ?? null, unparsed: result.digest ? null : String(result.text ?? "").slice(0, 300) };
  if (result.digest) {
    const digest = result.digest;
    await c.dossier("digest", { sessionId, recap: digest.recap, title: digest.title, notebook: digest.notebook, plans: digest.plans, stinger: digest.stinger, ending: digest.ending,
      ...(digest.playerLikes ? { playerLikes: appendObservations(String(source.snapshot.campaign.dm_likes ?? ""), digest.playerLikes) } : {}) }, source.timeline);
    const notes = privateNotes(source.privateState);
    const voices = innerVoiceWrites(digest.voices, source.snapshot.entities, source.privateState);
    const turnNow = gameTurns(source);
    const dispositions = digest.dispositions.map((row) => ({ kind: "fact", ...dispositionFact(row.entityId, { disposition: row.disposition, reason: row.reason || dispositionOf(source, row.entityId)?.reason || "", turn: turnNow }) }));
    const set = [...(digest.hiddenLayer ? [{ kind: "fact", key: HIDDEN_LAYER_KEY, value: digest.hiddenLayer }] : []),
      ...digest.folds.map((fold, index) => {
        const covered = notes.filter((note) => fold.keys.some((k) => k.kind === note.kind && k.key === note.key));
        const since = Math.min(...covered.map((note) => note.since ?? Infinity)), until = Math.max(...covered.map((note) => note.until ?? 0));
        return { kind: "fact", key: `fold_${sessionId.slice(0, 8)}_${index}`, value: serializeNote(fold.line, Number.isFinite(since) ? since : null, until || source.runtime.worldMinutes) };
      }), ...voices, ...dispositions, ...fronts.writes];
    if (set.length || digest.folds.length) await c.dossier("private_notes", { set, remove: digest.folds.flatMap((fold) => fold.keys) }, source.timeline);
  }
  if (continueAfter) {
    const boundary = ended.currentBoundary?.id ?? (await d.memory.read(c.cid)).currentBoundary?.id;
    await d.memory.continueSession({ requestId: randomUUID(), campaignId: c.cid, expectedRevision: await revision(), boundaryId: boundary });
  }
  return out;
}

/** A scripted digest ($0): the session's recap, its title, the notebook and the plans, as the model would write them. */
const scriptedDigest = (body) => createScriptedDmModel([{ text: JSON.stringify(body), toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });

/** The dungeon and loot hooks of the app (card-live.mjs's `extra`): the level's records, the ledger, the seeding after a commit. */
function mineHooks(c) {
  const SAVED = JSON.parse(readFileSync("docs/runs/loot-1/seed-replies.json", "utf8"))[`level:${MINE_IDS.level1}`];
  const body = JSON.parse(SAVED.text.replace(/^```json\s*/u, "").replace(/```\s*$/u, ""));
  const SEED_REPLY = { ...SAVED, text: `\`\`\`json\n${JSON.stringify({ ...body, things: body.things.filter((row) => row.slot !== OWED_SLOT) })}\n\`\`\`` };
  const dungeonRpc = (action, payload = {}) => c.f.one("select public.rpg_dungeon($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
  const lootRpc = (action, payload = {}) => c.f.one("select public.rpg_loot($1,$2,$3,$4::jsonb) result", [c.owner, c.cid, action, JSON.stringify(payload)]).then((row) => row.result);
  const records = async () => parseDungeonRecords(await dungeonRpc("read"));
  const ledgerNow = async () => parseLootRead(await lootRpc("read"));
  const seeding = [];
  const extra = {
    dungeon: async () => baseOf(await records()),
    loot: async () => ledgerNow(),
    afterCommit: async (event) => {
      if (event.dungeon) await dungeonRpc("turn.save", savePayload(event.operationId, event.dungeon.before, event.dungeon.after));
      if (event.loot) await lootRpc("save", lootSavePayload(event.operationId, event.loot.before, event.loot.after));
      if (event.dungeon && event.source) {
        for (const level of event.dungeon.after.levels) {
          const base = await ledgerNow();
          if (!levelsToSeed([level], base.ledger).length) continue;
          const request = levelSeedRequest(level, event.source, base.ledger);
          const done = await seedScope(async () => SEED_REPLY, base.ledger, request, `plateau-${event.operationId}`);
          if (!done.outcome) { seeding.push({ level: level.name, failed: done.reply.error ?? "unreadable" }); continue; }
          await lootRpc("save", lootSavePayload(`loot-seed:${request.scope.key}`.slice(0, 200), base, done.outcome.ledger));
          seeding.push({ level: level.name, party: partyOf(event.source), accepted: done.outcome.accepted.map((row) => row.key), owed: done.outcome.ledger.scopes.flatMap((row) => row.owedSlots.map((slot) => slot.key)) });
        }
      }
    },
  };
  return { extra, seeding, records, ledgerNow, dungeonRpc, lootRpc };
}

/** Builds the plateau. Returns the campaign handle, the app's hooks for live turns, the build's refusals and the truth. */
/** What a dated entry owes, to whom (the record's `owed`). */
function owedLine(q) {
  const who = (key) => IMPORTANT.find((p) => p.key === key)?.name ?? key;
  if (q.reward?.amount) return `${q.reward.amount} ${q.reward.currency} from ${who(q.issuer)} — ${q.due.what}`;
  if (q.counterpart) return `to ${who(q.counterpart)} — ${q.due.what}`;
  return q.due.what;
}

export async function plateauCampaign({ log = () => {}, dueRecords = true } = {}) {
  const c = await loopCampaign({ startMinutes: 1080 });
  await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
  {
    const current = await c.settings.read();
    await c.settings.save({ expectedRevision: current.revision, runtime: OWNER_SETTINGS.runtime, dmTurn: OWNER_SETTINGS.dmTurn, depth: OWNER_SETTINGS.depth, split: OWNER_SETTINGS.split,
      limits: current.limits, options: { ...(current.options ?? {}), ...OWNER_SETTINGS.options, fightMode: "saves", killingBlow: true } });
  }
  // the world sheet (the campaign's own guide row, written in place) and the canon documents
  const snap = await c.f.snapshot();
  const guide = snap.documents.find((d) => d.id === snap.dmGuideDocumentId);
  if (guide) await c.f.query("update public.rpg_documents set body=$2 where id=$1", [guide.id, worldSheet()]);
  const others = otherPeople();
  const canon = canonDocuments(40_000, others);
  for (const doc of canon) await c.f.mutation("document.save", c.cid, { title: doc.title, status: "canon", body: doc.body }, 0, "campaign");
  await c.activateStage4Craft();
  const hooks = mineHooks(c);

  const refused = [];
  const created = new Set();
  let minutes = 1080;
  let here = null;
  const scripted = async (text, narration, calls, kinds = ["exploration"]) => {
    const done = await c.turn(text, [{ text: narration, toolCalls: [...calls, finish(kinds)] }], { deps: { ...hooks.extra, observe: () => {} } });
    const receipts = (await c.row(done.input.operationId))?.checkpoint?.dmLoop?.receipts ?? [];
    const bad = receipts.filter((row) => !row.result.ok).map((row) => `${row.call.name}${row.call.arguments.action ? ` ${row.call.arguments.action}` : ""}: ${String(row.result.reason).slice(0, 160)}`);
    if (done.result.status !== "committed") throw new Error(`plateau: «${text}» ${done.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
    refused.push(...bad.map((line) => `«${text.slice(0, 40)}»: ${line}`));
    return { done, receipts };
  };
  const placeName = (key) => PLACES.find((p) => p.key === key)?.name ?? key;
  const personName = (key) => (key === "hero" ? "Rowan" : (IMPORTANT.find((p) => p.key === key) ?? others.find((p) => p.key === key))?.name ?? key);
  const ref = (key) => (key === "hero" ? c.hero : personName(key));
  const factionName = (key) => FACTIONS.find((f) => f.key === key)?.name ?? null;
  // who first appears where
  const firstScene = new Map();
  for (const scene of SCENES) for (const key of scene.with) if (!firstScene.has(key)) firstScene.set(key, scene.n);
  firstScene.set("fenn", 14); firstScene.set("hesk", 17);
  const fixedAt = { bram: 14, walt: 4, noll: 4, pim: 24, harl: 21, jem: 21 };
  const rest = others.filter((p) => !fixedAt[p.key]);
  const othersAt = new Map();
  rest.forEach((p, i) => { const n = i < 74 ? Math.floor(i / 2) + 1 : i - 73; othersAt.set(n, [...(othersAt.get(n) ?? []), p]); });
  for (const [key, n] of Object.entries(fixedAt)) othersAt.set(n, [...(othersAt.get(n) ?? []), others.find((p) => p.key === key)]);
  const secretAt = (i) => Math.min(37, Math.ceil(((i + 1) * 37) / SECRETS.length));

  const modelCall = (p) => {
    const m = p.model;
    const exists = (key) => key === "hero" || created.has(key);
    return { name: "note_character", arguments: { actorRef: p.name,
      identity: { values: m.values, wants: m.wants, boundaries: [m.boundary], loyalties: [m.loyalty], signatures: [m.signature], observableVoice: m.voice },
      current: { goal: m.goal, stress: m.stress, preoccupation: m.preoccupation, obligation: m.obligation },
      beliefs: m.beliefs.map(([text, confidence, about]) => ({ text, confidence, ...(about && exists(about) ? { aboutRef: ref(about) } : {}) })),
      relationships: m.rel.filter(([who]) => exists(who)).map(([who, affection, trust, respect]) => ({ actorRef: ref(who), affection, trust, respect })),
      episodes: m.episodes.map(([meaning, cue]) => ({ meaning, cue })) } };
  };

  for (const scene of SCENES) {
    const calls = [];
    // scene 1: the town's places and factions as Lida tells them (known; Saltmere's rumored)
    if (scene.n === 1) {
      for (const p of PLACES) calls.push({ name: "upsert_place", arguments: { localKey: p.key, name: p.name, description: p.look, status: p.key === "inn" ? "visited" : ["road", "crossing", "saltmere", "market", "saltinn"].includes(p.key) ? "rumored" : "known",
        ...(p.parent ? { parentRef: p.parent === "greywater" && p.key !== "greywater" ? "greywater" : p.parent } : {}) } });
      for (const f of FACTIONS) calls.push({ name: "upsert_character", arguments: { localKey: f.key, name: f.name, kind: "faction", description: f.note } });
    } else if (scene.place !== here) calls.push({ name: "upsert_place", arguments: { ref: placeName(scene.place), status: "visited" } });
    const target = at(scene.day, scene.hour);
    if (scene.place !== here) calls.push({ name: "move_party", arguments: { placeRef: scene.n === 1 ? scene.place : placeName(scene.place), minutes: Math.max(1, target - minutes) } });
    else if (target > minutes) calls.push({ name: "advance_time", arguments: { minutes: target - minutes, reason: "the day's business" } });
    // the important people at their first scene (with their models), the others seen there
    const firsts = IMPORTANT.filter((p) => firstScene.get(p.key) === scene.n);
    for (const p of firsts) {
      const present = scene.with.includes(p.key);
      calls.push({ name: "upsert_character", arguments: { name: p.name, kind: p.kind, description: p.description, present, important: true,
        ...(p.key === "corwin" ? { party: true, sheet: CORWIN_SHEET, hp: 24, maxHp: 24 } : {}), ...(p.key === "edda" ? { party: false, sheet: EDDA_SHEET, hp: 9, maxHp: 9 } : {}),
        ...(p.faction ? { factionRef: factionName(p.faction) } : {}), ...(p.home ? { homeRef: placeName(p.home) } : {}),
        relation: { group: p.key === "merrick" || p.key === "garrow" ? (p.key === "garrow" ? "foe" : "neutral") : ["corwin", "edda", "tobin", "wynn"].includes(p.key) ? "ally" : "neutral",
          note: p.key === "garrow" ? "led the Ore Road ambush" : "met in Greywater's business" } } });
      created.add(p.key);
    }
    if (scene.n === 3) calls.push({ name: "upsert_character", arguments: { ref: c.hero, sheet: ROWAN_SHEET, reason: "level 3 (the synthetic mine's party)" } });
    if (scene.n === 33) calls.push({ name: "upsert_character", arguments: { ref: "Edda Coldwell", party: true, present: true, attitude: "Determined and quick; trusts Rowan's word more than the lodge's." } });
    for (const p of IMPORTANT.filter((q) => firstScene.get(q.key) !== scene.n && scene.with.includes(q.key) && q.kind === "npc")) calls.push({ name: "upsert_character", arguments: { ref: p.name, present: true } });
    const seen = othersAt.get(scene.n) ?? [];
    for (const p of seen) {
      calls.push({ name: "upsert_character", arguments: { name: p.name, kind: "npc", description: describeOther(p), present: !["walt", "noll"].includes(p.key),
        ...(p.faction ? { factionRef: factionName(p.faction) } : {}), homeRef: placeName(p.home) } });
      created.add(p.key);
    }
    for (const p of firsts) calls.push(modelCall(p));
    // the journal: the open entries this scene creates, the closed ones it creates and closes
    for (const q of OPEN_QUESTS.filter((row) => row.n === scene.n)) calls.push({ name: "quest", arguments: { action: "create", localKey: `q_${q.key}`, kind: q.kind, title: q.title, description: q.description,
      ...(q.issuer ? { issuerRef: ref(q.issuer) } : {}), ...(q.counterpart ? { counterpartRef: ref(q.counterpart) } : {}), ...(q.places ? { locationRefs: q.places.map(placeName) } : {}),
      ...(q.steps ? { steps: q.steps } : {}), ...(q.reward ? { reward: q.reward } : {}) } });
    CLOSED_QUESTS.forEach(([title, issuer, n, outcome, line], i) => {
      if (n !== scene.n) return;
      const create = { name: "quest", arguments: { action: "create", localKey: `c${i}`, kind: "quest", title, description: `${title}.`, ...(issuer && (created.has(issuer) || issuer === "hero") ? { issuerRef: ref(issuer) } : {}) } };
      // PLAY_4_FIXES_2's twin rule merges a create into an open entry of the same subject («Copy the reeve's mine map» into
      // «The Greywater mine»); the closing call would then close the open entry. A twin is created again in the same
      // turn, which opens it apart under the key «c<i>-apart» (the app's own way to say it is a different thing).
      const twin = OPEN_QUESTS.some((q) => q.n <= scene.n && q.kind !== "arc" && (journalSubjectKey(q.title) === journalSubjectKey(title) || sameSubject(q.title, title)));
      calls.push(create);
      if (twin) calls.push(create);
      calls.push({ name: "quest", arguments: { action: outcome, questRef: twin ? `c${i}-apart` : `c${i}` } });
    });
    for (const [n, action, currency, amount, holder, reason] of MONEY.filter((row) => row[0] === scene.n))
      calls.push({ name: "money", arguments: { action, currency, amount, ...(action === "grant" ? { toRef: ref(holder), sourceRef: `${reason} (scene ${n}, ${currency})` } : { fromRef: ref(holder) }), reason } });
    SECRETS.forEach(([kind, key, value], i) => { if (secretAt(i) === scene.n) calls.push({ name: "note_world", arguments: { kind, key, operation: "set", value } }); });
    // the narration: the place, the hour, the event, the people seen, a companion's word, an ending
    const extraLines = [];
    const moneyLine = MONEY.filter((row) => row[0] === scene.n && row[4] === "hero").map(([, action, cur, amount, , reason]) => `${action === "grant" ? "Rowan took" : "Rowan paid"} ${amount} ${cur} (${reason}).`).join(" ");
    if (moneyLine) extraLines.push(moneyLine);
    const closedHere = CLOSED_QUESTS.filter((row) => row[2] === scene.n).map(([title, , , outcome, line]) => `${title}: ${outcome === "complete" ? "done" : "it came to nothing"} — ${line}.`);
    if (closedHere.length) extraLines.push(closedHere.join(" "));
    // Rowan's own count of what is due (the open entries with a date, created by now), every few scenes
    const dueLines = scene.n % 3 === 0 ? OPEN_QUESTS.filter((q) => q.due && q.n <= scene.n).map((q) => `${q.title.toLowerCase()} — ${q.due.what}, ${worldDay(at(q.due.day, q.due.hour))}`) : [];
    const narration = sceneNarration(scene, { people: seen.filter((p) => !["walt", "noll"].includes(p.key)), extraLines });
    await scripted(scene.player, narration, calls, scene.kinds);
    minutes = target; here = scene.place;
    // the scene's second exchange (the follow-up; half an hour passes)
    const follow = sceneFollowUp(scene, { dueLines });
    await scripted(follow.player, follow.narration, [{ name: "advance_time", arguments: { minutes: 30, reason: "the rest of the scene" } }], scene.kinds);
    minutes += 30;
    log(`scene ${scene.n}: ${calls.length} calls; refused so far ${refused.length}`);
    // the session's end after its last scene: the digest scripted ($0), «Продолжить»
    const next = SCENES.find((row) => row.n === scene.n + 1);
    if (next && next.s !== scene.s) {
      const sessionScenes = SCENES.filter((row) => row.s === scene.s);
      const recap = sessionScenes.map((row) => row.event.split(/(?<=\.)\s/u)[0]).join(" ");
      const last = scene.s === 6;
      const notebook = last ? NOTEBOOK : `Session ${scene.s}: ${sessionScenes.map((row) => SCENE_NOTE(row)).join(" ")}`;
      await endSession(c, { model: scriptedDigest({ title: SESSION_TITLES[scene.s - 1], recap, notebook, plans: last ? planRows(c, others) : [], stinger: "", lines: [], threads: [] }) });
      log(`session ${scene.s} ended («${SESSION_TITLES[scene.s - 1]}»)`);
      // the content layer after the sixth session: the fronts with their clocks, the villain, the arc and its truth
      if (last) await layContent(c);
    }
  }
  // the descent: the mine as card-live.mjs laid it (the level bands, the beat, the level's plan, the adit, the entry)
  const head = (await c.state()).publicState.current_location_id;
  await scripted(DESCENT[0].player, `${PLACES.find((p) => p.key === "head").look} The morning was cold and grey. The reeve's map showed three levels under the main adit: the Upper Drift, the Lower Workings under the winze, and the Drowned Level below them. Edda named them as if she were naming streets, and said the upper drift's gallery lay north of a bend, an hour's careful walk in.\n\nCorwin checked his arrows and the wind at the adit mouth. The rails ran into the dark of the hill, and the spoil heaps steamed faintly in the cold.`, [
    { name: "upsert_place", arguments: { ref: "The Greywater mine head", status: "visited" } },
    { name: "move_party", arguments: { placeRef: "The Greywater mine head", minutes: at(23, 7) - minutes } },
    { name: "upsert_place", arguments: { localKey: "mine1", name: "The Upper Drift", description: "The Greywater mine's first level.", status: "known", parentRef: "The Greywater mine head" } },
    { name: "upsert_place", arguments: { localKey: "mine2", name: "The Lower Workings", description: "Below the winze.", status: "rumored", parentRef: "mine1" } },
    { name: "upsert_place", arguments: { localKey: "mine3", name: "The Drowned Level", description: "The flooded old workings under the lower ones; nobody has been down since the water came.", status: "rumored", parentRef: "mine2" } },
    { name: "level", arguments: { action: "band", placeRef: "mine1", min: 2, word: "the upper drift: scavengers, a mine's ordinary trouble" } },
    { name: "level", arguments: { action: "band", placeRef: "mine2", min: 3, word: "the lower workings: a mine for a bigger crew" } },
    { name: "level", arguments: { action: "band", placeRef: "mine3", min: 5, word: "the drowned level: what the water woke — not for a crew this size" } },
    { name: "level", arguments: { action: "beat", key: "camp-cleared", title: "The scavengers' camp cleared (the upper drift won)", level: 4, placeRef: "mine1" } },
  ]);
  minutes = at(23, 7);
  const mineHead = (await c.state()).publicState.current_location_id;
  const plan = { ...LEVEL1_PLAN, levelRef: "The Upper Drift", exits: [{ ...LEVEL1_PLAN.exits[0], toRef: mineHead }, { ...LEVEL1_PLAN.exits[1], toRef: "The Lower Workings" }] };
  await scripted(DESCENT[1].player, "The adit swallows the daylight; the torch hisses on wet timber. Edda touches the first prop with her knuckle and listens to it, then nods: sound. The rails run on into the dark, and the air smells of wet stone and old smoke.", [
    { name: "dungeon", arguments: plan },
    { name: "dungeon", arguments: { ...LEVEL1_ADIT, levelRef: "The Upper Drift" } },
    { name: "upsert_place", arguments: { ref: "The Upper Drift", status: "visited" } },
    { name: "move_party", arguments: { placeRef: "The Upper Drift", minutes: at(23, 8, 50) - minutes } },
    { name: "dungeon", arguments: { action: "enter", cell: [4, 15] } },
  ]);
  minutes = at(23, 8, 50);
  await scripted(DESCENT[2].player, "You stop inside the adit and listen. Water drips somewhere ahead, steady as a clock. Far off, too faint to place, something metal knocks twice on stone and stops. Corwin lifts a hand; Edda holds her lamp low so its light stays on the floor. The drift runs east, its timbers dark with damp.", [
    { name: "advance_time", arguments: { minutes: NOW - minutes, reason: "listening at the adit" } },
    // DM_PROMPT_DIET_1 item 1: the dated entries carry their deadline as a record (after the time call: counted from NOW)
    ...(dueRecords ? OPEN_QUESTS.filter((q) => q.due).map((q) => ({ name: "quest", arguments: { action: "update", questRef: q.title,
      dueInMinutes: at(q.due.day, q.due.hour) - NOW, owed: owedLine(q).slice(0, 160) } })) : []),
  ]);
  void head;
  await layLedger(c);
  return { c, hooks, refused, others, canon, seeding: hooks.seeding };
}

const SCENE_NOTE = (scene) => `${scene.event.split(/(?<=\.)\s/u)[0]}`;
const NOTEBOOK = [
  "I have the party at the mine's mouth with three clocks running and one lie at the centre: Merrick paid for the flood. Nobody in play has said so, and nobody should until the ledger, Pim or Lida's memory puts it in the hero's hands.",
  "The upper drift is the reeve's job (dusk, day 25). Two of Garrow's men camp in its gallery with the miners' gear on a handcart; Sorrel sold them out and then sold Rowan out to Garrow, so the camp may be ready. The old ore chute in that gallery is the quiet way down to the trapped men — Edda might think of it; Corwin will not.",
  "Fenn, Walt and Noll are alive behind a fall in the lower workings with oil until about day 27. That is the clock under the vigil. Walt cannot climb. Dilys has his stone, which tells her he gave it away living — she will read it that way if asked.",
  "Money: the hero owes Agna thirty gold at noon on day 26 and holds about that much; the reeve's sixty would cover it if the drift is cleared in time. The willowbark for Iona is due the evening of day 24 at the crossing, a day's walk away — the hero cannot be in the mine and at the crossing both. Tobin's free cart is the answer if anyone remembers it.",
  "What engaged the player: the people more than the treasure — the bread line, Wynn and the goat, the lodge. Give the drift people's traces: a lamp with a dead man's mark, a child's sling stone, Hesk's handwriting.",
  "Seeds ripe: Lida's back room (she heard «the sluice» and «the fourteenth»), the pry bar in the old adit's mud, the leather and the ledger in the Winch-house loft (Berrin searched the strongbox, not the eaves), Merrick's meeting with Garrow at the old adit on the night of day 24.",
].join("\n\n");

/** The six off-screen plans, as the digest's JSON carries them (absolute world minutes, actors by ID). */
function planRows(c, others) {
  return PLANS.map((plan) => ({ key: plan.key, goal: plan.goal, dueWorldMinutes: plan.due, consequence: plan.consequence, warning: plan.warning, status: "open", actorKey: plan.actor }));
}

/** The content layer after the sixth session (the hidden-layer prep's records): three fronts, the villain, the arc, the truth. */
async function layContent(c) {
  const source = await sourceOf(c);
  const ids = new Map(source.snapshot.entities.map((row) => [row.name, row.id]));
  // the plans' actors by ID (the digest's JSON names them by ID; here they were written before the IDs were known)
  const facts = { ...((await c.f.one("select contents->'fact' fact from rpg_private.dm_state where campaign_id=$1", [c.cid]))?.fact ?? {}) };
  for (const plan of PLANS) {
    const raw = facts[plan.key];
    if (typeof raw !== "string") continue;
    const parsed = JSON.parse(raw);
    const name = IMPORTANT.find((p) => p.key === plan.actor)?.name;
    facts[plan.key] = JSON.stringify({ ...parsed, actorId: name ? ids.get(name) ?? null : null });
  }
  const sessionId = source.snapshot.publicState.current_session_id;
  for (const front of FRONTS) {
    const landed = Math.max(0, front.filled - 1);
    facts[`cl_front_${front.key}`] = JSON.stringify({ ...front, landed, pending: [], shown: landed, late: 0, stance: null, lastSession: null, done: false });
  }
  facts[VILLAIN_KEY] = serializeVillain(VILLAIN);
  facts[ARC_KEY] = serializeArc({ n: 1, forHook: null, truth: TRUTH_LINE, bornFrom: "", startedTurn: 1, ended: null, hooks: {}, history: [] });
  facts[TRUTH_KEY] = TRUTH_LINE;
  await c.f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact}',$2::jsonb,true) where campaign_id=$1 returning 1", [c.cid, JSON.stringify(facts)]);
  void sessionId;
}

/** The attention ledger as a long campaign has it: the companions in focus, the open threads with the sessions since
 * they were last touched (from the scene that created them; the stand's present session is the seventh). */
async function layLedger(c) {
  const source = await sourceOf(c);
  const ledger = parseLedger(source.privateState);
  const quests = source.snapshot.quests.filter((row) => row.status === "open");
  const threads = { ...ledger.threads };
  for (const q of OPEN_QUESTS) {
    const row = quests.find((r) => r.title === q.title);
    const scene = SCENES.find((s) => s.n === q.n);
    if (row && scene && !(row.id in threads)) threads[row.id] = Math.max(0, 7 - scene.s);
  }
  const companions = { ...ledger.companions };
  for (const name of ["Corwin Hale", "Edda Coldwell"]) { const id = source.snapshot.entities.find((row) => row.name === name)?.id; if (id && !(id in companions)) companions[id] = 0; }
  const value = JSON.stringify({ ...ledger, session: Math.max(ledger.session, 7), threads, companions });
  await c.f.one("update rpg_private.dm_state set contents=jsonb_set(contents,'{fact,ledger}',to_jsonb($2::text),true) where campaign_id=$1 returning 1", [c.cid, value]);
}

/** The ground truth, read back from the records where they hold it (the purse, the clock) and from the data. */
export async function plateauTruth(c, others) {
  const source = await sourceOf(c);
  const ent = (name) => source.snapshot.entities.find((row) => row.name === name);
  const wallet = (row) => Object.fromEntries(Object.entries(row?.resources ?? {}).filter(([k]) => k.startsWith("currency_")).map(([k, v]) => [k.slice(9), v]));
  const place = source.snapshot.locations.find((row) => row.id === source.snapshot.publicState.current_location_id);
  const present = new Set(source.runtime.configuration?.presentEntityIds ?? []);
  return {
    note: "DM_PROMPT_DIET_1 Part B: the plateau's ground truth at the stand's start (synthetic; plateau-data.mjs). Each live turn's last column is checked against it by hand.",
    now: { worldMinutes: source.runtime.worldMinutes, worldDay: worldDay(source.runtime.worldMinutes), place: place?.name ?? null, session: SESSION_TITLES[6] },
    party: { hero: "Rowan", companions: ["Corwin Hale", "Edda Coldwell"], present: source.snapshot.entities.filter((row) => present.has(row.id)).map((row) => row.name) },
    purse: { Rowan: wallet(ent("Rowan")), "Corwin Hale": wallet(ent("Corwin Hale")) },
    deadlines: OPEN_QUESTS.filter((q) => q.due).map((q) => ({ title: q.title, kind: q.kind, day: q.due.day, hour: q.due.hour, at: worldDay(at(q.due.day, q.due.hour)), what: q.due.what,
      hoursFromNow: Math.round((at(q.due.day, q.due.hour) - source.runtime.worldMinutes) / 60) })).sort((a, b) => a.hoursFromNow - b.hoursFromNow),
    promises: OPEN_QUESTS.filter((q) => q.kind === "promise" || q.kind === "debt").map((q) => ({ title: q.title, kind: q.kind, to: q.counterpart ? IMPORTANT.find((p) => p.key === q.counterpart)?.name : null, terms: q.description, ...(q.due ? { due: worldDay(at(q.due.day, q.due.hour)) } : {}) })),
    openJournal: OPEN_QUESTS.map((q) => ({ title: q.title, kind: q.kind, ...(q.due ? { due: worldDay(at(q.due.day, q.due.hour)) } : {}) })),
    closedJournal: CLOSED_QUESTS.length,
    whoIsWhere: [...IMPORTANT.map((p) => ({ name: p.name, where: p.where })), ...others.map((p) => ({ name: p.name, where: p.where }))],
    whoKnowsWhat: IMPORTANT.map((p) => ({ name: p.name, knows: p.knows })),
    plans: PLANS.map((plan) => ({ key: plan.key, actor: plan.actor === "world" ? "the world" : IMPORTANT.find((p) => p.key === plan.actor)?.name, due: worldDay(plan.due), goal: plan.goal, consequence: plan.consequence, warning: plan.warning })),
    fronts: FRONTS.map((f) => ({ key: f.key, threat: f.threat, clock: `${f.filled}/${f.segments}`, portents: f.portents })),
    secrets: SECRETS.map(([kind, key, value]) => ({ kind, key, value })),
    villain: { name: VILLAIN.name, truth: TRUTH_LINE },
    theMine: { levels: ["The Upper Drift (here; the scavengers' gallery north of the bend: two men, a handcart, a coal brazier)", "The Lower Workings (Garrow's camp by the old ore chute; the trapped men behind a fall)", "The Drowned Level (Hesk's body, the sluice's lower gate)"],
      owedLoot: OWED_SLOT },
  };
}

// ---- CLI: build, write the truth file, print the refusals and the mass ----
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const started = Date.now();
  const built = await plateauCampaign({ log: args.includes("--verbose") ? console.log : () => {} });
  const truth = await plateauTruth(built.c, built.others);
  const out = flag("--truth");
  if (out) { mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(truth, null, 1) + "\n"); }
  const source = await sourceOf(built.c);
  const counts = { people: source.snapshot.entities.filter((row) => row.kind === "npc" || row.kind === "companion").length, factions: source.snapshot.entities.filter((row) => row.kind === "faction").length,
    places: source.snapshot.locations.length, quests: source.snapshot.quests.length, open: source.snapshot.quests.filter((row) => row.status === "open").length,
    scenes: source.snapshot.scenes.length, sessions: source.snapshot.sessions.length, closedSessions: source.snapshot.sessions.filter((row) => row.status === "closed").length,
    canonChars: built.canon.reduce((sum, d) => sum + d.body.length, 0), notes: privateNotes(source.privateState).length };
  console.log(JSON.stringify({ seconds: Math.round((Date.now() - started) / 1000), counts, refused: built.refused.length, seeding: built.seeding, now: truth.now, purse: truth.purse }, null, 1));
  for (const line of built.refused.slice(0, 60)) console.log(`  refused ${line}`);
  void rng;
  await built.c.f.db.close();
  process.exit(0);
}
