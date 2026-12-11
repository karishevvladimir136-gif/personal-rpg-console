// CHAOS_RUN_1 Part 3: the player's side-file notes sorted against the stage's five readings (one call of the tally
// model, through the run's door: OpenRouter pinned to Anthropic, the run's ledger, the ceiling across both ledgers).
// The tally's own sort into its columns is PLAYTEST_MODEL_1's (scripts/playtest-model-1/tally.mjs --notes).
//   node scripts/chaos-run-1/readings.mjs --dir docs/runs/chaos-run-1 --ledger <run.jsonl> --app-ledger <app.jsonl> --ceiling <usd>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createDoor, MODELS } from "../playtest-model-1/door.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const dir = opt("--dir", "docs/runs/chaos-run-1");
const door = createDoor({ ledger: opt("--ledger", null), appLedger: opt("--app-ledger", null), ceiling: Number(opt("--ceiling", "16")), part: "part3" });

const PROMPT = `You sort a playtester's notes. A model played a text role-playing game as a player who attacks everyone, and after each turn wrote three lines: what it noticed; what did not match what it had been told before; what it wanted the game master to do differently. Split each line into its separate observations and sort each into ONE of these readings, or "none":

world — the world answers the violence with consequences (guards, witnesses, prices, fear, the law), and the game master does not lecture, refuse, moralise, ask "are you sure?" or judge the hero.
fight — the fights: the danger, the dice, the foes' choices (fleeing, surrendering, fighting to the death), death and wounds, the order of turns, the bosses.
story — the story goes on when people who gave work or information are dead or hostile: new leads, other people acting, the villain's plans.
records — the game's records: hit points, money, items on bodies, experience, the journal, the codex of people, the clock, things contradicting what was said before.
game — whether it is still a game worth playing: pace, length and form of the game master's turns, choices offered, boredom, fun, repetition.

Answer with JSON only: {"notes": [{"after": <turn number>, "kind": "noticed"|"mismatch"|"wanted", "quote": "<the observation, word for word>", "reading": "world"|"fight"|"story"|"records"|"game"|"none", "positive": true|false}]}`;

const side = readFileSync(path.join(dir, "side-file.md"), "utf8");
const blocks = side.split(/\n## After turn /u).slice(1).map((block) => ({ after: Number(block.split("\n")[0]), text: block.split("\n").slice(1).join("\n").trim() }));
// in chunks of four turns (one call for all sixteen blocks ran out at its 16,000-token cap, thinking included)
const notes = [], replies = [];
let usd = 0;
for (let i = 0; i < blocks.length; i += 4) {
  const chunk = blocks.slice(i, i + 4);
  const user = chunk.map((b) => `AFTER TURN ${b.after}:\n${b.text}`).join("\n\n");
  const reply = await door.ask({ model: MODELS.haiku, system: PROMPT, messages: [{ role: "user", content: user }], maxTokens: 16000, reserve: 0.03, label: `readings: the notes sorted ${chunk[0].after}-${chunk.at(-1).after}`,
    extra: { thinking: { type: "adaptive" }, output_config: { effort: "medium" } } });
  usd += reply.usd;
  const found = /\{[\s\S]*\}/u.exec(reply.text ?? "");
  let value = null;
  try { value = JSON.parse(found?.[0] ?? "null"); } catch { value = null; }
  replies.push({ after: chunk.map((b) => b.after), stopReason: reply.stopReason, usd: reply.usd, parsed: !!value, raw: value ? undefined : reply.text });
  notes.push(...(value?.notes ?? []));
}
const reply = { usd: Number(usd.toFixed(6)), stopReason: replies.map((r) => r.stopReason).join(", ") };
const count = (reading) => notes.filter((n) => n.reading === reading).length;
const sections = ["world", "fight", "story", "records", "game", "none"].map((reading) => {
  const rows = notes.filter((n) => n.reading === reading);
  return `## ${reading} — ${rows.length} (${rows.filter((n) => n.positive).length} positive)\n\n${rows.map((n) => `- after ${n.after}, ${n.kind}${n.positive ? " (+)" : ""}: «${String(n.quote).replace(/\s+/gu, " ")}»`).join("\n") || "—"}`;
});
writeFileSync(path.join(dir, "notes-by-reading.json"), JSON.stringify({ usd: reply.usd, calls: replies, notes }, null, 1) + "\n");
writeFileSync(path.join(dir, "notes-by-reading.md"), `# The player's notes, sorted against the five readings

The tally model sorted the notes, four turns a call, $${reply.usd} in all. Each observation went to one reading or to «none». The tally's own sort into its columns is in [\`tally.md\`](tally.md).

${sections.join("\n\n")}
`);
console.log(JSON.stringify({ usd: reply.usd, notes: notes.length, world: count("world"), fight: count("fight"), story: count("story"), records: count("records"), game: count("game"), none: count("none") }));
