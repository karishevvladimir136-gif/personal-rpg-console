import { notFound } from "next/navigation";
import { TurnPreview2b } from "@/components/play-surface/turn-preview-2b";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";

/** MERGE_PLAY_2B Part 3: the crit cards, the changes card, the choice chips, the ribbon's names and hour line on synthetic
 * turns. Behind LIVE2D_ENGINE_PREVIEW=1. ?lang=ru|en */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  return <TurnPreview2b lang={query.lang === "ru" ? "ru" : "en"} />;
}
