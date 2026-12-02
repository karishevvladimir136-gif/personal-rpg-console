#!/usr/bin/env node
// TOWN_12: writes docs/runs/town-12-freeze.md — the new frozen version of TOWN_0's town (one file changed: the arrival
// notice's hook in scripts/town-0/world.mjs, its hash before and after, the diff), the option's rules 2 with its source
// hash and the two sentences each world reads, and the 41 proofs against the new freeze and the old
// (docs/runs/town-12/proofs-{new,old}-freeze.json). Part 2 adds the worlds, the ceilings and the spend check. $0.
//   node scripts/town-12/freeze.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { FROZEN, TOWN12_FROZEN } from "../engine-town/proofs.mjs";
import { embodiedSentences, RULES_VERSION, ACROSS } from "../engine-town/embodied.mjs";
import { townViewLayout } from "../../src/lib/town-view/layout.ts";

const sha = (b) => createHash("sha256").update(b).digest("hex");
const REF = "origin/claude/town-11";
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
export const LAYOUT_SEEDS = { "opus-week-on": "opus-week", "fable52-week-on": "fable52-week", "haiku-week-on-a": "haiku-week", "haiku-week-on-b": "haiku-week-b", "haiku-week-off-b": "haiku-week-b" };

export function freezeLines({ worlds = null } = {}) {
  const file = "scripts/town-0/world.mjs";
  const now = sha(readFileSync(file)), was = sha(execFileSync("git", ["show", `${REF}:${file}`]));
  const diff = execFileSync("git", ["diff", "--no-color", REF, "--", file], { encoding: "utf8" });
  const pNew = read("docs/runs/town-12/proofs-new-freeze.json"), pOld = read("docs/runs/town-12/proofs-old-freeze.json"), pNewPlain = read("docs/runs/town-12/proofs-new-freeze-plain.json");
  const row = (p, what) => (p ? `| ${what} | \`${p.worldMjsSha256.slice(0, 16)}…\` | ${p.pass} of ${p.tests} | ${p.fail} | ${p.at} |` : `| ${what} | – | not run | – | – |`);
  const opt = ["scripts/engine-town/embodied.mjs", "src/lib/town-view/layout.ts"].map((f) => `- \`${f}\` \`${sha(readFileSync(f))}\``);
  return ["# TOWN_12 — freeze", "", `Written ${new Date().toISOString()}. Stage \`docs/stages/TOWN_12.md\` (claude/handoff). Branch \`claude/town-12\` from \`origin/claude/engine-town-0\` (15cb5990).`, "",
    "## The town: a new frozen version (one file)", "",
    `\`${file}\` changed once, for TOWN_12 Part 1 item 1: the arrival notice's hook (\`setArrivalHook\`, \`arrivalNotice\`). No other file of \`scripts/town-0\`, \`-1\`, \`-2\`, \`-5\`, \`-11\` changed (byte-identical to \`${REF}\`; \`scripts/engine-town/proofs.mjs\` checks it).`, "",
    "| file | TOWN_11's freeze (old) | TOWN_12's freeze (new) |", "|---|---|---|", `| \`${file}\` | \`${was}\` | \`${now}\` |`, "",
    `The old hash is TOWN_11's (${FROZEN[file] === was ? "as recorded" : "NOT as recorded"}); the new one is \`TOWN12_FROZEN\` in \`scripts/engine-town/proofs.mjs\` (${TOWN12_FROZEN[file] === now ? "as recorded" : "NOT as recorded — update it"}).`, "",
    "With no hook — the default, the option off, and every world but an embodied one under rules 2 — `move` sends the notice exactly as before: the same events, the same bytes.", "",
    "<details><summary>The change, whole</summary>", "", "```diff", diff.trim(), "```", "", "</details>", "",
    "## The 41 proofs, against the new freeze and the old", "",
    "New: the harness as it stands here; TOWN_5's freeze record in the proofs' temporary root with that one hash replaced by the new one (every other hash and text as recorded). Old: world.mjs as `origin/claude/town-11` has it, the freeze record untouched. `node scripts/engine-town/proofs.mjs --freeze new|old [--embodied-off]`.", "",
    "| run | world.mjs | passed | failed | at |", "|---|---|---|---|---|",
    row(pNew, "new freeze, the option loaded (off)"), row(pNewPlain, "new freeze"), row(pOld, "old freeze"), "",
    "## The option: rules 2 (`scripts/engine-town/embodied.mjs`)", "",
    `Rules version ${RULES_VERSION} (rules 1 is ENGINE_TOWN_0's, kept for its day's replay). A crossing is ${ACROSS} blocks or more. (a) The arrival notice waits for the walker. (b) A crossing cannot be split: a walk on from the square, before the walker's next own turn after a walk that ended at the square has passed, makes one journey with that walk; ${ACROSS} blocks or more together → the second leg goes on the street for a turn, each leg paying its own blocks.`, "",
    ...opt, "",
    ...(worlds ?? Object.entries(LAYOUT_SEEDS)).map(([w, seed]) => { if (/-off/.test(w)) return `- **${w}** (layout seed \`${seed}\`, drawn only): the option off — the interface as TOWN_11's, no sentence added`; const s = embodiedSentences(townViewLayout(seed), { rules: RULES_VERSION }); return `- **${w}** (layout seed \`${seed}\`): «${s[0]} ${s[1]}»`; }), ""];
}

