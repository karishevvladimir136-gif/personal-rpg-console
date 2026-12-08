import { notFound } from "next/navigation";
import { WizardLivePreview } from "@/components/bootstrap/wizard-live-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";

/** WIZARD_POLISH_1 Part 5: the live new-campaign wizard for the headless walk. Behind LIVE2D_ENGINE_PREVIEW=1. */
export const dynamic = "force-dynamic";

export default function Page() {
  if (!enginePreviewEnabled()) notFound();
  return <WizardLivePreview />;
}
