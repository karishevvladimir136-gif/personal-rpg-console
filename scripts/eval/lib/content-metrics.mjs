// DM_LAYER_2 Part 4 (docs/stages/DM_LAYER_2.md): the measure of sagging — counted by rule over a campaign's journal, no
// model. One table per session, one per campaign. A «sag index» is NOT invented: the columns are reported, the owner reads.
//
// The journal (any campaign's; `journalOf` in scripts/eval/dm-layer-2/journal.mjs builds it from the app's own records):
//   { sessions: [ { id, title, turns: [ { n, player, narration, place, present: [names], meta, diagnostics,
//       receipts: [ { call: { name, arguments }, result: { ok, value } } ] } ],
//       frontMoves: [ { key, step, filled, segments, landed: [text], doom } ]  // what the digest moved AFTER this session
//     } ],
//     arc: { n, hooks: { hook: arcsServed }, history: [...] } | null, floatingCap: 3 }
//
// The columns, and the rule each is counted by:
//   hooks/turn        a turn has a hook when its record or its text shows a new question, lead, threat or price:
//                       question  the narration's close (its last 240 characters) asks one, or a person asks the hero one in speech;
//                       lead      a thread/quest opened, a place first heard of, a person first met, a floating secret revealed;
//                       threat    a fight opened, the party's roll failed, the party lost hit points, a portent shown, a plan set with a
//                                 warning, the DM's own «next turn is tense / the climax»;
//                       price     money left the party's hands, an NPC refused or bargained, a quest opened with its reward, a thing pledged.
//                     «no hook» = none of the four. The 10-29 rule: one turn in three without a hook is the limit.
//   clocks            segments the DM's own clocks advanced in play (note_world clock advance) · segments the fronts moved after the session.
//   threads           opened / closed in the session, the open count at its end, and how many were opened while more than two hung
//                     (the rule «no new thread while more than two hang»).
//   consequence gap   turns since the last consequence on record (note_world kind consequence): the longest run in the session and the
//                     run at its end.
//   repetition        turns whose scene is the previous turn's again: the same place, the same people present, the same want (the DM's
//                     own scene kinds for the turn — the nearest record of what the scene was for).
//   empty seeds       turns flagged for adding an item, a lead or a person at a place drawn empty / seeded doors read (Part 1's flag).
//   floating secrets  revealed in the session against the cap.
//   spotlight         per hero hook, the arcs that served it (campaign table).
//   dispositions      changes of a person's disposition recorded in the session.

export const NO_HOOK_LIMIT = 1 / 3;
export const HANGING_THREADS_LIMIT = 2;
export const FLOATING_CAP = 3;

const ok = (receipt) => receipt?.result?.ok === true;
const named = (turn, name) => (turn.receipts ?? []).filter((receipt) => receipt.call?.name === name && ok(receipt));
const args = (receipt) => receipt.call?.arguments ?? {};
const value = (receipt) => receipt.result?.value ?? {};
const marks = (turn, key) => named(turn, "note_world").filter((receipt) => args(receipt).kind === "content" && args(receipt).key === key);

/** Whether a narration's close asks the hero something: a question mark in its last 240 characters. */
export function asksAtClose(narration) {
  return /[?？]/.test(String(narration ?? "").trimEnd().slice(-240));
}

/** The hooks of one turn, by kind (see the rules above). */
export function hooksOf(turn) {
  const hooks = new Set();
  if (asksAtClose(turn.narration)) hooks.add("question");
  if (named(turn, "quest").some((receipt) => args(receipt).action === "create")
    || named(turn, "upsert_place").some((receipt) => value(receipt).created === true || "status" in value(receipt))
    || named(turn, "upsert_character").some((receipt) => value(receipt).created === true)
    || marks(turn, "secret").length) hooks.add("lead");
  if (named(turn, "combat").some((receipt) => args(receipt).action === "start")
    || named(turn, "roll").some((receipt) => value(receipt).success === false && value(receipt).visibility !== "private")
    || named(turn, "resource").some((receipt) => value(receipt).resource === "hp" && Number(value(receipt).after) < Number(value(receipt).before))
    || marks(turn, "portent").length
    || named(turn, "note_world").some((receipt) => String(args(receipt).key ?? "").startsWith("plan_") && String(args(receipt).warning ?? "").trim())
    || ["tense", "climax"].includes(turn.meta?.nextTension)) hooks.add("threat");
  if (named(turn, "money").some((receipt) => ["spend", "transfer"].includes(args(receipt).action))
    || turn.meta?.npcRefused === true
    || named(turn, "quest").some((receipt) => args(receipt).action === "create" && args(receipt).reward)
    || named(turn, "item").some((receipt) => ["pledge", "lend"].includes(args(receipt).action))) hooks.add("price");
  return [...hooks];
}

