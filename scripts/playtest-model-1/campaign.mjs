// PLAYTEST_MODEL_1 Part 1 item 3: the synthetic campaign, shaped like the owner's game (a river port town, a clerk, a
// companion with a sheet and a voice, a boat, a mine within a day's walk where the thing the party wants lies) and
// written for this run only — not Greywater, not Sarn, nothing of the owner's campaign. It is made the way the owner makes
// one: the wizard's own steps, over HTTP, on the sandbox app (scripts/eval/dm-layer-2/world.mjs did the same steps in
// process): the world, «Who are you?» drafted by the wizard's DM, the canon and the guide, the wishes (DM-only), the
// adventure with its companion, the owner's DM settings (the writer and bookkeeper split, depth high → extra high), pictures
// and the soundtrack off, the opening. «Play» then starts the world sheet's build and the journal's first page; the
// opening's port gets its town seed.
//   node scripts/playtest-model-1/campaign.mjs --out docs/runs/playtest-model-1
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { call, signIn } from "./http.mjs";
import { createWorldAttempt, prepareAdventureAttempt, versionAdventureAttempt } from "../../src/lib/adventures/client.ts";
import { heroReviewForCommit, initialHeroReview } from "../../src/lib/adventures/hero-draft.ts";
import { initialOpeningReview } from "../../src/lib/adventures/bootstrap-validation.ts";
import { applyOpeningAnswers } from "../../src/lib/adventures/opening-answers.ts";
import { startMinutesFromText, wizardAdventurePremise } from "../../src/lib/adventures/wizard-text.ts";

export const HERO_NAME = "Wenna Corr";
export const COMPANION_NAME = "Dunne Harrow";
export const WORLD_NAME = "The Ommer Valley";
export const CAMPAIGN_NAME = "The Patient Ann";

export const SETTING = `The Ommer is a slow brown river that carries lead and wool down to the sea, and Hollin Staithe is where it is weighed. The town is a river port of some three thousand people: stone wharves and timber staithes along the north bank, warehouses with hoist-beams, a chain ferry, an old bridge too low for masted boats, chapels, alehouses and a toll office where every cargo is weighed and written down.

Three powers keep the town turning. The Staithe Office: the toll-house on the main wharf, where the tally clerks weigh cargo, collect mooring fees and seize boats whose fees go unpaid. The Lightermen's Fellowship: the barge crews and pilots, who own their boats in shares, help each other and distrust everyone else. And the Gallow Pit Company: new money from the city, which has bought the old lead mine at Gallow Pit, a day's walk up the valley, and is working it again with cheap crews and short contracts.

The mine is old. Its upper galleries were worked by hand two generations ago; its lower levels flooded and were closed after a collapse that killed eleven men. The Company has pumped part of the water out this season. People in the Staithe say the Company pays well and asks few questions, and that not every crew it hires comes back down the hill.

Tone: plain and practical, close to the ground. Money, weather, the river's level and people's debts decide most things. Magic is rare and mostly rumour. Kindness is remembered; so are grudges.

Rules: Dungeons & Dragons, fifth edition, played light — a roll when the outcome is uncertain and matters. Money: silver shillings and copper pennies (twelve pennies to the shilling); a labourer's day is ten pennies.`;

export const CANON = `# The Ommer Valley — canon

## The land
- The River Ommer runs east to west, slow and brown, navigable by lighters (flat barges) from Hollin Staithe down to the sea, three days away.
- Hollin Staithe: a river port on the north bank. The main wharf, the Staithe Office (toll-house), the warehouses, the chain ferry, the low old bridge, the Fellowship's hall, the Lantern alehouse.
- Gallow Pit: an old lead mine a day's walk up the valley on the north side, on a bare hill. A winding-house, a pump-engine, spoil heaps, an adit (a level tunnel) into the hillside, shafts to the lower levels. The lower levels flooded thirty years ago.

## The powers
- The Staithe Office. Tally clerks weigh every cargo and record it in the great ledger. Mooring fees are paid at the month's end; a boat whose fee is unpaid for a month is chained and sold.
- The Lightermen's Fellowship. Boats are owned in shares, usually by families. A pilot carries a brass pilot's token stamped with the family mark; the Fellowship knows every mark.
- The Gallow Pit Company. City owners, a resident agent at the pit, short contracts paid by the week. It sends its ore down the river on hired lighters.

## Money and prices
- Twelve copper pennies to the silver shilling. A meal: 3 pennies. A bed: 6 pennies. A month's mooring on the main wharf: 4 shillings. A week's wage at the pit: 6 shillings.`;

