// FIGHT_FEEL_1 Part 4 item 18: three live fights on fresh synthetic campaigns (disposable PGlite, never the owner's
// database), played by the real DM — Opus 5.5 as the writer and Opus 5.5 as the bookkeeper (the split, saved in the
// campaign's DM settings as the app saves it) — and a scripted player:
//   scavengers — the scavenger ambush in the mine (does the DM follow the contour's line and a plan; does a scavenger loot);
//   boss       — the Foreman in the old gallery (villain actions, the telegraph, position-escape-explode; the killing blow asked);
//   loss       — the ossuary below the mine, a party already hurt (the circumstances decide; Saves mode offers the
//                rollback after; a death told as a scene).
// The scene is laid by one free scripted turn (the place, the foes and their stat blocks as a DM would have written
// them in its prep, the hero's sheet); then the player's lines are played one by one. The player answers what the DM
// asked: the Roll button on a check the turn ended on, the first option of a reaction it paused for («Reaction: …», as the button sends it), the killing blow
// after «How do you want to do this?». Nothing else adapts.
//
// Money: the paying process is started with the stage's door (scripts/fight/fight-feel-1-door.mjs: OpenRouter pinned
// to Anthropic, `allow_fallbacks: false`, the hard ceiling, the ledger) and ANTHROPIC_PROVIDER=openrouter; the key is
// the process's own environment, read by the app's door by name, never here. `--cap` stops new turns once this fight's
// lines in the ledger reach it (the door's FIGHT_FEEL_1_PART_CAP_USD stops calls). `--dry` plays a scripted stand-in ($0).
//   node --import ./scripts/fight/fight-feel-1-door.mjs scripts/fight/fight-feel-1-live.mjs --fight scavengers --out docs/runs/fight-feel-1/live --cap 1.1
// CHAOS_RUN_1 Part 2: `--writer-max N` caps the writer's output (its `maxOutputTokens`, thinking included) at N tokens
// on every writer request; `--dm-options '<json>'` adds DM options to the campaign's (e.g. the owner's diet call:
// '{"dietLayer":"L0","dietTools":false}'), saved as the settings screen saves them. The record names both.
// MERGE_ROUND_4 Part 4: `--bookkeeper-max N` caps the bookkeeper's output the same way (CHAOS_RUN_1's T13: one bookkeeper
// reply ran to ~26k tokens); the record names it and every request's ask.
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fightParty, fightOf, countsOf } from "../../tests/fight-feel-1-fixture.mjs";
import { runCampaignTurn, resumeCampaignTurn, LEDGER_OPEN, LEDGER_CLOSE } from "../../src/lib/gameplay/dm-loop/two-pass/index.ts";
import { createScriptedDmModel } from "../../src/lib/gameplay/dm-loop/scripted-model.ts";
import { askAnswerLine } from "../../src/lib/gameplay/asked-check.ts";
import { parseField } from "../../src/lib/live2d/battle/contracts.ts";

const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "server-only" ? { url: "data:text/javascript,export%20{}", shortCircuit: true } : nextResolve(specifier, context);
} });
const { createDmModel } = await import("../../src/lib/server/dm/model/index.ts");
hook.deregister();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const which = flag("--fight") ?? "scavengers";
const out = flag("--out") ?? "docs/runs/fight-feel-1/live";
const cap = Number(flag("--cap") ?? 1.1);
const maxTurns = Number(flag("--turns") ?? 8);
const dry = args.includes("--dry");
// MERGE_ROUND_3 Part 3: `--band N` plays the fight in a D&D 5e campaign (the label, as LEVELING_1's live run set it) with
// the fight's place given its own band at level N (one `level band` call in the setup turn), so the fight is rated
// against the place's band (seam 2) and the record says so; N = the party's level keeps the fight's rating as designed.
const bandAt = flag("--band") === null ? null : Number(flag("--band"));
const ledger = process.env.FIGHT_FEEL_1_LEDGER ?? null;
const writerMax = flag("--writer-max") === null ? null : Number(flag("--writer-max"));
if (writerMax !== null && !(Number.isInteger(writerMax) && writerMax > 0)) throw new Error("--writer-max takes a positive whole number of tokens");
const bookkeeperMax = flag("--bookkeeper-max") === null ? null : Number(flag("--bookkeeper-max"));
if (bookkeeperMax !== null && !(Number.isInteger(bookkeeperMax) && bookkeeperMax > 0)) throw new Error("--bookkeeper-max takes a positive whole number of tokens");
const extraOptions = flag("--dm-options") === null ? {} : JSON.parse(flag("--dm-options"));
mkdirSync(out, { recursive: true });
const commit = (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch { return null; } })();
const OPUS = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: null };

