import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { threeCSceneStates } from "@/components/live2d/engine/scene-states";
import { PlaceMapPreview } from "@/components/live2d/engine/place-map-preview";

/** FIX_FROM_FLAGS_1 Part 2 (flags 6, 8): the place from above on the synthetic Greywater mine — a mine mouth with its
 * headframe, the boarded entrance, the spoil heap, the cart, the lamp shed — with ENGINE_2D_3C's painting made over the
 * mine's own sketch (`mine-B-nano`) under the grid (`?under=1`) or the tile board (`?under=0`), at the rail's size
 * (`?rail=1`) or the 2D layout's; `?cutouts=1` gives the two heroes cut-outs (two of the film's figures). Behind LIVE2D_ENGINE_PREVIEW=1; synthetic records only, $0. */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const language = query.lang === "ru" ? "ru" : "en";
  const row = threeCSceneStates(language).find((item) => item.id === "mine-B-nano");
  if (!row) notFound();
  return <PlaceMapPreview state={row.state} under={query.under !== "0"} rail={query.rail === "1"} cutouts={query.cutouts === "1"} />;
}
