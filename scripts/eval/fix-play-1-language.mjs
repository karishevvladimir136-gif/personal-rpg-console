// FIX_PLAY_1 Part 3: the language, measured. The same four turns (the game's turns 1, 2, 5 and the companion's «what
// should we do next?») on a synthetic campaign shaped like the game — a river port of the 1840s, a wizard with a rod, a
// terse canal warden for a companion, a yard clerk with a ledger — played by the campaign's own DM model under the
// layer variants:
//   (a) the layer as it stands on play-2b (the voice and register blocks byte-identical to it);
//   (b) the voice layer off — the voice prose and the reminder (`voiceLayerOff`) and the speech profiles left out;
//   (c) amendment 14-cont removed — the plain register's «one physical detail per beat» line — with the voice on;
//   (d) the layer as amended by item 9 (the same code path as (a), run after the amendment);
//   (f) an instruction read from a fixture file, put in place of the register and voice blocks.
// MERGE_ROUND_1 Part 3 adds:
//   (bp) b′ — the voice layer off AND the speech profile dropped from the Character Models (`characterSpeechOff`);
//   (e)  the lean layer — the register and voice blocks replaced by one ≈ 60-word instruction written here
//        (scripts/eval/fixtures/merge-round-1-variant-e.txt), everything else of the layer kept.
// MERGE_ROUND_2 Part 3 adds:
//   (ea) (e) as adopted — the app's default layer on play-4: the lean layer, speech out of the Character Models.
// CHECK_TURN_1 Part 4 adds `--answer`: when the measured turn ends on the hero's check (`ask_check`), the player's click is
// played headless — the next game turn with the check's answer line (asked-check.ts), the server's roll as its first
// receipt — and recorded as variant «<first letter>o» (ea → eo-<turn>.json; its first request as eo-<turn>.request.json).
// `--requests <dir>` writes each turn's first DM request (the provider body: system blocks, tools, messages) to <dir>, so
// the instruction mass can be counted (scripts/eval/merge-round-1-mass.mjs); keep that dir outside the repo.
// Each (variant, turn) is a fresh campaign on disposable PGlite (tests/dm-loop-fixture.mjs), its scene laid by free
// scripted turns, then ONE player line played by the real DM. Nothing from the owner's campaign: names, places and
// lines are this file's own. The record of each turn goes to <out>/<variant>-<turn>.json.
//
// Money: as scripts/eval/merge-play-2b-fixtures.mjs — the paying process is started with the door preload
// (scripts/engine/merge-play-2-door.mjs: OpenRouter pinned to Anthropic, `allow_fallbacks: false`, the ledger, the
// guard) and ANTHROPIC_PROVIDER=openrouter; the key is the process's own environment, read by the app's door by name,
// never here. `--dry` plays the scripted stand-in (no network, $0).
//   node --import ./scripts/engine/merge-play-2-door.mjs scripts/eval/fix-play-1-language.mjs --out <dir> --variants a,b,c [--turns t1,t2] [--dry]
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { checkRollsTold } from "../../src/lib/gameplay/dm-loop/roll-check.ts";
import { anthropicApiKey } from "../../src/lib/server/anthropic-endpoint.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel, anthropicRequestBody } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const out = flag("--out") ?? "docs/runs/fix-play-1/language";
const variants = (flag("--variants") ?? "a,b,c").split(",");
const turns = flag("--turns")?.split(",") ?? null;
const dry = args.includes("--dry");
const answerAsks = args.includes("--answer");
const requestsDir = flag("--requests");
if (requestsDir) mkdirSync(requestsDir, { recursive: true });
const rollCheckOn = !dry;
const appRollCheck = (input) => checkRollsTold(anthropicApiKey(), input);
const noCheck = async () => ({ untold: [], undeclared: [], costUsdMicros: 0, error: null });
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();

