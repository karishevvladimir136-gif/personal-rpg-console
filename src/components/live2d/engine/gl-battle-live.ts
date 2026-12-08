// MERGE_PLAY_2B Part 1 item 2: the live game's own path, on a synthetic fight (ENGINE_2D_0's ford, its round 2 → 3) for
// the preview and the headless check where no sandbox runs: the turn committed through the server's recorder
// (`recordTurnEffects` over a shadow of the records, as the DM loop calls it before the commit), the surface's own
// builders (`battleStateOf` reading the encounter's queue, `sceneStateOf` for the place's scene), and the room's
// people by record (`roomPeopleOf`, the surface's default floor). Server-only (it runs the loop's shadow); invented names.
import { battlePreview } from "@/lib/ui/preview/live2d-battle-fixture";
import { ShadowState } from "@/lib/gameplay/dm-loop/shadow";
import { recordTurnEffects } from "@/lib/gameplay/dm-loop/fight-effects";
import { parseField } from "@/lib/live2d/battle/contracts";
import type { RuntimeSource } from "@/lib/gameplay/server-contracts";
import type { EngineLanguage } from "@/lib/live2d/engine/battle-state";
import type { Live2dBoard, SceneSheet } from "@/lib/live2d/contracts";
import { defaultProjection, roomPeopleOf } from "@/lib/live2d-gl/room-people";
import { battleStateOf, initiativeOfFight, sceneStateOf } from "@/components/play-surface/surface-states";
import type { EffectPreviewState } from "./gl-battle-preview";

/** The ford has no scene in the 2D fixture; a synthetic one (no picture: 3C's composed scene draws the fight's people). */
const fordSheet = (ru: boolean): SceneSheet => ({
  summary: ru ? "Каменный брод через мелкую реку: плоские камни поперёк течения, старая сторожка на западном берегу, ивы на восточном." : "A stone ford across a shallow river: flat stones across the current, an old watch hut on the west bank, willows on the east.",
  features: [
    { key: "stones", label: ru ? "Камни брода" : "Ford stones", kind: "feature", description: "flat stones across the river", mustShow: true, targetLocationId: null },
    { key: "hut", label: ru ? "Сторожка" : "Watch hut", kind: "object", description: "an old timber watch hut on the west bank", mustShow: true, targetLocationId: null },
    { key: "willows", label: ru ? "Ивы" : "Willows", kind: "feature", description: "willows leaning over the east bank", mustShow: false, targetLocationId: null },
  ],
  people: [], light: "grey morning light", timeOfDay: "morning", never: ["a bridge"], crowded: false, language: ru ? "ru" : "en",
});
const withFordScene = (board: Live2dBoard, locationId: string, ru: boolean): Live2dBoard => board.scenes.some((row) => row.locationId === locationId) ? board : {
  ...board, scenes: [...board.scenes, { locationId, revision: 1, sheet: fordSheet(ru), status: "checked", pictureId: null, check: null, sideList: [], redraws: 0, error: null, updatedAt: board.scenes[0]?.updatedAt ?? "" }],
};

type Round = ReturnType<typeof battlePreview>;

/** Dexterity on the synthetic sheets (the fixture's have none), so the initiative card can show each die and modifier. */
const DEX: Record<string, number> = { "Ярвен": 14, "Хват": 12, "Тобин": 16, "Косой": 14, "Рябой": 10 };
const withDex = (snapshot: Round["snapshot"]): Round["snapshot"] => ({ ...snapshot, entities: snapshot.entities.map((row) => (DEX[row.name]
  ? { ...row, character_sheet: { ...((row.character_sheet ?? {}) as Record<string, unknown>), attributes: { dexterity: DEX[row.name] } } as never } : row)) });
type Committed = { play: Round["play"]; snapshot: Round["snapshot"] };

/** One fight turn committed as the DM loop commits it: the tools' writes on a shadow of the prior records (each fighter's
 * cell and resources, the field with no queue in it), then the recorder, then the shadow's runtime is the new record. */
function commitTurn(prior: Committed, after: Round, at: number, activeParticipantId?: string | null): Round["play"] {
  const source = { snapshot: prior.snapshot, runtime: { ...structuredClone(prior.play), worldMinutes: 0 }, privateState: {}, dmOptions: null } as unknown as RuntimeSource;
  const shadow = new ShadowState(source, "preview-live-fight");
  for (const row of after.play.participants) shadow.apply({ family: "encounter_participants", id: row.id, expectedRevision: null, values: { public_position: row.public_position, public_resources: row.public_resources } });
  const field = parseField(after.play.encounters[0].public_field);
  shadow.apply({ family: "encounters", id: after.play.encounters[0].id, expectedRevision: null,
    values: { public_field: structuredClone(activeParticipantId === undefined ? field : { ...field, activeParticipantId, turnInRound: 0 }) as never } });
  recordTurnEffects(source, shadow, at);
  return { ...after.play, encounters: shadow.runtime.encounters, participants: shadow.runtime.participants };
}

/** live-1: the hero's turn before any effect; live-2: round 1 → 2 committed (the ambush's effects), the round wrapping
 * back to the hero so the same state offers the hero's legal cells; live-3: round 2 → 3 committed on top (the queue
 * grows; the axe's crit — the hero falls). */
export function liveFightStates(language: EngineLanguage, at: number): EffectPreviewState[] {
  const ru = language === "ru";
  const r1 = battlePreview("ford", 1), r2 = battlePreview("ford", 2), r3 = battlePreview("ford", 3);
  const heroTurn = parseField(r1.play.encounters[0].public_field).activeParticipantId;
  const play2 = commitTurn(r1, r2, at - 10_000, heroTurn);
  const play3 = commitTurn({ play: play2, snapshot: r2.snapshot }, r3, at);
  const pictureOf = (pictureId: string) => { const url = (r3.pictures.images as Record<string, string>)[pictureId]; return url ? { url, width: 1344, height: 768 } : null; };
  const rows: EffectPreviewState[] = [];
  for (const [id, label, p, snapshot] of [["live-1", ru ? "Ход 1" : "Turn 1", r1.play, r1.snapshot], ["live-2", ru ? "Ход 2 (с эффектами)" : "Turn 2 (with effects)", play2, r2.snapshot],
    ["live-3", ru ? "Ход 3 (с эффектами)" : "Turn 3 (with effects)", play3, r3.snapshot]] as const) {
    const battle = battleStateOf({ play: p, snapshot, board: r3.board, language });
    if (!battle) continue;
    const locationId = snapshot.publicState.current_location_id ?? "";
    const scene = sceneStateOf({ snapshot, board: withFordScene(r3.board, locationId, ru), locationId, presentIds: p.configuration?.presentEntityIds ?? null, language, picture: pictureOf });
    const projection = defaultProjection(battle.grid);
    // the fight opens on turn 1: its initiative card (the ribbon's, once)
    const initiative = id === "live-1" ? initiativeOfFight({ play: p, snapshot: withDex(snapshot), battle }) : undefined;
    rows.push({ id, label, state: battle, ...(initiative?.length ? { initiative } : {}), ...(scene ? { room: { scene: scene.state, people: roomPeopleOf(battle, scene.state, projection), projection } } : {}) });
  }
  return rows;
}
