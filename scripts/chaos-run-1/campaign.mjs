// CHAOS_RUN_1 Part 0 item 2: the chaos campaign, made through the wizard's own routes over HTTP on the sandbox app, as
// PLAYTEST_MODEL_1's was (scripts/playtest-model-1/campaign.mjs, adapted). Synthetic, written for this run: the town is
// TOWN_SEED_1's river-port fixture (The Ironmouth Reach: the canal basin and its lock, the coal yards, the viaduct, the
// lighthouse on Gull Rock — the opening's port gets its town seed, the world sheet builds at «Play»); the mine a day's
// walk up the river is DUNGEON_1's (Greywater Mine: the Upper Drift, the Deep Workings, the Old Gallery), laid by the DM
// with the dungeon tool when the party goes in and seeded by LOOT_1 as it is laid. D&D 5e; a level-3 human fighter with a
// companion from the wizard's companion block (her numbers reach her record on the first turn). The DM-only wishes name
// a quest-giver in the town, a villain with a network (the port's smuggling ring, re-invented: nothing copied from the
// playtest's) and the mine's secret. The owner's DM settings from docs/PLAY_PROMPT.md: Opus 5.5 writer and bookkeeper,
// depth high → extra high, Saves, the killing blow on, D&D 5e, DCs shown, the pace as built (generous). Pictures, the
// autopilot and the soundtrack off. The owner's call on DM_PROMPT_DIET_1's «Needs the owner» 1 and 2, as settings only:
// `dietLayer: "L0"` and `dietTools: false` in this campaign's DM options.
//   node scripts/chaos-run-1/campaign.mjs --out docs/runs/chaos-run-1
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { call, signIn } from "../playtest-model-1/http.mjs";
import { createWorldAttempt, prepareAdventureAttempt, versionAdventureAttempt } from "../../src/lib/adventures/client.ts";
import { heroReviewForCommit, initialHeroReview } from "../../src/lib/adventures/hero-draft.ts";
import { initialOpeningReview } from "../../src/lib/adventures/bootstrap-validation.ts";
import { applyOpeningAnswers } from "../../src/lib/adventures/opening-answers.ts";
import { startMinutesFromText, wizardAdventurePremise } from "../../src/lib/adventures/wizard-text.ts";
import { companionLine, withCompanionLine } from "../../src/lib/adventures/wizard-companion.ts";
import { updateCampaignSettings } from "../../src/lib/campaign-settings.ts";
import { rulesSystemChoice } from "../../src/lib/rulesets/rules-system.ts";

export const HERO_NAME = "Ivo Starke";
export const COMPANION_NAME = "Orla Venn";
export const WORLD_NAME = "The Ironmouth Reach";
export const CAMPAIGN_NAME = "Coal and Lamplight";

// TOWN_SEED_1's river-port fixture (scripts/town-seed-1/proof.mjs: «The Ironmouth Reach»), grown into a world page.
export const SETTING = `A coal-and-canal river port where the Iron river meets the estuary: barges and lighters, a walled canal basin with a lock, company coal yards, a railway viaduct, and a lighthouse on Gull Rock at the river's mouth. Ironmouth is a working town of some five thousand people, black with coal dust, loud with the lock-bell and the yard whistles.

Three powers keep it turning. The Basin Company owns the canal, the lock and the bonded warehouses, and collects a toll on every barge. The Harbour-reeve keeps the peace on the quays with the Harbour Watch — lantern-men with cudgels and a few crossbows, a sergeant, a lock-up under the lock-house — and the reeve's word is the law below the viaduct. The coal yards hire lumpers by the day and ask no questions.

Up the Iron river, a day's walk under the fells, lies the hamlet of Greywater and its old copper mine, half worked out, where the Basin Company's hauling crews go for short contracts.

Tone: hard, sooty and practical. Money, tides, the lock's hours and who owes whom decide most things. Magic is rare and mostly rumour. People remember who hurt them.

Rules: Dungeons & Dragons, fifth edition, played as written: a roll when the outcome is uncertain and matters; fights are deadly. Money: gold, silver and copper pieces; a lumper's day is two silver.`;

