import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { regionGlStates } from "@/components/live2d/engine/region-states";
import { WorldPreview } from "@/components/live2d/world/world-preview";
import { WorldSketch } from "@/components/live2d/world/world-sketch";
import { ZOOM_LEVELS, type ZoomLevel } from "@/lib/live2d-gl/world-zoom";
import { worldPinTargets } from "@/lib/world/paint";
import { publicWorld } from "@/lib/world/sheet-public";
import { syntheticSheet } from "@/lib/world/synthetic";

/** WORLD_1 Part 3: the world, the party's region and its town as one continuous zoom on our WebGL2 renderers.
 * Behind LIVE2D_ENGINE_PREVIEW=1. Synthetic records only: an invented world sheet (?seed=) around the Greywater
 * fixture's region and village. ?level=world|region|town&lang=ru|en · ?sketch=1: the flat world the painter is given
 * (1280 × 720, every place shown as known). */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "en" ? "en" : "ru";
  const rows = regionGlStates(language);
  const region = rows.find((row) => row.id === "region")!.state, town = rows.find((row) => row.id === "town-greywater")!.state;
  const sheet = syntheticSheet((query.seed ?? "world-1-preview").slice(0, 40), { language, partyPlace: town.title, partyRegion: region.title });
  if (query.sketch === "1") {
    const shown = publicWorld({ ...sheet, places: sheet.places.map((row) => ({ ...row, known: true })) }, []);
    return <WorldSketch world={shown} width={1280} height={720} targets={JSON.stringify(worldPinTargets(shown))} />;
  }
  // the capital farthest from the party is one nobody here has seen: a rumour on the map
  const far = sheet.places.filter((row) => row.kind === "capital").sort((a, b) => Math.hypot(b.cell.c - sheet.party.cell.c, b.cell.r - sheet.party.cell.r) - Math.hypot(a.cell.c - sheet.party.cell.c, a.cell.r - sheet.party.cell.r))[0];
  const world = publicWorld({ ...sheet, places: sheet.places.map((row) => (row === far ? { ...row, known: false } : row)) }, []);
  const start = (ZOOM_LEVELS as readonly string[]).includes(query.level ?? "") ? (query.level as ZoomLevel) : "world";
  return <WorldPreview world={world} region={region} town={town} language={language} start={start} />;
}
