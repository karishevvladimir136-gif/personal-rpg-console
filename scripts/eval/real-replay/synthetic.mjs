// A synthetic campaign's snapshots for the replay tool's proof (polish 3 §4): a fresh loop
// campaign on PGlite plays the first turns of the Russian harbour replay with scripted
// answers, and the state before each turn — exactly what the app saves at a commit — is
// written to a file the replay reads with --snapshots. Nothing paid, nothing of the owner's.
//   node scripts/eval/real-replay/synthetic.mjs --out scripts/eval/out/synthetic-snapshots.json [--turns 3] [--lang ru|en]
//        [--examples-out <path outside the repo>]
// VOICE_EN_1 part 7: --lang en builds the English twin (scripts/eval/real-replay/synthetic-en.json: a synthetic harbour
// campaign with a plain-speaking landlady and an old reeve in a high register); --examples-out writes the smoke's
// SYNTHETIC English examples file (seven passages the session wrote, one per kind, with register tags, an owner's pick
// and an owner's grate that must never be quoted) to a path outside the repository, for the replay's --examples-file.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { insideRepo } from "../lib/voice-bank.mjs";
import { loopCampaign } from "../../../tests/dm-loop-fixture.mjs";
import { snapshotSource } from "../../../src/lib/gameplay/turn-snapshot.ts";
import { ROOT } from "./lib/ledger.mjs";

// The English twin's scripted answers (SYNTHETIC; the opening turns only — the smoke replays turns 2 and 3 for real).
const SCRIPTED_EN = [
  { text: "You look around: the quay, the barges, Bess at the Lamprey's door with her broom, and up at the toll-house old Amyas watching the river.", toolCalls: [
    { name: "upsert_character", arguments: { localKey: "bess", name: "Bess Harrow", kind: "npc", present: true, important: true, description: "keeps the Lamprey; Corin owes her thirty crowns" } },
    { name: "advance_time", arguments: { minutes: 10, reason: "looking around" } },
    { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: ["Bess Harrow"], playerMoment: false, nextTension: "calm" } } ] },
  { text: "“Work, is it,” says Bess. “You owe me thirty crowns, Corin. Don't think I've forgotten.”", toolCalls: [
    { name: "quest", arguments: { action: "create", localKey: "debt", kind: "debt", title: "The debt to Bess", description: "thirty crowns", counterpartRef: "Bess Harrow" } },
    { name: "advance_time", arguments: { minutes: 15, reason: "talk" } },
    { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: ["Bess Harrow"], playerMoment: false, nextTension: "tense" } } ] },
  { text: "Old Amyas lifts a hand from the toll-house steps: “Come up, then, ere the tide turns.”", toolCalls: [
    { name: "upsert_character", arguments: { localKey: "amyas", name: "Amyas", kind: "npc", present: true, important: true, description: "the old toll-reeve; speaks in an old-fashioned, high register" } },
    { name: "advance_time", arguments: { minutes: 20, reason: "to the toll-house" } },
    { name: "finish_turn", arguments: { sceneKinds: ["travel"], spotlight: ["Amyas"], playerMoment: false, nextTension: "calm" } } ] },
];

// The smoke's English examples — SYNTHETIC passages written by this session for VOICE_EN_1 (no author's text, nothing of
// the owner's bank): one passage per kind, register-tagged, with an owner's pick and an owner's grate (never quoted).
const SYNTHETIC_EXAMPLES_EN = [
  `## bargaining · register: spoken
[Synthetic passage, written for the VOICE_EN_1 smoke.]
The ferryman didn't look up from the rope. "Four."
"It was three last spring."
"Last spring the river was lower." He spat, considered, spat again. "Four, and you bail."
Mara put three coins on the thwart and kept her hand over the fourth. He looked at the hand for a long time.
"Four," he said, "and I don't ask what's in the sack."
She lifted her hand.`,
  `## argument · register: spoken
[Synthetic passage, written for the VOICE_EN_1 smoke.]
"You sold the nets."
"I mended them first."
"You sold my father's nets to the Kettle boys, and you mended them first." Jory set the cup down so hard the tea jumped. "Who told you you could?"
"Nobody was using them."
"I was going to."
"You've been going to for two years, Jory."
He didn't answer that. He went out, and the door didn't slam, which was worse.`,
  `## everyday · register: neutral
[Synthetic passage, written for the VOICE_EN_1 smoke.]
The kitchen was too small for three people and a dog, so the dog won. Hal ate standing, bread in one hand and the morning's list in the other, reading it to nobody. Eggs, if Moss has any. Lamp oil. Ask about the roof. His sister crossed out the roof without a word and wrote it again, lower down, where he'd see it last.`,
  `## quiet · register: neutral
[Synthetic passage, written for the VOICE_EN_1 smoke.]
They sat on the sea wall until the light went. Neither of them mentioned the letter. A gull walked the length of the wall, stopped by her shoes, and walked back. When it was dark enough that she couldn't see his face she said she'd go in the spring, and he said all right, and that was all either of them said.`,
  `## refusal · register: high
[Synthetic passage, written for the VOICE_EN_1 smoke: one old speaker's register, not the narrator's.]
The old abbot did not rise. "Thou comest late, and with mud upon thee, and asking."
"I'm asking," the boy agreed.
"Then ask it plain. I am too old for the long road round."
"The east door. Who has the key?"
The abbot was quiet a while. "Ask me another thing," he said, "for that one I'll not answer thee."`,
  `## owner's pick · register: spoken
[Synthetic passage standing in for a turn the owner liked; written for the VOICE_EN_1 smoke.]
"You're the clerk," said the woman at the pump. Not a question.
"Was."
"Was." She worked the handle twice. "They say you counted wrong."
"They say a lot of things down here."
"They do." The bucket filled. She didn't move to take it. "Counted wrong for who, though?"`,
  `## owner's grate · register: high
[Synthetic NEGATIVE written for the VOICE_EN_1 smoke: what grates — it must never reach the prompt.]
"The river remembers every debt," the stranger intoned, his voice a tapestry of sorrow. "And in the end, we are all its creditors." A shiver ran down her spine as the weight of his words settled over the quay like a shroud.`,
].join("\n---\n");

