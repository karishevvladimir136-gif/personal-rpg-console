// DM_PROMPT_DIET_1 Part A item 1 ($0): PLAYTEST_MODEL_1's campaign rebuilt on disposable PGlite, the way PLAY_4_FIXES_2's
// live.mjs laid it (scripts/playtest-model-1/campaign.mjs: the world, the canon, the guide, Wenna Corr and her sheet, Dunne
// Harrow, Osric Pell, the premise, the owner's DM settings — the writer + bookkeeper split, Opus at high → extra high), and
// every one of the 48 turns laid by a scripted DM from the playtest's own records: the player's line as it was sent, the
// narration word for word, and the public records each turn changed (people, places, the journal, items, the clock, the
// place) as tool calls. What the playtest did not keep — its Character Models, private notes, plans and notebook — is not
// laid: the rebuild's private layers are a floor (Part B's plateau stand fills them to their caps).
//
// Exported for Part C (the turns 30–39 replay): `rebuildPlaytest({ upTo, measure })` lays turns 1..upTo-1 and returns the
// campaign; `measureTurn(c, n, …)` plays turn n through the app's own two-pass runtime with capturing stand-ins and
// returns the writer's and the bookkeeper's first requests as the app built them.
//   node scripts/diet/rebuild-playtest.mjs --at 1,10,20,39,48 --out docs/runs/dm-prompt-diet-1/part-a
import { registerHooks } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { COMPANION, GUIDE, CANON, HERO_NAME, HERO_WHO, OWNER_SETTINGS, PREMISE, SETTING, WORLD_NAME } from "../playtest-model-1/campaign.mjs";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
hook.deregister();

export const TURNS_DIR = "docs/runs/playtest-model-1/turns";
export const turnRecord = (n) => JSON.parse(readFileSync(path.join(TURNS_DIR, `${String(n).padStart(2, "0")}.json`), "utf8"));

const EXAMPLE = {
  world: { title: WORLD_NAME, premise: SETTING },
  name: HERO_NAME,
  description: HERO_WHO,
  caps: ["lighter-pilot", "ropes, water and weather"],
  limits: ["does not lie well"],
  item: null,
  adventure: `${PREMISE}\n\nGoing with the hero: ${COMPANION}`,
  location: "The Staithe Office, main wharf of Hollin Staithe",
  situation: "Dusk at the Staithe Office on the main wharf of Hollin Staithe: the lamp still lit, the great beam-scale empty, a notice headed «Fees Due at Month's End». Osric Pell, second clerk, is squaring the ledger to close for the night.",
  npc: "Osric Pell",
  narration: "The light goes brown over the Ommer, the same colour as the water. Along the main wharf the hoist-beams stand idle. Behind you, down the wharf, the Patient Ann rides low and quiet at her mooring, and Dunne Harrow sits on her gunwale, watching the Office door the way he watches weather.\n\nAt the counter a thin man in ink-stained cuffs is squaring a ledger, ready to close it for the night. «We shut at full dark,» he says. «Mooring, cargo, or complaint?»",
};
const SHEET = { level: 3, armorClass: 15, role: "Human fighter 3 (Battle Master), sailor (river pilot)",
  saves: ["Strength +4", "Constitution +4"],
  skills: ["Athletics +4", "Perception +3", "Survival +3", "Insight +3", "Intimidation +2", "Acrobatics +2", "Stealth +2", "Sleight of Hand +2", "Investigation +0", "Persuasion +0"],
  abilities: ["Strength 15 (+2)", "Dexterity 14 (+2)", "Constitution 14 (+2)", "Intelligence 10 (+0)", "Wisdom 13 (+1)", "Charisma 10 (+0)", "Fighting Style: Defence", "Second Wind", "Action Surge",
    "Battle Master: Trip Attack, Riposte, Precision Attack; 4 superiority dice d8", "Tools: water vehicles, navigator's tools"],
  attacks: ["Boathook (as a spear) +4, 1d6+2 piercing (1d8+2 two-handed)", "Hand axe +4, 1d6+2 slashing (thrown 20/60)", "Light crossbow +4, 1d8+2 piercing"] };