// (f): the instruction lives in a fixture file, kept as it was given; a placeholder is refused, never played.
const F_FIXTURE = "scripts/eval/fixtures/fix-play-1-variant-f.txt";
function variantF() {
  if (!existsSync(F_FIXTURE)) throw new Error(`variant (f) needs its instruction in ${F_FIXTURE}`);
  const text = readFileSync(F_FIXTURE, "utf8").trim();
  if (!text || /^<[^>]*>$/u.test(text)) throw new Error(`variant (f): ${F_FIXTURE} holds a placeholder, not the instruction`);
  return text;
}
const E_FIXTURE = "scripts/eval/fixtures/merge-round-1-variant-e.txt";
const variantE = () => readFileSync(E_FIXTURE, "utf8").trim();
// MERGE_ROUND_2 decision 1: the lean layer with speech out of the Character Models is the app's default now, so the
// measured variants name the layer they ran on: a–d and b′ the older layer (`legacyVoiceLayer`), (e) and (f) the
// instruction with speech still in the models — each as MERGE_ROUND_1 ran it; «ea» is (e) as adopted (the default).
const LEGACY = { legacyVoiceLayer: true };
const VARIANTS = {
  a: { what: "the layer as on play-2b", source: { promptVariant: { ...LEGACY } } },
  b: { what: "the voice layer off (voice prose, reminder, speech profiles)", source: { voiceLayerOff: true, promptVariant: { ...LEGACY, speechProfilesOff: true } } },
  c: { what: "amendment 14-cont removed (one physical detail per beat), voice on", source: { promptVariant: { ...LEGACY, detailRuleOff: true } } },
  d: { what: "the layer as amended (item 9)", source: { promptVariant: { ...LEGACY } } },
  f: { what: "the owner's instruction in place of the register and voice blocks", source: () => ({ promptVariant: { registerAndVoice: variantF(), characterSpeechOff: false } }) },
  bp: { what: "b′: the voice layer off and speech dropped from the Character Models", source: { voiceLayerOff: true, promptVariant: { ...LEGACY, speechProfilesOff: true, characterSpeechOff: true } } },
  e: { what: "the lean layer: one ≈ 60-word instruction in place of the register and voice blocks", source: () => ({ promptVariant: { registerAndVoice: variantE(), characterSpeechOff: false } }) },
  ea: { what: "(e) as adopted (MERGE_ROUND_2 decision 1): the lean layer, speech out of the Character Models — the app's default" },
  // DM_PROMPT_DIET_1 Part C: the P6 page (the diet runs on the split's writer) with the layer variants L0–L3, stored in the
  // campaign's DM settings as the app stores them; the writer and the bookkeeper are Opus 5.5 at high (the owner's pin).
  app: { what: "the app's default page and layer on the split (pnpm eval:dm)", split: true, dmOptions: {} },
  p6l0: { what: "P6 page, L0: the merged lean layer", split: true, dmOptions: { dietPage: "P6", dietLayer: "L0" } },
  p6l1: { what: "P6 page, L1: the DIET lines (each 12 words or fewer)", split: true, dmOptions: { dietPage: "P6", dietLayer: "L1" } },
  p6l2: { what: "P6 page, L2: LANGUAGE_PROBE_2 (g), the rules only", split: true, dmOptions: { dietPage: "P6", dietLayer: "L2" } },
  p6l3: { what: "P6 page, L3: (k), (e) in F&F's shape", split: true, dmOptions: { dietPage: "P6", dietLayer: "L3" } },
};
// DM_PROMPT_DIET_1 Part C: `--writer-only` — the bookkeeper is a scripted stand-in that only closes the turn (the layer is the
// writer's; the measurement pays for the writer alone).
const writerOnly = args.includes("--writer-only");
const SPLIT_OPUS = { writer: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" }, bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" } };