const args = { out: join(ROOT, "scripts", "eval", "out", "synthetic-snapshots.json"), turns: 3, lang: "ru", examplesOut: null };
for (let i = 2; i < process.argv.length; i++) {
  const flag = process.argv[i], value = () => process.argv[++i];
  if (flag === "--out") args.out = join(ROOT, value());
  else if (flag === "--turns") args.turns = Number(value());
  else if (flag === "--lang") args.lang = value();
  else if (flag === "--examples-out") args.examplesOut = resolve(value());
  else throw new Error(`unknown argument ${flag}`);
}
if (!["ru", "en"].includes(args.lang)) throw new Error("--lang must be ru or en");
if (args.examplesOut && insideRepo(ROOT, args.examplesOut)) throw new Error(`--examples-out must point outside the repository (got ${args.examplesOut})`);
if (args.examplesOut) {
  await mkdir(dirname(args.examplesOut), { recursive: true });
  await writeFile(args.examplesOut, `${SYNTHETIC_EXAMPLES_EN}\n`, "utf8");
  console.log(`synthetic English examples (${SYNTHETIC_EXAMPLES_EN.split("\n---\n").length} passages, written by the session) at ${args.examplesOut}`);
}

const scenario = JSON.parse(await readFile(args.lang === "en" ? join(ROOT, "scripts", "eval", "real-replay", "synthetic-en.json")
  : join(ROOT, "scripts", "eval", "scenarios", "19-polish-ru-replay.json"), "utf8"));
const c = await loopCampaign({ language: scenario.language, example: scenario.fixture, startMinutes: scenario.startMinutes });
const rows = [];
try {
  await c.activateStage4Craft();
  const steps = scenario.steps.filter((step) => step.say !== undefined).slice(0, args.turns);
  const scripted = args.lang === "en" ? SCRIPTED_EN : [
    { text: "Ты оглядываешься: причал, лодки, Ганна у кабака вытирает руки о передник.", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "ganna", name: "Ганна", kind: "npc", present: true, important: true, description: "хозяйка кабака «Кривой Ключ»" } },
      { name: "advance_time", arguments: { minutes: 10, reason: "оглядывается" } },
      { name: "finish_turn", arguments: { sceneKinds: ["exploration"], spotlight: ["marta"], playerMoment: false, nextTension: "calm" } } ] },
    { text: "— Работа есть, — говорит Ганна. — Сорок монет ты мне должен, помнишь.", toolCalls: [
      { name: "quest", arguments: { action: "create", localKey: "debt", kind: "debt", title: "Долг Ганне", description: "сорок монет", counterpartRef: "Ганна" } },
      { name: "advance_time", arguments: { minutes: 15, reason: "разговор" } },
      { name: "finish_turn", arguments: { sceneKinds: ["conversation"], spotlight: ["Ганна"], playerMoment: false, nextTension: "tense" } } ] },
    { text: "Фрол кивает на лодку: «Пойдём, пока прилив».", toolCalls: [
      { name: "upsert_character", arguments: { localKey: "frol", name: "Фрол", kind: "npc", present: true, description: "старый лодочник" } },
      { name: "advance_time", arguments: { minutes: 20, reason: "к лодке" } },
      { name: "finish_turn", arguments: { sceneKinds: ["travel"], spotlight: ["mokey"], playerMoment: false, nextTension: "calm" } } ] },
  ];
  for (const [index, step] of steps.entries()) {
    let captured = null;
    const played = await c.turn(step.say, [scripted[index % scripted.length]], { deps: {
      afterCommit: async ({ input, source }) => { captured = { input, source: snapshotSource(source) }; } } });
    if (played.result.status !== "committed") throw new Error(`turn ${index + 1} ${played.result.status}: ${JSON.stringify(c.errors)}`);
    if (!captured) throw new Error("afterCommit did not deliver the source");
    const settings = await c.settings.read();
    rows.push({ turnNo: index + 1, payload: { schemaVersion: 1, input: captured.input, source: captured.source, takenAt: new Date().toISOString(),
      settings: { limits: settings.limits, depth: settings.depth, split: settings.split, dmTurn: settings.dmTurn } } });
  }
} finally { await c.f.db.close(); }
await mkdir(dirname(args.out), { recursive: true });
await writeFile(args.out, JSON.stringify({ campaignId: rows[0]?.payload.input.campaignId ?? "synthetic", title: scenario.title, snapshots: rows }), "utf8");
console.log(`${rows.length} synthetic snapshot(s) written to ${args.out.replace(`${ROOT}/`, "")}`);

