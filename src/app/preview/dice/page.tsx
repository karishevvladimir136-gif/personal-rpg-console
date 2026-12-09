import { notFound } from "next/navigation";
import { DicePreview } from "@/components/dice/dice-preview";
import { enginePreviewEnabled } from "@/components/live2d/engine/preview-states";

/** CHECK_TURN_1 Part 2: every die shape (d4–d20, d100 as two d10s), a natural 20 and a natural 1, several dice rolled
 * together, the asked check before its roll, and the Story card — from synthetic records; nothing is sent.
 * Behind LIVE2D_ENGINE_PREVIEW=1. ?lang=ru|en &accent=%23rrggbb */
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!enginePreviewEnabled()) notFound();
  const query = await searchParams;
  const accent = /^#[0-9a-f]{6}$/iu.test(query.accent ?? "") ? query.accent! : null;
  return <DicePreview lang={query.lang === "ru" ? "ru" : "en"} accent={accent} />;
}
