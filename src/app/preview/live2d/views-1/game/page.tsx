import { notFound } from "next/navigation";
import { CampaignDataProvider } from "@/components/persistence-context";
import { PersistentShell } from "@/components/persistent-shell";
import { PlaySurfaceRoute } from "@/components/play-surface/play-surface";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { VIEWS_1_CAMPAIGN_ID, views1Snapshot } from "@/lib/ui/preview/views-1-fixture";

/** VIEWS_1 Part 5: the game route as the live app mounts it — the campaign shell (pictures, the autopilot, the frame
 * settings) and the play surface — on the synthetic Greywater campaign (views-1-fixture.ts). The page reads its records
 * through the app's own endpoints; the headless check (scripts/views-1/check.mjs) answers them with the same synthetic
 * records, so nothing reaches a database. Behind LIVE2D_ENGINE_PREVIEW=1. */
export const dynamic = "force-dynamic";

export default function Page() {
  if (!enginePreviewEnabled()) notFound();
  return (
    <CampaignDataProvider campaignId={VIEWS_1_CAMPAIGN_ID} initialData={views1Snapshot()}>
      <PersistentShell><PlaySurfaceRoute /></PersistentShell>
    </CampaignDataProvider>
  );
}
