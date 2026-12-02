// DM_LAYER_2 Part 6 (docs/stages/DM_LAYER_2.md §13): the synthetic campaign the player agent plays — written by the session
// for this run, not Greywater and not any owner world; one hero with two hooks in the backstory. Everything here is
// invented content and may live in the repository. The campaign is made the way the owner makes one — the wizard's own
// steps through the app's server functions (as scripts/game-player-1/table.mjs does for its tables) — with the owner's DM
// settings: «Opus writes — Opus records», depth high → extra high, pictures and the soundtrack off.
import { randomUUID } from "node:crypto";
import { OWNER_SETTINGS, PACE } from "../../game-player-1/table.mjs";

export const HERO_NAME = "Corin Vale";
export const WORLD_NAME = "The Low Country of Sarn";
export const CAMPAIGN_NAME = "Low Water at Marrowmouth";

export const SETTING = `Sarn is a drowned country: a tidal fen held back by dykes, sluices and long habit. Twice a day the sea comes in over the flats and twice a day it leaves, and everything in Sarn — law, money, marriage, murder — is arranged around who holds the water and when. The towns stand on peat islands and on stilts; the roads are causeways that the spring tides close; the bells on the bell-poles ring the water's hours, not the sun's.

Three powers share the country and do not love each other. The Dyke Court: the reeves, one to a sluice-district, who hold the water-rights and judge by them. The Ferrymen's Compact — «the Poles» — who own every crossing, carry every letter and forget no debt. And the Quiet House: a fen convent of grey sisters that takes in debtors and penitents and keeps them at work until a debt is «drowned», which can take a life.

Older than all three are the Under-Sarn: the people who lived here before the water, whose stone markers and drowned lanes come up at the lowest tides. Magic in Sarn is rare, river-bound and old: a tide-oath sworn over running water binds the one who swears it, and people do not swear lightly.

Tone: in Sarn the water keeps accounts. Every risk is paid for by someone — if not by the one who took it, then by whoever was standing nearest. People are dry, practical and slow to trust; kindness is real and is always remembered, like a debt.

Rules: Dungeons & Dragons, fifth edition, played light — a roll only when the outcome is uncertain and interesting. Money: silver marks and copper bits (ten bits to the mark); a labourer's day is four bits.`;

export const CANON = `# The Low Country of Sarn — canon

## The land
- A tidal fen about four days' walk across; the sea to the west, the peat uplands to the east. Two tides a day; the spring tides close the causeways.
- Marrowmouth: the town where the river Marrow meets the flats — some two thousand people on three peat islands joined by causeways, the seat of the reeve of the Lower Sluices.
- The Lower Sluices: the district around Marrowmouth — farms behind the dykes, eel-weirs, peat cuttings, a few hamlets, old Under-Sarn stones at low water.
- Upriver lie the Middle Sluices and the abbey-town of Saltreach, where the Quiet House has its mother house.

## The powers
- The Dyke Court. A reeve to each sluice-district; they hold the water-rights (who may open which sluice, when) and judge disputes by them. A reeve's seal on a water-writ is law.
- The Ferrymen's Compact («the Poles»). Every ferry, every letter-run and most loans. A debt to the Compact is written on a tally-stick split in two; the Compact keeps its half for ever.
- The Quiet House. Grey sisters who take debtors and penitents into bond-work until the debt is «drowned». They are honest, hard and not cruel. A bonded person may receive one letter a season.

## Customs
- A tide-oath: sworn aloud over running water, hand in the stream. Breaking one is the worst thing a person of Sarn can do; many believe the water itself collects.
- The bell-poles ring the water's hours: flood, high, ebb, low.
- Nobody builds on a stone of the Under-Sarn, and nobody moves one.

## Money and prices
- Silver marks and copper bits, ten bits to the mark. A meal: 2 bits. A bed: 4 bits. A ferry crossing: 1 bit. A week's bond-work is counted at 2 marks.`;

export const GUIDE = `# The rules of this campaign

Dungeons & Dragons, fifth edition, played light. A roll only when the outcome is uncertain and the failure is interesting; never for a thing a competent person simply does. Difficulty by the fiction, said in the story, not in numbers. Combat is rare, fast and has consequences: wounds last, the dead stay dead, the law of Sarn asks who started it.

The hero is level 3. Money is silver marks and copper bits. Time matters: the tides close and open roads.

The table likes: people who want things; a world that goes on without the hero; mysteries that can be worked out; quiet scenes; not every door hiding a treasure.`;

