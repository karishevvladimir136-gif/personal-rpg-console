// PLAY_PACKAGE_1 decision 2: on the sandbox stand-in (`--fake`) the wizard's «Propose the first scene» is answered by
// the stand-in too, and the Game screen counts the stand-in as a configured DM.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeOpeningProposal } from "../src/lib/adventures/fake-opening.ts";
import { initialOpeningReview, parseOpeningReview } from "../src/lib/adventures/bootstrap-validation.ts";
import { fakeDmModelEnabled } from "../src/lib/server/dm/model/fake.ts";

const profile = { providerId: "anthropic", modelId: "claude-opus-5-5", reasoning: "high" };

for (const language of ["en", "ru"]) test(`the stand-in's opening is a complete public opening the owner can approve (${language})`, () => {
  const context = { language, world: { title: "Saltmarsh", premise: "x" }, protagonist: { name: "Mara" } };
  const { output, usage } = fakeOpeningProposal({ context, profile });
  assert.equal(output.schemaVersion, 1);
  assert.deepEqual(output.actors, []);
  assert.deepEqual(output.questions, []);
  for (const value of [output.location.name, output.location.description, output.situation, output.narration])
    assert.ok(typeof value === "string" && value.length > 0);
  assert.match(output.narration, /Mara/);
  assert.match(output.location.description, /Saltmarsh/);
  if (language === "ru") assert.match(output.narration, /песочниц/);
  else assert.match(output.narration, /stand-in/);
  assert.deepEqual(usage, { model: "claude-opus-5-5", inputTokens: 0, outputTokens: 0, calls: 0, latencyMs: 0 });
  // The review the wizard sends back once the owner confirms it passes the commit's checks.
  const review = { ...initialOpeningReview(output), publicOpeningConfirmed: true };
  assert.doesNotThrow(() => parseOpeningReview(review, output, context));
});

test("a world without a title still gives a valid opening", () => {
  const { output } = fakeOpeningProposal({ context: { protagonist: { name: "Ash" } }, profile });
  assert.match(output.narration, /^Ash stands/);
  assert.match(output.location.description, /this world/);
});

test("the stand-in is the dev server's only; the opening and the Game readiness use the same switch", () => {
  assert.equal(fakeDmModelEnabled({ NODE_ENV: "development", RPG_DM_FAKE_MODEL: "1" }), true);
  assert.equal(fakeDmModelEnabled({ NODE_ENV: "production", RPG_DM_FAKE_MODEL: "1" }), false);
  assert.equal(fakeDmModelEnabled({ NODE_ENV: "development" }), false);
  const bootstrap = readFileSync(new URL("../src/lib/server/adventure-bootstrap.ts", import.meta.url), "utf8");
  assert.match(bootstrap, /fakeDmModelEnabled\(\) \? Promise\.resolve\(fakeOpeningProposal\(ticket\)\)/);
  const service = readFileSync(new URL("../src/lib/server/gameplay-service.ts", import.meta.url), "utf8");
  assert.match(service, /configured: fakeDmModelEnabled\(\) \|\| !!key\?\.trim\(\)/);
});