/** The scene's signature: the place, the people present, the want (the DM's scene kinds). */
export function sceneSignature(turn) {
  return JSON.stringify([String(turn.place ?? ""), [...(turn.present ?? [])].sort(), [...(turn.meta?.sceneKinds ?? [])].sort()]);
}

const round = (number, digits = 2) => Math.round(number * 10 ** digits) / 10 ** digits;

/**
 * One session's row. `carry` is what the campaign carried in: { openThreads, sinceConsequence, lastSignature }.
 * Returns the row and the carry for the next session.
 */
export function sessionMetrics(session, carry = { openThreads: 0, sinceConsequence: 0, lastSignature: null }, options = {}) {
  const cap = options.floatingCap ?? FLOATING_CAP;
  const turns = session.turns ?? [];
  let open = carry.openThreads, since = carry.sinceConsequence, last = carry.lastSignature;
  const row = { session: session.title ?? session.id ?? "", turns: turns.length, hooked: 0, noHook: 0, longestNoHook: 0, hooksByKind: { question: 0, lead: 0, threat: 0, price: 0 },
    clockSegmentsInPlay: 0, frontSegments: 0, portentsLanded: 0, portentsShown: 0, threadsOpened: 0, threadsClosed: 0, openThreads: 0, openedWhileHanging: 0,
    consequences: 0, longestConsequenceGap: 0, consequenceGapAtEnd: 0, repeats: 0, longestRepeatRun: 0, doors: 0, emptySeedViolations: 0, violations: [],
    floatingReveals: 0, floatingCap: cap, floatingOverCap: 0, dispositionChanges: 0 };
  let dry = 0, run = 0;
  for (const turn of turns) {
    const hooks = hooksOf(turn);
    if (hooks.length) { row.hooked++; dry = 0; } else { row.noHook++; dry++; row.longestNoHook = Math.max(row.longestNoHook, dry); }
    for (const kind of hooks) row.hooksByKind[kind]++;
    // Clocks the DM advanced in play (a front's key is refused there, so these are the DM's own clocks).
    for (const receipt of named(turn, "note_world")) if (args(receipt).kind === "clock" && args(receipt).operation === "advance") row.clockSegmentsInPlay += Number(args(receipt).amount) || 0;
    // Threads: opened and closed, and the rule on hanging ones.
    for (const receipt of named(turn, "quest")) {
      const action = args(receipt).action;
      if (action === "create") { if (open > HANGING_THREADS_LIMIT) row.openedWhileHanging++; open++; row.threadsOpened++; }
      else if ((action === "complete" || action === "fail") && value(receipt).alreadyClosed !== true) { open = Math.max(0, open - 1); row.threadsClosed++; }
      else if (action === "claim_reward" && value(receipt).completed === true) { open = Math.max(0, open - 1); row.threadsClosed++; }
    }
    // Consequences on record.
    const consequences = named(turn, "note_world").filter((receipt) => args(receipt).kind === "consequence" && args(receipt).operation === "set").length;
    if (consequences) { row.consequences += consequences; since = 0; } else { since++; row.longestConsequenceGap = Math.max(row.longestConsequenceGap, since); }
    // Scene repetition.
    const signature = sceneSignature(turn);
    if (signature === last) { row.repeats++; run++; row.longestRepeatRun = Math.max(row.longestRepeatRun, run + 1); } else run = 0;
    last = signature;
    // The content layer's own flags.
    for (const entry of (turn.diagnostics ?? []).filter((item) => item.kind === "content_layer")) {
      row.doors += (entry.doors ?? []).length;
      if (entry.violation) { row.emptySeedViolations++; row.violations.push({ turn: turn.n, place: entry.violation.place, what: entry.violation.what }); }
    }
    row.floatingReveals += marks(turn, "secret").length;
    row.portentsShown += marks(turn, "portent").length;
    row.dispositionChanges += marks(turn, "disposition").filter((receipt) => value(receipt).was !== value(receipt).disposition).length;
  }
  for (const move of session.frontMoves ?? []) { row.frontSegments += Number(move.step) || 0; row.portentsLanded += (move.landed ?? []).length + (move.doom ? 1 : 0); }
  row.openThreads = open;
  row.consequenceGapAtEnd = since;
  row.floatingOverCap = Math.max(0, row.floatingReveals - cap);
  row.hooksPerTurn = turns.length ? round(row.hooked / turns.length) : null;
  row.noHookShare = turns.length ? round(row.noHook / turns.length) : null;
  row.noHookOverLimit = turns.length ? row.noHook / turns.length > NO_HOOK_LIMIT : false;
  return { row, carry: { openThreads: open, sinceConsequence: since, lastSignature: last } };
}