export const HERO_WHO = `Corin Vale, twenty-four, a debt-courier for hire: he carries sealed letters and split tally-sticks between people who would rather not meet. Born in the Middle Sluices, apprenticed at fourteen to a dyke-warden, and gone from that trade at nineteen, the year the Saltreach sluice-key went missing.

Two things he carries that are not in his satchel.

His sister. It was Corin who took the Saltreach sluice-key, for a man who paid well and was never seen again; it was his sister Anwen Vale, a lock-keeper's clerk, who was found with the empty key-case and would not say whose hand had been in it. She has been in bond at the Quiet House for five years, drowning a debt that is his. He has never written to her. He has never told anyone.

His oath. The night of the Saltreach breach the water took him off the causeway, and a ferryman of the Compact, Harl Oddo, pulled him out by the hair. Corin swore a tide-oath there in the flood, hand in the water: one service, whatever is asked, whenever it is called. It has not been called in five years. Ferrymen have long memories.

He is quick, quiet, good with locks, papers and other people's lies, bad at asking for help. He does not break a promise made over water — not from honour, he would say: from fear.`;

export const HERO_SHEET = `Corin Vale — human rogue, level 3 (D&D 5e), background: courier (as urchin)
STR 10, DEX 16 (+3), CON 12 (+1), INT 14 (+2), WIS 12 (+1), CHA 13 (+1). Proficiency +2. HP 21. AC 14 (leather armour). Speed 30 ft.
Saves: Dexterity +5, Intelligence +4.
Skills: Stealth +7 (expertise), Thieves' tools +7 (expertise), Deception +3, Insight +3, Investigation +4, Perception +3, Sleight of Hand +5, Persuasion +3.
Features: Sneak Attack 2d6, Cunning Action, Thieves' Cant; archetype: Thief (Fast Hands, Second-Story Work).
Attacks: shortsword +5, 1d6+3 piercing; dagger +5, 1d4+3 piercing (thrown 20/60).
Gear: leather armour, shortsword, two daggers, thieves' tools, a waxed courier's satchel, a hooded lantern, 50 ft of line, a split tally-stick (his half of a debt he does not explain), 6 marks and 8 bits.
Languages: the common tongue of Sarn, the ferrymen's cant.
Weakness: he will not break a promise made over water.`;

export const PREMISE = `Corin Vale comes into Marrowmouth on the evening ferry, at low water, with a sealed debt-letter in his satchel: to be put into the hand of the reeve of the Lower Sluices and no other, and paid on delivery. The river is lower than anyone remembers. The town is quieter than it should be.`;

/** DM-only («Пожелания к приключению»): the length that makes the first arc end inside the run, and the owner's balance. */
export const WISHES = `A short first adventure: about two hours of play, some twenty turns — one errand with a set-up, a middle and an end, and then the campaign goes on from what happened. Mystery over fighting. A world that moves while the hero is busy elsewhere. Not every door should pay: sometimes a house is just a house. Use his sister and his oath — he would bite on either.`;

/** The files the player may read (the owner's view): the world, the canon, the rules, the hero, the premise. Never the wishes. */
export function playerFiles() {
  const parts = [["The world", `${WORLD_NAME}\n\n${SETTING}`], ["The Low Country of Sarn — canon", CANON], ["The rules of this campaign (D&D 5e)", GUIDE],
    ["Your hero — «Who are you?»", HERO_WHO], ["Your hero's sheet", HERO_SHEET], ["The campaign", `${CAMPAIGN_NAME}\n\n${PREMISE}\n\nWho goes with the hero: no one.`]];
  return parts.map(([title, body]) => `<file title="${title}">\n${body}\n</file>`).join("\n\n");
}

/** The player's system prompt: GAME_PLAYER_1's text with this hero's name and files; from the second session on, the
 * player's own record of the sessions before (the owner remembers his; a fresh conversation would not). No instruction to
 * test, probe, evaluate or be interesting: it plays. */