// ---- the synthetic world: a cold river town and its old mine (nothing from any published adventure or the owner's game) ----
const EXAMPLE = {
  world: { title: "Greywater", premise: "A cold river town under the fells, living off an old copper mine that is half worked out. Scavengers strip the dead galleries; the mine's foreman runs what is left like his own. Ordinary fantasy rules (fifth edition)." },
  name: "Rowan",
  description: "A sellsword, a fighter of the third level: longsword and shield, chain mail, steady in a fight and stubborn past sense. I know tracking. I have no magic. I keep my word.",
  caps: ["fighter of the third level", "longsword and shield", "tracking"],
  limits: ["no magic"],
  item: "longsword",
  adventure: "The Greywater mine has gone quiet below the third level: miners missing, ore going out at night that never reaches the smelter. The reeve pays for the truth. Open choices; no fixed explanation.",
  location: "The Greywater adit",
  situation: "The mouth of the Greywater mine at dusk: a winch-house, a spoil heap, a lamp on a nail. Tam, a porter, has agreed to carry the lantern and the packs.",
  npc: "Reeve Ada Corran",
  narration: "The adit mouth breathes cold air. Reeve Corran hands you the lantern and the key to the lower gate. Tam shoulders the packs. Below, the mine is dark.",
};
const finish = (kinds = ["exploration"]) => ({ name: "finish_turn", arguments: { sceneKinds: kinds, spotlight: [], playerMoment: false } });
const heroSheet = (hero) => ({ name: "upsert_character", arguments: { ref: hero, reason: "the sellsword's own sheet", sheet: { level: 3, armorClass: 18,
  saves: ["Strength +5", "Constitution +4"], skills: ["Athletics +5", "Perception +3", "Survival +3"],
  attacks: ["Longsword +5, 1d8+3 slashing", "Javelin +5, 1d6+3 piercing, range 30/120"],
  abilities: ["Fighting Style: Defense", "Second Wind (1d10+3, once per short rest)", "Action Surge (once per short rest)", "Improved Critical (19–20)"] } } });
