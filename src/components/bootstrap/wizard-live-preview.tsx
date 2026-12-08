"use client";
// WIZARD_POLISH_1 Part 5: the new-campaign wizard exactly as the live app mounts it (no preview mode: every step sends
// its real requests), inside the library shell. The headless walk (scripts/wizard-polish-1/wizard-check.mjs) answers the
// requests from synthetic records; nothing reaches a database or a model.
import { useEffect } from "react";
import { useLanguage } from "../language-context";
import { LibraryShell, RegistryChrome } from "../registry/shell";
import { CampaignWizard } from "./wizard";

const chrome = { href: () => "#", libraryHref: () => "#", libraryCurrent: "campaigns" as const };

export function WizardLivePreview() {
  const { setLanguage } = useLanguage();
  useEffect(() => setLanguage("en"), [setLanguage]);
  return (
    <RegistryChrome value={chrome}>
      <LibraryShell>
        <CampaignWizard language="en" worlds={null} onClose={() => {}} onCreated={async () => {}} />
      </LibraryShell>
    </RegistryChrome>
  );
}
