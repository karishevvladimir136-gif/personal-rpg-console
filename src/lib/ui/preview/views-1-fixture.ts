// VIEWS_1 Part 5: the synthetic campaign the headless check of the game screen plays on — ENGINE_2D_1's Greywater records
// (greywater-fixture.ts, invented by the session; no owner material) with the party at The Drowned Lantern in Vell's Reach,
// one session and its opening, two committed turns, the 2D board (each Greywater place's sheet and hotspots, the inn
// painted), the atlas placements and the pictures board (portraits for the hero and the companion, frames on request).
// Every picture is a file already in the repository: the LIVE2D_1 probe paintings and maps (synthetic) and this stage's
// opening-batch portraits (synthetic, docs/runs/views-1/opening-batch/NOTICE.md). Built for the check's network stand-in
// (scripts/views-1/check.mjs) and the preview page's first render; nothing here is read by the live app.
import { DM_LOOP_DEFAULT_LIMITS } from "../../gameplay/dm-loop/limits.ts";
import { DM_OPTION_DEFAULTS } from "../../gameplay/dm-loop/options.ts";
import type { CampaignSnapshot, Scene, Session } from "../../persistence/contracts.ts";
import type { PlaySnapshot, PublicTurn } from "../../gameplay/contracts.ts";
import type { DmSettings } from "../../gameplay/dm-loop/settings.ts";
import type { MapLayout } from "../../map/placement-contracts.ts";
import { defaultLive2dSettings, type Live2dBoard, type Live2dScene } from "../../live2d/contracts.ts";
import type { PictureBoard } from "../../visual-frame/pictures.ts";
import { previewPictureBoard } from "./stage-v-pictures.ts";
import { GREYWATER, GREYWATER_CAMPAIGN_ID, GREYWATER_IDS, GREYWATER_PLACES, greywaterPlacements, greywaterPois, greywaterRegionMap, greywaterSheet, greywaterSnapshot } from "./greywater-fixture.ts";

