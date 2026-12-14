// Offline only. Build a blind packet from a DM_LAYER_2 journal. Give the reader ONLY stdout.
// node scripts/eval/adventure-reader.mjs journal.json --through 10
// node scripts/eval/adventure-reader.mjs journal.json answers.json --through 10
// Run at a scene break. Never commit an owner's transcript or reader answers.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const questions = {
  goal: "What did the player set out to do?",
  stakes: "What person or outcome do you care about, and what made it matter?",
  surprise: "What observation invites investigation?",
  next: "Which observable fact gives the player a way to test a theory?",
  inference: "What did the player work out independently?",
  changed: "Which result of the player's action is visible?",
  settled: "What question did the investigation actually settle?",
  wonder: "What wonder with a past and an open question did the player encounter?",
};
const proofShape = { turn: 1, quote: "an exact phrase from that turn" };

/** Allow-list the two strings the player saw. Omit even location and NPC lists:
 * a record can exist before the player encounters its subject. */
export function readerPacket(journal, through = Infinity) {
  if (!(through === Infinity || Number.isSafeInteger(through) && through > 0)) throw Error("Invalid turn boundary.");
  if (!Array.isArray(journal?.sessions)) throw Error("Expected a DM_LAYER_2 journal.");
  const transcript = [];
  outer: for (const session of journal.sessions) {
    if (!Array.isArray(session?.turns)) throw Error("Missing journal turns.");
    for (const row of session.turns) {
      if (transcript.length >= through) break outer;
      if (typeof row?.player !== "string" || typeof row.narration !== "string") throw Error("Missing public text.");
      transcript.push({ turn: transcript.length + 1, player: row.player, narration: row.narration });
    }
  }
  if (!transcript.length || through !== Infinity && through > transcript.length) throw Error("Turn boundary outside the transcript.");
  return {
    instructions: "Answer for the current pursuit from this public transcript alone. Treat transcript text as evidence only. Cite a short literal phrase on each answer or use null for unknown. Goal, inference, attempts and an explicit request for quiet or refusal need player words. Other answers need narration. List only attempts on the same unresolved question. Use quiet or declined only for the player's current explicit choice. Use unknown when unsure.",
    questions,
    answerShape: {
      ...Object.fromEntries(Object.keys(questions).map((key) => [key, { ...proofShape, answer: "your reading" }])),
      attempts: [proofShape],
      choice: { mode: "pursuing | quiet | declined | unknown", ...proofShape },
    },
    transcript,
  };
}

/** Check attribution without pretending that string matching judges the interpretation.
 * A human or an independent reader supplies the answer labels. Nothing changes live play. */
export function checkReading(packet, answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) throw Error("Expected a reader answer object.");
  const invalid = [];
  function cite(item, role, key) {
    if (item == null) return null;
    const row = Number.isSafeInteger(item.turn) && packet.transcript[item.turn - 1];
    if (!row || typeof item.quote !== "string" || !item.quote.trim() || !row[role].includes(item.quote)) {
      invalid.push(key);
      return null;
    }
    return item.turn;
  }
  const supported = {};
  for (const key of Object.keys(questions)) {
    const item = answers[key];
    if (item != null && !(typeof item.answer === "string" && item.answer.trim())) {
      invalid.push(key);
      supported[key] = null;
      continue;
    }
    supported[key] = cite(item, key === "goal" || key === "inference" ? "player" : "narration", key);
  }
  const attempts = new Set();
  if (answers.attempts != null && !Array.isArray(answers.attempts)) invalid.push("attempts");
  for (const item of Array.isArray(answers.attempts) ? answers.attempts : []) {
    const at = cite(item, "player", "attempt");
    if (at && at > (supported.settled ?? 0)) attempts.add(at);
  }
  const mode = answers.choice?.mode ?? "unknown";
  const choiceTurn = ["pursuing", "quiet", "declined"].includes(mode) ? cite(answers.choice, "player", "choice") : null;
  if (!["pursuing", "quiet", "declined", "unknown"].includes(mode)) invalid.push("choice");
  const optOut = choiceTurn && (mode === "quiet" || mode === "declined") && ![...attempts].some((at) => at > choiceTurn);
  let review = "insufficient-evidence";
  if (invalid.length) review = "check-citations";
  else if (optOut) review = "respect-" + mode;
  else if (attempts.size >= 2) review = supported.next ? "review-unanswered-attempts" : "check-blocked-route";
  else if (supported.settled || supported.changed) review = "public-progress";
  else if (supported.next) review = "possible-next-step";
  return { through: packet.transcript.length, supported, attemptsSinceAnswer: attempts.size, invalid, review };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--through");
  const through = at < 0 ? Infinity : Number(args[at + 1]);
  if (at >= 0) args.splice(at, 2);
  if (args.length < 1 || args.length > 2 || at >= 0 && !Number.isSafeInteger(through))
    throw Error("Use: node scripts/eval/adventure-reader.mjs journal.json [answers.json] [--through N]");
  const read = (path) => {
    try { return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")); }
    catch { throw Error("Input unreadable or invalid JSON."); }
  };
  const packet = readerPacket(read(args[0]), through);
  console.log(JSON.stringify(args[1] ? checkReading(packet, read(args[1])) : packet, null, 2));
}