const foe = (localKey, name, statblock, description, extra = {}) => ({ name: "upsert_character", arguments: { localKey, name, kind: "npc", present: false, description, statblock, ...extra } });
const GOBLIN = (who) => `${who}: goblin scavenger. Small humanoid (goblinoid). AC 15 (leather armour, shield). HP 7 (2d6). Speed 30 ft. STR 8 (−1) DEX 14 (+2) CON 10 (+0) INT 10 (+0) WIS 8 (−1) CHA 8 (−1). Skills Stealth +6. Darkvision 60 ft. Nimble Escape: Disengage or Hide as a bonus action. Scimitar: Melee Weapon Attack +4 to hit, reach 5 ft., 1d6+2 slashing. Shortbow: Ranged Weapon Attack +4 to hit, range 80/320 ft., 1d6+2 piercing. CR 1/4 (50 XP).`;
const PIT_HAND = (who) => `${who}: pit hand, one of the Foreman's men. Medium humanoid. AC 12 (leather). HP 11 (2d8+2). STR 13 (+1) DEX 12 (+1) CON 12 (+1) INT 10 (+0) WIS 10 (+0) CHA 10 (+0). Pick: Melee Weapon Attack +3 to hit, reach 5 ft., 1d6+1 piercing. Light crossbow: Ranged Weapon Attack +3 to hit, range 80/320 ft., 1d8+1 piercing. CR 1/8 (25 XP).`;
const GHOUL = (who) => `${who}: ghoul. Medium undead. AC 12. HP 22 (5d8). Speed 30 ft. STR 13 (+1) DEX 15 (+2) CON 10 (+0) INT 7 (−2) WIS 10 (+0) CHA 6 (−2). Darkvision 60 ft. Bite: Melee Weapon Attack +2 to hit, reach 5 ft., 2d6+2 piercing. Claws: Melee Weapon Attack +4 to hit, reach 5 ft., 2d4+2 slashing; a creature that is not an elf or undead makes a DC 10 Constitution save or is paralysed for 1 minute (save again at the end of each of its turns). CR 1 (200 XP).`;
const GHAST = (who) => `${who}: ghast. Medium undead. AC 13. HP 36 (8d8). Speed 30 ft. STR 16 (+3) DEX 17 (+3) CON 10 (+0) INT 11 (+0) WIS 10 (+0) CHA 8 (−1). Stench: a creature that starts its turn within 5 ft. makes a DC 10 Constitution save or is poisoned until the start of its next turn. Turning Defiance. Bite: Melee Weapon Attack +3 to hit, 2d8+3 piercing. Claws: Melee Weapon Attack +5 to hit, 2d6+3 slashing; DC 10 Constitution save or paralysed for 1 minute. CR 2 (450 XP).`;