export const VIEWS_1_CAMPAIGN_ID = GREYWATER_CAMPAIGN_ID;
const id = (n: number) => `6e6e6e6e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 9, minute)).toISOString();
const row = (n: number, minute = 0) => ({ id: id(n), campaign_id: VIEWS_1_CAMPAIGN_ID, revision: 1, updated_at: at(minute) });
const I = GREYWATER_IDS;

export const VIEWS_1_IDS = {
  session: id(700), opening: id(701), turnOne: id(710), turnTwo: id(711),
  picHeroPortrait: id(800), picHeroFigure: id(801), picCorwinPortrait: id(802), style: id(805),
  picInn: id(810), picTown: id(811), picRegion: id(812),
  /** The ids a «Draw a frame» press answers with (the check's stand-in server). */
  frame: id(820), world: id(830),
};
const V = VIEWS_1_IDS;

/** Every synthetic picture by its id: the file in the repository and its size. */
export const VIEWS_1_FILES: Record<string, { path: string; width: number; height: number }> = {
  [V.picHeroPortrait]: { path: "docs/runs/views-1/opening-batch/01-portrait-rowan.jpg", width: 640, height: 640 },
  [V.picHeroFigure]: { path: "docs/runs/views-1/opening-batch/02-figure-rowan.jpg", width: 360, height: 640 },
  [V.picCorwinPortrait]: { path: "docs/runs/views-1/opening-batch/03-portrait-tamsin-vale.jpg", width: 640, height: 640 },
  // The inn's stand-in painting: the one ENGINE_2D_1 placed the inn's hotspots on.
  [V.picInn]: { path: `public${GREYWATER.inn.picture}`, width: 1344, height: 768 },
  [V.picTown]: { path: "public/preview/live2d/greywater/maps/town-reach.jpg", width: 1376, height: 768 },
  [V.picRegion]: { path: "public/preview/live2d/greywater/maps/region.jpg", width: 1376, height: 768 },
  [V.frame]: { path: `public${GREYWATER.inn.picture}`, width: 1344, height: 768 },
};

const OPENING = "Rain walks up the river and over the quay of Vell's Reach. The lamps of The Drowned Lantern are lit early; inside, the fire is low, " +
  "the barge-men have gone, and Ilsa wipes the counter as if it owes her money. Corwin takes the table by the candles and watches the door.";
const turn = (n: number, input: string, narration: string, minute: number, changes: PublicTurn["changes"]): PublicTurn => ({
  id: id(n), campaign_id: VIEWS_1_CAMPAIGN_ID, session_id: V.session, mode: "game", input, companionId: null, listenerIds: [], status: "committed",
  expectedRevision: n - 706, committedRevision: n - 705, settingsRevision: 1, created_at: at(minute), updated_at: at(minute), narration, visualDescription: null,
  checks: [], proposal: null, failure: null, canRetry: false, canCancel: false, timeline: { timelineId: id(900), epoch: 1 }, changes,
});

/** The records: Greywater in English, the party in the inn, one session with its opening and the two turns' scenes. */
export function views1Snapshot(): CampaignSnapshot {
  const base = greywaterSnapshot("en");
  const sessions: Session[] = [{ ...row(700), title: "Rain on the quay", status: "open", recap: "" }];
  const scene = (n: number, sequence: number, role: Scene["role"], title: string, body: string): Scene =>
    ({ ...row(n, sequence), sequence, session_id: V.session, title, body, role, settings_revision: 1, created_at: at(sequence) });
  const scenes: Scene[] = [
    scene(701, 1, "narration", "The Drowned Lantern", OPENING),
    scene(702, 2, "player", "Turn", "I shake off the rain and go to the counter."),
    scene(703, 3, "narration", "The counter", "Ilsa slides a cup across without being asked. «Barges are late,» she says. «Three days late.»"),
  ];
  // VIEWS_1 Part 5: the Story rail's party cards read hit points, conditions and the companion's noticed attitude
  const entities = base.entities.map((entity) => entity.id === I.hero ? { ...entity, hp: 21, max_hp: 24 }
    : entity.id === I.corwin ? { ...entity, hp: 9, max_hp: 16, conditions: ["soaked to the bone"],
      public_profile: { ...entity.public_profile, attitude: { text: "Wary of the Counting House; keeps an eye on the door.", lastNoticed: "Day 2, evening" } } }
    : entity);
  return structuredClone({
    ...base,
    entities,
    sessions, scenes,
    publicState: { ...base.publicState, revision: 5, summary: "The party is at The Drowned Lantern on the quay of Vell's Reach.", current_session_id: V.session, current_scene_id: id(703), current_location_id: I.inn },
  } satisfies CampaignSnapshot);
}

/** The play: the hero controlled, the companion and the innkeeper present, two committed turns, evening of day 2. */
export function views1Play(): PlaySnapshot {
  return structuredClone({
    rulesetId: "world-logic-v1", startupPending: false, timeline: { timelineId: id(900), epoch: 1 }, campaignId: VIEWS_1_CAMPAIGN_ID, revision: 5, configured: true, model: "claude-opus-5-5",
    configuration: { profile: "console-basic-v1", controlledEntityIds: [I.hero], presentEntityIds: [I.hero, I.corwin, I.ilsa], nearbyStorageIds: [], safeLocationIds: [I.inn], itemRules: [] },
    worldMinutes: 1440 + 19 * 60 + 10,
    turns: [
      turn(710, "I shake off the rain and go to the counter.", "Ilsa slides a cup across without being asked. «Barges are late,» she says. «Three days late.»", 5, []),
      turn(711, "I ask Ilsa who stopped the barges.", "She glances at Corwin's table, then at the door. «Ask the Counting House. They stopped paying the pilots before anyone stopped rowing.»", 9, []),
    ],
    restRecords: [], recipes: [], effects: [], encounters: [], participants: [], pendingActions: [], conversations: [], sessionGuidance: [], provenance: [],
  } satisfies PlaySnapshot);
}

export const views1DmSettings: DmSettings = {
  campaignId: VIEWS_1_CAMPAIGN_ID, runtime: "dm-loop-v1", dmTurn: { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "medium" },
  limits: { ...DM_LOOP_DEFAULT_LIMITS }, customLimits: false, depth: { min: "medium", max: "xhigh" }, notebookVisible: false, boostNext: false,
  voiceExamples: false, voiceMode: "off", voiceTokenCap: 30_000, split: null, snapshotsKeep: null, options: { ...DM_OPTION_DEFAULTS }, revision: 1,
};

/** The 2D board: every Greywater place with its sheet (evening, no weather) and hotspots; the inn painted and checked. */
export function views1Board(): Live2dBoard {
  const scenes: Live2dScene[] = GREYWATER_PLACES.map((place) => ({
    locationId: I[place], revision: 2, sheet: greywaterSheet(place, "en", "evening", null), status: "checked", pictureId: place === "inn" ? V.picInn : null,
    check: null, sideList: [], redraws: 0, error: null, updatedAt: at(2),
  }) as Live2dScene);
  return structuredClone({
    campaignId: VIEWS_1_CAMPAIGN_ID, settings: defaultLive2dSettings, scenes,
    pois: GREYWATER_PLACES.flatMap((place) => greywaterPois(place, "en")),
    regionMaps: [greywaterRegionMap("en")], battleMaps: [],
  } satisfies Live2dBoard);
}

export function views1MapLayout(): MapLayout {
  return { timeline: { timelineId: id(900), epoch: 1 }, placements: greywaterPlacements() };
}

/** The pictures board: frames on request («off»), the portraits, the hero's figure, the inn's painting; `frames` adds the
 * frame rows a press has drawn. Today's count is the pictures on the board (the daily cap is far). */
export function views1Pictures(frames: { turnId: string }[] = []): PictureBoard {
  const { board } = previewPictureBoard({
    campaignId: VIEWS_1_CAMPAIGN_ID, worldId: V.world, timeline: { timelineId: id(900), epoch: 1 }, at,
    style: { id: V.style, scope: "campaign", preset: "watercolor", label: "Ink and wash" },
    anchors: [
      { id: V.picHeroPortrait, subjectKind: "entity", subjectId: I.hero, composition: "portrait", image: "" },
      { id: V.picHeroFigure, subjectKind: "entity", subjectId: I.hero, composition: "figure", image: "" },
      { id: V.picCorwinPortrait, subjectKind: "entity", subjectId: I.corwin, composition: "portrait", image: "" },
      { id: V.picInn, subjectKind: "location", subjectId: I.inn, composition: "scene", image: "" },
    ],
    frames: frames.map((row, index) => ({ id: index ? id(820 + index) : V.frame, turnId: row.turnId, image: "", trigger: "redraw" })),
  });
  // the inn's painting keeps its own size (the scene's tokens and hotspots stand on it)
  const pictures = board.pictures.map((row) => (row.id === V.picInn ? { ...row, width: 1344, height: 768 } : row));
  return { ...board, pictures, settings: { ...board.settings, frames: "off", timeZone: "UTC" } };
}
