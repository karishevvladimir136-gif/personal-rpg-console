"use client";
// WIZARD_POLISH_1 Part 5: the synthetic sheet, inventory and journal screens for the headless checks and the screenshots
// (src/lib/ui/preview/wizard-polish-1-sheet.ts). Every record is made up; nothing is sent (owner moves apply to the
// preview's own copy).
import { useEffect, useMemo } from "react";
import { useLanguage } from "../language-context";
import { CampaignDataPreview } from "../persistence-context";
import { noirSample } from "@/lib/ui/preview/stage5-noir";
import { POLISH_SHEET_IDS, polishSheetPlay, polishSheetSnapshot } from "@/lib/ui/preview/wizard-polish-1-sheet";
import { CampaignShell, RegistryChrome, type CampaignScreenId } from "./shell";
import { PreviewImages } from "./live-images";
import { RegistryCharacter } from "./character-screen";
import { RegistryJournal } from "./journal-codex";

export type PolishScreen = "sheet" | "doll" | "companion" | "spells" | "journal";

export function WizardPolishPreview({ screen }: { screen: PolishScreen }) {
  const { setLanguage } = useLanguage();
  useEffect(() => setLanguage("en"), [setLanguage]);
  const snapshot = useMemo(() => polishSheetSnapshot(), []);
  const play = useMemo(() => polishSheetPlay(), []);
  const chrome = useMemo(() => ({
    href: (target: CampaignScreenId) => `/preview/wizard-polish-1/${target === "journal" ? "journal" : target === "inventory" ? "doll" : "sheet"}`,
    current: (screen === "journal" ? "journal" : screen === "doll" ? "inventory" : "character") as CampaignScreenId,
    dmSettings: noirSample.dmSettings,
  }), [screen]);
  const content = screen === "journal" ? <RegistryJournal data={snapshot} />
    : <RegistryCharacter data={snapshot} play={play} initialTab={screen === "doll" ? "inv" : screen === "spells" ? "spells" : "char"}
      preview={{ figure: null, memberId: screen === "companion" ? POLISH_SHEET_IDS.companion : null, itemId: null }} />;
  return (
    <RegistryChrome value={chrome}>
      <CampaignDataPreview snapshot={snapshot} refresh={async () => {}}>
        <PreviewImages images={{}} drawing={new Set()} board={noirSample.pictures.board}>
          <CampaignShell>{content}</CampaignShell>
        </PreviewImages>
      </CampaignDataPreview>
    </RegistryChrome>
  );
}