export const GUIDE = `# The rules of this campaign

Dungeons & Dragons, fifth edition, played light. A roll only when the outcome is uncertain and failure matters; a competent person simply does the ordinary things of their trade. Combat is quick and has consequences; wounds last.

The hero is level 3. Money is shillings and pennies. Time matters: the mooring fee is due at the month's end.

The table likes: people who want things; a world that moves when the hero is elsewhere; mysteries that can be worked out; a boat that feels like home.`;

export const HERO_WHO = `Wenna Corr, twenty-seven, a lighter-pilot of Hollin Staithe. She steers barges down the Ommer and knows every shoal between the Staithe and the sea. She and her younger brother Tobin own the lighter Patient Ann in equal shares; their father built her.

Three weeks ago Tobin took a contract with the Gallow Pit Company to cart ore and went up the hill. He has not come back. The Company's agent sent word that he «left the contract» and owes the Company a week's advance. Wenna does not believe it: Tobin would not leave the boat. Without him she cannot work the Patient Ann alone, and the month's mooring fee is due at the Staithe Office in four days. If it is not paid, the boat is chained.

She is steady, practical and stubborn, good with ropes, water and weather, slow to trust people with clean hands. She would rather work than ask for help, and she does not lie well.`;

export const HERO_SHEET = `Wenna Corr — human fighter, level 3 (D&D 5e), background: sailor (river pilot)
STR 15 (+2), DEX 14 (+2), CON 14 (+2), INT 10 (+0), WIS 13 (+1), CHA 10 (+0). Proficiency +2. HP 28. AC 15 (studded leather, no shield). Speed 30 ft.
Saves: Strength +4, Constitution +4.
Skills: Athletics +4, Perception +3, Survival +3, Insight +3, Intimidation +2.
Tools: water vehicles, navigator's tools.
Features: Fighting Style (Defence), Second Wind, Action Surge; archetype: Battle Master (manoeuvres: Trip Attack, Riposte, Precision Attack; 4 superiority dice d8).
Attacks: boathook (as a spear) +4, 1d6+2 piercing (1d8+2 two-handed); hand axe +4, 1d6+2 slashing (thrown 20/60); light crossbow +4, 1d8+2 piercing (20 bolts).
Gear: studded leather, boathook, two hand axes, light crossbow and bolts, 50 ft of hemp rope, a hooded lantern, tinderbox, a tally-book and a stub of pencil, the Patient Ann's share-paper, 2 shillings and 9 pennies.
Languages: common, the river cant.`;

export const COMPANION = `${COMPANION_NAME}, sixty, an old lighterman who crewed for Wenna's father and has known her since she was small. Broad, slow, silent until he is sure; he says what he thinks in few words and does not soften it. He distrusts the Gallow Pit Company and anyone in a clean coat. He carries a cudgel and a gutting knife, and he can still pole a loaded lighter all day.`;

export const PREMISE = `Wenna Corr walks up the main wharf of Hollin Staithe at dusk, with what money she has, to the Staithe Office: to pay what she can of the Patient Ann's mooring fee, and to ask the tally clerk who signed her brother Tobin's ore contract and where the Company's ore lighters load. Dunne Harrow stays with the boat. The month ends in four days.`;

/** DM-only («Wishes for the adventure»): the length, the owner's balance, and the planner's seed — what the party wants is
 * down in the mine. Never shown to the player. */
export const WISHES = `A first adventure of about fifty turns: the Staithe, the clerk and the boat's fee first, then the trail to Gallow Pit, a day's walk up the valley. The mine has an underground level; what the hero is looking for lies down there — lay that level with the dungeon tool when the party goes in. A fight is welcome when it comes from the story. Use the clerk, the boat's fee and Dunne's opinions. A world that moves while the hero is busy elsewhere.`;

export const OWNER_SETTINGS = {
  runtime: "dm-loop-v1",
  dmTurn: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" },
  depth: { min: "high", max: "xhigh" },
  voiceMode: "off",
  split: { writer: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" }, bookkeeper: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" } },
  options: { instructions: "en", memory: "standard", companionRolls: "dm" },
  boostNext: false,
};
export const PACE = { kind: "evening", custom: null };