const finish = (kinds = ["exploration"]) => ({ name: "finish_turn", arguments: { sceneKinds: kinds.length ? kinds : ["exploration"], spotlight: [], playerMoment: false } });
const sentences = (text) => String(text ?? "").replace(/\s+/g, " ").split(/(?<=[.!?»”])\s+/u);
/** The first sentences of the narration that name a thing (its first word of four letters or more), ≤ 300 characters. */
function describedIn(narration, name, fallback) {
  const words = name.split(/[\s,.'’-]+/).filter((w) => w.length >= 4 && !/^(the|with|from)$/i.test(w));
  const hit = sentences(narration).filter((s) => words.some((w) => s.includes(w))).join(" ");
  return (hit || fallback).slice(0, 300);
}
const journalTexts = (changes) => {
  const texts = new Map();
  for (const row of changes ?? []) {
    const m = String(row.summary ?? "").match(/^Journal: “([^”]+)” — (.*)$/su);
    if (m) texts.set(m[1], m[2]);
  }
  return texts;
};
const kindOfTitle = (title, summaries) => /mooring|fee|advance/i.test(title) && /pay|fee|owe/i.test(summaries.get(title) ?? title) ? "debt"
  : /^Pay |promise|First at/i.test(title) ? "promise" : "thread";

/** The tool calls that make turn n's public records as the playtest's records show them after it. */
export function layCalls(c, n, known) {
  const t = turnRecord(n);
  const { before, after, diff } = t.records;
  const narration = t.dm?.narration ?? "";
  const calls = [];
  const summaries = journalTexts(t.dm?.changes);
  if (n === 1) {
    calls.push({ name: "upsert_character", arguments: { ref: c.hero, reason: "the pilot's own sheet (D&D 5e)", sheet: SHEET } });
    calls.push({ name: "upsert_character", arguments: { localKey: "dunne", name: "Dunne Harrow", kind: "companion", party: true, present: true,
      description: "Sixty, an old lighterman who crewed for Wenna's father. Broad, slow, silent until he is sure; distrusts the Gallow Pit Company and anyone in a clean coat. Can pole a loaded lighter all day.",
      hp: 22, maxHp: 22 } });
    known.people.add("Dunne Harrow"); known.people.add("Wenna Corr"); known.people.add("Osric Pell");
    // what the playtest's opening had made before turn 1 (its journal and its places), as the opening would
    for (const [title] of Object.entries(before.journal ?? {})) if (!known.quests.has(title)) {
      calls.push({ name: "quest", arguments: { action: "create", localKey: `q${known.quests.size}`, kind: kindOfTitle(title, summaries), title, description: (summaries.get(title) ?? `An open line of the story: ${title}.`).slice(0, 900) } });
      known.quests.add(title);
    }
    for (const [name, status] of Object.entries(before.places ?? {})) if (!known.places.has(name)) {
      calls.push({ name: "upsert_place", arguments: { localKey: `p${known.places.size}`, name, status, description: describedIn(narration, name, `A place of the Ommer Valley: ${name}.`) } });
      known.places.set(name, `p${known.places.size}`);
    }
  }
  // places first (a move goes to a place that must exist)
  for (const [name, [was, now]] of Object.entries({ ...(diff.places ?? {}), ...Object.fromEntries(Object.entries(after.places ?? {}).filter(([k]) => !known.places.has(k) && !(diff.places ?? {})[k]).map(([k, v]) => [k, [null, v]])) })) {
    if (now === null) continue;
    if (!known.places.has(name)) {
      calls.push({ name: "upsert_place", arguments: { localKey: `p${known.places.size}`, name, status: now, description: describedIn(narration, name, `A place of the Ommer Valley: ${name}.`) } });
      known.places.set(name, `p${known.places.size}`);
    } else if (was !== now) calls.push({ name: "upsert_place", arguments: { ref: name, status: now } });
  }
  // people
  for (const [name, [was, now]] of Object.entries(diff.people ?? {})) {
    if (name === "Wenna Corr" || name === "The Staithe Office") continue;
    if (now && !known.people.has(name)) {
      const kind = now.startsWith("companion") ? "companion" : now.startsWith("faction") ? "faction" : "npc";
      if (kind === "faction") continue;
      calls.push({ name: "upsert_character", arguments: { localKey: `c${known.people.size}`, name, kind, present: true, description: describedIn(narration, name, `${name}, met on the river.`) } });
      known.people.add(name);
    } else if (!now && was && known.people.has(name)) {
      calls.push({ name: "upsert_character", arguments: { ref: name, present: false, reason: "left the scene" } });
    }
  }
  // the journal
  for (const [title, [was, now]] of Object.entries(diff.journal ?? {})) {
    if (now === "open" && !known.quests.has(title)) {
      calls.push({ name: "quest", arguments: { action: "create", localKey: `q${known.quests.size}`, kind: kindOfTitle(title, summaries), title,
        description: (summaries.get(title) ?? `An open line of the story: ${title}.`).slice(0, 900) } });
      known.quests.add(title);
    } else if (was === "open" && now && now !== "open") calls.push({ name: "quest", arguments: { action: now === "failed" ? "fail" : "complete", questRef: title } });
  }
  for (const [title, text] of summaries) if (known.quests.has(title) && !(diff.journal ?? {})[title]) calls.push({ name: "quest", arguments: { action: "update", questRef: title, description: text.slice(0, 900) } });
  // items the hero gained
  for (const [key, [was, now]] of Object.entries(diff.items ?? {})) {
    const [name, owner] = key.split(" @");
    if (!now || was || owner !== "Possessions") continue;
    calls.push({ name: "item", arguments: { action: "create", ownerRef: c.hero, name, category: "gear", quantity: Math.max(1, Number(now) || 1) } });
  }
  // the clock and the place
  const delta = Math.max(0, (after.minutes ?? before.minutes) - before.minutes);
  if (after.place !== before.place && known.places.has(after.place)) calls.push({ name: "move_party", arguments: { placeRef: known.places.get(after.place)?.startsWith?.("p") && calls.some((x) => x.arguments.localKey === known.places.get(after.place)) ? known.places.get(after.place) : after.place, minutes: Math.max(1, delta) } });
  else if (delta > 0) calls.push({ name: "advance_time", arguments: { minutes: delta, reason: "the scene's time" } });
  return { calls, narration, sent: t.sent, mode: t.mode, kinds: t.dm?.sceneKinds ?? ["exploration"] };
}

/** The campaign as the playtest set it up, before turn 1. */
export async function playtestCampaign() {
  const c = await loopCampaign({ example: EXAMPLE, language: "en", startMinutes: 1140 });
  const current = await c.settings.read();
  await c.settings.save({ expectedRevision: current.revision, runtime: OWNER_SETTINGS.runtime, dmTurn: OWNER_SETTINGS.dmTurn, depth: OWNER_SETTINGS.depth,
    split: OWNER_SETTINGS.split, limits: current.limits, options: { ...(current.options ?? {}), ...OWNER_SETTINGS.options } });
  const snap = await c.f.snapshot();
  const guide = snap.documents.find((d) => d.id === snap.dmGuideDocumentId);
  // the guide's text as the playtest saved it (written in place: the fixture's guide row is the campaign's own)
  if (guide) await c.f.query("update public.rpg_documents set body=$2 where id=$1", [guide.id, GUIDE]);
  await c.f.mutation("document.save", c.cid, { title: "The Ommer Valley — canon", status: "canon", body: CANON }, 0, "campaign");
  await c.activateStage4Craft();
  const known = { people: new Set(), places: new Map(), quests: new Set() };
  // the fixture's own place (the opening's) is known; the rest of the opening's records are laid by turn 1
  known.places.set("The Staithe Office, main wharf of Hollin Staithe", "The Staithe Office, main wharf of Hollin Staithe");
  return { c, known };
}

/** Lays turn n with the scripted single loop (free). Refused calls are reported, never fatal. */
export async function layTurn(c, known, n) {
  const { calls, narration, sent, mode, kinds } = layCalls(c, n, known);
  const dunne = (await c.f.query("select id from public.rpg_entities where campaign_id=$1 and name='Dunne Harrow'", [c.cid]))[0]?.id ?? null;
  const council = mode === "companion" && dunne;
  const tools = council ? calls.filter((x) => x.name === "advance_time") : calls;
  const done = await c.turn(sent, [{ text: narration, toolCalls: [...tools, finish(kinds)] }], council ? { mode: "companion", companionId: dunne } : {});
  const row = await c.row(done.input.operationId);
  const refused = (row?.checkpoint?.dmLoop?.receipts ?? []).filter((r) => !r.result.ok).map((r) => `${r.call.name}: ${r.result.reason}`);
  return { n, status: done.result.status, calls: tools.length, refused };
}

/** Turn n played through the app's own runtime (the split, as the owner plays) with capturing stand-ins: the writer
 * writes the playtest's narration and an empty ledger, the bookkeeper makes the turn's records. Returns the first
 * request of each pass as the app built it, and the dossier-budget diagnostics of the turn. */
export async function measureTurn(c, known, n, extraDeps = {}) {
  const { calls, narration, sent, mode, kinds } = layCalls(c, n, known);
  const requests = { writer: null, bookkeeper: null };
  const capture = (phase, inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
    if (!requests[phase]) requests[phase] = request;
    return inner.stream(request);
  } });
  const writer = createScriptedDmModel([{ text: `${narration}\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const bookkeeper = createScriptedDmModel([{ text: "", toolCalls: [...calls, finish(kinds)] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
  const settings = await c.settings.read();
  const input = await c.input(sent, mode === "companion" ? "game" : "game");
  const deps = await c.deps(writer, { model: () => capture("writer", writer), bookkeeperModel: () => capture("bookkeeper", bookkeeper), split: settings.split, ...extraDeps });
  const result = await runCampaignTurn(input, deps);
  const row = await c.row(input.operationId);
  const diagnostics = (row?.checkpoint?.dmLoop?.diagnostics ?? []).filter((d) => d.kind === "dossier_budget");
  const refused = (row?.checkpoint?.dmLoop?.receipts ?? []).filter((r) => !r.result.ok).map((r) => `${r.call.name}: ${r.result.reason}`);
  return { n, status: result.status, requests, diagnostics, refused, operationId: input.operationId };
}

// ---- the block table (run as a script) ----
/** A block's parts by their headers (the context's own section heads). */
export const PART_HEADS = [
  ["Campaign:", "campaign title"], ["What the owner — the person you play with", "owner's likes"], ["Campaign theme question", "theme"],
  ["DM guide (", "DM guide"], ["Canon documents (", "canon"], ["Rules and reference knowledge (", "reference"], ["Historical world packet", "world packet"],
  ["Roll mode:", "roll mode"],
  ["Party (", "party"], ["Party — the player", "party"], ["Codex of people (", "codex"], ["Also known (", "codex: also known"], ["Factions (", "factions"],
  ["Journal, the long lines", "journal (stable)"], ["Owner-pinned facts", "pinned facts"], ["DM prep notebook", "notebook"], ["Active adventure «", "adventure"],
  ["Previous sessions (", "session recaps"], ["Character Models (", "Character Models"], ["Stat blocks (private)", "stat blocks"],
  ["Journal, open now", "journal (open)"], ["Out-of-game exchanges", "table notes"], ["The owner's own secrets", "owner's secrets"], ["Private DM notes (", "private notes"],
  ["Off-screen plans (", "plans"], ["Your observations of what the player enjoys", "DM's likes"], ["Attention ledger (", "attention ledger"],
  ["Battlefield (", "battlefield"], ["The fight (DM-only", "fight block"], ["Loot owed", "loot notes"], ["The level (", "leveling block"], ["Floating secrets", "content layer"],
  ["DM Craft cards for this turn", "craft cards (turn)"], ["Retrieved memory (", "retrieved memory"], ["Recent and retrieved private memory", "private memory"],
  ["Resume point:", "resume point"], ["Current state (", "current state"], ["The clock (", "clock line"], ["Speech profiles", "speech profiles"], ["This turn:", "the card"],
  ["Recent scenes and exchanges (", "history"],
];
export function partsOf(text) {
  const parts = [];
  let current = { name: "(head)", text: "" };
  for (const para of text.split(/\n\n/)) {
    const head = PART_HEADS.find(([prefix]) => para.startsWith(prefix));
    if (head) { if (current.text) parts.push(current); current = { name: head[1], text: para }; }
    else current.text = current.text ? `${current.text}\n\n${para}` : para;
  }
  if (current.text) parts.push(current);
  return parts;
}
// MERGE_ROUND_3's Haiku count (docs/runs/merge-round-3/language/mass.json): prose 39,093 chars → 12,677 tokens; the tools and
// the campaign 74,192 chars → 30,903 tokens. The app's own estimate (tokens.ts) is chars/4.
export const CHARS_PER_TOKEN = { prose: 39093 / 12677, json: 74192 / 30903 };
export const calibrated = (text, kind = "prose") => Math.round(String(text).length / CHARS_PER_TOKEN[kind]);

export function blockTable(request, phaseNames) {
  const rows = [];
  request.system.forEach((block, index) => {
    const name = phaseNames(index, request.system.length, block);
    for (const part of partsOf(block.text)) rows.push({ block: name, part: part.name, chars: part.text.length, tokens: calibrated(part.text), cache: block.cache ? block.ttl ?? "5m" : "none" });
  });
  for (const tool of request.toolset?.anthropic ?? request.toolset?.tools ?? []) rows.push({ block: "tools", part: tool.name, chars: JSON.stringify(tool).length, tokens: calibrated(JSON.stringify(tool), "json"), cache: "with the first block" });
  for (const message of request.messages) {
    const text = message.role === "tool_results" ? JSON.stringify(message.results) : String(message.text ?? JSON.stringify(message));
    rows.push({ block: "messages", part: message.role, chars: text.length, tokens: calibrated(text), cache: "turn" });
  }
  return rows;
}
const writerNames = (index, count) => (index === 0 ? "1 how to DM" : index === 1 ? "2 the world" : index >= count - 3 ? ["3 living dossier", "4 session tail", "5 now"][index - (count - 3)] : "6 history");
const bookkeeperNames = (index) => ["role (bookkeeper)", "3 living dossier", "4 session tail", "5 now"][index] ?? `block ${index}`;

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const args = process.argv.slice(2);
  const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const at = flag("--at", "1,10,20,39,48").split(",").map(Number);
  const out = flag("--out", "docs/runs/dm-prompt-diet-1/part-a");
  const dump = args.includes("--dump");
  mkdirSync(out, { recursive: true });
  const { c, known } = await playtestCampaign();
  const laid = [], measured = [];
  for (let n = 1; n <= Math.max(...at); n++) {
    if (at.includes(n)) {
      const m = await measureTurn(c, known, n);
      const writer = m.requests.writer ? blockTable(m.requests.writer, writerNames) : [];
      const bookkeeper = m.requests.bookkeeper ? blockTable(m.requests.bookkeeper, bookkeeperNames) : [];
      measured.push({ n, status: m.status, refused: m.refused, dropped: m.diagnostics.map((d) => ({ layer: d.layer, budget: d.budgetTokens, used: d.usedTokens, dropped: d.dropped })),
        writer, bookkeeper, writerTotal: writer.reduce((s, r) => s + r.tokens, 0), bookkeeperTotal: bookkeeper.reduce((s, r) => s + r.tokens, 0) });
      if (dump) writeFileSync(path.join(out, `request-t${n}.json`), JSON.stringify({ writer: m.requests.writer && { system: m.requests.writer.system, messages: m.requests.writer.messages },
        bookkeeper: m.requests.bookkeeper && { system: m.requests.bookkeeper.system, messages: m.requests.bookkeeper.messages } }, null, 1));
      console.log(`turn ${n}: ${m.status}; writer ≈ ${measured.at(-1).writerTotal} tokens, bookkeeper ≈ ${measured.at(-1).bookkeeperTotal}; refused ${m.refused.length}`);
    } else {
      const l = await layTurn(c, known, n);
      laid.push(l);
      if (l.status !== "committed" || l.refused.length) console.log(`laid ${n}: ${l.status}; refused ${JSON.stringify(l.refused).slice(0, 300)}`);
    }
  }
  writeFileSync(path.join(out, "blocks.json"), JSON.stringify({ at: new Date().toISOString(), note: "tokens calibrated to Haiku's count (MERGE_ROUND_3 mass.json): prose chars/3.08, tool JSON chars/2.40", laid, measured }, null, 1) + "\n");
  await c.f.db.close();
  process.exit(0);
}
