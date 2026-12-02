import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { townPairProps, townPreviewProps } from "@/lib/ui/preview/town-page";
import { TownPair, TownPlayer } from "@/lib/ui/preview/town-player";

/** ENGINE_TOWN_0 Part 1: the agent towns replayed on our town renderer (src/lib/ui/preview/town-*). Behind
 * LIVE2D_ENGINE_PREVIEW=1. ?set=town&world=sol-week|haiku-week|opus-week|fable52-week|deepseek-week|opus-day-embodied
 * &cycle=<n>&mode=map|painting|sketch&words=line|full&play=1&speed=<n>&capture=1
 * TOWN_12 Part 4: ?set=town&pair=<on>,<off> — two towns side by side on one clock (the same query otherwise). */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const pair = townPairProps(query);
  if (pair) return <TownPair {...pair} />;
  return <TownPlayer {...townPreviewProps(query)} />;
}