export function playerSystem(earlier = []) {
  const head = `You are a player sitting down to a campaign of a tabletop role-playing game, played in an app. The game master is an AI model. You play ${HERO_NAME}. Here is what you know — the campaign files you can read in the app:`;
  const tail = ["How the table works: each message you write is one turn — one action, typed as you would type it at the table. The game master answers.",
    "The screen's buttons are shown in square brackets, like [Roll the die] or [Onward]; to press one, write its name.",
    "To ask the game master something out of game, start your message with «?».",
    "You may end the session whenever you like by saying so."].join(" ");
  const before = earlier.length ? `\n\nThis is session ${earlier.length + 1} of the campaign. Your own earlier sessions at this table, as they went:\n\n${earlier.map((text, index) => `<session number="${index + 1}">\n${text}\n</session>`).join("\n\n")}` : "";
  return `${head}\n\n${playerFiles()}${before}\n\n${tail}`;
}

/** The campaign: { cid, heroId, worldId, adventureId, steps } — world, hero (drafted by the wizard's DM from «Who are you?» and
 * the sheet), the canon and the guide, the wishes (DM-only), the adventure, the owner's DM settings, the opening. */
export async function createSyntheticCampaign(app, { log = () => {}, closed = () => false } = {}) {
  const { server, lib } = app;
  const steps = [];
  const worlds = await server.adventures.adventureService(null);
  const world = (await worlds.performWorld(lib.client.createWorldAttempt(await worlds.worlds(), { title: WORLD_NAME, premise: SETTING, packVersionIds: [] }))).world;
  steps.push({ step: "world", title: world.title, premiseChars: SETTING.length });
  const input = { requestId: randomUUID(), worldId: world.id, worldVersion: world.version, title: `${HERO_NAME} · ${world.title}`.slice(0, 200), language: "en", name: HERO_NAME, description: `${HERO_WHO}\n\n${HERO_SHEET}` };
  const emptyDraft = (d) => d?.proposal?.schemaVersion === 3 && !d.proposal.sheet.skills.length && !d.proposal.sheet.abilities.length && d.proposal.notes.length > 0;
  let draft = await server.bootstrap.performBootstrap({ action: "creation.propose", input });
  let rebuilt = false;
  if (emptyDraft(draft) && !closed()) { rebuilt = true; draft = await server.bootstrap.performBootstrap({ action: "creation.propose", input: { ...input, requestId: randomUUID() } }); }
  if (draft?.proposal?.schemaVersion !== 3) throw new Error(`the hero draft is not schema 3 (${draft?.proposal?.schemaVersion})`);
  const review = lib.heroDraft.heroReviewForCommit(lib.heroDraft.initialHeroReview(input, draft.proposal));
  const created = await server.bootstrap.performBootstrap({ action: "creation.commit", input: { requestId: randomUUID(), draftId: draft.draftId, review } });
  const cid = created.campaignId, heroId = created.heroId;
  steps.push({ step: "hero", rebuilt, empty: emptyDraft(draft), sheet: { role: review.sheet.role, level: review.sheet.level, skills: review.sheet.skills.length, abilities: review.sheet.abilities.length, items: review.possessions.length } });
  log("  campaign created (hero drafted by the wizard's DM)");
  let snapshot = await server.publicCampaign.readPublicCampaign(cid);
  const guide = snapshot.documents.find((d) => d.id === snapshot.dmGuideDocumentId);
  if (!guide) throw new Error("the campaign has no DM guide document");
  const mutate = async (operation, payload, expectedRevision) => server.repository.applyMutation({ requestId: randomUUID(), operation, campaignId: cid, expectedRevision, payload, timeline: await app.f.fence(cid) });
  await mutate("document.save", { id: guide.id, title: guide.title, status: guide.status, body: GUIDE }, guide.revision);
  await mutate("document.save", { title: "The Low Country of Sarn — canon", status: "canon", body: CANON }, 0);
  snapshot = await server.publicCampaign.readPublicCampaign(cid);
  steps.push({ step: "documents", documents: snapshot.documents.map((d) => ({ title: d.title, status: d.status, chars: d.body.length })) });
  await server.secrets.saveDmSecrets(cid, { scope: "wishes", body: WISHES, rebuild: false });
  const adventures = await server.adventures.adventureService(cid);
  const catalog = await adventures.read(cid, await app.f.fence(cid));
  const prepared = await adventures.perform(lib.client.prepareAdventureAttempt(catalog, { title: CAMPAIGN_NAME, premise: lib.wizardText.wizardAdventurePremise(PREMISE, "", "en").slice(0, 20000), pacing: PACE }));
  const adventure = prepared.snapshot.adventures.find((a) => a.status === "prepared");
  steps.push({ step: "adventure", title: CAMPAIGN_NAME, premiseChars: PREMISE.length, wishesChars: WISHES.length });
  const current = await server.dmSettings.readDmSettings(cid);
  await server.dmSettings.saveDmSettings(cid, { expectedRevision: current.revision, ...OWNER_SETTINGS, options: { ...current.options, ...OWNER_SETTINGS.options } });
  const saved = await server.dmSettings.readDmSettings(cid);
  steps.push({ step: "dm", split: saved.split ? `${saved.split.writer.modelId} writes, ${saved.split.bookkeeper.modelId} records` : "single", depth: saved.depth, options: saved.options });
  steps.push({ step: "craft", ...(await activateCraft(server)) });
  steps.push({ step: "media", ...(await mediaOff(app, cid)) });
  const start = lib.client.versionAdventureAttempt(prepared.snapshot, adventure.id, "start");
  let opening, proposals = 1;
  try { opening = await server.bootstrap.performBootstrap({ action: "opening.propose", input: start }); }
  catch (error) {
    if (closed()) throw error;
    proposals++;
    opening = await server.bootstrap.performBootstrap({ action: "opening.propose", input: lib.client.versionAdventureAttempt(prepared.snapshot, adventure.id, "start") });
  }
  const openingReview = lib.openingAnswers.applyOpeningAnswers({ ...lib.validation.initialOpeningReview(opening.proposal), publicOpeningConfirmed: true }, opening.proposal.questions, "en");
  const startMinutes = lib.wizardText.startMinutesFromText(`${opening.proposal.narration ?? ""} ${opening.proposal.situation ?? ""}`, "en");
  await server.bootstrap.performBootstrap({ action: "opening.commit", input: { requestId: randomUUID(), campaignId: cid, draftId: opening.draftId, review: openingReview, startMinutes } });
  steps.push({ step: "opening", proposals, location: opening.proposal.location?.name ?? null, actors: opening.proposal.actors.length });
  log("  opening committed");
  return { cid, heroId, worldId: world.id, adventureId: adventure.id, steps };
}