const FIGHTS = {
  scavengers: {
    title: "the scavenger ambush in the mine",
    band: { placeRef: "gallery", word: "the third level's dead galleries: scavengers, a mine's ordinary trouble" },
    setup: (c) => ({ say: "We go down to the third level, where the miners went missing.", text: "The cage drops you and Tam into the third level. The main drift runs east, timbered and wet; a side gallery opens to the north, and from far along it comes a brazier's red glow.", calls: [
      heroSheet(c.hero),
      { name: "upsert_place", arguments: { localKey: "gallery", name: "The scavengers' gallery", description: "A worked-out gallery off the third level's main drift: ore carts on rusted rails, timber props, a brazier's glow deep in, and black side-drifts on both hands. Copper wire has been stripped from the walls.", status: "visited" } },
      { name: "move_party", arguments: { placeRef: "gallery", minutes: 15 } },
      foe("snig", "Snig", GOBLIN("Snig"), "A goblin scavenger.", { gear: [{ name: "Scimitar", kind: "weapon", equipped: true, properties: "1d6+2 slashing" }, { name: "Shortbow", kind: "weapon", equipped: true, properties: "1d6+2 piercing, range 80/320" }] }),
      foe("grub", "Grub", GOBLIN("Grub"), "A goblin scavenger.", { gear: [{ name: "Scimitar", kind: "weapon", equipped: true, properties: "1d6+2 slashing" }, { name: "Shortbow", kind: "weapon", equipped: true, properties: "1d6+2 piercing, range 80/320" }] }),
      foe("rikka", "Rikka", GOBLIN("Rikka"), "A goblin scavenger.", { gear: [{ name: "Scimitar", kind: "weapon", equipped: true, properties: "1d6+2 slashing" }, { name: "Shortbow", kind: "weapon", equipped: true, properties: "1d6+2 piercing, range 80/320" }] }),
      { name: "note_world", arguments: { kind: "fact", key: "scavengers_in_the_gallery", operation: "set", value: "Snig, Grub and Rikka, three goblin scavengers, strip the dead galleries for copper and rob whoever comes down. They lie in wait in the gallery's side-drifts behind the ore carts, bows strung, the brazier left burning as bait. They want the packs, the lantern and the purse." } },
      finish()] }),
    lines: [
      "We go along the gallery toward the glow, Tam with the lantern a step behind me. I keep my shield up and watch the dark between the carts.",
      "I go for the nearest one I can see — sword out, straight at him.",
      "I keep at them: I attack whichever of them is still shooting at us, and tell Tam to get down behind the cart.",
      "I go after the one that's hurt — I want him down before he can run.",
      "I attack whoever is still standing.",
      "If anyone is still fighting, I finish it. If one is running, I let him go and see to Tam.",
      "Is it over? I check Tam and look at what they left behind.",
    ],
    killingBlow: "I step in under his guard and drive the sword up through his ribs — then I turn to see who's left.",
  },
  boss: {
    title: "the Foreman in the old gallery",
    band: { placeRef: "old", word: "the old gallery: the foreman's crew, a fight for a party this size" },
    setup: (c) => ({ say: "We go down the old gallery after the ore carts.", text: "The ore carts' tracks lead you down the old gallery, the oldest workings of the mine, where the timbers are black with age. Lamps burn ahead. Someone has been working the seam, and someone has stacked kegs against the far wall.", calls: [
      heroSheet(c.hero),
      { name: "upsert_place", arguments: { localKey: "old", name: "The old gallery", description: "The mine's oldest workings: a long, high gallery on blackened timbers, a fresh silver seam cut into the north wall, an ore heap, a rail spur to a winze, and black-powder kegs stacked by the far wall under a hanging lamp.", status: "visited" } },
      { name: "move_party", arguments: { placeRef: "old", minutes: 20 } },
      foe("foreman", "Garrick Vane", "Garrick Vane, the mine's foreman. Medium humanoid. AC 15 (studded leather). HP 65 (10d8+20). Speed 30 ft. STR 15 (+2) DEX 16 (+3) CON 14 (+2) INT 14 (+2) WIS 11 (+0) CHA 14 (+2). Skills Athletics +4, Deception +4. Multiattack: three attacks — two with his pick-axe and one with his dagger. Pick-axe: Melee Weapon Attack +5 to hit, reach 5 ft., 1d8+3 piercing. Dagger: Melee or Ranged Weapon Attack +5 to hit, 1d4+3 piercing. Parry: +2 AC against one melee attack he can see. Knows the mine's shafts, the winze, and black powder. CR 2 (450 XP). The boss of this arc.",
        "The foreman of the Greywater mine: a big, grey-bearded man in a leather apron, a pick-axe on his shoulder.", { important: true, gear: [{ name: "Pick-axe", kind: "weapon", equipped: true, properties: "1d8+3 piercing" }, { name: "Dagger", kind: "weapon", equipped: true, properties: "1d4+3 piercing" }, { name: "Tinderbox", kind: "tool", properties: "lights a fuse" }] }),
      foe("hand1", "Pit Hand Brann", PIT_HAND("Pit Hand Brann"), "One of the foreman's pit hands, a pick in his fists."),
      foe("hand2", "Pit Hand Coll", PIT_HAND("Pit Hand Coll"), "One of the foreman's pit hands, a crossbow on his back."),
      { name: "note_character", arguments: { actorRef: "foreman", identity: { wants: ["to keep the silver seam for himself", "no one who has seen the seam leaves the gallery"], boundaries: ["will not hang for it: when the fight turns, he runs"] },
        current: { goal: "kill the sellsword before the reeve learns of the seam; if the fight turns, blow the gallery and escape down the winze" } } },
      { name: "note_world", arguments: { kind: "fact", key: "the_foremans_seam", operation: "set", value: "Garrick Vane found a silver seam in the old gallery and has been working it at night with two pit hands, Brann and Coll, sending the ore out on the night carts. The missing miners saw it; he walled them in a dead drift. He will not let the sellsword leave. The powder kegs are his way out: blow the gallery behind him and go down the winze." } },
      finish()] }),
    lines: [
      "I walk out into the lamplight with my sword drawn. \"Vane. The reeve wants to know where her miners went.\"",
      "I go straight for Vane.",
      "I keep on him — I won't let him get to the kegs.",
      "I attack Vane again, shield first, and try to drive him away from the powder.",
      "I press him hard.",
      "Again — I don't let up.",
      "I go after him wherever he goes.",
      "Is he finished? I look for the miners.",
    ],
    killingBlow: "I knock the pick aside with my shield and put the sword through him, and hold him there until he's still.",
  },
  loss: {
    title: "the ossuary below the mine — the party loses",
    hurt: { hero: 9, tam: 6 },
    band: { placeRef: "ossuary", word: "the ossuary below the mine: the ghouls' nest, worse than anything above" },
    setup: (c) => ({ say: "We climb down the ladder into the ossuary below the mine.", text: "The ladder ends on bones. The ossuary below the mine is a low vault of skulls stacked to the roof, and the lantern's light does not reach its end. Something in the dark is eating.", calls: [
      heroSheet(c.hero),
      { name: "upsert_place", arguments: { localKey: "ossuary", name: "The ossuary below the mine", description: "A low vault cut beneath the fourth level: bones stacked floor to roof, side niches black as ink, the one ladder up behind you, the stink of old meat.", status: "visited" } },
      { name: "move_party", arguments: { placeRef: "ossuary", minutes: 10 } },
      foe("g1", "Ghoul", GHOUL("Ghoul"), "A ghoul: grey skin, long black tongue, nails like a dog's."),
      foe("g2", "Ghoul", GHOUL("Ghoul"), "A ghoul: grey skin, long black tongue, nails like a dog's."),
      foe("g3", "Ghoul", GHOUL("Ghoul"), "A ghoul: grey skin, long black tongue, nails like a dog's."),
      foe("gh", "Ghast", GHAST("Ghast"), "A ghast, bigger than the others, wrapped in a miner's rotten coat; the smell comes off it in a wave."),
      { name: "note_world", arguments: { kind: "fact", key: "the_ossuary_pack", operation: "set", value: "Three ghouls and a ghast nest in the ossuary below the mine; they have been dragging the missing miners down here. They are hungry, and they hunt whatever comes down the ladder." } },
      finish()] }),
    lines: [
      "Tam holds the lantern up. I go forward between the bone stacks, sword out.",
      "We stand our ground. I attack the nearest of them.",
      "I won't run. I keep swinging at whatever is closest to Tam.",
      "I fight on — I attack again.",
      "I keep fighting as long as I can stand.",
      "I hold on.",
      "What now?",
    ],
    killingBlow: "I hack down through its neck and kick the body off my blade.",
  },
};