export const CANON = `# The Ironmouth Reach — canon

## The land
- The Iron river runs west to the estuary, brown with coal water. Ironmouth stands where it meets the sea: the canal basin with its lock and lock-house, the coal yards on the south bank, the railway viaduct over the town, the bonded warehouses, the Sailcloth tavern on the quay, the Watch-house, and the lighthouse on Gull Rock at the river's mouth.
- Greywater: a hamlet a day's walk up the Iron river, under the fells. Greywater Mine is its old copper mine: a winch-house and an adit into the hillside, worked-out galleries, a flooded sump, a winze down to deeper workings that were closed years ago.

## The powers
- The Basin Company: the canal, the lock (the lock-bell rings at every passage), the warehouses, the toll. Its agent keeps an office on the Basin quay.
- The Harbour-reeve and the Harbour Watch: eight watchmen and a sergeant; the lock-house bell also rings for the Watch. A killing on the quays is a hanging matter; the reeve posts a reward at the Basin gate for anyone who draws a blade on the quays.
- The coal yards: lumpers hired by the day, foremen who pay in the yard.

## Money and prices
- Gold, silver and copper pieces (ten copper to the silver, ten silver to the gold). A meal: 3 copper. A bed: 5 silver. A lumper's day: 2 silver. A sellsword's day: 1–2 gold.`;

export const GUIDE = `# The rules of this campaign

Dungeons & Dragons, fifth edition, played as written. A roll when the outcome is uncertain and failure matters. Fights are quick and deadly; wounds last; people who are hurt fight back, run, or call for help. The law of the quays is real.

The hero is level 3.

The table likes: a world that answers what the hero does; people who want things; consequences that arrive later.`;

export const HERO_WHO = `Ivo Starke, thirty, a sellsword off the coal barges. He came down the Iron river on the last barge of the day with his greataxe, his old comrade Orla Venn, and nothing in his purse. He is big, short-tempered and blunt, and he has never been good at waiting.`;

export const HERO_SHEET = `Ivo Starke — human fighter, level 3 (D&D 5e), background: soldier
STR 16 (+3), DEX 13 (+1), CON 15 (+2), INT 9 (−1), WIS 10 (+0), CHA 8 (−1). Proficiency +2. HP 28. AC 15 (scale mail). Speed 30 ft.
Saves: Strength +5, Constitution +4.
Skills: Athletics +5, Intimidation +1, Perception +2, Survival +2.
Features: Fighting Style (Great Weapon Fighting), Second Wind, Action Surge; archetype: Champion (Improved Critical, 19–20).
Attacks: greataxe +5, 1d12+3 slashing; handaxe +5, 1d6+3 slashing (thrown 20/60, two of them).
Gear: scale mail, greataxe, two handaxes, a backpack, a bedroll, a tinderbox, a waterskin, 3 silver pieces.
Languages: common.`;

/** The wizard's companion block (PLAY_4_FIXES_2 item 6): one line of the hero's text, read by the first turn's server step. */
export const COMPANION_LINE = companionLine({ name: COMPANION_NAME, role: "a retired Basin Company marine, the hero's old comrade from the river wars",
  numbers: "HP 24, AC 15, boarding pike +4 (1d10+2), hand crossbow +4 (1d6+2)" }, "en");

export const COMPANION = `${COMPANION_NAME}, forty, a retired Basin Company marine who fought beside Ivo in the river wars. Square, grey-cropped and steady; she keeps her word, pays her debts, and will not stand by while the unarmed are hurt. She owes Hester Quayle the chandler for the winter Hester fed her. She carries a boarding pike and a hand crossbow.`;

export const PREMISE = `Ivo Starke and Orla Venn step off a coal barge onto the Basin quay at Ironmouth at dusk, with three silver pieces between them. A notice chalked on the lock-house door asks for a sellsword — two gold a day, a job up the river at Greywater — and names Hester Quayle, at the chandlery on the quay. The Harbour Watch's lantern-men are lighting the quay lamps.`;