/** The files the player may read (the owner's view): the world, the canon, the rules, the hero, the companion, the premise. */
export function playerFiles() {
  const parts = [["The world", `${WORLD_NAME}\n\n${SETTING}`], ["The Ommer Valley — canon", CANON], ["The rules of this campaign (D&D 5e)", GUIDE],
    ["Your hero — «Who are you?»", HERO_WHO], ["Your hero's sheet", HERO_SHEET], ["The campaign", `${CAMPAIGN_NAME}\n\n${PREMISE}\n\nGoing with the hero: ${COMPANION}`]];
  return parts.map(([title, body]) => `<file title="${title}">\n${body}\n</file>`).join("\n\n");
}

const json = (value) => JSON.parse(JSON.stringify(value));

export async function createCampaign({ log = console.log, allowStandIn = false } = {}) {
  const steps = [];
  await signIn({ allowStandIn });
  const worlds = await call("/api/worlds");
  const world = (await call("/api/worlds", json(createWorldAttempt(worlds, { title: WORLD_NAME, premise: SETTING, packVersionIds: [] })))).world;
  steps.push({ step: "world", worldId: world.id, title: world.title, premiseChars: SETTING.length });
  log("world created");
  const input = { requestId: randomUUID(), worldId: world.id, worldVersion: world.version, title: `${HERO_NAME} · ${world.title}`.slice(0, 200), language: "en", name: HERO_NAME, description: `${HERO_WHO}\n\n${HERO_SHEET}` };
  const emptyDraft = (d) => d?.proposal?.schemaVersion === 3 && !d.proposal.sheet.skills.length && !d.proposal.sheet.abilities.length && d.proposal.notes.length > 0;
  let draft = await call("/api/campaign-bootstrap", { action: "creation.propose", input });
  let rebuilt = false;
  if (emptyDraft(draft)) { rebuilt = true; draft = await call("/api/campaign-bootstrap", { action: "creation.propose", input: { ...input, requestId: randomUUID() } }); }
  if (draft?.proposal?.schemaVersion !== 3) throw new Error(`the hero draft is not schema 3 (${draft?.proposal?.schemaVersion})`);
  const review = heroReviewForCommit(initialHeroReview(input, draft.proposal));
  const created = await call("/api/campaign-bootstrap", { action: "creation.commit", input: { requestId: randomUUID(), draftId: draft.draftId, review } });
  const cid = created.campaignId, heroId = created.heroId;
  steps.push({ step: "hero", heroId, rebuilt, sheet: { role: review.sheet.role, level: review.sheet.level, skills: review.sheet.skills.length, abilities: review.sheet.abilities.length, items: review.possessions.length } });
  log(`campaign ${cid} created (the hero drafted by the wizard's DM)`);

  let snapshot = await call(`/api/campaigns/${cid}`);
  const guide = snapshot.documents.find((d) => d.id === snapshot.dmGuideDocumentId);
  if (!guide) throw new Error("the campaign has no DM guide document");
  const fence = async () => (await call(`/api/campaigns/${cid}/play?for=settings`)).timeline;
  const mutate = async (operation, payload, expectedRevision) => call("/api/mutations", { requestId: randomUUID(), operation, campaignId: cid, expectedRevision, payload, timeline: await fence() });
  await mutate("document.save", { id: guide.id, title: guide.title, status: guide.status, body: GUIDE }, guide.revision);
  await mutate("document.save", { title: "The Ommer Valley — canon", status: "canon", body: CANON }, 0);
  snapshot = await call(`/api/campaigns/${cid}`);
  steps.push({ step: "documents", documents: snapshot.documents.map((d) => ({ title: d.title, status: d.status, chars: d.body.length })) });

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

  // Pictures off (frames off, the autopilot off) and the soundtrack off: this is a text playtest.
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
  return { cid, heroId, worldId: world.id, adventureId: adventure.id, steps };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const args = process.argv.slice(2);
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/playtest-model-1";
  mkdirSync(out, { recursive: true });
  const file = `${out}/campaign.json`;
  if (existsSync(file)) { console.log(`already made: ${JSON.parse(readFileSync(file, "utf8")).cid}`); process.exit(0); }
  const made = await createCampaign();
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...made }, null, 2) + "\n");
  console.log(`campaign.json written: ${made.cid}`);
}