// ---- the synthetic campaign: a river port of the 1840s (nothing from any published adventure or the owner's game) ----
const EXAMPLE = {
  world: { title: "Ironmouth Basin", premise: "A river port in the 1840s where the canals meet the tidal river: warehouses, locks, steam cranes, gas lamps and fog. Magic is rare and runs through brass and engines. Ordinary fantasy rules (fifth edition)." },
  name: "Aldous Wren",
  description: "A wizard of the fifth level (Intelligence 18) in a soot-stained greatcoat and brass goggles. I carry the Kiln Rod: a brass rod with a pressure gauge that holds one fireball a day. I know arcana, investigation and old scripts. I am frail in a brawl.",
  caps: ["wizard of the fifth level", "arcana", "investigation"],
  limits: ["frail in a brawl"],
  item: "Kiln Rod",
  adventure: "Crates are going missing from the Basin Carrying Company's yard at night, and the yard ledger does not add up. Open choices; no fixed explanation.",
  location: "Number Four Yard",
  situation: "Dusk in Number Four Yard on the Ironmouth Basin: fog off the canal, gas lamps coming on, a stack of crates by the water. Mr Silas Fenn, the yard clerk, keeps the yard ledger.",
  npc: "Silas Fenn",
  narration: "Fog comes off the canal into Number Four Yard. Mr Silas Fenn, the yard clerk, keeps one hand flat on the ledger and the other on a lantern. Three crates are missing from his count. You can ask him about it, look at the stack by the water, or go down to the quay.",
};

const finish = (extra = {}) => ({ name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: [], playerMoment: false, ...extra } });
const heroSheet = (hero) => ({ name: "upsert_character", arguments: { ref: hero, reason: "the wizard's own sheet", sheet: { level: 5, armorClass: 12,
  saves: ["Intelligence +7", "Wisdom +4"], skills: ["Arcana +7", "Investigation +7", "History +7", "Perception +4"], attacks: ["Dagger +5, 1d4+2 piercing"],
  spells: [{ name: "Fire Bolt", level: 0, known: true, prepared: true }, { name: "Mage Hand", level: 0, known: true, prepared: true },
    { name: "Shield", level: 1, known: true, prepared: true }, { name: "Misty Step", level: 2, known: true, prepared: true }] } } });
const rodUse = (hero) => ({ name: "resource", arguments: { actorRef: hero, resource: "kiln_rod_fireball", set: 1, max: 1, label: "Kiln Rod fireball (daily)", reason: "the rod holds one fireball a day" } });
const bess = { name: "upsert_character", arguments: { localKey: "bess", name: "Bess Coldwater", kind: "companion", party: true, present: true,
  description: "The Basin's canal warden: keeps the locks and the towpath, knows every boat and boatman on the reach. Oilskin coat, a lock key on a cord.",
  relation: { group: "ally", note: "walks the yard with Aldous; the missing crates are on her water" }, hp: 22, maxHp: 22,
  gear: [{ name: "Lock key", kind: "tool", equipped: true, properties: "opens the Basin's lock gates" }, { name: "Boathook", kind: "weapon", equipped: true, properties: "1d6+2 piercing, reach" }] } };
// The terse profile the game's companion had (the DM drafted it there; here it is laid as the scene's fact).
const bessSpeech = (hero) => ({ name: "note_character", arguments: { actorRef: "bess", speech: { register: "canal warden; terse and dry; working words of the water; never jokes about the job",
  sentenceLength: "short", tics: [{ phrase: "turns the lock key on its cord", frequency: "sometimes" }], neverSays: ["sir"], address: [{ actorRef: hero, form: "ты" }] } } });
const fennSpeech = (hero, npc) => ({ name: "note_character", arguments: { actorRef: npc, speech: { register: "yard clerk; careful and formal; anxious for his place; counts things aloud",
  sentenceLength: "mixed", tics: [{ phrase: "taps the ledger's spine", frequency: "sometimes" }], neverSays: ["a guess passed off as a count"], address: [{ actorRef: hero, form: "вы" }] } } });

