// DM_PROMPT_DIET_1 Part A item 5 ($0): module health over the playtest's 48 turns. Every turn is rebuilt on PGlite
// (rebuild-playtest.mjs) and played through the app's own two-pass runtime with capturing stand-ins, so the writer's page
// of each turn is the page the merged code builds for that moment. For each module that puts a hint or a block on the
// page: on which turns it spoke, and whether the playtest's own turns n..n+2 (the turn whose page carried it and the next
// two) did what it asked — by a deterministic test named per module below — and whether the player's notes (the side
// file's three lines a turn) mention its effect. The playtest's DM saw these modules' older placements (the card came in
// MERGE_ROUND_3; the hints were in their blocks then), so «followed» reads the playtest's own narrations.
//   node scripts/diet/module-health.mjs --out docs/runs/dm-prompt-diet-1/part-a
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { playtestCampaign, measureTurn, turnRecord } from "./rebuild-playtest.mjs";

const args = process.argv.slice(2);
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs/runs/dm-prompt-diet-1/part-a";
const last = Number(args.includes("--to") ? args[args.indexOf("--to") + 1] : 48);
mkdirSync(out, { recursive: true });

const STOP = new Set(["the", "and", "with", "from", "that", "this", "their", "about", "after", "before", "where", "which", "there", "what", "for"]);
const words = (title) => String(title).toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter((w) => w.length >= 5 && !STOP.has(w));
const narr = (n) => (n <= 48 ? String(turnRecord(n).dm?.narration ?? "").toLowerCase() : "");
const notes = (n) => (n <= 48 ? Object.values(turnRecord(n).notes ?? {}).filter((v) => typeof v === "string").join(" ").toLowerCase() : "");

