// TOWN_FILM_1 Part 1 item 1: the town page is as it was. Its screenshots (sol-week in painting mode at c1, c24, and c24
// with the words in full, 1440 × 900) taken before the film mode (docs/runs/town-film-1/town-page-baseline/, from the
// untouched base) and now compare byte-equal. Needs an isolated preview server with LIVE2D_ENGINE_PREVIEW=1 (PREVIEW_URL;
// never the owner's port 3000) and Playwright's Chromium; skipped otherwise.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { previewTarget } from "./preview-target.mjs";
import { PAGE_SHOTS, townPageShots } from "../scripts/town-film/town-page-shots.mjs";

const { base, skip } = previewTarget();
const hasPlaywright = (() => { try { createRequire(import.meta.url)("playwright"); return true; } catch { return false; } })();
const sha = (b) => createHash("sha256").update(b).digest("hex");

test("?set=town&world= screenshots at c1 and c24 are byte-equal before and after the film mode", { skip: skip || (hasPlaywright ? false : "Playwright is not installed") }, async () => {
  const now = await townPageShots(base);
  for (const shot of PAGE_SHOTS) {
    const before = readFileSync(`docs/runs/town-film-1/town-page-baseline/${shot.name}.png`);
    assert.equal(sha(now[shot.name]), sha(before), `${shot.name}: the page changed`);
  }
});
