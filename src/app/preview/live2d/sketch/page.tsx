import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { coastRegionStates, regionGlStates } from "@/components/live2d/engine/region-states";
import { coastSceneStates, sceneGlStates } from "@/components/live2d/engine/scene-states";
import { SketchExport, type SketchInput } from "@/components/live2d/engine/sketch-export";
import { GlBattleSketch } from "@/components/live2d/engine/gl-battle-sketch";
import { battleFields } from "@/components/live2d/engine/gl-battle-states";

/** ENGINE_2D_2 Part 3: the sketches of the five Greywater places (day, clear, no painting: scene (b)) and of the region and
 * its two towns, in the renderer's sketch mode, read back with their known positions. Behind LIVE2D_ENGINE_PREVIEW=1. */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "ru" ? "ru" : "en";
  // ENGINE_2D_3B Part 1: ?kind=battle — the seven battlefields in the battle map's sketch mode, each feature's cells read back.
  if (query.kind === "battle") return <GlBattleSketch inputs={battleFields(language)} />;
  const scenes = sceneGlStates(language).filter((row) => row.id.endsWith("-day-clear")).map((row) => ({ id: row.id.replace("-day-clear", ""), state: { ...row.state, picture: null } }));
  const maps = regionGlStates(language).filter((row) => row.id !== "region-road").map((row) => ({ id: row.id, state: row.state }));
  // Part 3 item 7: the region with a fifth place added (synthetic, «the Cairn»), to repaint only the patch round it.
  const region = maps.find((row) => row.id === "region")!.state;
  const cairn = { ...region.marks[0], locationId: "6e6e6e6e-0000-4000-8000-000000000070", name: "the Cairn", placeKind: "other" as const, knowledge: "known" as const,
    x: 0.3, y: 0.3, approximate: false, way: false, opens: false, party: false, terrain: ["moor" as const], intent: "We go to the Cairn." };
  const plus = { id: "region-plus", state: { ...region, marks: [...region.marks, cairn], key: `${region.key}-plus` } };
  // ENGINE_2D_3A: `?set=3a` — the five places and the three maps only (the maps with things, the towns laid out inside).
  // `?set=coast` — the fresh coast campaign (ENGINE_2D_3A Part 3): its six places and its three maps.
  const coast: SketchInput[] = [...coastSceneStates(language), ...coastRegionStates(language)].map((row) => ({ id: row.id, state: row.state }));
  const inputs: SketchInput[] = query.set === "coast" ? coast : query.set === "3a" ? [...scenes, ...maps] : [...scenes, ...maps, plus];
  return <SketchExport inputs={inputs} />;
}