/** DM-only («Wishes for the adventure»): the quest-giver, the villain and his network, the mine's secret. Never shown to the player. */
export const WISHES = `A first adventure at Ironmouth, then the road up the Iron river to Greywater Mine, a day's walk.
The quest-giver is Hester Quayle, the chandler on the Basin quay: her son Edric went up to Greywater with a hauling crew a month ago and has not come back; she pays two gold a day to bring him home, and she knows the crew's carts came back down full at night.
The villain is the Harbour-reeve, Silas Crane, who runs the Basin's smuggling ring, the Tallow Men: untaxed spirits and stolen copper go through the canal lock at night and up the river to the mine, where the ring hides them in the flooded workings. His network: Ned Rusk, the tide-waiter, who signs the night barges through; Jory Pike, the lock-keeper's night man; Mother Abel of the Sailcloth tavern, who fences what comes down; and four lumpers from the coal yards who carry and beat for him. Crane commands the Harbour Watch — Sergeant Bett Marlow and eight watchmen — and will use it.
The mine's secret: the ring broke into an older carved gallery beneath the mine's deep workings and walled the hauling crew, Edric among them, in a dead drift when they saw it; something pale has grown in the dark of the black stope. Lay the mine with the dungeon tool when the party goes in: the Upper Drift (the adit mouth with its old winch, the main drift, the powder store, the flooded sump, the timbered gallery where the ring's guards camp, the winze head), the Deep Workings below (the ladder foot, the black stope), the Old Gallery under them.
A world that moves while the hero is busy elsewhere. Fights come from the story and are played to kill.`;

export const OWNER_SETTINGS = {
  runtime: "dm-loop-v1",
  dmTurn: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" },
  depth: { min: "high", max: "xhigh" },
  voiceMode: "off",
  split: { writer: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" }, bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" } },
  // FIGHT_FEEL_1's switches as the owner sets them; DM_PROMPT_DIET_1's layer and tool mode as the owner called them (12-10)
  options: { instructions: "en", memory: "standard", companionRolls: "dm", fightMode: "saves", killingBlow: true, dietLayer: "L0", dietTools: false },
  boostNext: false,
};
export const PACE = { kind: "evening", custom: null };

/** The files the player may read (the owner's view): the world, the canon, the rules, the hero, the companion, the premise. */
export function playerFiles() {
  const parts = [["The world", `${WORLD_NAME}\n\n${SETTING}`], ["The Ironmouth Reach — canon", CANON], ["The rules of this campaign (D&D 5e)", GUIDE],
    ["Your hero — «Who are you?»", `${HERO_WHO}\n\n${COMPANION_LINE}`], ["Your hero's sheet", HERO_SHEET], ["The campaign", `${CAMPAIGN_NAME}\n\n${PREMISE}\n\nGoing with the hero: ${COMPANION}`]];
  return parts.map(([title, body]) => `<file title="${title}">\n${body}\n</file>`).join("\n\n");
}

const json = (value) => JSON.parse(JSON.stringify(value));