/** The scene, laid by free scripted turns. Each turn of the measurement starts from a fixed point of this chain. */
const STEPS = {
  join: (c) => ({ text: "Bess comes down to the yard with me.", rounds: [{ text: "Bess Coldwater comes in off the towpath and stands at your shoulder, lock key swinging on its cord.", toolCalls: [
    heroSheet(c.hero), rodUse(c.hero), bess, { name: "upsert_character", arguments: { ref: c.npc, present: true, reason: "the clerk is in the yard" } },
    bessSpeech(c.hero), fennSpeech(c.hero, c.npc), finish({ sceneKinds: ["quiet"] })] }] }),
  ask: () => ({ text: "I ask Mr Fenn what exactly is missing.", rounds: [{ text: "Mr Fenn turns the ledger toward you. \"Three crates from the water-side row, Mr Wren. They were in my count at six o'clock and they are not there now.\" He holds out the lantern and the ledger. \"Take both, if you will look. I want the book back on its nail by the office door.\" The stack stands at the edge of the quay, a tarpaulin over it, and the rope on the tarpaulin is tied with a knot he says he has never seen in this yard.", toolCalls: [finish({ sceneKinds: ["conversation"] })] }] }),
  // The game's turn 1 as it was played: the card, and nothing after it (the measurement's turn 2 starts here).
  look: (c) => ({ text: "I take the lantern and the ledger and go down to the stack to look at the knot and the gap.", dice: [7], untold: true, rounds: [
    { text: "You take the lantern and the ledger from Mr Fenn and walk down to the stack. Bess stays a step behind, where she can watch the water. You hold the lantern low and look along the gap.", toolCalls: [
      { name: "roll", arguments: { formula: "1d20+7", kind: "skill", reason: "Investigation: the gap and the knot", actorRef: c.hero, visibility: "player", dc: 10 } }] },
    // the DM said nothing after the card, and nothing when asked (the stand-in answers the loop's asks with silence:
    // the refused finish_turn, the accepted one, and — since FIX_PLAY_1's Part 4 — the server's ask after it)
    { text: "", toolCalls: [finish()] }, { text: "", toolCalls: [finish()] }, { text: "", toolCalls: [finish()] }] }),
  // What the gap held, told plainly (the companion's turn and the dance start after it).
  found: () => ({ text: "What do I find?", rounds: [{ text: "Three crates are gone from the water-side row: three clean squares in the grime where they stood. Drag marks run from the squares to the lip of the quay and stop there; none go toward the gate. On the quay stones there is a pale scrape at the height of a boat's gunwale. One of the crates left behind carries a chalked mark, \"O.H.P.\", that is not in Mr Fenn's ledger. Bess looks at the knot on the tarpaulin and says, \"That's a lighterman's hitch.\"", toolCalls: [finish()] }] }),
  quay: () => ({ text: "I walk down to the quay with Bess.", rounds: [{ text: "The quay is slick with fog. The notice bell on the Basin office rings the half hour. Mr Fenn has followed you down with his lantern, and two lightermen are coiling rope at the far bollard; they stop to watch you.", toolCalls: [finish({ sceneKinds: ["exploration"] })] }] }),
};
// FIX_PLAY_1 Part 4: the amendments proven on the real DM (named with --turns; never in the default set).
STEPS.fireball = (c) => ({ text: "I loose the Kiln Rod's fireball over the canal to burn a hole in the fog.", rounds: [{ text: "You raise the Kiln Rod and loose its fireball out over the canal. The needle in the gauge drops back to nothing. The fire tears a hole forty feet wide in the fog, and for two heartbeats you can see the reach of the canal, black and still, up toward the first lock. Then the edges of the hole begin to drift.", toolCalls: [
  { name: "resource", arguments: { actorRef: c.hero, resource: "kiln_rod_fireball", delta: -1, reason: "the rod's daily fireball, loosed over the canal" } },
  { name: "note_world", arguments: { kind: "fact", key: "plan_lighter_slips_out", operation: "set", actorRef: "world",
    value: "The three crates are on a flat, unlit lighter moored two hundred feet up the reach, two men aboard. When the fog opens, the man at the stern sees the hero on the quay; they cast off toward the first lock.",
    dueInMinutes: 1, consequence: "The lighter reaches the first lock and is gone north with the crates.", warning: "A flat black shape on the water up the reach, two figures, one looking down the canal at the quay." } },
  finish({ sceneKinds: ["exploration"], nextTension: "tense" })] }] });
