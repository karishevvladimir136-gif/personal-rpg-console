import { notFound } from "next/navigation";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { TownSeedPreview } from "@/lib/ui/preview/town-seed-1-preview";

/** TOWN_SEED_1 Part 2: the Town tab's map on the four synthetic settlements, each drawn from its street plan. Behind
 * LIVE2D_ENGINE_PREVIEW=1. ?town=village|market|port|industrial&painting=<url>&walk=<place name>&share=<0..1>&records=1 */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const share = Math.max(0, Math.min(1, Number(query.share ?? "0.5") || 0));
  return <TownSeedPreview town={query.town ?? "port"} painting={query.painting || null} walk={query.walk ? { to: query.walk, share } : null} records={query.records === "1"} />;
}