/** Part 2: the worlds, their ceilings and twins, the projection and the spend check taken before the first paid call. */
export async function part2Lines() {
  const { WORLDS, CEILING, GUARD, RESERVED_BESIDE, plan } = await import("./weeks.mjs");
  const { FAMILIES, SETTINGS } = await import("../town-11/families.mjs");
  const sc = read("docs/runs/town-12-worlds/spend-check.json"), pl = plan();
  const money = (x) => `$${Number(x).toFixed(2)}`;
  const twin = (w) => (w.twin ? `${w.twin.name}${w.twin.ref ? " (TOWN_11)" : ""}` : "— (the off side's own variance)");
  return ["## Part 2 — the worlds (the stated order)", "",
    "Phase 1: haiku-week-on-a, haiku-week-on-b and haiku-week-off-b at once; phase 2: opus-week-on with fable52-week-on (`scripts/town-12/chain.sh`). Each world in its own process (`scripts/engine-town/keyed.mjs`, APP_OPENROUTER_API_KEY by name, every other APP_* and *_KEY removed).", "",
    "| world | citizens | cycles | option | layout seed | ceiling (hard) | its twin | projection (the twin's metered cost) |", "|---|---|---|---|---|---|---|---|",
    ...WORLDS.map((w) => `| ${w.name} | 10 × ${FAMILIES[w.family].label} | 1–${w.until} | ${w.on ? `on, rules ${RULES_VERSION}` : "off"} | \`${w.layout}\` | ${money(w.ceiling)} | ${twin(w)} | ${money(pl.rows[w.name].total)} |`), "",
    `Stage ceiling **${money(CEILING)}** (no call is sent unless the stage's ledger plus its worst cost fits under it, and the world's under its own); the **guard ${money(GUARD)}** and **R1** stop a world's turns at a turn boundary (the after-question's reserve, TOWN_11's \`reserveOf\`); a 402 or another model or host stops the stage. Projection ${money(pl.total)}. Settings as TOWN_11's: \`${JSON.stringify({ maxTokens: SETTINGS.maxTokens, effort: SETTINGS.effort, arm: SETTINGS.arm, breaker: SETTINGS.breaker, day: SETTINGS.day })}\`; OpenRouter's Messages route pinned to Anthropic, \`allow_fallbacks: false\`, for the citizens and the welfare judges.`, "",
    "**Seeds.** Claude on OpenRouter takes no sampling seed: a «seed» here is one independent run of the week and the town's layout seed. Seed a is TOWN_11's own run and town (`haiku-week`); seed b is a second run on the layout `haiku-week-b` (the houses on each other's street), with the option on (`-on-b`) and off (`-off-b`). The «off» world draws its layout only; nothing in its play depends on it.", "",
    ...(sc ? ["## The spend check (a free read, before any paid call)", "",
      `${sc.at}: OpenRouter **${money(sc.openrouter)}** against the need **${money(sc.need)}** = the stage's ${money(CEILING)} less ${money(sc.stageSpent)} spent + ${Object.entries(RESERVED_BESIDE).map(([k, v]) => `${k} ${money(v)}`).join(", ")} reserved beside. **${sc.covered ? "Covered" : "Not covered"}.**`, ""] : [])];
}

if (process.argv[1] && process.argv[1].endsWith("freeze.mjs")) {
  writeFileSync("docs/runs/town-12-freeze.md", `${[...freezeLines(), ...(await part2Lines())].join("\n")}\n`);
  console.log("wrote docs/runs/town-12-freeze.md");
}