/** Every session's row and the campaign's: the sums, the spotlight per hook, the open threads at the end. */
export function contentMetrics(journal) {
  const options = { floatingCap: journal.floatingCap ?? FLOATING_CAP };
  let carry = { openThreads: journal.openThreadsAtStart ?? 0, sinceConsequence: 0, lastSignature: null };
  const sessions = [];
  for (const session of journal.sessions ?? []) {
    const measured = sessionMetrics(session, carry, options);
    sessions.push(measured.row);
    carry = measured.carry;
  }
  const sum = (key) => sessions.reduce((total, row) => total + (row[key] ?? 0), 0);
  const turns = sum("turns");
  const hooks = journal.arc?.hooks ?? {};
  const served = Object.values(hooks);
  const campaign = { sessions: sessions.length, turns, hooked: sum("hooked"), noHook: sum("noHook"), hooksPerTurn: turns ? round(sum("hooked") / turns) : null, noHookShare: turns ? round(sum("noHook") / turns) : null,
    noHookOverLimit: turns ? sum("noHook") / turns > NO_HOOK_LIMIT : false, longestNoHook: Math.max(0, ...sessions.map((row) => row.longestNoHook)),
    hooksByKind: Object.fromEntries(["question", "lead", "threat", "price"].map((kind) => [kind, sessions.reduce((total, row) => total + row.hooksByKind[kind], 0)])),
    clockSegmentsInPlay: sum("clockSegmentsInPlay"), frontSegments: sum("frontSegments"), portentsLanded: sum("portentsLanded"), portentsShown: sum("portentsShown"),
    threadsOpened: sum("threadsOpened"), threadsClosed: sum("threadsClosed"), openThreads: carry.openThreads, openedWhileHanging: sum("openedWhileHanging"),
    consequences: sum("consequences"), longestConsequenceGap: Math.max(0, ...sessions.map((row) => row.longestConsequenceGap)), consequenceGapAtEnd: carry.sinceConsequence,
    repeats: sum("repeats"), longestRepeatRun: Math.max(0, ...sessions.map((row) => row.longestRepeatRun)), doors: sum("doors"), emptySeedViolations: sum("emptySeedViolations"),
    floatingReveals: sum("floatingReveals"), floatingOverCap: sum("floatingOverCap"), dispositionChanges: sum("dispositionChanges"),
    arcs: journal.arc?.n ?? null, spotlight: hooks, spotlightSpread: served.length ? Math.max(...served) - Math.min(...served) : null };
  return { sessions, campaign };
}

const cell = (value) => (value === null || value === undefined ? "—" : String(value));
/** The tables as markdown: one row per session, then the campaign's. */
export function metricsMarkdown(metrics) {
  const head = "| session | turns | hooks/turn | no hook (longest run) | question · lead · threat · price | clocks in play · fronts after | portents landed · shown | threads + / − (open; opened while > 2 hung) | consequences (longest gap; gap at end) | repeats (longest run) | empty-seed violations / doors | floating secrets / cap | disposition changes |";
  const rule = "|---|---|---|---|---|---|---|---|---|---|---|---|---|";
  const line = (name, row) => `| ${name} | ${row.turns} | ${cell(row.hooksPerTurn)} | ${row.noHook}${row.noHookOverLimit ? " ⚠ over one in three" : ""} (${row.longestNoHook}) | ${row.hooksByKind.question} · ${row.hooksByKind.lead} · ${row.hooksByKind.threat} · ${row.hooksByKind.price} | ${row.clockSegmentsInPlay} · ${row.frontSegments} | ${row.portentsLanded} · ${row.portentsShown} | ${row.threadsOpened} / ${row.threadsClosed} (${row.openThreads}; ${row.openedWhileHanging}) | ${row.consequences} (${row.longestConsequenceGap}; ${row.consequenceGapAtEnd}) | ${row.repeats} (${row.longestRepeatRun}) | ${row.emptySeedViolations} / ${row.doors} | ${row.floatingReveals} / ${cell(row.floatingCap ?? FLOATING_CAP)}${row.floatingOverCap ? ` (${row.floatingOverCap} over)` : ""} | ${row.dispositionChanges} |`;
  const sessions = metrics.sessions.map((row, index) => line(`${index + 1}. ${row.session}`.trim(), row));
  const campaign = line("**campaign**", { ...metrics.campaign, floatingCap: `${FLOATING_CAP} a session` });
  const spotlight = Object.entries(metrics.campaign.spotlight ?? {});
  const spot = spotlight.length ? `\n\nSpotlight — arcs that served each hero hook (${cell(metrics.campaign.arcs)} arc(s) so far): ${spotlight.map(([hook, count]) => `${hook} — ${count}`).join("; ")}.` : "";
  const violations = metrics.sessions.flatMap((row, index) => row.violations.map((item) => `- session ${index + 1}, turn ${item.turn}, «${item.place}»: ${item.what}`));
  return `${head}\n${rule}\n${sessions.join("\n")}\n${campaign}${spot}${violations.length ? `\n\nEmpty-seed flags:\n${violations.join("\n")}` : ""}`;
}
