// FIX_FROM_FLAGS_1 Part 4 (flag 4): the pictures' start — the opening batch on the first open of the game screen whenever
// the starting set is undrawn (its anchors counted, not the committed turns); «Draw the starting set · N pictures · $x» on
// the Inventory and Character pages, the autopilot off included; a campaign made outside the wizard starts with the
// wizard's defaults (the autopilot on), a copy with its source's settings. $0.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const pictures = await import("../src/lib/visual-frame/pictures.ts");

test("a campaign made anywhere starts with the autopilot on; a copy takes its source's settings; a saved campaign keeps its own", () => {
  const fresh = { ...pictures.defaultPictureSettings, frames: "every", revision: 0 };
  assert.equal(pictures.defaultPictureAutopilot.enabled, false, "the database's default is off — the birth save turns it on");
  const born = pictures.newCampaignPictureSettings(fresh);
  assert.equal(born.autopilot.enabled, true);
  assert.equal(born.autopilot.openingBatch, true);
  assert.equal(born.frames, "off", "frames on request, as before");
  const source = { ...pictures.defaultPictureSettings, frames: "every", quality: "fast", dailyCap: 25, autopilot: { ...pictures.defaultPictureAutopilot, enabled: false, items: false }, revision: 7 };
  const copied = pictures.newCampaignPictureSettings(fresh, source);
  assert.deepEqual([copied.frames, copied.quality, copied.dailyCap, copied.autopilot.enabled, copied.autopilot.items, copied.expectedRevision], ["every", "fast", 25, false, false, 0]);
  assert.equal(pictures.newCampaignPictureSettings({ ...fresh, revision: 3 }), null);
  assert.equal(pictures.newCampaignPictureSettings({ ...fresh, revision: 3 }, source), null, "a campaign's own saved settings are never overwritten");
  const store = src("src/lib/server/media/pictures-store.ts");
  assert.match(store, /export async function startNewCampaignPictures\(campaignId: string, sourceCampaignId: string \| null = null\)/);
  // both ways a campaign is born (the wizard's bootstrap and the API's create) save it once
  assert.match(src("src/app/api/campaign-bootstrap/route.ts"), /await startNewCampaignPictures\(result\.campaignId\);/);
  assert.match(src("src/lib/server/repository.ts"), /if \(input\.operation === "campaign\.create"\)\s*await startNewCampaignPictures\(/);
});

test("the starting set's plan with the autopilot off: the owner's button counts it; the screen's own ask needs the autopilot", () => {
  const plan = pictures.startingSetPlan.toString();
  assert.match(plan, /autopilot: \{ \.\.\.autopilot, enabled: true, openingBatch: true \}/);
  assert.match(plan, /if \(autopilot\.provider !== "fal"\) return \{ plan: \[\], profiles: \[\], leftOut: 0 \};/);
  const service = src("src/lib/server/media/pictures-service.ts");
  assert.match(service, /if \(autopilot\.provider !== "fal" \|\| \(!options\.force && \(!autopilot\.enabled \|\| !autopilot\.openingBatch\)\)\) return \{ status: "off", total: 0, keys: \[\] \};/);
  assert.match(service, /const planOf = \(records: CampaignSnapshot, now: PictureBoard\) => \(options\.force \? startingSetPlan : openingBatchPlan\)\(records, now, present\);/);
  assert.match(src("src/app/api/visual-frame/route.ts"), /case "pictures\.opening": return queueOpeningBatch\(campaignId, schedule, \{ force: /);
});

test("the game screen asks whenever the starting set is undrawn — not only before the first committed turn", () => {
  const frames = src("src/components/registry/frames-switch.tsx");
  assert.match(frames, /const undrawn = useMemo\(\(\) => \(pictures\?\.loaded \? openingBatchPlan\(data, pictures\.board, present\)\.plan\.length : 0\), \[data, pictures, present\]\);/);
  assert.match(frames, /!!autopilot\.openingBatch && undrawn > 0;/);
  assert.doesNotMatch(frames, /!play\.turns\.some\(\(turn\) => turn\.mode === "game" && turn\.status === "committed"\)/, "the old gate is gone");
  // the button: its count and cost before the click, the forced ask, the progress after
  assert.match(frames, /export function StartingSetButton\(\{ data, play \}: \{ data: CampaignSnapshot; play: PlaySnapshot \| null \}\)/);
  assert.match(frames, /send\("pictures\.opening", \{ campaignId: data\.campaign\.id, force: true, accepted: quote\.signature \}\)/);
  assert.match(frames, /`Draw the starting set · \$\{estimate\.count\} \$\{estimate\.count === 1 \? "picture" : "pictures"\} · \$\$\{usd\}`/);
  assert.match(src("src/components/registry/routes.tsx"), /<StartingSetButton data=\{data\} play=\{runtime\.play\} \/>\s*<RegistryCharacter /, "on Character and Inventory (one route, two tabs)");
});