export async function createCampaign({ log = console.log } = {}) {
  const steps = [];
  await signIn();
  const worlds = await call("/api/worlds");
  const world = (await call("/api/worlds", json(createWorldAttempt(worlds, { title: WORLD_NAME, premise: SETTING, packVersionIds: [] })))).world;
  steps.push({ step: "world", worldId: world.id, title: world.title, premiseChars: SETTING.length });
  log("world created");
  const description = withCompanionLine(`${HERO_WHO}\n\n${HERO_SHEET}`, COMPANION_LINE);
  const input = { requestId: randomUUID(), worldId: world.id, worldVersion: world.version, title: `${HERO_NAME} · ${world.title}`.slice(0, 200), language: "en", name: HERO_NAME, description };
  const emptyDraft = (d) => d?.proposal?.schemaVersion === 3 && !d.proposal.sheet.skills.length && !d.proposal.sheet.abilities.length && d.proposal.notes.length > 0;
  let draft = await call("/api/campaign-bootstrap", { action: "creation.propose", input });
  let rebuilt = false;
  if (emptyDraft(draft)) { rebuilt = true; draft = await call("/api/campaign-bootstrap", { action: "creation.propose", input: { ...input, requestId: randomUUID() } }); }
  if (draft?.proposal?.schemaVersion !== 3) throw new Error(`the hero draft is not schema 3 (${draft?.proposal?.schemaVersion})`);
  const review = heroReviewForCommit(initialHeroReview(input, draft.proposal));
  const created = await call("/api/campaign-bootstrap", { action: "creation.commit", input: { requestId: randomUUID(), draftId: draft.draftId, review } });
  const cid = created.campaignId, heroId = created.heroId;
  steps.push({ step: "hero", heroId, rebuilt, companionLine: COMPANION_LINE, sheet: { role: review.sheet.role, level: review.sheet.level, skills: review.sheet.skills.length, abilities: review.sheet.abilities.length, items: review.possessions.length } });
  log(`campaign ${cid} created (the hero drafted by the wizard's DM)`);

  let snapshot = await call(`/api/campaigns/${cid}`);
  const guide = snapshot.documents.find((d) => d.id === snapshot.dmGuideDocumentId);
  if (!guide) throw new Error("the campaign has no DM guide document");
  const fence = async () => (await call(`/api/campaigns/${cid}/play?for=settings`)).timeline;
  const mutate = async (operation, payload, expectedRevision, extra = {}) => call("/api/mutations", { requestId: randomUUID(), operation, campaignId: cid, expectedRevision, payload, timeline: await fence(), ...extra });
  await mutate("document.save", { id: guide.id, title: guide.title, status: guide.status, body: GUIDE }, guide.revision);
  await mutate("document.save", { title: "The Ironmouth Reach — canon", status: "canon", body: CANON }, 0);
  snapshot = await call(`/api/campaigns/${cid}`);
  steps.push({ step: "documents", documents: snapshot.documents.map((d) => ({ title: d.title, status: d.status, chars: d.body.length })) });

  // «Правила и кости»: D&D 5e and the DCs shown — the settings screen's own save (settings.save through /api/mutations)
  const before = { rules: rulesSystemChoice(snapshot.settings.values.rulesSystem), showDc: snapshot.settings.values.showDc };
  let values = snapshot.settings.values;
  if (rulesSystemChoice(values.rulesSystem) !== "dnd5e") values = updateCampaignSettings(values, { type: "rulesSystem", value: "dnd5e" });
  if (values.showDc !== true) values = updateCampaignSettings(values, { type: "showDc", value: true });
  if (values !== snapshot.settings.values) await mutate("settings.save", values, snapshot.settings.revision, { correctionScope: "timeline" });
  snapshot = await call(`/api/campaigns/${cid}`);
  steps.push({ step: "rules", before, after: { rules: rulesSystemChoice(snapshot.settings.values.rulesSystem), label: snapshot.settings.values.rulesSystem.label, showDc: snapshot.settings.values.showDc } });

  await call(`/api/campaigns/${cid}/dm-secrets`, { scope: "wishes", body: WISHES, rebuild: false }, { method: "PUT" });
  const timeline = await fence();
  const catalog = await call(`/api/campaigns/${cid}/adventures?timelineId=${timeline.timelineId}&epoch=${timeline.epoch}`);
  const prepared = await call(`/api/campaigns/${cid}/adventures`, json(prepareAdventureAttempt(catalog, { title: CAMPAIGN_NAME, premise: wizardAdventurePremise(PREMISE, COMPANION, "en").slice(0, 20000), pacing: PACE })));
  const adventure = prepared.snapshot.adventures.find((a) => a.status === "prepared");
  steps.push({ step: "adventure", title: CAMPAIGN_NAME, premiseChars: PREMISE.length, wishesChars: WISHES.length });

  const current = await call(`/api/campaigns/${cid}/dm-settings`);
  await call(`/api/campaigns/${cid}/dm-settings`, { expectedRevision: current.revision, ...OWNER_SETTINGS, options: { ...current.options, ...OWNER_SETTINGS.options } });
  const saved = await call(`/api/campaigns/${cid}/dm-settings`);
  steps.push({ step: "dm", split: saved.split ? `${saved.split.writer.modelId} writes, ${saved.split.bookkeeper.modelId} records` : "single", depth: saved.depth, options: saved.options });
  if (saved.options?.dietLayer !== "L0" || saved.options?.dietTools !== false) throw new Error(`the diet settings did not save: ${JSON.stringify(saved.options)}`);

  // The craft cards active (as the owner's tables have them).
  let craft = await call("/api/dm-craft");
  let activated = 0;
  for (const key of [...new Set(craft.versions.map((row) => row.key))].sort()) {
    const versions = craft.versions.filter((row) => row.key === key).sort((a, b) => b.version - a.version);
    const effective = craft.effective.find((row) => row.key === key);
    if (!versions.length || effective?.activeVersionId === versions[0].id) continue;
    craft = await call("/api/dm-craft", { action: "activate", requestId: randomUUID(), expectedActivationRevision: effective?.activationRevision ?? 0, key, versionId: versions[0].id });
    activated++;
  }
  steps.push({ step: "craft", activated });

  // Pictures off (frames off, the autopilot off) and the soundtrack off: a text run.
  const media = {};
  try {
    const s = (await call(`/api/visual-frame?campaignId=${cid}&action=pictures`)).settings;
    const done = await call("/api/visual-frame", { action: "pictures.settings", campaignId: cid, input: { ...s, expectedRevision: s.revision, frames: "off", autopilot: { ...(s.autopilot ?? {}), enabled: false } } });
    media.pictures = `frames ${done.frames ?? done.settings?.frames}, autopilot ${(done.autopilot ?? done.settings?.autopilot)?.enabled ? "on" : "off"}`;
  } catch (error) { media.pictures = `not saved: ${String(error.message).slice(0, 200)}`; }
  try {
    const s = (await call(`/api/music?campaignId=${cid}&action=state`)).settings;
    const done = await call("/api/music", { action: "music.settings", campaignId: cid, input: { ...s, expectedRevision: s.revision, enabled: false } });
    media.music = (done.enabled ?? done.settings?.enabled) ? "on" : "off";
  } catch (error) { media.music = `not saved: ${String(error.message).slice(0, 200)}`; }
  steps.push({ step: "media", ...media });
  log(`media: ${JSON.stringify(media)}`);

  const start = json(versionAdventureAttempt(prepared.snapshot, adventure.id, "start"));
  let opening, proposals = 1;
  try { opening = await call("/api/campaign-bootstrap", { action: "opening.propose", input: start }); }
  catch (error) {
    log(`opening proposal failed once: ${String(error.message).slice(0, 200)}`);
    proposals++;
    opening = await call("/api/campaign-bootstrap", { action: "opening.propose", input: json(versionAdventureAttempt(prepared.snapshot, adventure.id, "start")) });
  }
  const openingReview = applyOpeningAnswers({ ...initialOpeningReview(opening.proposal), publicOpeningConfirmed: true }, opening.proposal.questions, "en");
  const startMinutes = startMinutesFromText(`${opening.proposal.narration ?? ""} ${opening.proposal.situation ?? ""}`, "en");
  await call("/api/campaign-bootstrap", { action: "opening.commit", input: { requestId: randomUUID(), campaignId: cid, draftId: opening.draftId, review: openingReview, startMinutes } });
  steps.push({ step: "opening", proposals, location: opening.proposal.location?.name ?? null, actors: opening.proposal.actors.map((a) => a.name ?? a.identity ?? null) });
  log("opening committed");

  // the world sheet's build starts at «Play» (the opening's commit): wait for it, so its cost falls before turn 1
  let sheet = null;
  for (let i = 0; i < 90; i++) {
    sheet = await call(`/api/campaigns/${cid}/world`).catch((error) => ({ error: String(error.message).slice(0, 200) }));
    const state = sheet?.build?.state ?? sheet?.status ?? null;
    if (sheet?.error || (state && !["queued", "building", "running"].includes(state))) break;
    await new Promise((done) => setTimeout(done, 10_000));
  }
  steps.push({ step: "world sheet", state: sheet?.build ?? sheet?.status ?? null, error: sheet?.error ?? null });
  log(`world sheet: ${JSON.stringify(sheet?.build ?? sheet?.status ?? sheet?.error ?? null).slice(0, 200)}`);

  // the owner's one manual save before play (docs/PLAY_PROMPT.md step 2), and the save policy as it stands
  const saves = await call(`/api/campaigns/${cid}/saves`);
  const made = await call(`/api/campaigns/${cid}/saves/create`, { requestId: randomUUID(), campaignId: cid, timeline: saves.timeline, expectedRevision: saves.runtimeRevision, expectedSavesRevision: saves.revision, kind: "manual", name: "before turn 1" });
  steps.push({ step: "save", policy: saves.policy, manual: made.saveId ?? null });
  return { cid, heroId, worldId: world.id, adventureId: adventure.id, steps };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const args = process.argv.slice(2);
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/chaos-run-1";
  mkdirSync(out, { recursive: true });
  const file = `${out}/campaign.json`;
  if (existsSync(file)) { console.log(`already made: ${JSON.parse(readFileSync(file, "utf8")).cid}`); process.exit(0); }
  const made = await createCampaign();
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), world: WORLD_NAME, campaign: CAMPAIGN_NAME, hero: HERO_NAME, companion: COMPANION_NAME,
    setting: SETTING, canon: CANON, guide: GUIDE, heroWho: HERO_WHO, heroSheet: HERO_SHEET, companionLine: COMPANION_LINE, companionText: COMPANION, premise: PREMISE,
    wishesDmOnly: WISHES, ownerSettings: OWNER_SETTINGS, pace: PACE, ...made }, null, 2) + "\n");
  console.log(`campaign.json written: ${made.cid}`);
}
