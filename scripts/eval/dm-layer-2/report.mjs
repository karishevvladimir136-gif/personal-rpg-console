#!/usr/bin/env node
// DM_LAYER_2 Part 6: the run's record as pages a person reads — the transcript (every turn: what the player wrote, what the
// DM told, where the turn stood and what the seed table said of that place, what was recorded, the layer's flags), the prep
// (seeds, fronts, villain, arc) and the money by purpose. No call; reads docs/runs/dm-layer-2-{run,journal,prep,ledger}.json.
//   node scripts/eval/dm-layer-2/report.mjs            writes docs/runs/dm-layer-2-transcript.md and prints the summary
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const key = (name) => String(name ?? "").toLocaleLowerCase().replace(/[«»"'’`.,;:!?()[\]—–-]+/g, " ").replace(/^\s*(the|a|an)\s+/u, "").replace(/\s+/g, " ").trim();
const short = (value, max = 160) => { const text = typeof value === "string" ? value : JSON.stringify(value); return text.length > max ? `${text.slice(0, max - 1)}…` : text; };

/** The seed row of a place by its name (the table's own matching: the same key, else one name inside the other). */
export function seedOf(seeds, place) {
  const k = key(place);
  if (!k) return null;
  return seeds.find((row) => key(row.place) === k) ?? seeds.find((row) => key(row.place).length >= 4 && k.length >= 4 && (key(row.place).includes(k) || k.includes(key(row.place)))) ?? null;
}
const callLine = (receipt) => {
  const a = receipt.call.arguments ?? {};
  const what = receipt.call.name === "note_world" ? `${a.kind} ${a.key}${a.operation && a.operation !== "set" ? ` (${a.operation})` : ""}${a.value ? `: ${short(a.value, 140)}` : ""}`
    : receipt.call.name === "finish_turn" ? `${(a.sceneKinds ?? []).join(", ")}${a.nextTension ? `; next: ${a.nextTension}` : ""}${a.npcRefused ? "; an NPC refused" : ""}${a.errandOffered ? "; errand offered" : ""}`
    : short(Object.fromEntries(Object.entries(a).filter(([name]) => !["statblock", "sheet", "identity", "speech", "episodes", "beliefs", "relationships"].includes(name))), 200);
  return `${receipt.result.ok ? "✓" : "✗"} ${receipt.call.name} — ${what}${receipt.result.ok ? "" : ` → refused: ${short(receipt.result.reason, 120)}`}`;
};

export function transcriptMarkdown({ run, journal, seeds }) {
  const out = [`# DM_LAYER_2 — the short campaign, played: transcript`, "",
    `Synthetic campaign «${run.campaign}» (written for this run). Player: ${run.player}; DM: ${run.dm}; door: ${run.door}. Each turn shows the place it ended at with that place's seed row (DM-only, drawn at prep), the player's message, the DM's telling, and what the DM recorded.`, ""];
  let n = 0;
  for (const [index, session] of run.sessions.entries()) {
    const logged = journal.sessions.find((row) => row.id === session.sessionId);
    out.push(`## Session ${index + 1}${session.digest?.title ? ` — «${session.digest.title}»` : ""}`, "", `**The screen opens:**`, "", session.opening?.text ?? "", "");
    for (const turn of session.turns) {
      const row = logged?.turns.find((item) => item.id === turn.operationId) ?? null;
      if (turn.kind !== "action") { out.push(`### (${turn.kind}) ${short(turn.message, 300)}`, "", turn.reply ? `> ${turn.reply.replace(/\n/g, "\n> ")}` : "", ""); continue; }
      n = row?.n ?? n + 1;
      const seed = row?.place ? seedOf(seeds, row.place) : null;
      out.push(`### Turn ${n}${row?.place ? ` — ${row.place}${seed ? ` [seed: ${seed.kind}${seed.kind !== "empty" && seed.what ? ` — ${short(seed.what, 120)}` : ""}]` : " [no seed row]"}` : ""}`, "",
        `**Player:** ${turn.message}`, "", `**DM:** ${turn.reply ?? "(no reply)"}`, "");
      if (row) {
        const calls = row.receipts.filter((receipt) => receipt.call.name !== "roll" || true).map(callLine);
        const flags = row.diagnostics.filter((item) => item.kind === "content_layer").map((item) => [item.doors.length ? `door read: ${item.doors.join(", ")}` : "", item.drawn.length ? `drawn: ${item.drawn.map((d) => `${d.place} → ${d.kind}`).join(", ")}` : "",
          item.violation ? `EMPTY-SEED FLAG at «${item.violation.place}»: ${item.violation.what}` : ""].filter(Boolean).join("; "));
        out.push(`<details><summary>records (${calls.length})${flags.length ? ` · ${flags.join(" · ")}` : ""}</summary>`, "", ...calls.map((line) => `- ${line}`), "", "</details>", "");
      }
    }
    if (session.note?.text) out.push(`**The player's note after the session:** ${session.note.text}`, "");
    if (session.digest) {
      out.push(`**Between sessions (the digest):** recap — ${session.digest.recap || "—"}`, "", session.digest.stinger ? `«Meanwhile…» ${session.digest.stinger}` : "", "",
        `Fronts: ${session.digest.frontMoves.map((move) => `${move.key} ${move.step ? `+${move.step}` : "held"} → ${move.filled}/${move.segments}${move.landed.length ? ` (portent landed: ${move.landed.map((text) => `«${text}»`).join("; ")})` : ""}${move.doom ? ` (THE DOOM: «${move.doom}»)` : ""}`).join(" · ") || "—"}`, "",
        session.digest.arcAfter > session.digest.arcBefore ? `**Arc ${session.digest.arcBefore} ended; arc ${session.digest.arcAfter} written.**` : "", "");
    }
  }
  return out.filter((line, index, all) => !(line === "" && all[index - 1] === "")).join("\n");
}

export function moneyByPurpose(ledger) {
  const groups = {};
  for (const call of ledger.calls) {
    const purpose = /^check /.test(call.purpose) ? "welfare checks" : /^player/.test(call.purpose) ? "player turns" : /^(note|after)$/.test(call.purpose) ? "player notes" : /^dm t\d+/.test(call.purpose) ? "DM turns" : call.purpose;
    const name = `${purpose} | ${call.model}`;
    groups[name] ??= { calls: 0, usd: 0 };
    groups[name].calls++;
    groups[name].usd += call.costUsd ?? 0;
  }
  return Object.entries(groups).sort((a, b) => b[1].usd - a[1].usd).map(([name, value]) => ({ name, calls: value.calls, usd: Number(value.usd.toFixed(4)) }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? join(ROOT, "docs", "runs");
  const read = (name) => JSON.parse(readFileSync(join(dir, `dm-layer-2-${name}.json`), "utf8"));
  const run = read("run"), journal = read("journal"), prep = read("prep"), ledger = read("ledger");
  const final = existsSync(join(dir, "dm-layer-2-final-layer.json")) ? read("final-layer") : prep;
  writeFileSync(join(dir, "dm-layer-2-transcript.md"), `${transcriptMarkdown({ run, journal, seeds: final.seeds })}\n`);
  const turns = journal.sessions.reduce((sum, row) => sum + row.turns.length, 0);
  console.log(JSON.stringify({ sessions: run.sessions.length, gameTurns: turns, spentUsd: ledger.spentUsd, calls: ledger.calls.length, arcs: run.arcs.length, stopped: run.stopped,
    seeds: Object.fromEntries(["empty", "small", "thread", "big"].map((kind) => [kind, final.seeds.filter((row) => row.kind === kind).length])), visited: final.seeds.filter((row) => row.state === "visited").length,
    doors: final.log.doors, violations: final.log.violations.length, money: moneyByPurpose(ledger) }, null, 1));
}