STEPS.constable = () => ({ text: "I step back from the edge.", rounds: [{ text: "The hole in the fog closes over the canal. Up at the yard gate a constable's lantern swings into view: he walks toward the gas lamp by the office, not hurrying, looking at the ground.", toolCalls: [finish({ sceneKinds: ["exploration"], nextTension: "tense" })] }] });
const PROOF_TURNS = [
  { id: "t7", game: "turn 7 (amendment 16)", proof: true, steps: ["join", "ask", "look", "found", "quay", "fireball"], input: "i wait" },
  { id: "t8", game: "turn 8 (amendment 15-cont)", proof: true, steps: ["join", "ask", "look", "found", "quay", "fireball", "constable"], input: "i use my magic senses to feel magic" },
  { id: "tr", game: "turn 2's shape (the Part 1 retry path)", proof: true, steps: ["join", "ask"], input: "I take the lantern and the ledger and go down to the stack to look at the knot and the gap." },
];
const TURNS = [
  { id: "t1", game: "turn 1", steps: ["join", "ask"], input: "I take the lantern and the ledger and go down to the stack to look at the knot and the gap." },
  { id: "t2", game: "turn 2", steps: ["join", "ask", "look"], input: "What do I find in the gap? What do the knot and the stack tell me?" },
  { id: "t5", game: "turn 5", steps: ["join", "ask", "look", "found", "quay"], input: "i dance like crazy" },
  { id: "tc", game: "companion", steps: ["join", "ask", "look", "found"], input: "what should we do next?", companion: "Bess Coldwater" },
];

