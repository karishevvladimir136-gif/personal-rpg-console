// Acceptance checks for deterministic fixtures, not criteria for live-model behavior.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";

export function checkCompany(record) {
  const t = record.table;
  assert.equal(record.dry, true, "Expected a scripted record");
  assert.equal(record.stopped, null, "Company meter stopped");
  assert.equal(t.rounds.length, 6, "Expected six rounds");
  assert.equal(t.seats.length, 3, "Expected three seats");
  assert.equal(t.ended?.reason, "rounds", "Company ended prematurely");
  assert.deepEqual(t.errors, [], "Company recorded errors");
  for (const round of t.rounds) {
    assert.ok(round.scenes.length, "Empty round");
    for (const scene of round.scenes) {
      assert.equal(scene.status, "committed", "Scene did not commit");
      assert.ok(scene.narration?.trim(), "Scene has no narration");
      assert.equal(scene.relay?.error, null, "Relay error");
      assert.equal(scene.relay?.fallback, false, "Relay used fallback");
      assert.deepEqual(scene.relay?.missing, [], "Missing player view");
      assert.deepEqual(scene.relay?.defects, [], "Unresolved relay defects");
      assert.deepEqual(scene.relay?.copiedAfter, [], "Unresolved copied player speech");
    }
  }
  const checks = { frameHits: record.audit.frame.length, paraphrase: record.measures.paraphrase.holds,
    initiative: record.measures.a7.holds, neutralPrep: record.a8.holds };
  assert.deepEqual(checks, { frameHits: 0, paraphrase: true, initiative: true, neutralPrep: true }, "Scripted acceptance checks failed");
  return { completedRounds: t.rounds.length, seats: t.seats.length, designSha256: record.design, checks };
}

export function checkSolo(record) {
  assert.equal(record.dry, true, "Expected a scripted record");
  assert.equal(record.stopped, null, "Solo meter stopped");
  assert.deepEqual(record.undone, [], "Unfinished sessions");
  assert.deepEqual(record.sessions.map(s => s.key).sort(), ["A-opus", "B-sol"], "Missing or duplicated session");
  for (const s of record.sessions) {
    assert.ok(!s.crashed, "Session crashed");
    assert.deepEqual(s.errors, [], "Session recorded errors");
    assert.equal(s.ended?.reason, "turns", "Session ended prematurely");
    assert.equal(s.turns.length, 3, "Expected three turns");
    for (const turn of s.turns) {
      assert.equal(turn.status, "committed", "Turn did not commit");
      assert.ok(turn.reply?.trim(), "Turn has no reply");
      if (turn.kind === "action") assert.equal(turn.ledgerMisses, 0, "Missing usage accounting");
    }
  }
  return { sessions: record.sessions.map(s => ({ key: s.key, turns: s.turns.length, crashed: null })), designSha256: record.designSha256 };
}

export function verifyPackage(root) {
  const path = join(root, "PACKAGE_MANIFEST.json");
  if (!existsSync(path)) return null; // A Git checkout has no export manifest.
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  assert.match(manifest.sourceCommit, /^[a-f0-9]{40}$/);
  assert.equal(readFileSync(join(root, "SOURCE_COMMIT.txt"), "utf8").trim(), manifest.sourceCommit, "Source identity mismatch");
  const base = realpathSync(root);
  assert.ok(Object.keys(manifest.files).length, "Empty package manifest");
  for (const [name, expected] of Object.entries(manifest.files)) {
    assert.ok(!isAbsolute(name) && !name.split(/[\\/]/).includes(".."), `Unsafe payload path: ${name}`);
    const actual = realpathSync(join(base, name));
    const rel = relative(base, actual);
    assert.ok(rel && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel), `Payload escapes package: ${name}`);
    const bytes = readFileSync(actual);
    assert.equal(bytes.length, expected.bytes, `Payload size changed: ${name}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256, `Payload hash changed: ${name}`);
  }
  return { sourceCommit: manifest.sourceCommit, verifiedFiles: Object.keys(manifest.files).length };
}
