import { notFound } from "next/navigation";
import { CampaignDataProvider } from "@/components/persistence-context";
import { PersistentShell } from "@/components/persistent-shell";
import { CharacterRoute } from "@/components/registry/routes";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";
import { VIEWS_1_CAMPAIGN_ID, views1Snapshot } from "@/lib/ui/preview/views-1-fixture";

/** LOOT_1 item 12: the inventory route as the live app mounts it (the campaign shell and the character screen's bag) on
 * VIEWS_1's synthetic Greywater campaign. The page reads its records through the app's own endpoints; the headless check
 * (scripts/loot/loot-1-screens.mjs) answers them with the same synthetic records and the mine's found things, so nothing
 * reaches a database. Behind LIVE2D_ENGINE_PREVIEW=1. */
export const dynamic = "force-dynamic";

export default function Page() {
  if (!enginePreviewEnabled()) notFound();
  return (
    <CampaignDataProvider campaignId={VIEWS_1_CAMPAIGN_ID} initialData={views1Snapshot()}>
      <PersistentShell><CharacterRoute tab="inv" /></PersistentShell>
    </CampaignDataProvider>
  );
}