/** What each module put on turn n's writer page. */
function signals(system) {
  const text = system.map((b) => b.text).join("\n\n");
  const card = (() => { const at = text.lastIndexOf("This turn:\n"); return at < 0 ? [] : text.slice(at + 11).split("\n").filter((l) => l.trim()); })();
  const block = (head) => { const at = text.indexOf(head); if (at < 0) return null; const end = text.indexOf("\n\n", at); return text.slice(at, end < 0 ? undefined : end); };
  const craft = [...(block("DM Craft cards for this turn") ?? "").matchAll(/^## (.+)$/gmu)].map((m) => m[1]);
  return {
    card,
    variety: card.find((l) => /^\d?\.?\s*Variety:/.test(l.replace(/^\d+\.\s*/, ""))) ?? null,
    thread: card.find((l) => l.replace(/^\d+\.\s*/, "").startsWith("A thread gone quiet")) ?? null,
    deadline: card.find((l) => /Deadline/.test(l)) ?? null,
    plan: card.find((l) => /A plan came due/.test(l)) ?? null,
    portent: card.find((l) => /portent/i.test(l)) ?? null,
    quotable: card.find((l) => /quotable|flagged line/i.test(l)) ?? null,
    ledger: block("Attention ledger ("),
    timeCheck: block("Time words of the last turn against the clock"),
    craft,
    notebook: block("DM prep notebook"),
    likes: block("Your observations of what the player enjoys"),
    loot: block("Loot owed"), leveling: block("The level ("), fight: block("The fight (DM-only"), battlefield: block("Battlefield ("),
  };
}

const { c, known } = await playtestCampaign();
const pages = [];
for (let n = 1; n <= last; n++) {
  const m = await measureTurn(c, known, n);
  pages.push({ n, s: m.requests.writer ? signals(m.requests.writer.system) : null, status: m.status });
  if (n % 8 === 0) console.log(`measured ${n}`);
}
const at = (n) => pages.find((p) => p.n === n)?.s ?? null;
const within = (n, test) => [n, n + 1, n + 2].some((k) => k <= 48 && test(k));

const modules = [];
const add = (name, spoke, followedTest, notesTest, rule) => {
  const turns = pages.filter((p) => p.s && spoke(p.s)).map((p) => p.n);
  const followed = followedTest ? turns.filter((n) => followedTest(n, at(n))) : [];
  const noted = [...new Set(turns.flatMap((n) => [n, n + 1, n + 2].filter((k) => k <= 48 && notesTest(k, at(n)))))];
  modules.push({ module: name, spoke: turns.length, turns, followed: followedTest ? followed.length : null, followedTurns: followed, notesMention: noted.length, notesTurns: noted, rule });
};
add("the card: variety", (s) => !!s.variety,
  (n, s) => { const kind = (s.variety.match(/(\d+)\s+(\w+)\s+scenes/) ?? [])[2]; return within(n, (k) => !(turnRecord(k).dm?.sceneKinds ?? [kind]).includes(kind)); },
  (k) => /same (kind|scene)|repetit|repeat/.test(notes(k)), "a turn n..n+2 whose scene kinds leave the streak's kind out");
add("the card: a thread gone quiet", (s) => !!s.thread,
  (n, s) => { const title = (s.thread.match(/«([^»]+)»/) ?? [])[1] ?? ""; return within(n, (k) => words(title).some((w) => narr(k).includes(w))); },
  (k, s) => { const title = (s.thread.match(/«([^»]+)»/) ?? [])[1] ?? ""; return words(title).some((w) => notes(k).includes(w)); }, "a word of the thread's title in the narration n..n+2");
add("the card: deadline", (s) => !!s.deadline,
  (n, s) => { const title = (s.deadline.match(/«([^»]+)»/) ?? [])[1] ?? ""; return within(n, (k) => words(title).some((w) => narr(k).includes(w))); },
  (k) => /fee|deadline|due|day after tomorrow/.test(notes(k)), "the deadline's subject told in n..n+2");
add("the card: a plan came due", (s) => !!s.plan, () => false, () => false, "the plan's next step on record (no plans in the playtest's records)");
add("the card: portent", (s) => !!s.portent, () => false, () => false, "the portent's image in the narration (no front advanced: no session ended)");
add("the card: quotable", (s) => !!s.quotable, () => false, () => false, "the flagged line not repeated (the check is off under the lean layer)");
add("attention ledger (its block)", (s) => !!s.ledger && /\b[1-9]\d*\b/.test(s.ledger.split("\n").slice(1).join("\n")),
  (n, s) => { const titles = [...s.ledger.matchAll(/«([^»]+)»/g)].map((m) => m[1]); return within(n, (k) => titles.some((t) => words(t).some((w) => narr(k).includes(w)))); },
  () => false, "a thread with a non-zero count sounded in n..n+2 (in one session every count is 0: the block is on the page, its hint never)");
add("time-word check", (s) => !!s.timeCheck, (n) => n + 1 <= last && !at(n + 1)?.timeCheck,
  (k) => /by the light|clock|hour|o'clock|noon/.test(notes(k)), "the next turn's page has no time-word line (the narration passed the check)");
add("craft cards (the turn's)", (s) => s.craft.length > 0, null, () => false, "no deterministic test of a card's advice");
add("DM's likes note", (s) => !!s.likes, null, () => false, "no deterministic test");
add("notebook", (s) => !!s.notebook, null, () => false, "the notebook is written between sessions; none ended");
add("loot notes", (s) => !!s.loot, () => false, () => false, "LOOT_1 was not merged at the playtest; no ledger here");
add("leveling block", (s) => !!s.leveling, () => false, () => false, "no bands or beats in the playtest's records");
add("fight block / battlefield", (s) => !!s.fight || !!s.battlefield, () => false, () => false, "no fight in 48 turns");

const craftTitles = {};
for (const p of pages) for (const t of p.s?.craft ?? []) craftTitles[t] = (craftTitles[t] ?? 0) + 1;
writeFileSync(path.join(out, "module-health.json"), JSON.stringify({ at: new Date().toISOString(), turns: pages.length, modules, craftTitles,
  pages: pages.map((p) => ({ n: p.n, status: p.status, card: p.s?.card ?? [], ledger: !!p.s?.ledger, timeCheck: !!p.s?.timeCheck, craft: p.s?.craft ?? [] })) }, null, 1) + "\n");
for (const m of modules) console.log(`${m.module}: spoke ${m.spoke}, followed ${m.followed ?? "—"}, notes ${m.notesMention}`);
await c.f.db.close();
process.exit(0);