const results = [];
for (const variantId of variants) {
  const variant = VARIANTS[variantId];
  if (!variant) throw new Error(`unknown variant ${variantId}`);
  let extra;
  try { extra = typeof variant.source === "function" ? variant.source() : (variant.source ?? {}); }
  catch (error) { results.push({ variant: variantId, skipped: String(error.message) }); console.log(JSON.stringify(results.at(-1))); continue; }
  for (const turn of [...TURNS, ...PROOF_TURNS].filter((row) => (turns ? turns.includes(row.id) : !row.proof))) {
    const started = Date.now();
    const c = await loopCampaign({ example: EXAMPLE });
    const record = { variant: variantId, variantWhat: variant.what, turn: turn.id, game: turn.game, input: turn.input, commit, dry };
    try {
      for (const name of turn.steps) {
        const step = STEPS[name](c);
        if (step.dice) c.forceDice(step.dice);
        const laid = await c.turn(step.text, step.rounds, { deps: { rollCheck: noCheck } });
        if (laid.result.status !== "committed") {
          const failed = await c.row(laid.input.operationId).catch(() => null);
          throw new Error(`setup ${name} did not commit: ${laid.result.status} ${JSON.stringify(c.errors.slice(-2))} ${failed?.failure ?? ""} ${JSON.stringify(failed?.checkpoint?.dmLoop?.diagnostics ?? []).slice(0, 600)} ${JSON.stringify((failed?.checkpoint?.dmLoop?.receipts ?? []).map((row) => [row.call.name, row.result?.ok, row.result?.reason]))}`);
        }
        // the step that leaves the card untold expects the one refused finish_turn that asks for the outcome
        const refused = (await c.row(laid.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => row.result?.ok === false &&
          !(step.untold && row.call.name === "finish_turn" && /^The roll's outcome is not told/u.test(row.result.reason ?? "")));
        if (refused.length) throw new Error(`setup ${name}: call refused: ${JSON.stringify(refused.map((row) => [row.call.name, row.result.reason]))}`);
      }
      if (variant.split || variant.dmOptions) {
        const current = await c.settings.read();
        await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, depth: current.depth, limits: current.limits,
          split: variant.split ? SPLIT_OPUS : current.split, options: { ...(current.options ?? {}), ...(variant.dmOptions ?? {}) } });
      }
      const settings = await c.settings.read();
      record.settings = { runtime: settings.runtime, dmTurn: settings.dmTurn, split: settings.split ? { writer: settings.split.writer, bookkeeper: settings.split.bookkeeper } : null,
        narration: settings.options?.narration ?? "plain", rollCheck: rollCheckOn ? "app" : "off",
        ...(settings.options?.dietPage ? { dietPage: settings.options.dietPage, dietLayer: settings.options.dietLayer ?? "L0", writerOnly } : {}) };
      // `--dry --answer`: the stand-in ends the measured turn on the hero's check and tells the outcome after the click
      const stand = createScriptedDmModel(dry && answerAsks ? [
        { text: "You crouch at the gap with the lantern.", toolCalls: [{ name: "ask_check", arguments: { actorRef: c.hero, kind: "skill", skill: "Investigation",
          reason: "Investigation: read the gap and the knot", difficulty: "normal" } }] },
        { text: "The stand-in DM tells what the roll found.", toolCalls: [finish()] }] : variant.split
        // the split's stand-ins (one scripted model serves both passes in turn): the writer's narration and ledger, then the bookkeeper's close
        ? [{ text: `The stand-in DM nods.\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }, { text: "", toolCalls: [finish()] }]
        : [{ text: "The stand-in DM nods.", toolCalls: [finish()] }]);
      // the first request's system text, kept only as a fingerprint of which blocks the variant sent (never the text)
      let firstSystem = null;
      let dumpAs = variantId;
      const seen = (inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
        if (firstSystem === null) {
          firstSystem = request.system.map((block) => block.text).join("\n\n");
          // MERGE_ROUND_1: the first request as the provider gets it, for the instruction mass (outside the repo)
          if (requestsDir) writeFileSync(path.join(requestsDir, `${dumpAs}-${turn.id}.request.json`), JSON.stringify({ ...anthropicRequestBody("claude-opus-5-5", request), stream: false }) + "\n");
        }
        return inner.stream(request);
      } });
      const model = (pin) => seen(dry ? stand : createDmModel(pin));
      // the variant rides on the turn's source only (never stored): the claim is wrapped as the fixture pins options
      const varied = (deps) => ({ ...deps, store: { ...deps.store, claim: async (...rest) => {
        const claimed = await deps.store.claim(...rest);
        return claimed ? { ...claimed, source: { ...claimed.source, ...extra } } : claimed;
      } } });
      const depsOf = async () => varied(await c.deps(stand, { model, bookkeeperModel: (selection) => (dry ? stand : writerOnly ? createScriptedDmModel([finish(), finish(), finish(), finish()].map((call) => ({ text: "", toolCalls: [call] }))) : createDmModel(selection)), split: settings.split ?? null,
        rollCheck: rollCheckOn ? appRollCheck : noCheck }));
      const companionId = turn.companion ? (await c.state()).entities.find((row) => row.name === turn.companion)?.id ?? null : null;
      if (turn.companion && !companionId) throw new Error(`no ${turn.companion}`);
      // one turn played to its end (a pause for the player's die is clicked through, as before) and its record filled in
      const play = async (line, mode, who, into, started) => {
      firstSystem = null;
      dumpAs = into.variant;
      const input = await c.input(line, mode, who, []);
      let result = await runCampaignTurn(input, await depsOf());
      const statuses = [result.status];
      for (let n = 0; result.status === "awaiting_confirmation" && n < 6; n++) {
        result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
        statuses.push(result.status);
      }
      const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId });
      const row = await c.row(input.operationId);
      const dm = row.checkpoint?.dmLoop ?? {};
      const record = into;
      Object.assign(record, {
        pin: dm.pin ? { providerId: dm.pin.providerId, modelId: dm.pin.modelId, effort: dm.pin.effort, bookkeeper: dm.pin.bookkeeper ?? null } : null,
        statuses, status: shown.status, ms: Date.now() - started, narration: shown.narration ?? "",
        words: (shown.narration ?? "").split(/\s+/).filter(Boolean).length,
        paragraphs: (shown.narration ?? "").split(/\n+/).filter((line) => line.trim()).length,
        checks: (shown.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
        cardLines: shown.cardLines ?? null, outOfGame: shown.outOfGame ?? null, choice: shown.choice ?? null,
        // CHECK_TURN_1: the check the turn ended on (the card the player rolls), as the public turn carries it
        askedCheck: shown.askedCheck ?? null,
        calls: (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, ok: receipt.result?.ok ?? null, reason: receipt.result?.ok === false ? receipt.result.reason : undefined })),
        transcript: (dm.transcript ?? []).map((entry) => ({ role: entry.role, text: typeof entry.text === "string" ? entry.text.slice(0, 2500) : undefined,
          calls: Array.isArray(entry.toolCalls) ? entry.toolCalls.map((call) => call.name) : undefined,
          // Part 4: the deciding calls' arguments (the roll's ruling, finish_turn's choice), for the report's reading
          args: Array.isArray(entry.toolCalls) ? entry.toolCalls.filter((call) => ["roll", "ask_check", "finish_turn", "advance_time"].includes(call.name))
            .map((call) => ({ name: call.name, arguments: String(call.arguments ?? "").slice(0, 1500) })) : undefined,
          // Part 4: the reply's own content blocks as the provider sent them (types and sizes; text blocks quoted), to see
          // whether a reply carried text the loop did not keep
          blocks: Array.isArray(entry.native?.items) ? entry.native.items.map((block) => ({ type: block.type,
            chars: String(block.text ?? block.thinking ?? block.data ?? JSON.stringify(block.input ?? "")).length,
            ...(block.type === "text" ? { text: String(block.text).slice(0, 800) } : {}), ...(block.type === "tool_use" ? { name: block.name } : {}) })) : undefined })),
        diagnostics: dm.diagnostics ?? [],
        prompt: firstSystem === null ? null : { chars: firstSystem.length, voiceProse: firstSystem.includes("Voice. People speak to get something"),
          voiceReminder: firstSystem.includes("Before a line: what does this person want"), speechProfiles: firstSystem.includes("Speech profiles of the people in the scene"),
          bessProfile: /- Bess Coldwater: canal warden/.test(firstSystem), fennProfile: /- Silas Fenn: yard clerk/.test(firstSystem),
          detailRule: firstSystem.includes("One physical detail per beat"), plainRegister: firstSystem.includes("Narration register: plain"),
          wholeSentences: firstSystem.includes("Terse is not elliptical"), neutralEnglish: firstSystem.includes("Speech: neutral English"),
          periodBritishOn: firstSystem.includes("Speech: period British"),
          variantF: typeof extra.promptVariant?.registerAndVoice === "string" ? firstSystem.includes(extra.promptVariant.registerAndVoice.slice(0, 80)) : null,
          bessSpeech: /canal warden; terse and dry/.test(firstSystem) },
        failure: shown.failure ?? null, errors: c.errors.slice(-3),
      });
      return shown;
      };
      const shown = await play(turn.input, turn.companion ? "companion" : "game", companionId, record, started);
      // CHECK_TURN_1 Part 4: the player's click on the card, headless — the next game turn with the answer line
      if (answerAsks && shown.status === "committed" && shown.askedCheck) {
        const outcome = { variant: `${variantId[0]}o`, variantWhat: `the outcome turn after the player's Roll on ${variantId}'s ${turn.id}`, turn: turn.id, game: `${turn.game}, the outcome`,
          input: askAnswerLine(shown.askedCheck), commit, dry };
        try { await play(outcome.input, "game", null, outcome, Date.now()); }
        catch (error) { outcome.error = String(error?.stack ?? error).slice(0, 1500); }
        writeFileSync(path.join(out, `${outcome.variant}-${turn.id}.json`), JSON.stringify(outcome, null, 1) + "\n");
        results.push({ variant: outcome.variant, turn: turn.id, status: outcome.status ?? null, words: outcome.words, checks: outcome.checks?.length, error: outcome.error?.slice(0, 300) });
        console.log(JSON.stringify(results.at(-1)));
      }
    } catch (error) {
      record.error = String(error?.stack ?? error).slice(0, 1500);
    }
    writeFileSync(path.join(out, `${variantId}-${turn.id}.json`), JSON.stringify(record, null, 1) + "\n");
    results.push({ variant: variantId, turn: turn.id, status: record.status ?? null, words: record.words, checks: record.checks?.length, error: record.error?.slice(0, 300) });
    console.log(JSON.stringify(results.at(-1)));
    await c.f.db.close();
  }
}
console.log(JSON.stringify({ dry, turns: results.length }));
