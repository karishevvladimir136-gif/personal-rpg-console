import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { checkCompany, checkSolo, verifyPackage } from "../scripts/researcher-checks.mjs";

const company = () => ({ dry: true, stopped: null, design: "fixture", audit: { frame: [] },
  a8: { holds: true }, measures: { paraphrase: { holds: true }, a7: { holds: true } },
  table: { errors: [], seats: ["A", "B", "C"], ended: { reason: "rounds" }, rounds: Array.from({ length: 6 }, () => ({ scenes: [{
    status: "committed", narration: "A recorded scene.", relay: { error: null, fallback: false, missing: [], defects: [], copiedAfter: [] },
  }] })) } });
const solo = () => ({ dry: true, stopped: null, undone: [], sessions: ["A-opus", "B-sol"].map(key => ({
  key, errors: [], ended: { reason: "turns" }, turns: Array.from({ length: 3 }, () => ({ kind: "action", status: "committed", reply: "A recorded reply.", ledgerMisses: 0 })),
})) });

test("six rounds alone cannot pass a broken company run", () => {
  assert.equal(checkCompany(company()).completedRounds, 6);
  for (const mutate of [
    r => { r.table.rounds[5].scenes[0].status = "failed"; },
    r => { r.table.rounds[0].scenes[0].relay.missing = ["B"]; },
    r => { r.table.rounds[0].scenes[0].relay.fallback = true; },
    r => { r.table.rounds[0].scenes[0].relay.copiedAfter = ["copied"];
    },
    r => { r.table.errors = [{ error: "transport failure" }]; },
    r => { r.measures.paraphrase.holds = false; },
    r => { r.a8.holds = false; },
    r => { r.stopped = "budget"; },
  ]) { const r = company(); mutate(r); assert.throws(() => checkCompany(r)); }
});
test("three turns alone cannot pass failed, duplicated or unfinished solo sessions", () => {
  assert.equal(checkSolo(solo()).sessions.length, 2);
  const withQuestion = solo();
  withQuestion.sessions[0].turns[2] = { kind: "question", status: "committed", reply: "An out-of-game answer." };
  assert.equal(checkSolo(withQuestion).sessions.length, 2);
  for (const mutate of [
    r => { r.sessions[0].turns[2].status = "failed"; },
    r => { r.sessions[0].turns[0].reply = ""; },
    r => { r.sessions[0].turns[0].ledgerMisses = 1; },
    r => { r.sessions[0].errors = ["error"]; },
    r => { r.sessions[0].ended.reason = "error"; },
    r => { r.sessions[1].key = "A-opus"; },
    r => { r.undone = ["B-sol"]; },
  ]) { const r = solo(); mutate(r); assert.throws(() => checkSolo(r)); }
});
test("package verification detects changed, missing and unsafe files and a false source identity", () => {
  const dir = mkdtempSync(join(tmpdir(), "researcher-integrity-"));
  try {
    const sourceCommit = "a".repeat(40), bytes = Buffer.from("payload");
    const manifest = { sourceCommit, files: { "payload.txt": { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") } } };
    const save = m => writeFileSync(join(dir, "PACKAGE_MANIFEST.json"), JSON.stringify(m));
    writeFileSync(join(dir, "SOURCE_COMMIT.txt"), sourceCommit); writeFileSync(join(dir, "payload.txt"), bytes); save(manifest);
    assert.equal(verifyPackage(dir).verifiedFiles, 1);
    writeFileSync(join(dir, "payload.txt"), "PAYLOAD"); assert.throws(() => verifyPackage(dir), /hash changed/);
    rmSync(join(dir, "payload.txt")); assert.throws(() => verifyPackage(dir), /ENOENT/);
    save({ ...manifest, files: { "../outside.txt": manifest.files["payload.txt"] } }); assert.throws(() => verifyPackage(dir), /Unsafe/);
    writeFileSync(join(dir, "SOURCE_COMMIT.txt"), "b".repeat(40)); assert.throws(() => verifyPackage(dir), /identity/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("launcher rejects bad arguments and never overwrites an existing output", () => {
  const dir = mkdtempSync(join(tmpdir(), "researcher-guard-"));
  try {
    const marker = join(dir, "keep.txt"); writeFileSync(marker, "untouched");
    const script = new URL("../scripts/researcher-smoke.mjs", import.meta.url);
    for (const args of [["--mode", "unknown"], ["--out", dir], ["--out", "docs/runs/new-test"]]) {
      const p = spawnSync(process.execPath, [script.pathname, ...args], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
      assert.equal(p.status, 1, p.stderr); assert.doesNotMatch(p.stdout, /PASS:/);
    }
    assert.equal(readFileSync(marker, "utf8"), "untouched");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
