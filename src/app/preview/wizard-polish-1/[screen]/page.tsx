import { notFound } from "next/navigation";
import { WizardPolishPreview, type PolishScreen } from "@/components/registry/wizard-polish-1-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";

/** WIZARD_POLISH_1 Part 5: the synthetic sheet (sheet, doll, companion, spells) and the journal's first page. Behind
 * LIVE2D_ENGINE_PREVIEW=1; sample records only. */
export const dynamic = "force-dynamic";
// The list lives here: a server page cannot read a plain value exported from a client module.
const POLISH_SCREENS: readonly PolishScreen[] = ["sheet", "doll", "companion", "spells", "journal"];

export default async function Page({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params;
  if (!enginePreviewEnabled() || !(POLISH_SCREENS as readonly string[]).includes(screen)) notFound();
  return <WizardPolishPreview screen={screen as PolishScreen} />;
}
