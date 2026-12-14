// A frozen build result. Every public and private projection is derived from this sheet,
// and submitted in the same service-only RPC against the original timeline.
import type { TimelineFence } from "../../saves/contracts.ts";
import { pageFactValue, worldDigest, worldDocumentTitle, worldPages } from "../digest.ts";
import type { WorldSheet } from "../sheet.ts";
import type { WorldJob } from "./store.ts";

export function worldPublication(version: number, sheet: WorldSheet, job: WorldJob, timeline: TimelineFence) {
  const digest = worldDigest(sheet);
  return {
    version, timeline, sheet, job: { ...job, digestTokens: digest.tokens },
    canon: { title: worldDocumentTitle(sheet), body: digest.text },
    pages: worldPages(sheet).map((page) => ({ key: page.key, value: pageFactValue(page) })),
  };
}