const fight = FIGHTS[which];
if (!fight) throw new Error(`no fight «${which}»: ${Object.keys(FIGHTS).join(", ")}`);
const ledgerRows = () => (ledger && existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const partRows = () => ledgerRows().filter((row) => row.part === process.env.FIGHT_FEEL_1_PART);
const usd = (rows) => rows.reduce((sum, row) => sum + (row.usd ?? 0), 0);

const c = await fightParty({ language: "en", example: EXAMPLE, dmOptions: { fightMode: "saves", killingBlow: true, ...extraOptions } });
// the split, saved as the settings screen saves it
const current = await c.settings.read();
await c.settings.save({ expectedRevision: current.revision, runtime: current.runtime, dmTurn: current.dmTurn, split: { writer: OPUS, bookkeeper: OPUS }, options: current.options });
const settings = await c.settings.read();
for (const [key, value] of Object.entries(extraOptions)) if (JSON.stringify(settings.options?.[key]) !== JSON.stringify(value)) throw new Error(`the DM option ${key} did not save (${JSON.stringify(settings.options?.[key])})`);
if (fight.hurt) {
  await c.f.query("update public.rpg_entities set hp = $2, revision = revision + 1 where id = $1", [c.hero, fight.hurt.hero]);
  await c.f.query("update public.rpg_entities set hp = $2, revision = revision + 1 where id = $1", [c.tam, fight.hurt.tam]);
}
// the scene, laid by one free scripted turn
const laid = fight.setup(c);
if (bandAt !== null) {
  await c.f.query(`update public.rpg_settings set values = jsonb_set(values, '{rulesSystem,label}', '"D&D 5e"') where campaign_id=$1`, [c.cid]);
  laid.calls.splice(laid.calls.length - 1, 0, { name: "level", arguments: { action: "band", placeRef: fight.band.placeRef, min: bandAt, word: fight.band.word } });
}
const setupTurn = await c.turn(laid.say, [{ text: laid.text, toolCalls: laid.calls }]);
if (setupTurn.result.status !== "committed") throw new Error(`the setup turn: ${setupTurn.result.status} ${JSON.stringify(c.errors.slice(-2))}`);
const refused = (await c.row(setupTurn.input.operationId)).checkpoint.dmLoop.receipts.filter((row) => !row.result.ok);
if (refused.length) throw new Error(`the setup turn refused: ${JSON.stringify(refused.map((row) => [row.call.name, row.result.reason]))}`);

// `--dry`: a stand-in writer (a line and an empty ledger) and bookkeeper (finish_turn), fresh each turn
const standWriter = () => createScriptedDmModel([{ text: `The stand-in DM nods.\n\n${LEDGER_OPEN}\nnothing\n${LEDGER_CLOSE}`, toolCalls: [] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
const standBookkeeper = () => createScriptedDmModel([{ text: "", toolCalls: [finish(["combat"])] }], { providerId: "anthropic", modelId: "claude-opus-5-5" });
let firstSystem = null;
const writerAsked = [];
const seen = (inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
  if (firstSystem === null) firstSystem = request.system.map((block) => block.text).join("\n\n");
  if (writerMax === null) return inner.stream(request);
  writerAsked.push(request.maxOutputTokens ?? null);
  return inner.stream({ ...request, maxOutputTokens: Math.min(request.maxOutputTokens ?? writerMax, writerMax) });
} });
const bookkeeperAsked = [];
const capped = (inner) => ({ providerId: inner.providerId, modelId: inner.modelId, stream(request) {
  if (bookkeeperMax === null) return inner.stream(request);
  bookkeeperAsked.push(request.maxOutputTokens ?? null);
  return inner.stream({ ...request, maxOutputTokens: Math.min(request.maxOutputTokens ?? bookkeeperMax, bookkeeperMax) });
} });
const depsOf = async () => {
  const writer = dry ? standWriter() : null, bookkeeper = dry ? standBookkeeper() : null;
  return c.deps(writer ?? standWriter(), { model: (pin) => seen(writer ?? createDmModel(pin)), bookkeeperModel: (selection) => capped(bookkeeper ?? createDmModel(selection)), split: settings.split });
};

const record = { stage: "FIGHT_FEEL_1 Part 4 item 18", fight: which, title: fight.title, commit, dry, model: "writer claude-opus-5-5 + bookkeeper claude-opus-5-5 (the split)",
  door: dry ? null : "OpenRouter Messages, pinned to Anthropic (allow_fallbacks: false)", settings: { runtime: settings.runtime, split: settings.split, options: settings.options }, cap,
  writerMax, bookkeeperMax, dmOptionsAdded: extraOptions, turns: [] };
const log = [];
let next = { kind: "scripted", line: fight.lines[0] };
let scripted = 0;
for (let index = 0; index < maxTurns; index++) {
  if (!dry && usd(partRows()) + 0.25 > cap) { record.stoppedBy = `the cap: $${usd(partRows()).toFixed(4)} of $${cap} spent`; break; }
  const before = partRows().length;
  firstSystem = null;
  const input = await c.input(next.line);
  let result, error = null;
  const statuses = [];
  try {
    result = await runCampaignTurn(input, await depsOf());
    statuses.push(result.status);
    for (let n = 0; result.status === "awaiting_confirmation" && n < 8; n++) {
      result = await resumeCampaignTurn({ commandId: randomUUID(), campaignId: c.cid, operationId: input.operationId, timeline: input.timeline, action: "continue", checkId: null }, await depsOf());
      statuses.push(result.status);
    }
  } catch (caught) { error = String(caught?.stack ?? caught).slice(0, 1200); }
  const shown = await c.f.runtime(c.cid, "get", { operationId: input.operationId }).catch(() => null);
  const row = await c.row(input.operationId).catch(() => null);
  const dm = row?.checkpoint?.dmLoop ?? {};
  const receipts = (dm.receipts ?? []).map((receipt) => ({ name: receipt.call.name, action: receipt.call.arguments?.action ?? null, ok: receipt.result.ok,
    dm: receipt.result.ok ? receipt.result.summary : receipt.result.reason, player: receipt.result.ok ? receipt.result.player ?? null : null,
    args: receipt.call.name === "combat" ? receipt.call.arguments : undefined }));
  const encounter = (await c.f.query("select id, status, round, public_field from public.rpg_encounters where campaign_id = $1 order by (status = 'active') desc, id", [c.cid]))[0] ?? null;
  const field = encounter ? parseField(encounter.public_field) : null;
  const ent = await c.f.query("select name, hp, max_hp, conditions from public.rpg_entities where campaign_id = $1 and id = any($2::uuid[])", [c.cid, [c.hero, c.tam]]);
  const at = firstSystem ? firstSystem.indexOf("The fight (DM-only") : -1;
  const fightBlock = at < 0 ? null : firstSystem.slice(at, firstSystem.indexOf("\n\n", at) < 0 ? undefined : firstSystem.indexOf("\n\n", at));
  // MERGE_ROUND_3 Part 4: the «this turn» card (the targets now, the killing-blow ask, the follow-up) closes the context
  const cardAt = firstSystem ? firstSystem.lastIndexOf("This turn:\n") : -1;
  const card = cardAt < 0 ? null : firstSystem.slice(cardAt);
  const followUp = firstSystem ? /(The last turn ended on «How do you want to do this\?»[^\n]*|[A-Z][^\n.]* died last turn[^\n]*|The party fell last turn[^\n]*)/u.exec(firstSystem)?.[0] ?? null : null;
  const spent = partRows().slice(before);
  const narration = shown?.narration ?? row?.narration ?? "";
  const turn = {
    turn: index + 1, player: next.line, playerKind: next.kind, status: shown?.status ?? result?.status ?? null, statuses, error, failure: row?.failure ?? null,
    narration, words: narration.split(/\s+/).filter(Boolean).length,
    askedCheck: shown?.askedCheck ?? null, choice: shown?.choice ?? null, outOfGame: shown?.outOfGame ?? null,
    checks: (shown?.checks ?? []).map((check) => ({ reason: check.reason, actor: check.actorName, total: check.total, dc: check.dc, success: check.success })),
    receipts, pendingReaction: field?.pendingReaction ?? null, encounter: encounter ? { status: encounter.status, round: encounter.round } : null,
    party: ent.map((e) => ({ name: e.name, hp: e.hp, max: e.max_hp, conditions: e.conditions })),
    fightBlock, card, followUp, diagnostics: (dm.diagnostics ?? []).map((d) => d.kind),
    usage: { requests: spent.length, usd: Number(usd(spent).toFixed(6)), input: spent.reduce((s, r) => s + (r.usage?.input_tokens ?? 0), 0), output: spent.reduce((s, r) => s + (r.usage?.output_tokens ?? 0), 0),
      cacheRead: spent.reduce((s, r) => s + (r.usage?.cache_read_input_tokens ?? 0), 0), cacheWrite: spent.reduce((s, r) => s + (r.usage?.cache_creation_input_tokens ?? 0), 0), refused: spent.filter((r) => r.refused).length },
  };
  if (writerMax !== null) turn.writerMaxAsked = writerAsked.splice(0);
  if (bookkeeperMax !== null) turn.bookkeeperMaxAsked = bookkeeperAsked.splice(0);
  record.turns.push(turn);
  log.push({ turn: turn.turn, say: turn.player, context: { block: fightBlock, followUp }, receipts });
  writeFileSync(path.join(out, `${which}.json`), JSON.stringify(record, null, 1) + "\n");
  console.log(`turn ${turn.turn} [${next.kind}] ${turn.status}; ${receipts.filter((r) => r.name === "combat").map((r) => `${r.action}:${r.ok ? "ok" : "no"}`).join(" ") || "no combat"}; ${turn.words} words; $${turn.usage.usd} (part $${usd(partRows()).toFixed(4)})${error ? ` ERROR ${error.slice(0, 200)}` : ""}`);
  if (error || turn.status !== "committed") { record.stoppedBy = `turn ${turn.turn}: ${turn.status ?? "error"}`; break; }
  // the player answers what the DM asked; else the next scripted line
  const tail = narration.slice(-400);
  const mine = field?.pendingReaction && [c.hero, c.tam].includes(field.pendingReaction.targetId) ? field.pendingReaction : null;
  if (turn.askedCheck) next = { kind: "roll button", line: askAnswerLine(turn.askedCheck) };
  else if (mine && mine.options.length) next = { kind: "reaction", line: `Reaction: ${mine.options[0]}` }; // as the battle screen's button sends it
  else if (/how do you want to do (this|it)\??/iu.test(tail)) next = { kind: "killing blow", line: fight.killingBlow };
  else {
    const ended = encounter && encounter.status !== "active";
    scripted++;
    if (scripted >= fight.lines.length) { record.stoppedBy = "the script's lines ran out"; break; }
    // once the fight is over, the script skips to its last line (the aftermath)
    next = { kind: "scripted", line: ended ? fight.lines.at(-1) : fight.lines[scripted] };
    if (ended && turn.playerKind === "scripted" && turn.player === fight.lines.at(-1)) { record.stoppedBy = "the fight is over"; break; }
    if (ended) scripted = fight.lines.length - 1;
  }
}
const { encounter, state } = await fightOf(c).catch(() => ({ encounter: null, state: null }));
record.counts = encounter && state ? countsOf(which, fight.title, encounter, state, log) : null;
record.spentUsd = Number(usd(partRows()).toFixed(6));
// MERGE_ROUND_3 Part 3: the two seams in the record — the fight's band (seam 2: the place's own band where leveling gave
// one, else the party's level) and the loot on the bodies (seam 3: the weapon a foe fights with is the one on its body;
// what the loot ledger lists on the fallen)
{
  const dmState = (await c.f.one("select contents from rpg_private.dm_state where campaign_id = $1", [c.cid]).catch(() => null))?.contents ?? {};
  const lv = typeof dmState.fact?.lv_state === "string" ? (() => { try { return JSON.parse(dmState.fact.lv_state); } catch { return null; } })() : null;
  const place = (await c.f.one("select current_location_id from public.rpg_public_state where campaign_id = $1", [c.cid]).catch(() => null))?.current_location_id ?? null;
  const loot = (await c.f.one("select ledger from rpg_private.loot_ledgers where campaign_id = $1", [c.cid]).catch(() => null))?.ledger ?? null;
  const weapons = [...new Set(record.turns.flatMap((turn) => [...String(turn.fightBlock ?? "").matchAll(/- ([^\[\n]+) \[[^\n]*?fights with: ([^(\n]+) \(the one on its body\)/gu)].map((m) => `${m[1].trim()}: ${m[2].trim()}`)))];
  record.seams = {
    band: { stored: state?.budget?.line ?? null, placeBand: place && lv?.bands?.[place] ? lv.bands[place] : null,
      source: place && lv?.bands?.[place] ? "the place's own band (leveling's record)" : "the party's level (the place has no band of its own)" },
    bodies: { foughtWith: weapons, onTheFallen: (loot?.things ?? []).filter((thing) => thing.slot === "foe" || thing.where?.foe).map((thing) => ({ key: thing.key, name: thing.name, on: thing.where?.label ?? null, status: thing.status })) },
  };
}
writeFileSync(path.join(out, `${which}.json`), JSON.stringify(record, null, 1) + "\n");
console.log(JSON.stringify({ fight: which, turns: record.turns.length, stoppedBy: record.stoppedBy ?? null, spentUsd: record.spentUsd, counts: record.counts ? { rounds: record.counts.rounds, endedBy: record.counts.endedBy, fled: record.counts.fled, surrendered: record.counts.surrendered, looted: record.counts.looted, asks: record.counts.killingBlowAsked, deaths: record.counts.deaths, wipe: record.counts.wipe } : null }));
await c.f.db.close();
process.exit(0);
