import { notFound } from "next/navigation";
import { CardsPreview } from "@/components/play-surface/cards-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";

/** MERGE_PLAY_2 amendment 9: the surface's roll cards, damage cards and dice from synthetic public turns.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?lang=ru|en &sheet=cards|picture */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  return <CardsPreview lang={query.lang === "en" ? "en" : "ru"} sheet={query.sheet === "picture" ? "picture" : "cards"} />;
}