async function activateCraft(server) {
  let view = await server.craft.readDmCraft();
  const keys = [...new Set(view.versions.map((row) => row.key))].sort();
  let activated = 0;
  for (const key of keys) {
    const versions = view.versions.filter((row) => row.key === key).sort((a, b) => b.version - a.version);
    const effective = view.effective.find((row) => row.key === key);
    if (!versions.length || effective?.activeVersionId === versions[0].id) continue;
    view = await server.craft.executeDmCraft({ action: "activate", requestId: randomUUID(), expectedActivationRevision: effective?.activationRevision ?? 0, key, versionId: versions[0].id });
    activated++;
  }
  return { keys: keys.length, activated };
}
async function mediaOff(app, cid) {
  const out = {};
  try {
    const s = (await app.server.pictures.readPictureBoard(cid)).settings;
    const saved = await app.server.pictures.savePictureSettings(cid, { ...s, expectedRevision: s.revision, frames: "off", autopilot: { ...(s.autopilot ?? {}), enabled: false } });
    out.pictures = `frames ${saved.frames}, autopilot ${saved.autopilot?.enabled ? "on" : "off"}`;
  } catch (error) { out.pictures = `not saved: ${String(error?.message ?? error).slice(0, 120)}`; }
  try {
    const s = (await app.server.music.readMusicState(cid)).settings;
    out.music = (await app.server.music.saveMusicSettings(cid, { ...s, expectedRevision: s.revision, enabled: false })).enabled ? "on" : "off";
  } catch (error) { out.music = `not saved: ${String(error?.message ?? error).slice(0, 120)}`; }
  return out;
}
